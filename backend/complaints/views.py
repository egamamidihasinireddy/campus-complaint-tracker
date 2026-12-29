import csv
from datetime import datetime, time, timedelta

from django.contrib.auth import authenticate
from django.db.models import Avg, Count, F, Q
from django.db.models.functions import TruncDate, TruncMonth
from django.http import FileResponse, HttpResponse
from django.utils import timezone
from django.utils.dateparse import parse_date
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken

from .models import (
    Complaint,
    ComplaintCategory,
    ComplaintStatusHistory,
    EscalationRule,
    Feedback,
    Location,
    Notification,
    QRCode,
    Role,
    StaffAssignment,
    User,
    validate_image_file,
)
from .permissions import (
    IsAdminOrStaffRole,
    IsAdminRole,
    IsComplaintParticipant,
    IsStudentRole,
)
from .serializers import (
    AdminUserCreateSerializer,
    AdminUserListSerializer,
    ChangePasswordSerializer,
    ComplaintCategorySerializer,
    ComplaintCreateSerializer,
    ComplaintDetailSerializer,
    ComplaintListSerializer,
    EscalationRuleSerializer,
    FeedbackSerializer,
    LocationSerializer,
    NotificationSerializer,
    StudentRegistrationSerializer,
    UserProfileUpdateSerializer,
    UserSummarySerializer,
)
from .services.notification_service import (
    notify_complaint_assigned,
    notify_complaint_reopened,
    notify_complaint_submitted,
    notify_feedback_submitted,
    notify_status_changed,
    notify_user,
)
from .services.qr_service import generate_qr_for_location
from .services.smart_priority import recommend_priority


def _safe_csv_cell(value):
    text = "" if value is None else str(value)
    if text and text[0] in ("=", "+", "-", "@", "\t", "\r"):
        return f"'{text}"
    return text


def _apply_complaint_filters(queryset, params):
    date_from = params.get("date_from")
    if date_from:
        parsed = parse_date(date_from)
        if parsed:
            dt = timezone.make_aware(datetime.combine(parsed, time.min))
            queryset = queryset.filter(created_at__gte=dt)

    date_to = params.get("date_to")
    if date_to:
        parsed = parse_date(date_to)
        if parsed:
            dt = timezone.make_aware(datetime.combine(parsed, time.max))
            queryset = queryset.filter(created_at__lte=dt)

    location = params.get("location")
    if location:
        if str(location).isdigit():
            queryset = queryset.filter(location_id=int(location))
        else:
            queryset = queryset.filter(location__location_code__iexact=location)

    category = params.get("category")
    if category:
        if str(category).isdigit():
            queryset = queryset.filter(category_id=int(category))
        else:
            queryset = queryset.filter(category__slug__iexact=category)

    status_param = params.get("status")
    if status_param:
        statuses = [s.strip() for s in status_param.split(",") if s.strip()]
        queryset = queryset.filter(status__in=statuses)

    priority_param = params.get("priority")
    if priority_param:
        priorities = [p.strip() for p in priority_param.split(",") if p.strip()]
        queryset = queryset.filter(priority__in=priorities)

    staff_param = params.get("assigned_staff")
    if staff_param:
        if staff_param == "unassigned":
            queryset = queryset.filter(assigned_staff__isnull=True)
        elif str(staff_param).isdigit():
            queryset = queryset.filter(assigned_staff_id=int(staff_param))

    overdue = params.get("overdue")
    if overdue in ("1", "true", "True"):
        queryset = queryset.exclude(status__in=Complaint.TERMINAL_STATUSES).filter(
            target_resolution_at__lt=timezone.now()
        )

    hazard = params.get("hazard")
    if hazard in ("1", "true", "True"):
        queryset = queryset.filter(is_safety_hazard=True)

    search = (params.get("search") or "").strip()
    if search:
        queryset = queryset.filter(
            Q(complaint_id__icontains=search)
            | Q(title__icontains=search)
            | Q(description__icontains=search)
            | Q(student__full_name__icontains=search)
            | Q(student__roll_number__icontains=search)
            | Q(location__name__icontains=search)
            | Q(category__name__icontains=search)
        )

    return queryset


def _issue_tokens(user: User) -> dict:
    refresh = RefreshToken.for_user(user)
    return {
        "access": str(refresh.access_token),
        "refresh": str(refresh),
        "user": UserSummarySerializer(user).data,
    }


def _compute_avg_resolution_hours(queryset) -> float:
    resolved_rows = queryset.filter(resolved_at__isnull=False).values_list(
        "created_at", "resolved_at"
    )
    diffs = [
        (res - crt).total_seconds() / 3600.0
        for crt, res in resolved_rows
        if res and crt and res >= crt
    ]
    return round(sum(diffs) / len(diffs), 2) if diffs else 0.0


# ------------------------------------------------------------------
# Authentication Views
# ------------------------------------------------------------------
class RegisterView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = StudentRegistrationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        notify_user(
            user,
            title="Welcome to Campus Complaint Tracker",
            message=(
                "Your student account is ready. Scan any campus QR code or use "
                "Report Complaint to submit maintenance, safety, or IT issues."
            ),
            notification_type=Notification.TYPE_SYSTEM,
        )
        return Response(_issue_tokens(user), status=status.HTTP_201_CREATED)


