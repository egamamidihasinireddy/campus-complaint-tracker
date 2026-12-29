import os
import uuid
from datetime import timedelta

from django.conf import settings
from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.core.exceptions import ValidationError
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models, transaction
from django.utils import timezone


def validate_image_file(file_obj):
    if not file_obj:
        return
    ext = os.path.splitext(file_obj.name)[1].lower()
    allowed = getattr(
        settings,
        "ALLOWED_IMAGE_EXTENSIONS",
        {".jpg", ".jpeg", ".png", ".webp", ".gif"},
    )
    if ext not in allowed:
        raise ValidationError(
            f"Unsupported image format '{ext}'. Allowed formats: {', '.join(sorted(allowed))}."
        )
    max_mb = getattr(settings, "MAX_UPLOAD_SIZE_MB", 5)
    if file_obj.size > max_mb * 1024 * 1024:
        raise ValidationError(f"Image size must not exceed {max_mb} MB.")


class Role(models.Model):
    STUDENT = "student"
    ADMIN = "admin"
    STAFF = "staff"

    ROLE_CHOICES = [
        (STUDENT, "Student"),
        (ADMIN, "Admin"),
        (STAFF, "Maintenance Staff"),
    ]

    name = models.CharField(max_length=20, choices=ROLE_CHOICES, unique=True)
    display_name = models.CharField(max_length=50)
    description = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "roles"
        ordering = ["name"]

    def __str__(self):
        return self.display_name


class UserManager(BaseUserManager):
    def create_user(self, email, full_name, password=None, role=None, **extra_fields):
        if not email:
            raise ValueError("Email address is required.")
        email = self.normalize_email(email).lower()
        if role is None:
            role, _ = Role.objects.get_or_create(
                name=Role.STUDENT,
                defaults={"display_name": "Student", "description": "Campus student"},
            )
        user = self.model(email=email, full_name=full_name, role=role, **extra_fields)
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save(using=self._db)
        return user

    def create_superuser(self, email, full_name="Campus Administrator", password=None, **extra_fields):
        role, _ = Role.objects.get_or_create(
            name=Role.ADMIN,
            defaults={"display_name": "Admin", "description": "System Administrator"},
        )
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        extra_fields.setdefault("is_approved", True)
        extra_fields.setdefault("is_active", True)
        return self.create_user(email, full_name, password, role=role, **extra_fields)


class User(AbstractBaseUser, PermissionsMixin):
    email = models.EmailField(unique=True, db_index=True)
    full_name = models.CharField(max_length=150)
    role = models.ForeignKey(
        Role, on_delete=models.PROTECT, related_name="users", null=True, blank=True
    )
    roll_number = models.CharField(
        max_length=40, unique=True, null=True, blank=True, db_index=True
    )
    employee_id = models.CharField(
        max_length=40, unique=True, null=True, blank=True, db_index=True
    )
    department = models.CharField(max_length=100, blank=True)
    year = models.CharField(max_length=20, blank=True)
    phone = models.CharField(max_length=20, blank=True)
    specialization = models.CharField(
        max_length=100, blank=True, help_text="Staff specialty (e.g., Electrical, Plumbing)"
    )

    is_approved = models.BooleanField(default=True)
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    objects = UserManager()

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["full_name"]

    class Meta:
        db_table = "users"
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.full_name} ({self.email})"

    @property
    def role_name(self):
        return self.role.name if self.role else ""

    @property
    def is_admin_role(self):
        return self.is_superuser or self.role_name == Role.ADMIN

    @property
    def is_staff_role(self):
        return self.role_name == Role.STAFF

    @property
    def is_student_role(self):
        return self.role_name == Role.STUDENT


