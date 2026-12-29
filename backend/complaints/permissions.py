from rest_framework.permissions import BasePermission


class IsAdminRole(BasePermission):
    """Allows access only to authenticated Admin users."""

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.is_active
            and request.user.is_admin_role
        )


class IsStaffRole(BasePermission):
    """Allows access only to authenticated Maintenance Staff users."""

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.is_active
            and request.user.is_staff_role
        )


class IsAdminOrStaffRole(BasePermission):
    """Allows access to Admin or Maintenance Staff users."""

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.is_active
            and (request.user.is_admin_role or request.user.is_staff_role)
        )


class IsStudentRole(BasePermission):
    """Allows access only to authenticated Student users."""

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.is_active
            and request.user.is_student_role
        )


class IsComplaintParticipant(BasePermission):
    """
    Object-level permission:
    - Admin can access all complaints.
    - Student can access only their own complaints.
    - Staff can access only complaints assigned to them.
    """

    def has_object_permission(self, request, view, obj):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        if user.is_admin_role:
            return True
        if user.is_student_role:
            return obj.student_id == user.id
        if user.is_staff_role:
            return obj.assigned_staff_id == user.id
        return False