class LoginView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        email = (request.data.get("email") or "").strip().lower()
        password = request.data.get("password") or ""
        expected_role = (request.data.get("role") or "").strip().lower()

        if not email or not password:
            return Response(
                {"detail": "Email and password are required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = authenticate(request, email=email, password=password)
        if not user:
            return Response(
                {"detail": "Invalid email or password."},
                status=status.HTTP_401_UNAUTHORIZED,
            )
        if not user.is_active:
            return Response(
                {"detail": "This account has been deactivated. Contact the administrator."},
                status=status.HTTP_403_FORBIDDEN,
            )
        if not user.is_approved:
            return Response(
                {"detail": "Your account is awaiting administrator approval."},
                status=status.HTTP_403_FORBIDDEN,
            )
        if expected_role and expected_role in (Role.STUDENT, Role.ADMIN, Role.STAFF):
            if user.role_name != expected_role and not (
                expected_role == Role.ADMIN and user.is_superuser
            ):
                return Response(
                    {
                        "detail": (
                            f"This account is registered as {user.role.display_name}, "
                            f"not {expected_role.title()}."
                        )
                    },
                    status=status.HTTP_403_FORBIDDEN,
                )

        return Response(_issue_tokens(user), status=status.HTTP_200_OK)


class LogoutView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        refresh_token = request.data.get("refresh")
        if refresh_token:
            try:
                token = RefreshToken(refresh_token)
                token.blacklist()
            except TokenError:
                pass
        return Response({"detail": "Logged out successfully."}, status=status.HTTP_200_OK)


class RefreshTokenView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        refresh_token = request.data.get("refresh")
        if not refresh_token:
            return Response(
                {"detail": "Refresh token is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            refresh = RefreshToken(refresh_token)
            return Response({"access": str(refresh.access_token)}, status=status.HTTP_200_OK)
        except TokenError:
            return Response(
                {"detail": "Invalid or expired refresh token."},
                status=status.HTTP_401_UNAUTHORIZED,
            )


class MeView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return Response(UserSummarySerializer(request.user).data)

    def patch(self, request):
        serializer = UserProfileUpdateSerializer(
            request.user, data=request.data, partial=True
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(UserSummarySerializer(request.user).data)


class ChangePasswordView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = request.user
        if not user.check_password(serializer.validated_data["old_password"]):
            return Response(
                {"old_password": "Current password is incorrect."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        user.set_password(serializer.validated_data["new_password"])
        user.save(update_fields=["password"])
        return Response({"detail": "Password updated successfully."})


# ------------------------------------------------------------------
# Public Summary
# ------------------------------------------------------------------
class PublicSummaryView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, _request):
        total = Complaint.objects.count()
        resolved = Complaint.objects.filter(
            status__in=[Complaint.STATUS_RESOLVED, Complaint.STATUS_CLOSED]
        ).count()
        locations = Location.objects.filter(is_active=True).count()
        categories = ComplaintCategory.objects.filter(is_active=True).count()
        avg_hours = _compute_avg_resolution_hours(Complaint.objects.all())
        return Response(
            {
                "total_complaints": total,
                "resolved_complaints": resolved,
                "resolution_rate": round((resolved / total) * 100, 1) if total else 0.0,
                "active_locations": locations,
                "categories_count": categories,
                "avg_resolution_hours": avg_hours,
            }
        )


# ------------------------------------------------------------------
# Categories & Escalation Rules
# ------------------------------------------------------------------
class CategoryViewSet(viewsets.ModelViewSet):
    serializer_class = ComplaintCategorySerializer
    queryset = ComplaintCategory.objects.all().order_by("name")
    pagination_class = None

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [permissions.AllowAny()]
        return [IsAdminRole()]

    def get_queryset(self):
        qs = super().get_queryset()
        if not (self.request.user.is_authenticated and self.request.user.is_admin_role):
            qs = qs.filter(is_active=True)
        return qs


class EscalationRuleViewSet(viewsets.ModelViewSet):
    serializer_class = EscalationRuleSerializer
    queryset = EscalationRule.objects.all().order_by("target_hours")
    permission_classes = [IsAdminRole]
    pagination_class = None

    @action(detail=False, methods=["post"], url_path="run")
    def run_escalation(self, request):
        now = timezone.now()
        rules = {r.priority: r for r in EscalationRule.objects.filter(auto_escalate=True)}
        escalated = []
        open_qs = Complaint.objects.exclude(
            status__in=[
                Complaint.STATUS_RESOLVED,
                Complaint.STATUS_CLOSED,
                Complaint.STATUS_ESCALATED,
            ]
        )
        for complaint in open_qs:
            rule = rules.get(complaint.priority)
            if not rule:
                continue
            threshold = complaint.created_at + timedelta(hours=rule.escalate_after_hours)
            if now >= threshold:
                old_status = complaint.status
                complaint.status = Complaint.STATUS_ESCALATED
                complaint.is_escalated = True
                complaint.escalated_at = now
                complaint.save(update_fields=["status", "is_escalated", "escalated_at", "updated_at"])
                ComplaintStatusHistory.objects.create(
                    complaint=complaint,
                    from_status=old_status,
                    to_status=Complaint.STATUS_ESCALATED,
                    action_type="escalated",
                    changed_by=request.user,
                    remarks=(
                        f"Escalated automatically via SLA rule ({rule.escalate_after_hours}h "
                        f"for {complaint.get_priority_display()} priority)."
                    ),
                    metadata={"auto": True, "threshold_hours": rule.escalate_after_hours},
                )
                notify_status_changed(complaint, old_status, Complaint.STATUS_ESCALATED, request.user)
                escalated.append(complaint.complaint_id)

        return Response(
            {
                "escalated_count": len(escalated),
                "escalated_ids": escalated,
            }
        )


# ------------------------------------------------------------------
# Locations & QR Codes
# ------------------------------------------------------------------
class LocationViewSet(viewsets.ModelViewSet):
    serializer_class = LocationSerializer
    pagination_class = None
    filterset_fields = ["is_active", "building", "zone"]
    search_fields = ["location_code", "name", "building", "zone"]

    def get_permissions(self):
        if self.action in ("list", "retrieve", "lookup"):
            return [permissions.AllowAny()]
        return [IsAdminRole()]

    def get_queryset(self):
        qs = Location.objects.select_related("qr_code").annotate(
            complaint_count=Count("complaints", distinct=True),
            open_complaint_count=Count(
                "complaints",
                filter=~Q(complaints__status__in=Complaint.TERMINAL_STATUSES),
                distinct=True,
            ),
        ).order_by("name")
        if self.action == "list" and not (
            self.request.user.is_authenticated and self.request.user.is_admin_role
        ):
            qs = qs.filter(is_active=True)
        return qs

    def perform_create(self, serializer):
        location = serializer.save()
        base_url = self.request.data.get("base_url") or None
        generate_qr_for_location(location, created_by=self.request.user, base_url=base_url)

    def perform_destroy(self, instance):
        # Soft-deactivate if complaints exist so historical data stays intact
        if instance.complaints.exists():
            instance.is_active = False
            instance.save(update_fields=["is_active", "updated_at"])
        else:
            instance.delete()

    @action(detail=False, methods=["get"], url_path=r"lookup/(?P<code>[^/.]+)")
    def lookup(self, request, code=None):
        try:
            location = Location.objects.select_related("qr_code").get(
                location_code__iexact=code.strip()
            )
        except Location.DoesNotExist:
            return Response(
                {"detail": f"No campus location found for code '{code}'."},
                status=status.HTTP_404_NOT_FOUND,
            )
        if not location.is_active:
            return Response(
                {"detail": f"Location '{location.name}' is currently inactive."},
                status=status.HTTP_410_GONE,
            )
        if request.query_params.get("scan") in ("1", "true", "True"):
            qr, _ = QRCode.objects.get_or_create(
                location=location,
                defaults={"target_url": f"http://localhost:5173/report?loc={location.location_code}"},
            )
            QRCode.objects.filter(id=qr.id).update(scan_count=F("scan_count") + 1)
            location.refresh_from_db()

        return Response(LocationSerializer(location, context={"request": request}).data)

    @action(detail=True, methods=["post"], url_path="qr/generate")
    def generate_qr(self, request, pk=None):
        location = self.get_object()
        base_url = (request.data.get("base_url") or "").strip() or None
        qr_obj = generate_qr_for_location(location, created_by=request.user, base_url=base_url)
        return Response(
            LocationSerializer(location, context={"request": request}).data,
            status=status.HTTP_200_OK,
        )

    @action(detail=True, methods=["get"], url_path="qr/download", permission_classes=[IsAdminRole])
    def download_qr(self, request, pk=None):
        location = self.get_object()
        if not hasattr(location, "qr_code") or not location.qr_code.image:
            generate_qr_for_location(location, created_by=request.user)
            location.refresh_from_db()
        qr_file = location.qr_code.image
        return FileResponse(
            qr_file.open("rb"),
            as_attachment=True,
            filename=f"QR_{location.location_code}_{location.name.replace(' ', '_')}.png",
            content_type="image/png",
        )

    @action(detail=True, methods=["get"], url_path="complaints", permission_classes=[IsAdminRole])
    def location_complaints(self, request, pk=None):
        location = self.get_object()
        qs = Complaint.objects.filter(location=location).select_related(
            "student", "location", "category", "assigned_staff", "feedback"
        )
        return Response(
            ComplaintListSerializer(qs, many=True, context={"request": request}).data
        )


# ------------------------------------------------------------------
# Complaints & Workflow Actions
# ------------------------------------------------------------------
class ComplaintViewSet(viewsets.ModelViewSet):
    serializer_class = ComplaintListSerializer
    permission_classes = [permissions.IsAuthenticated, IsComplaintParticipant]

    def get_queryset(self):
        user = self.request.user
        qs = Complaint.objects.select_related(
            "student", "location", "location__qr_code", "category", "assigned_staff", "feedback"
        ).prefetch_related("history__changed_by__role", "assignments__staff", "assignments__assigned_by")

        if user.is_admin_role:
            pass
        elif user.is_staff_role:
            qs = qs.filter(assigned_staff=user)
        else:
            qs = qs.filter(student=user)

        qs = _apply_complaint_filters(qs, self.request.query_params)

        ordering = self.request.query_params.get("ordering")
        allowed_ordering = {
            "created_at",
            "-created_at",
            "priority",
            "-priority",
            "status",
            "-status",
            "target_resolution_at",
            "-target_resolution_at",
        }
        if ordering in allowed_ordering:
            qs = qs.order_by(ordering)
        else:
            qs = qs.order_by("-created_at")
        return qs

    def get_serializer_class(self):
        if self.action == "create":
            return ComplaintCreateSerializer
        if self.action in ("retrieve", "track"):
            return ComplaintDetailSerializer
        return ComplaintListSerializer

    def create(self, request, *args, **kwargs):
        if not (request.user.is_student_role or request.user.is_admin_role):
            return Response(
                {"detail": "Only students or administrators can submit new complaints."},
                status=status.HTTP_403_FORBIDDEN,
            )

        serializer = ComplaintCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        category = data["category"]
        rec = recommend_priority(data["title"], data["description"], category.name)
        chosen_priority = data.get("priority") or rec["suggested_priority"]

        complaint = Complaint.objects.create(
            student=request.user,
            location=data["location"],
            category=category,
            title=data["title"].strip(),
            description=data["description"].strip(),
            priority=chosen_priority,
            suggested_priority=rec["suggested_priority"],
            is_safety_hazard=rec["is_safety_hazard"],
            status=Complaint.STATUS_PENDING,
            submitted_via_qr=bool(data.get("submitted_via_qr", False)),
            image=data.get("image"),
        )

        ComplaintStatusHistory.objects.create(
            complaint=complaint,
            from_status="",
            to_status=Complaint.STATUS_SUBMITTED,
            action_type="created",
            changed_by=request.user,
            remarks=(
                "Complaint submitted via QR code scan."
                if complaint.submitted_via_qr
                else "Complaint submitted via web portal."
            ),
            metadata={
                "suggested_priority": rec["suggested_priority"],
                "selected_priority": chosen_priority,
                "is_safety_hazard": rec["is_safety_hazard"],
            },
        )
        ComplaintStatusHistory.objects.create(
            complaint=complaint,
            from_status=Complaint.STATUS_SUBMITTED,
            to_status=Complaint.STATUS_PENDING,
            action_type="status_change",
            changed_by=None,
            remarks="Queued for administrator verification and staff assignment.",
        )

        notify_complaint_submitted(complaint)

        detail_data = ComplaintDetailSerializer(
            complaint, context={"request": request}
        ).data
        return Response(
            {
                **detail_data,
                "priority_recommendation": rec,
            },
            status=status.HTTP_201_CREATED,
        )

    @action(
        detail=False,
        methods=["post"],
        url_path="suggest-priority",
        permission_classes=[permissions.AllowAny],
    )
    def suggest_priority(self, request):
        title = (request.data.get("title") or "").strip()
        description = (request.data.get("description") or "").strip()
        category_name = (request.data.get("category_name") or "").strip()
        category_id = request.data.get("category")
        if category_id and str(category_id).isdigit() and not category_name:
            cat = ComplaintCategory.objects.filter(id=int(category_id)).first()
            category_name = cat.name if cat else ""
        rec = recommend_priority(title, description, category_name)
        return Response(rec)

    @action(detail=False, methods=["get"], url_path=r"track/(?P<complaint_code>[^/.]+)")
    def track(self, request, complaint_code=None):
        try:
            complaint = Complaint.objects.select_related(
                "student", "location", "category", "assigned_staff", "feedback"
            ).prefetch_related("history__changed_by__role", "assignments__staff").get(
                complaint_id__iexact=complaint_code.strip()
            )
        except Complaint.DoesNotExist:
            return Response(
                {"detail": f"Complaint '{complaint_code}' was not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        self.check_object_permissions(request, complaint)
        return Response(
            ComplaintDetailSerializer(complaint, context={"request": request}).data
        )

    @action(detail=True, methods=["post"], permission_classes=[IsAdminRole])
    def assign(self, request, pk=None):
        complaint = self.get_object()
        staff_id = request.data.get("staff_id")
        notes = (request.data.get("notes") or "").strip()
        if not staff_id:
            return Response(
                {"detail": "staff_id is required."}, status=status.HTTP_400_BAD_REQUEST
            )
        try:
            staff_user = User.objects.get(
                id=staff_id, role__name=Role.STAFF, is_active=True
            )
        except User.DoesNotExist:
            return Response(
                {"detail": "Selected maintenance staff member not found or inactive."},
                status=status.HTTP_404_NOT_FOUND,
            )

        # Deactivate previous active assignments
        StaffAssignment.objects.filter(complaint=complaint, is_active=True).update(
            is_active=False, status=StaffAssignment.STATUS_REASSIGNED
        )

        old_status = complaint.status
        assignment = StaffAssignment.objects.create(
            complaint=complaint,
            staff=staff_user,
            assigned_by=request.user,
            notes=notes,
            status=StaffAssignment.STATUS_ASSIGNED,
            is_active=True,
        )

        complaint.assigned_staff = staff_user
        if complaint.status in (
            Complaint.STATUS_SUBMITTED,
            Complaint.STATUS_PENDING,
            Complaint.STATUS_REOPENED,
            Complaint.STATUS_ESCALATED,
        ):
            complaint.status = Complaint.STATUS_ASSIGNED
        if notes:
            complaint.admin_remarks = notes
        complaint.save()

        ComplaintStatusHistory.objects.create(
            complaint=complaint,
            from_status=old_status,
            to_status=complaint.status,
            action_type="assigned",
            changed_by=request.user,
            remarks=notes or f"Assigned to {staff_user.full_name}.",
            metadata={"staff_id": staff_user.id, "staff_name": staff_user.full_name},
        )

        notify_complaint_assigned(complaint, staff_user)

        return Response(
            ComplaintDetailSerializer(complaint, context={"request": request}).data
        )

    @action(detail=True, methods=["post"], permission_classes=[IsAdminOrStaffRole])
    def status(self, request, pk=None):
        complaint = self.get_object()
        self.check_object_permissions(request, complaint)

        new_status = (request.data.get("status") or "").strip()
        remarks = (request.data.get("remarks") or "").strip()
        proof = request.FILES.get("resolution_proof")

        valid_statuses = dict(Complaint.STATUS_CHOICES)
        if new_status not in valid_statuses:
            return Response(
                {"detail": f"Invalid status '{new_status}'."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if request.user.is_staff_role and new_status not in (
            Complaint.STATUS_ASSIGNED,
            Complaint.STATUS_IN_PROGRESS,
            Complaint.STATUS_RESOLVED,
        ):
            return Response(
                {"detail": "Maintenance staff can only accept, mark In Progress, or Resolve assigned tasks."},
                status=status.HTTP_403_FORBIDDEN,
            )

        if proof:
            try:
                validate_image_file(proof)
            except Exception as exc:
                return Response({"resolution_proof": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
            complaint.resolution_proof = proof

        old_status = complaint.status
        complaint.status = new_status
        now = timezone.now()

        active_assignment = StaffAssignment.objects.filter(
            complaint=complaint, is_active=True
        ).first()

        if new_status == Complaint.STATUS_IN_PROGRESS and active_assignment:
            active_assignment.status = StaffAssignment.STATUS_IN_PROGRESS
            if not active_assignment.accepted_at:
                active_assignment.accepted_at = now
            active_assignment.save()
        elif new_status == Complaint.STATUS_ASSIGNED and active_assignment and request.data.get("accept"):
            active_assignment.status = StaffAssignment.STATUS_ACCEPTED
            active_assignment.accepted_at = now
            active_assignment.save()
        elif new_status == Complaint.STATUS_RESOLVED:
            complaint.resolved_at = now
            if remarks:
                complaint.resolution_remarks = remarks
            if active_assignment:
                active_assignment.status = StaffAssignment.STATUS_COMPLETED
                active_assignment.completed_at = now
                active_assignment.save()
        elif new_status == Complaint.STATUS_CLOSED:
            complaint.closed_at = now
            if not complaint.resolved_at:
                complaint.resolved_at = now
        elif new_status == Complaint.STATUS_ESCALATED:
            complaint.is_escalated = True
            complaint.escalated_at = now

        if remarks and new_status != Complaint.STATUS_RESOLVED:
            if request.user.is_admin_role:
                complaint.admin_remarks = remarks
            else:
                complaint.resolution_remarks = remarks

        complaint.save()

        action_label = "accepted" if request.data.get("accept") else (
            "resolved" if new_status == Complaint.STATUS_RESOLVED else
            "closed" if new_status == Complaint.STATUS_CLOSED else
            "escalated" if new_status == Complaint.STATUS_ESCALATED else
            "status_change"
        )

        ComplaintStatusHistory.objects.create(
            complaint=complaint,
            from_status=old_status,
            to_status=new_status,
            action_type=action_label,
            changed_by=request.user,
            remarks=remarks or f"Status updated to {valid_statuses[new_status]}.",
            metadata={"has_proof": bool(proof)},
        )

        notify_status_changed(complaint, old_status, new_status, request.user)

        return Response(
            ComplaintDetailSerializer(complaint, context={"request": request}).data
        )

    @action(detail=True, methods=["post"], permission_classes=[IsAdminRole])
    def priority(self, request, pk=None):
        complaint = self.get_object()
        new_priority = (request.data.get("priority") or "").strip().lower()
        reason = (request.data.get("reason") or "").strip()

        valid_priorities = dict(Complaint.PRIORITY_CHOICES)
        if new_priority not in valid_priorities:
            return Response(
                {"detail": "Invalid priority level."}, status=status.HTTP_400_BAD_REQUEST
            )

        old_priority = complaint.priority
        complaint.priority = new_priority
        complaint.priority_override_reason = reason
        complaint.target_resolution_at = complaint.compute_target_resolution(
            base_time=complaint.created_at
        )
        complaint.save()

        ComplaintStatusHistory.objects.create(
            complaint=complaint,
            from_status=complaint.status,
            to_status=complaint.status,
            action_type="priority_change",
            changed_by=request.user,
            remarks=(
                f"Priority changed from {old_priority.title()} to {new_priority.title()}."
                + (f" Reason: {reason}" if reason else "")
            ),
            metadata={"from_priority": old_priority, "to_priority": new_priority},
        )
        return Response(
            ComplaintDetailSerializer(complaint, context={"request": request}).data
        )

    @action(detail=True, methods=["post"], permission_classes=[IsAdminRole])
    def escalate(self, request, pk=None):
        complaint = self.get_object()
        reason = (request.data.get("reason") or "Manually escalated by administrator.").strip()
        old_status = complaint.status
        complaint.status = Complaint.STATUS_ESCALATED
        complaint.is_escalated = True
        complaint.escalated_at = timezone.now()
        complaint.admin_remarks = reason
        complaint.save()

        ComplaintStatusHistory.objects.create(
            complaint=complaint,
            from_status=old_status,
            to_status=Complaint.STATUS_ESCALATED,
            action_type="escalated",
            changed_by=request.user,
            remarks=reason,
        )
        notify_status_changed(complaint, old_status, Complaint.STATUS_ESCALATED, request.user)
        return Response(
            ComplaintDetailSerializer(complaint, context={"request": request}).data
        )

    @action(detail=True, methods=["post"], permission_classes=[IsAdminOrStaffRole])
    def remark(self, request, pk=None):
        complaint = self.get_object()
        self.check_object_permissions(request, complaint)
        text = (request.data.get("remarks") or "").strip()
        if not text:
            return Response({"detail": "Remarks text is required."}, status=status.HTTP_400_BAD_REQUEST)
        if request.user.is_admin_role:
            complaint.admin_remarks = text
        else:
            complaint.resolution_remarks = text
        complaint.save()
        ComplaintStatusHistory.objects.create(
            complaint=complaint,
            from_status=complaint.status,
            to_status=complaint.status,
            action_type="remark_added",
            changed_by=request.user,
            remarks=text,
        )
        return Response(
            ComplaintDetailSerializer(complaint, context={"request": request}).data
        )

    @action(detail=True, methods=["post"], permission_classes=[IsStudentRole])
    def reopen(self, request, pk=None):
        complaint = self.get_object()
        self.check_object_permissions(request, complaint)

        if complaint.status not in (Complaint.STATUS_RESOLVED, Complaint.STATUS_CLOSED):
            return Response(
                {"detail": "Only resolved or closed complaints can be reopened."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        reason = (request.data.get("reason") or "Issue is not fully resolved.").strip()
        old_status = complaint.status
        complaint.status = Complaint.STATUS_REOPENED
        complaint.reopened_count += 1
        complaint.resolved_at = None
        complaint.closed_at = None
        complaint.save()

        ComplaintStatusHistory.objects.create(
            complaint=complaint,
            from_status=old_status,
            to_status=Complaint.STATUS_REOPENED,
            action_type="reopened",
            changed_by=request.user,
            remarks=reason,
            metadata={"reopened_count": complaint.reopened_count},
        )
        notify_complaint_reopened(complaint, reason)
        return Response(
            ComplaintDetailSerializer(complaint, context={"request": request}).data
        )

    @action(detail=True, methods=["post"], permission_classes=[IsStudentRole])
    def feedback(self, request, pk=None):
        complaint = self.get_object()
        self.check_object_permissions(request, complaint)

        if complaint.status not in (Complaint.STATUS_RESOLVED, Complaint.STATUS_CLOSED):
            return Response(
                {"detail": "Feedback can only be submitted after the complaint is resolved."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer = FeedbackSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        fb, created = Feedback.objects.update_or_create(
            complaint=complaint,
            defaults={
                "student": request.user,
                "rating": serializer.validated_data["rating"],
                "comment": serializer.validated_data.get("comment", ""),
                "confirmed_resolved": serializer.validated_data.get("confirmed_resolved", True),
            },
        )

        if fb.confirmed_resolved and complaint.status == Complaint.STATUS_RESOLVED:
            old_status = complaint.status
            complaint.status = Complaint.STATUS_CLOSED
            complaint.closed_at = timezone.now()
            complaint.save(update_fields=["status", "closed_at", "updated_at"])
            ComplaintStatusHistory.objects.create(
                complaint=complaint,
                from_status=old_status,
                to_status=Complaint.STATUS_CLOSED,
                action_type="feedback",
                changed_by=request.user,
                remarks=f"Student rated {fb.rating}/5 and confirmed resolution. {fb.comment}".strip(),
                metadata={"rating": fb.rating, "confirmed_resolved": True},
            )
        else:
            ComplaintStatusHistory.objects.create(
                complaint=complaint,
                from_status=complaint.status,
                to_status=complaint.status,
                action_type="feedback",
                changed_by=request.user,
                remarks=f"Student submitted feedback ({fb.rating}/5). {fb.comment}".strip(),
                metadata={"rating": fb.rating, "confirmed_resolved": fb.confirmed_resolved},
            )

        notify_feedback_submitted(complaint, fb.rating)
        return Response(
            ComplaintDetailSerializer(complaint, context={"request": request}).data,
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )

    @action(
        detail=False,
        methods=["get"],
        url_path="export/csv",
        permission_classes=[IsAdminRole],
    )
    def export_csv(self, request):
        qs = _apply_complaint_filters(
            Complaint.objects.select_related("student", "location", "category", "assigned_staff", "feedback"),
            request.query_params,
        ).order_by("-created_at")

        response = HttpResponse(content_type="text/csv")
        timestamp = timezone.now().strftime("%Y%m%d_%H%M%S")
        response["Content-Disposition"] = f'attachment; filename="campus_complaints_{timestamp}.csv"'

        writer = csv.writer(response)
        writer.writerow([
            "Complaint ID",
            "Title",
            "Student Name",
            "Roll Number",
            "Location",
            "Location Code",
            "Category",
            "Priority",
            "Status",
            "Safety Hazard",
            "Escalated",
            "Assigned Staff",
            "Submitted At",
            "Resolved At",
            "Resolution Hours",
            "Feedback Rating",
            "Resolution Remarks",
        ])
        for c in qs:
            rating = c.feedback.rating if hasattr(c, "feedback") and c.feedback else ""
            writer.writerow([
                _safe_csv_cell(c.complaint_id),
                _safe_csv_cell(c.title),
                _safe_csv_cell(c.student.full_name),
                _safe_csv_cell(c.student.roll_number),
                _safe_csv_cell(c.location.name),
                _safe_csv_cell(c.location.location_code),
                _safe_csv_cell(c.category.name),
                _safe_csv_cell(c.get_priority_display()),
                _safe_csv_cell(c.get_status_display()),
                "Yes" if c.is_safety_hazard else "No",
                "Yes" if c.is_escalated else "No",
                _safe_csv_cell(c.assigned_staff.full_name if c.assigned_staff else "Unassigned"),
                c.created_at.strftime("%Y-%m-%d %H:%M"),
                c.resolved_at.strftime("%Y-%m-%d %H:%M") if c.resolved_at else "",
                c.resolution_hours if c.resolution_hours is not None else "",
                rating,
                _safe_csv_cell(c.resolution_remarks),
            ])
        return response


# ------------------------------------------------------------------
# Dashboards & Analytics
# ------------------------------------------------------------------
class AdminDashboardView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        base_qs = Complaint.objects.select_related(
            "location", "category", "assigned_staff", "student"
        )
        qs = _apply_complaint_filters(base_qs, request.query_params)
        now = timezone.now()

        total = qs.count()
        pending = qs.filter(status__in=[Complaint.STATUS_SUBMITTED, Complaint.STATUS_PENDING]).count()
        in_progress = qs.filter(
            status__in=[Complaint.STATUS_ASSIGNED, Complaint.STATUS_IN_PROGRESS, Complaint.STATUS_REOPENED]
        ).count()
        resolved = qs.filter(status__in=[Complaint.STATUS_RESOLVED, Complaint.STATUS_CLOSED]).count()
        critical = qs.filter(priority=Complaint.PRIORITY_CRITICAL).count()
        escalated = qs.filter(status=Complaint.STATUS_ESCALATED).count()
        overdue_qs = qs.exclude(status__in=Complaint.TERMINAL_STATUSES).filter(
            target_resolution_at__lt=now
        )
        overdue_count = overdue_qs.count()
        avg_res_hours = _compute_avg_resolution_hours(qs)
        resolution_rate = round((resolved / total) * 100, 1) if total else 0.0

        # 1. Category Pie Chart
        by_category = [
            {"name": row["category__name"], "value": row["count"]}
            for row in qs.values("category__name").annotate(count=Count("id")).order_by("-count")
        ]

        # 2. Location Bar Chart
        by_location = [
            {"name": row["location__name"], "code": row["location__location_code"], "count": row["count"]}
            for row in qs.values("location__name", "location__location_code")
            .annotate(count=Count("id"))
            .order_by("-count")[:12]
        ]

        # 3. Trends Line Chart (daily if date range <= 45 days, else monthly)
        granularity = request.query_params.get("granularity", "auto")
        use_daily = granularity == "daily"
        if granularity == "auto":
            df = parse_date(request.query_params.get("date_from") or "")
            dt = parse_date(request.query_params.get("date_to") or "")
            if df and dt and (dt - df).days <= 45:
                use_daily = True

        if use_daily:
            trend_rows = (
                qs.annotate(period=TruncDate("created_at"))
                .values("period")
                .annotate(
                    total=Count("id"),
                    resolved=Count("id", filter=Q(status__in=Complaint.TERMINAL_STATUSES)),
                )
                .order_by("period")
            )
            trends = [
                {
                    "label": r["period"].strftime("%d %b") if r["period"] else "",
                    "total": r["total"],
                    "resolved": r["resolved"],
                }
                for r in trend_rows
            ]
        else:
            trend_rows = (
                qs.annotate(period=TruncMonth("created_at"))
                .values("period")
                .annotate(
                    total=Count("id"),
                    resolved=Count("id", filter=Q(status__in=Complaint.TERMINAL_STATUSES)),
                )
                .order_by("period")
            )
            trends = [
                {
                    "label": r["period"].strftime("%b %Y") if r["period"] else "",
                    "total": r["total"],
                    "resolved": r["resolved"],
                }
                for r in trend_rows
            ]

        # 4. Status Donut Chart
        status_labels = dict(Complaint.STATUS_CHOICES)
        by_status = [
            {
                "status": row["status"],
                "name": status_labels.get(row["status"], row["status"]),
                "value": row["count"],
            }
            for row in qs.values("status").annotate(count=Count("id")).order_by("-count")
        ]

        # 5. Priority Bar Chart
        priority_order = [
            Complaint.PRIORITY_LOW,
            Complaint.PRIORITY_MEDIUM,
            Complaint.PRIORITY_HIGH,
            Complaint.PRIORITY_CRITICAL,
        ]
        prio_map = {
            row["priority"]: row["count"]
            for row in qs.values("priority").annotate(count=Count("id"))
        }
        by_priority = [
            {"priority": p, "name": p.title(), "count": prio_map.get(p, 0)}
            for p in priority_order
        ]

        # 6. Staff Performance Chart
        staff_users = User.objects.filter(role__name=Role.STAFF, is_active=True).order_by("full_name")
        staff_perf = []
        for s in staff_users:
            s_qs = qs.filter(assigned_staff=s)
            assigned_cnt = s_qs.count()
            resolved_cnt = s_qs.filter(status__in=Complaint.TERMINAL_STATUSES).count()
            pending_cnt = s_qs.exclude(status__in=Complaint.TERMINAL_STATUSES).count()
            staff_perf.append(
                {
                    "id": s.id,
                    "name": s.full_name,
                    "specialization": s.specialization or "General",
                    "assigned": assigned_cnt,
                    "resolved": resolved_cnt,
                    "pending": pending_cnt,
                    "rate": round((resolved_cnt / assigned_cnt) * 100, 1) if assigned_cnt else 0.0,
                }
            )

        # 7. Resolution Time Analysis (average hours per priority)
        resolution_time_by_priority = []
        for p in priority_order:
            p_qs = qs.filter(priority=p)
            resolution_time_by_priority.append(
                {
                    "name": p.title(),
                    "avg_hours": _compute_avg_resolution_hours(p_qs),
                    "target_hours": Complaint.DEFAULT_SLA_HOURS[p],
                }
            )

        overdue_list = ComplaintListSerializer(
            overdue_qs.order_by("target_resolution_at")[:6],
            many=True,
            context={"request": request},
        ).data

        return Response(
            {
                "kpis": {
                    "total_complaints": total,
                    "pending_complaints": pending,
                    "in_progress_complaints": in_progress,
                    "resolved_complaints": resolved,
                    "critical_complaints": critical,
                    "escalated_complaints": escalated,
                    "overdue_complaints": overdue_count,
                    "avg_resolution_hours": avg_res_hours,
                    "resolution_rate": resolution_rate,
                },
                "charts": {
                    "by_category": by_category,
                    "by_location": by_location,
                    "trends": trends,
                    "by_status": by_status,
                    "by_priority": by_priority,
                    "staff_performance": staff_perf,
                    "resolution_time": resolution_time_by_priority,
                },
                "overdue_list": overdue_list,
            }
        )


class AnalyticsView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        qs = _apply_complaint_filters(
            Complaint.objects.select_related("location", "category", "assigned_staff", "feedback"),
            request.query_params,
        )
        total = qs.count()
        resolved = qs.filter(status__in=Complaint.TERMINAL_STATUSES).count()
        reopened_complaints = qs.filter(reopened_count__gt=0).count()
        avg_res_hours = _compute_avg_resolution_hours(qs)
        avg_rating_val = (
            Feedback.objects.filter(complaint__in=qs).aggregate(avg=Avg("rating"))["avg"]
        )

        top_locations = list(
            qs.values("location__id", "location__name", "location__location_code")
            .annotate(
                total=Count("id"),
                resolved=Count("id", filter=Q(status__in=Complaint.TERMINAL_STATUSES)),
                critical=Count("id", filter=Q(priority=Complaint.PRIORITY_CRITICAL)),
            )
            .order_by("-total")[:10]
        )

        top_categories = list(
            qs.values("category__id", "category__name")
            .annotate(
                total=Count("id"),
                resolved=Count("id", filter=Q(status__in=Complaint.TERMINAL_STATUSES)),
            )
            .order_by("-total")
        )

        monthly_rows = (
            qs.annotate(month=TruncMonth("created_at"))
            .values("month")
            .annotate(
                total=Count("id"),
                resolved=Count("id", filter=Q(status__in=Complaint.TERMINAL_STATUSES)),
                escalated=Count("id", filter=Q(is_escalated=True)),
            )
            .order_by("month")
        )
        monthly_trends = [
            {
                "month": r["month"].strftime("%b %Y") if r["month"] else "",
                "total": r["total"],
                "resolved": r["resolved"],
                "escalated": r["escalated"],
            }
            for r in monthly_rows
        ]

        # Recurring infrastructure issues (same location + same category appearing >= 2 times)
        recurring = list(
            qs.values("location__name", "location__location_code", "category__name")
            .annotate(count=Count("id"))
            .filter(count__gte=2)
            .order_by("-count")[:10]
        )

        # Staff workload & resolution performance
        staff_metrics = []
        for s in User.objects.filter(role__name=Role.STAFF).order_by("full_name"):
            s_qs = qs.filter(assigned_staff=s)
            assigned = s_qs.count()
            done = s_qs.filter(status__in=Complaint.TERMINAL_STATUSES).count()
            active = assigned - done
            s_avg_rating = Feedback.objects.filter(complaint__in=s_qs).aggregate(avg=Avg("rating"))["avg"]
            staff_metrics.append(
                {
                    "id": s.id,
                    "name": s.full_name,
                    "department": s.department,
                    "specialization": s.specialization,
                    "assigned": assigned,
                    "completed": done,
                    "active_workload": active,
                    "resolution_rate": round((done / assigned) * 100, 1) if assigned else 0.0,
                    "avg_resolution_hours": _compute_avg_resolution_hours(s_qs),
                    "avg_rating": round(float(s_avg_rating), 2) if s_avg_rating else None,
                }
            )

        return Response(
            {
                "summary": {
                    "total_complaints": total,
                    "resolved_complaints": resolved,
                    "resolution_percentage": round((resolved / total) * 100, 1) if total else 0.0,
                    "reopened_complaints": reopened_complaints,
                    "reopened_rate": round((reopened_complaints / total) * 100, 1) if total else 0.0,
                    "avg_resolution_hours": avg_res_hours,
                    "avg_feedback_rating": round(float(avg_rating_val), 2) if avg_rating_val else 0.0,
                    "safety_hazards": qs.filter(is_safety_hazard=True).count(),
                },
                "top_locations": top_locations,
                "top_categories": top_categories,
                "monthly_trends": monthly_trends,
                "staff_metrics": staff_metrics,
                "recurring_issues": recurring,
            }
        )


class StudentDashboardView(APIView):
    permission_classes = [IsStudentRole]

    def get(self, request):
        qs = Complaint.objects.filter(student=request.user).select_related(
            "location", "category", "assigned_staff", "feedback"
        )
        total = qs.count()
        pending = qs.filter(status__in=[Complaint.STATUS_SUBMITTED, Complaint.STATUS_PENDING]).count()
        in_progress = qs.filter(
            status__in=[
                Complaint.STATUS_ASSIGNED,
                Complaint.STATUS_IN_PROGRESS,
                Complaint.STATUS_REOPENED,
                Complaint.STATUS_ESCALATED,
            ]
        ).count()
        resolved = qs.filter(status__in=Complaint.TERMINAL_STATUSES).count()

        recent = ComplaintListSerializer(
            qs.order_by("-created_at")[:6], many=True, context={"request": request}
        ).data
        notifs = NotificationSerializer(
            Notification.objects.filter(recipient=request.user)[:5], many=True
        ).data
        unread = Notification.objects.filter(recipient=request.user, is_read=False).count()

        return Response(
            {
                "stats": {
                    "total": total,
                    "pending": pending,
                    "in_progress": in_progress,
                    "resolved": resolved,
                },
                "recent_complaints": recent,
                "notifications": notifs,
                "unread_count": unread,
            }
        )


class StaffDashboardView(APIView):
    permission_classes = [IsAdminOrStaffRole]

    def get(self, request):
        qs = Complaint.objects.filter(assigned_staff=request.user).select_related(
            "student", "location", "category", "feedback"
        )
        assigned = qs.count()
        pending = qs.filter(
            status__in=[Complaint.STATUS_ASSIGNED, Complaint.STATUS_REOPENED, Complaint.STATUS_ESCALATED]
        ).count()
        in_progress = qs.filter(status=Complaint.STATUS_IN_PROGRESS).count()
        completed = qs.filter(status__in=Complaint.TERMINAL_STATUSES).count()

        recent = ComplaintListSerializer(
            qs.order_by("-created_at")[:8], many=True, context={"request": request}
        ).data
        unread = Notification.objects.filter(recipient=request.user, is_read=False).count()

        return Response(
            {
                "stats": {
                    "assigned": assigned,
                    "pending": pending,
                    "in_progress": in_progress,
                    "completed": completed,
                },
                "recent_tasks": recent,
                "unread_count": unread,
            }
        )


# ------------------------------------------------------------------
# Notifications
# ------------------------------------------------------------------
class NotificationViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = NotificationSerializer
    permission_classes = [permissions.IsAuthenticated]
    pagination_class = None

    def get_queryset(self):
        qs = Notification.objects.filter(recipient=self.request.user).select_related("complaint")
        if self.request.query_params.get("unread") in ("1", "true", "True"):
            qs = qs.filter(is_read=False)
        return qs.order_by("-created_at")[:60]

    def list(self, request, *args, **kwargs):
        qs = self.get_queryset()
        unread_count = Notification.objects.filter(recipient=request.user, is_read=False).count()
        return Response(
            {
                "unread_count": unread_count,
                "results": NotificationSerializer(qs, many=True).data,
            }
        )

    @action(detail=True, methods=["post"], url_path="read")
    def mark_read(self, request, pk=None):
        notif = self.get_object()
        notif.is_read = True
        notif.save(update_fields=["is_read"])
        unread_count = Notification.objects.filter(recipient=request.user, is_read=False).count()
        return Response({"id": notif.id, "is_read": True, "unread_count": unread_count})

    @action(detail=False, methods=["post"], url_path="read-all")
    def mark_all_read(self, request):
        updated = Notification.objects.filter(recipient=request.user, is_read=False).update(
            is_read=True
        )
        return Response({"marked_read": updated, "unread_count": 0})


# ------------------------------------------------------------------
# Admin User Management
# ------------------------------------------------------------------
class AdminUserViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAdminRole]
    pagination_class = None

    def get_queryset(self):
        qs = User.objects.select_related("role").annotate(
            submitted_count=Count("submitted_complaints", distinct=True),
            assigned_count=Count("assigned_complaints", distinct=True),
            resolved_count=Count(
                "assigned_complaints",
                filter=Q(assigned_complaints__status__in=Complaint.TERMINAL_STATUSES),
                distinct=True,
            ),
        ).order_by("-created_at")

        role_filter = self.request.query_params.get("role")
        if role_filter:
            qs = qs.filter(role__name=role_filter)

        search = (self.request.query_params.get("search") or "").strip()
        if search:
            qs = qs.filter(
                Q(full_name__icontains=search)
                | Q(email__icontains=search)
                | Q(roll_number__icontains=search)
                | Q(employee_id__icontains=search)
                | Q(department__icontains=search)
            )
        return qs

    def get_serializer_class(self):
        if self.action == "create":
            return AdminUserCreateSerializer
        return AdminUserListSerializer

    def create(self, request, *args, **kwargs):
        serializer = AdminUserCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response(
            AdminUserListSerializer(user).data, status=status.HTTP_201_CREATED
        )

    def partial_update(self, request, *args, **kwargs):
        user = self.get_object()
        allowed_fields = ("full_name", "department", "year", "phone", "specialization", "is_active", "is_approved")
        for field in allowed_fields:
            if field in request.data:
                setattr(user, field, request.data[field])
        user.save()
        return Response(AdminUserListSerializer(user).data)


class StaffDropdownView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, _request):
        staff = (
            User.objects.filter(role__name=Role.STAFF, is_active=True, is_approved=True)
            .annotate(
                active_tasks=Count(
                    "assigned_complaints",
                    filter=~Q(assigned_complaints__status__in=Complaint.TERMINAL_STATUSES),
                    distinct=True,
                )
            )
            .order_by("full_name")
        )
        data = [
            {
                "id": s.id,
                "full_name": s.full_name,
                "email": s.email,
                "specialization": s.specialization,
                "department": s.department,
                "active_tasks": s.active_tasks,
            }
            for s in staff
        ]
        return Response(data)