class Location(models.Model):
    location_code = models.CharField(max_length=32, unique=True, db_index=True)
    name = models.CharField(max_length=120, unique=True)
    building = models.CharField(max_length=120, blank=True)
    floor = models.CharField(max_length=50, blank=True)
    zone = models.CharField(max_length=80, blank=True)
    description = models.TextField(blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "locations"
        ordering = ["name"]

    def __str__(self):
        return f"{self.name} ({self.location_code})"


class QRCode(models.Model):
    location = models.OneToOneField(
        Location, on_delete=models.CASCADE, related_name="qr_code"
    )
    qr_token = models.UUIDField(default=uuid.uuid4, unique=True, editable=False)
    target_url = models.URLField(max_length=500)
    image = models.ImageField(
        upload_to="qr_codes/", blank=True, null=True, validators=[validate_image_file]
    )
    scan_count = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)
    created_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_qr_codes",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "qr_codes"
        ordering = ["-updated_at"]

    def __str__(self):
        return f"QR for {self.location.name}"


class ComplaintCategory(models.Model):
    PRIORITY_LOW = "low"
    PRIORITY_MEDIUM = "medium"
    PRIORITY_HIGH = "high"
    PRIORITY_CRITICAL = "critical"

    PRIORITY_CHOICES = [
        (PRIORITY_LOW, "Low"),
        (PRIORITY_MEDIUM, "Medium"),
        (PRIORITY_HIGH, "High"),
        (PRIORITY_CRITICAL, "Critical"),
    ]

    name = models.CharField(max_length=100, unique=True)
    slug = models.SlugField(max_length=100, unique=True)
    description = models.TextField(blank=True)
    default_priority = models.CharField(
        max_length=20, choices=PRIORITY_CHOICES, default=PRIORITY_MEDIUM
    )
    default_sla_hours = models.PositiveIntegerField(default=48)
    icon = models.CharField(max_length=50, default="wrench")
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "complaint_categories"
        verbose_name_plural = "Complaint Categories"
        ordering = ["name"]

    def __str__(self):
        return self.name


