from django.conf import settings
from django.contrib.auth.password_validation import validate_password
from django.utils import timezone
from rest_framework import serializers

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


class RoleSerializer(serializers.ModelSerializer):
    class Meta:
        model = Role
        fields = ("id", "name", "display_name", "description")


class UserSummarySerializer(serializers.ModelSerializer):
    role = serializers.CharField(source="role.name", read_only=True)
    role_display = serializers.CharField(source="role.display_name", read_only=True)

    class Meta:
        model = User
        fields = (
            "id",
            "email",
            "full_name",
            "role",
            "role_display",
            "roll_number",
            "employee_id",
            "department",
            "year",
            "phone",
            "specialization",
            "is_approved",
            "is_active",
            "created_at",
        )


class UserProfileUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ("full_name", "department", "year", "phone", "specialization")


class StudentRegistrationSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)
    confirm_password = serializers.CharField(write_only=True, required=False)

    class Meta:
        model = User
        fields = (
            "full_name",
            "roll_number",
            "email",
            "department",
            "year",
            "phone",
            "password",
            "confirm_password",
        )

    def validate_email(self, value):
        value = value.strip().lower()
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return value

    def validate_roll_number(self, value):
        value = (value or "").strip().upper()
        if not value:
            raise serializers.ValidationError("Roll number is required for students.")
        if User.objects.filter(roll_number=value).exists():
            raise serializers.ValidationError("This roll number is already registered.")
        return value

    def validate_department(self, value):
        if not (value or "").strip():
            raise serializers.ValidationError("Department is required.")
        return value.strip()

    def validate_year(self, value):
        if not (value or "").strip():
            raise serializers.ValidationError("Academic year is required.")
        return value.strip()

    def validate(self, attrs):
        pwd = attrs.get("password")
        confirm = attrs.get("confirm_password")
        if confirm is not None and pwd != confirm:
            raise serializers.ValidationError({"confirm_password": "Passwords do not match."})
        validate_password(pwd)
        return attrs

    def create(self, validated_data):
        validated_data.pop("confirm_password", None)
        password = validated_data.pop("password")
        role, _ = Role.objects.get_or_create(
            name=Role.STUDENT,
            defaults={"display_name": "Student", "description": "Campus student"},
        )
        user = User.objects.create_user(
            password=password,
            role=role,
            is_approved=True,
            is_active=True,
            **validated_data,
        )
        return user


class AdminUserCreateSerializer(serializers.ModelSerializer):
    role = serializers.ChoiceField(choices=[Role.ADMIN, Role.STAFF, Role.STUDENT])
    password = serializers.CharField(write_only=True, min_length=8)

    class Meta:
        model = User
        fields = (
            "full_name",
            "email",
            "role",
            "roll_number",
            "employee_id",
            "department",
            "year",
            "phone",
            "specialization",
            "password",
            "is_approved",
            "is_active",
        )

    def validate_email(self, value):
        value = value.strip().lower()
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return value

    def validate_password(self, value):
        validate_password(value)
        return value

    def create(self, validated_data):
        role_name = validated_data.pop("role")
        password = validated_data.pop("password")
        display_map = {
            Role.ADMIN: "Admin",
            Role.STAFF: "Maintenance Staff",
            Role.STUDENT: "Student",
        }
        role, _ = Role.objects.get_or_create(
            name=role_name, defaults={"display_name": display_map[role_name]}
        )
        is_staff_flag = role_name == Role.ADMIN
        # Normalize empty unique strings to None
        if not validated_data.get("roll_number"):
            validated_data["roll_number"] = None
        if not validated_data.get("employee_id"):
            validated_data["employee_id"] = None
        return User.objects.create_user(
            password=password,
            role=role,
            is_staff=is_staff_flag,
            **validated_data,
        )


class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True, min_length=8)
    confirm_password = serializers.CharField(write_only=True, required=False)

    def validate(self, attrs):
        if "confirm_password" in attrs and attrs["new_password"] != attrs["confirm_password"]:
            raise serializers.ValidationError({"confirm_password": "Passwords do not match."})
        validate_password(attrs["new_password"])
        return attrs


class ComplaintCategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = ComplaintCategory
        fields = (
            "id",
            "name",
            "slug",
            "description",
            "default_priority",
            "default_sla_hours",
            "icon",
            "is_active",
        )


