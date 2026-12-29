from django.contrib import admin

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
)


@admin.register(Role)
class RoleAdmin(admin.ModelAdmin):
    list_display = ("name", "display_name", "created_at")


@admin.register(User)
class UserAdmin(admin.ModelAdmin):
    list_display = ("email", "full_name", "role", "roll_number", "department", "is_approved", "is_active")
    list_filter = ("role", "is_approved", "is_active", "department")
    search_fields = ("email", "full_name", "roll_number", "employee_id")


@admin.register(Location)
class LocationAdmin(admin.ModelAdmin):
    list_display = ("location_code", "name", "building", "floor", "is_active")
    list_filter = ("is_active", "building")
    search_fields = ("location_code", "name", "building")


@admin.register(QRCode)
class QRCodeAdmin(admin.ModelAdmin):
    list_display = ("location", "target_url", "scan_count", "is_active", "updated_at")
    list_filter = ("is_active",)


@admin.register(ComplaintCategory)
class ComplaintCategoryAdmin(admin.ModelAdmin):
    list_display = ("name", "default_priority", "default_sla_hours", "is_active")


@admin.register(EscalationRule)
class EscalationRuleAdmin(admin.ModelAdmin):
    list_display = ("priority", "target_hours", "escalate_after_hours", "auto_escalate")


@admin.register(Complaint)
class ComplaintAdmin(admin.ModelAdmin):
    list_display = (
        "complaint_id",
        "title",
        "student",
        "location",
        "category",
        "priority",
        "status",
        "assigned_staff",
        "created_at",
    )
    list_filter = ("status", "priority", "category", "is_safety_hazard", "is_escalated")
    search_fields = ("complaint_id", "title", "description", "student__full_name", "student__roll_number")


@admin.register(StaffAssignment)
class StaffAssignmentAdmin(admin.ModelAdmin):
    list_display = ("complaint", "staff", "status", "is_active", "assigned_at")
    list_filter = ("status", "is_active")


@admin.register(ComplaintStatusHistory)
class ComplaintStatusHistoryAdmin(admin.ModelAdmin):
    list_display = ("complaint", "action_type", "from_status", "to_status", "changed_by", "created_at")
    list_filter = ("action_type",)


@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display = ("recipient", "title", "notification_type", "is_read", "created_at")
    list_filter = ("notification_type", "is_read")


@admin.register(Feedback)
class FeedbackAdmin(admin.ModelAdmin):
    list_display = ("complaint", "student", "rating", "confirmed_resolved", "created_at")
    list_filter = ("rating", "confirmed_resolved")