class EscalationRule(models.Model):
    priority = models.CharField(
        max_length=20,
        choices=ComplaintCategory.PRIORITY_CHOICES,
        unique=True,
    )
    target_hours = models.PositiveIntegerField(
        help_text="Target resolution time in hours"
    )
    escalate_after_hours = models.PositiveIntegerField(
        help_text="Automatically escalate if unresolved after this many hours"
    )
    auto_escalate = models.BooleanField(default=True)
    description = models.CharField(max_length=255, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "escalation_rules"
        ordering = ["target_hours"]

    def __str__(self):
        return f"{self.get_priority_display()} — Target {self.target_hours}h / Escalate {self.escalate_after_hours}h"


class Complaint(models.Model):
    PRIORITY_LOW = "low"
    PRIORITY_MEDIUM = "medium"
    PRIORITY_HIGH = "high"
    PRIORITY_CRITICAL = "critical"

    PRIORITY_CHOICES = [
        (PRIORITY_LOW, "Low"),
        (PRIORITY_MEDIUM, "Medium"),
        (PRIORITY_HIGH, "High"),
        (PRIORITY_CRITICAL, "Critical"),
    ]

    STATUS_SUBMITTED = "submitted"
    STATUS_PENDING = "pending"
    STATUS_ASSIGNED = "assigned"
    STATUS_IN_PROGRESS = "in_progress"
    STATUS_RESOLVED = "resolved"
    STATUS_CLOSED = "closed"
    STATUS_REOPENED = "reopened"
    STATUS_ESCALATED = "escalated"

    STATUS_CHOICES = [
        (STATUS_SUBMITTED, "Submitted"),
        (STATUS_PENDING, "Pending"),
        (STATUS_ASSIGNED, "Assigned"),
        (STATUS_IN_PROGRESS, "In Progress"),
        (STATUS_RESOLVED, "Resolved"),
        (STATUS_CLOSED, "Closed"),
        (STATUS_REOPENED, "Reopened"),
        (STATUS_ESCALATED, "Escalated"),
    ]

    TERMINAL_STATUSES = {STATUS_RESOLVED, STATUS_CLOSED}

    DEFAULT_SLA_HOURS = {
        PRIORITY_CRITICAL: 4,
        PRIORITY_HIGH: 12,
        PRIORITY_MEDIUM: 48,
        PRIORITY_LOW: 96,
    }

    complaint_id = models.CharField(
        max_length=20, unique=True, editable=False, db_index=True
    )
    student = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name="submitted_complaints"
    )
    location = models.ForeignKey(
        Location, on_delete=models.PROTECT, related_name="complaints"
    )
    category = models.ForeignKey(
        ComplaintCategory, on_delete=models.PROTECT, related_name="complaints"
    )
    title = models.CharField(max_length=200)
    description = models.TextField()
    priority = models.CharField(
        max_length=20, choices=PRIORITY_CHOICES, default=PRIORITY_MEDIUM, db_index=True
    )
    suggested_priority = models.CharField(
        max_length=20, choices=PRIORITY_CHOICES, default=PRIORITY_MEDIUM
    )
    priority_override_reason = models.TextField(blank=True)
    is_safety_hazard = models.BooleanField(default=False)
    status = models.CharField(
        max_length=20, choices=STATUS_CHOICES, default=STATUS_PENDING, db_index=True
    )
    submitted_via_qr = models.BooleanField(default=False)

    image = models.ImageField(
        upload_to="complaints/", blank=True, null=True, validators=[validate_image_file]
    )
    resolution_proof = models.ImageField(
        upload_to="resolution_proofs/",
        blank=True,
        null=True,
        validators=[validate_image_file],
    )
    resolution_remarks = models.TextField(blank=True)
    admin_remarks = models.TextField(blank=True)

    assigned_staff = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="assigned_complaints",
    )

    target_resolution_at = models.DateTimeField(null=True, blank=True)
    is_escalated = models.BooleanField(default=False)
    escalated_at = models.DateTimeField(null=True, blank=True)
    resolved_at = models.DateTimeField(null=True, blank=True)
    closed_at = models.DateTimeField(null=True, blank=True)
    reopened_count = models.PositiveIntegerField(default=0)

    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "complaints"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["status", "priority"]),
            models.Index(fields=["location", "category"]),
            models.Index(fields=["assigned_staff", "status"]),
        ]

    def __str__(self):
        return f"{self.complaint_id} - {self.title}"

    @classmethod
    def generate_next_id(cls):
        with transaction.atomic():
            last = (
                cls.objects.select_for_update()
                .order_by("-id")
                .values_list("complaint_id", flat=True)
                .first()
            )
            next_num = 1
            if last and last.startswith("CMP-"):
                try:
                    next_num = int(last.split("-")[1]) + 1
                except (ValueError, IndexError):
                    next_num = cls.objects.count() + 1
            else:
                next_num = cls.objects.count() + 1
            candidate = f"CMP-{next_num:04d}"
            while cls.objects.filter(complaint_id=candidate).exists():
                next_num += 1
                candidate = f"CMP-{next_num:04d}"
            return candidate

    def compute_target_resolution(self, base_time=None):
        base = base_time or self.created_at or timezone.now()
        rule = EscalationRule.objects.filter(priority=self.priority).first()
        hours = rule.target_hours if rule else self.DEFAULT_SLA_HOURS.get(self.priority, 48)
        return base + timedelta(hours=hours)

    @property
    def is_overdue(self):
        if self.status in self.TERMINAL_STATUSES:
            return False
        if not self.target_resolution_at:
            return False
        return timezone.now() > self.target_resolution_at

    @property
    def resolution_hours(self):
        if self.resolved_at and self.created_at:
            return round((self.resolved_at - self.created_at).total_seconds() / 3600, 2)
        return None

    def save(self, *args, **kwargs):
        if not self.complaint_id:
            self.complaint_id = self.generate_next_id()
        if not self.target_resolution_at:
            self.target_resolution_at = self.compute_target_resolution()
        super().save(*args, **kwargs)