class EscalationRuleSerializer(serializers.ModelSerializer):
    priority_display = serializers.CharField(source="get_priority_display", read_only=True)

    class Meta:
        model = EscalationRule
        fields = (
            "id",
            "priority",
            "priority_display",
            "target_hours",
            "escalate_after_hours",
            "auto_escalate",
            "description",
            "updated_at",
        )


def _build_media_url(request, file_field):
    if not file_field:
        return None
    url = file_field.url
    if request and not settings.DEBUG:
        return request.build_absolute_uri(url)
    return url


class QRCodeSerializer(serializers.ModelSerializer):
    image_url = serializers.SerializerMethodField()

    class Meta:
        model = QRCode
        fields = (
            "id",
            "qr_token",
            "target_url",
            "image_url",
            "scan_count",
            "is_active",
            "created_at",
            "updated_at",
        )

    def get_image_url(self, obj):
        return _build_media_url(self.context.get("request"), obj.image)


class LocationSerializer(serializers.ModelSerializer):
    qr_code = QRCodeSerializer(read_only=True)
    complaint_count = serializers.IntegerField(read_only=True, default=0)
    open_complaint_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Location
        fields = (
            "id",
            "location_code",
            "name",
            "building",
            "floor",
            "zone",
            "description",
            "is_active",
            "qr_code",
            "complaint_count",
            "open_complaint_count",
            "created_at",
            "updated_at",
        )

    def validate_location_code(self, value):
        return value.strip().upper().replace(" ", "-")


class FeedbackSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source="student.full_name", read_only=True)

    class Meta:
        model = Feedback
        fields = (
            "id",
            "complaint",
            "student",
            "student_name",
            "rating",
            "comment",
            "confirmed_resolved",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("complaint", "student", "student_name", "created_at", "updated_at")


class ComplaintStatusHistorySerializer(serializers.ModelSerializer):
    changed_by_name = serializers.SerializerMethodField()
    changed_by_role = serializers.SerializerMethodField()

    class Meta:
        model = ComplaintStatusHistory
        fields = (
            "id",
            "from_status",
            "to_status",
            "action_type",
            "changed_by_name",
            "changed_by_role",
            "remarks",
            "metadata",
            "created_at",
        )

    def get_changed_by_name(self, obj):
        return obj.changed_by.full_name if obj.changed_by else "System"

    def get_changed_by_role(self, obj):
        return obj.changed_by.role_name if (obj.changed_by and obj.changed_by.role) else "system"


class StaffAssignmentSerializer(serializers.ModelSerializer):
    staff_name = serializers.CharField(source="staff.full_name", read_only=True)
    staff_email = serializers.CharField(source="staff.email", read_only=True)
    staff_specialization = serializers.CharField(source="staff.specialization", read_only=True)
    assigned_by_name = serializers.SerializerMethodField()

    class Meta:
        model = StaffAssignment
        fields = (
            "id",
            "staff",
            "staff_name",
            "staff_email",
            "staff_specialization",
            "assigned_by_name",
            "notes",
            "status",
            "is_active",
            "assigned_at",
            "accepted_at",
            "completed_at",
        )

    def get_assigned_by_name(self, obj):
        return obj.assigned_by.full_name if obj.assigned_by else "System"


class ComplaintListSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source="student.full_name", read_only=True)
    student_roll_number = serializers.CharField(source="student.roll_number", read_only=True)
    student_email = serializers.CharField(source="student.email", read_only=True)
    location_name = serializers.CharField(source="location.name", read_only=True)
    location_code = serializers.CharField(source="location.location_code", read_only=True)
    category_name = serializers.CharField(source="category.name", read_only=True)
    assigned_staff_name = serializers.SerializerMethodField()
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    priority_display = serializers.CharField(source="get_priority_display", read_only=True)
    is_overdue = serializers.BooleanField(read_only=True)
    resolution_hours = serializers.FloatField(read_only=True)
    image_url = serializers.SerializerMethodField()
    resolution_proof_url = serializers.SerializerMethodField()
    has_feedback = serializers.SerializerMethodField()
    feedback_rating = serializers.SerializerMethodField()

    class Meta:
        model = Complaint
        fields = (
            "id",
            "complaint_id",
            "title",
            "description",
            "student",
            "student_name",
            "student_roll_number",
            "student_email",
            "location",
            "location_name",
            "location_code",
            "category",
            "category_name",
            "priority",
            "priority_display",
            "suggested_priority",
            "is_safety_hazard",
            "status",
            "status_display",
            "submitted_via_qr",
            "assigned_staff",
            "assigned_staff_name",
            "image_url",
            "resolution_proof_url",
            "resolution_remarks",
            "admin_remarks",
            "target_resolution_at",
            "is_overdue",
            "is_escalated",
            "escalated_at",
            "resolved_at",
            "closed_at",
            "reopened_count",
            "resolution_hours",
            "has_feedback",
            "feedback_rating",
            "created_at",
            "updated_at",
        )

    def get_assigned_staff_name(self, obj):
        return obj.assigned_staff.full_name if obj.assigned_staff else None

    def get_image_url(self, obj):
        return _build_media_url(self.context.get("request"), obj.image)

    def get_resolution_proof_url(self, obj):
        return _build_media_url(self.context.get("request"), obj.resolution_proof)

    def get_has_feedback(self, obj):
        return hasattr(obj, "feedback") and obj.feedback is not None

    def get_feedback_rating(self, obj):
        if hasattr(obj, "feedback") and obj.feedback is not None:
            return obj.feedback.rating
        return None