class StaffAssignment(models.Model):
    STATUS_ASSIGNED = "assigned"
    STATUS_ACCEPTED = "accepted"
    STATUS_IN_PROGRESS = "in_progress"
    STATUS_COMPLETED = "completed"
    STATUS_REASSIGNED = "reassigned"

    STATUS_CHOICES = [
        (STATUS_ASSIGNED, "Assigned"),
        (STATUS_ACCEPTED, "Accepted"),
        (STATUS_IN_PROGRESS, "In Progress"),
        (STATUS_COMPLETED, "Completed"),
        (STATUS_REASSIGNED, "Reassigned"),
    ]

    complaint = models.ForeignKey(
        Complaint, on_delete=models.CASCADE, related_name="assignments"
    )
    staff = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name="staff_assignments"
    )
    assigned_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="delegated_assignments",
    )
    notes = models.TextField(blank=True)
    status = models.CharField(
        max_length=20, choices=STATUS_CHOICES, default=STATUS_ASSIGNED
    )
    is_active = models.BooleanField(default=True)
    assigned_at = models.DateTimeField(auto_now_add=True)
    accepted_at = models.DateTimeField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "staff_assignments"
        ordering = ["-assigned_at"]

    def __str__(self):
        return f"{self.complaint.complaint_id} → {self.staff.full_name}"


class ComplaintStatusHistory(models.Model):
    complaint = models.ForeignKey(
        Complaint, on_delete=models.CASCADE, related_name="history"
    )
    from_status = models.CharField(max_length=20, blank=True)
    to_status = models.CharField(max_length=20, blank=True)
    action_type = models.CharField(max_length=40, default="status_change")
    changed_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="complaint_actions",
    )
    remarks = models.TextField(blank=True)
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "complaint_status_history"
        ordering = ["created_at"]
        verbose_name_plural = "Complaint Status History"

    def __str__(self):
        return f"{self.complaint.complaint_id}: {self.action_type} ({self.from_status} → {self.to_status})"


class Notification(models.Model):
    TYPE_SUBMITTED = "submitted"
    TYPE_ASSIGNED = "assigned"
    TYPE_STATUS_CHANGE = "status_change"
    TYPE_ESCALATED = "escalated"
    TYPE_RESOLVED = "resolved"
    TYPE_REOPENED = "reopened"
    TYPE_FEEDBACK = "feedback"
    TYPE_SYSTEM = "system"

    TYPE_CHOICES = [
        (TYPE_SUBMITTED, "Submitted"),
        (TYPE_ASSIGNED, "Assigned"),
        (TYPE_STATUS_CHANGE, "Status Change"),
        (TYPE_ESCALATED, "Escalated"),
        (TYPE_RESOLVED, "Resolved"),
        (TYPE_REOPENED, "Reopened"),
        (TYPE_FEEDBACK, "Feedback"),
        (TYPE_SYSTEM, "System"),
    ]

    recipient = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name="notifications"
    )
    complaint = models.ForeignKey(
        Complaint,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="notifications",
    )
    title = models.CharField(max_length=160)
    message = models.TextField()
    notification_type = models.CharField(
        max_length=30, choices=TYPE_CHOICES, default=TYPE_SYSTEM
    )
    is_read = models.BooleanField(default=False, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "notifications"
        ordering = ["-created_at"]

    def __str__(self):
        return f"To {self.recipient.email}: {self.title}"


class Feedback(models.Model):
    complaint = models.OneToOneField(
        Complaint, on_delete=models.CASCADE, related_name="feedback"
    )
    student = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name="feedback_entries"
    )
    rating = models.PositiveSmallIntegerField(
        validators=[MinValueValidator(1), MaxValueValidator(5)]
    )
    comment = models.TextField(blank=True)
    confirmed_resolved = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "feedback"
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.complaint.complaint_id} — {self.rating}/5"