class ComplaintDetailSerializer(ComplaintListSerializer):
    location_detail = LocationSerializer(source="location", read_only=True)
    assigned_staff_detail = UserSummarySerializer(source="assigned_staff", read_only=True)
    student_detail = UserSummarySerializer(source="student", read_only=True)
    history = ComplaintStatusHistorySerializer(many=True, read_only=True)
    assignments = StaffAssignmentSerializer(many=True, read_only=True)
    feedback = FeedbackSerializer(read_only=True)

    class Meta(ComplaintListSerializer.Meta):
        fields = ComplaintListSerializer.Meta.fields + (
            "priority_override_reason",
            "location_detail",
            "assigned_staff_detail",
            "student_detail",
            "history",
            "assignments",
            "feedback",
        )


class ComplaintCreateSerializer(serializers.ModelSerializer):
    image = serializers.ImageField(required=False, allow_null=True, validators=[validate_image_file])
    location_code = serializers.CharField(write_only=True, required=False, allow_blank=True)

    class Meta:
        model = Complaint
        fields = (
            "location",
            "location_code",
            "category",
            "title",
            "description",
            "priority",
            "image",
            "submitted_via_qr",
        )
        extra_kwargs = {
            "location": {"required": False},
            "priority": {"required": False},
        }

    def validate(self, attrs):
        loc = attrs.get("location")
        loc_code = (attrs.pop("location_code", "") or "").strip().upper()
        if not loc and loc_code:
            try:
                loc = Location.objects.get(location_code=loc_code, is_active=True)
                attrs["location"] = loc
            except Location.DoesNotExist:
                raise serializers.ValidationError({"location": "Invalid or inactive location code."})
        if not loc:
            raise serializers.ValidationError({"location": "Location is required."})
        if not loc.is_active:
            raise serializers.ValidationError({"location": "Selected location is inactive."})
        if len((attrs.get("title") or "").strip()) < 5:
            raise serializers.ValidationError({"title": "Title must be at least 5 characters long."})
        if len((attrs.get("description") or "").strip()) < 10:
            raise serializers.ValidationError(
                {"description": "Please provide at least 10 characters describing the issue."}
            )
        return attrs


class NotificationSerializer(serializers.ModelSerializer):
    complaint_code = serializers.SerializerMethodField()

    class Meta:
        model = Notification
        fields = (
            "id",
            "complaint",
            "complaint_code",
            "title",
            "message",
            "notification_type",
            "is_read",
            "created_at",
        )

    def get_complaint_code(self, obj):
        return obj.complaint.complaint_id if obj.complaint else None


class AdminUserListSerializer(UserSummarySerializer):
    submitted_count = serializers.IntegerField(read_only=True, default=0)
    assigned_count = serializers.IntegerField(read_only=True, default=0)
    resolved_count = serializers.IntegerField(read_only=True, default=0)

    class Meta(UserSummarySerializer.Meta):
        fields = UserSummarySerializer.Meta.fields + (
            "submitted_count",
            "assigned_count",
            "resolved_count",
        )
