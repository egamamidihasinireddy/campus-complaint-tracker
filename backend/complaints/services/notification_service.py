"""In-app notification helper that also triggers optional email notifications."""
from complaints.models import Complaint, Notification, Role, User
from complaints.services.email_service import send_complaint_email


def notify_user(
    recipient: User,
    title: str,
    message: str,
    notification_type: str = Notification.TYPE_SYSTEM,
    complaint: Complaint | None = None,
    send_email: bool = False,
):
    if not recipient or not recipient.is_active:
        return None
    notif = Notification.objects.create(
        recipient=recipient,
        complaint=complaint,
        title=title,
        message=message,
        notification_type=notification_type,
    )
    if send_email:
        send_complaint_email(recipient.email, f"[Campus Tracker] {title}", message)
    return notif


def notify_admins(
    title: str,
    message: str,
    notification_type: str = Notification.TYPE_SYSTEM,
    complaint: Complaint | None = None,
    exclude_user_id: int | None = None,
    send_email: bool = False,
):
    admins = User.objects.filter(role__name=Role.ADMIN, is_active=True)
    if exclude_user_id:
        admins = admins.exclude(id=exclude_user_id)
    created = []
    for admin_user in admins:
        n = notify_user(
            admin_user,
            title=title,
            message=message,
            notification_type=notification_type,
            complaint=complaint,
            send_email=send_email,
        )
        if n:
            created.append(n)
    return created


def notify_complaint_submitted(complaint: Complaint):
    notify_user(
        complaint.student,
        title=f"Complaint {complaint.complaint_id} Submitted",
        message=(
            f"Your complaint '{complaint.title}' at {complaint.location.name} has been "
            f"registered with priority {complaint.get_priority_display()}."
        ),
        notification_type=Notification.TYPE_SUBMITTED,
        complaint=complaint,
        send_email=True,
    )
    notify_admins(
        title=f"New {complaint.get_priority_display()} Complaint: {complaint.complaint_id}",
        message=(
            f"{complaint.student.full_name} reported '{complaint.title}' at "
            f"{complaint.location.name} ({complaint.category.name})."
        ),
        notification_type=Notification.TYPE_SUBMITTED,
        complaint=complaint,
        send_email=complaint.priority == Complaint.PRIORITY_CRITICAL,
    )


def notify_complaint_assigned(complaint: Complaint, staff_user: User):
    notify_user(
        staff_user,
        title=f"New Assignment: {complaint.complaint_id}",
        message=(
            f"You have been assigned '{complaint.title}' at {complaint.location.name} "
            f"(Priority: {complaint.get_priority_display()})."
        ),
        notification_type=Notification.TYPE_ASSIGNED,
        complaint=complaint,
        send_email=True,
    )
    notify_user(
        complaint.student,
        title=f"Staff Assigned to {complaint.complaint_id}",
        message=(
            f"{staff_user.full_name} has been assigned to resolve your complaint "
            f"'{complaint.title}'."
        ),
        notification_type=Notification.TYPE_ASSIGNED,
        complaint=complaint,
    )


def notify_status_changed(complaint: Complaint, old_status: str, new_status: str, actor: User | None = None):
    status_label = dict(Complaint.STATUS_CHOICES).get(new_status, new_status)
    notif_type = Notification.TYPE_STATUS_CHANGE
    if new_status == Complaint.STATUS_RESOLVED:
        notif_type = Notification.TYPE_RESOLVED
    elif new_status == Complaint.STATUS_ESCALATED:
        notif_type = Notification.TYPE_ESCALATED
    elif new_status == Complaint.STATUS_REOPENED:
        notif_type = Notification.TYPE_REOPENED

    title = f"{complaint.complaint_id} Status: {status_label}"
    msg = (
        f"Complaint '{complaint.title}' at {complaint.location.name} moved to "
        f"{status_label}."
    )
    if complaint.resolution_remarks and new_status == Complaint.STATUS_RESOLVED:
        msg += f" Remarks: {complaint.resolution_remarks}"

    if not actor or actor.id != complaint.student_id:
        notify_user(
            complaint.student,
            title=title,
            message=msg,
            notification_type=notif_type,
            complaint=complaint,
            send_email=new_status in (Complaint.STATUS_RESOLVED, Complaint.STATUS_ESCALATED),
        )

    if new_status == Complaint.STATUS_RESOLVED:
        notify_admins(
            title=f"Resolved: {complaint.complaint_id}",
            message=msg,
            notification_type=Notification.TYPE_RESOLVED,
            complaint=complaint,
            exclude_user_id=actor.id if actor else None,
        )
    elif new_status == Complaint.STATUS_ESCALATED:
        notify_admins(
            title=f"ESCALATED: {complaint.complaint_id}",
            message=msg,
            notification_type=Notification.TYPE_ESCALATED,
            complaint=complaint,
            exclude_user_id=actor.id if actor else None,
            send_email=True,
        )
        if complaint.assigned_staff and (not actor or actor.id != complaint.assigned_staff_id):
            notify_user(
                complaint.assigned_staff,
                title=f"ESCALATED: {complaint.complaint_id}",
                message=msg,
                notification_type=Notification.TYPE_ESCALATED,
                complaint=complaint,
                send_email=True,
            )


def notify_complaint_reopened(complaint: Complaint, reason: str = ""):
    title = f"Reopened: {complaint.complaint_id}"
    msg = f"Student reopened '{complaint.title}' at {complaint.location.name}."
    if reason:
        msg += f" Reason: {reason}"
    notify_admins(
        title=title,
        message=msg,
        notification_type=Notification.TYPE_REOPENED,
        complaint=complaint,
        send_email=True,
    )
    if complaint.assigned_staff:
        notify_user(
            complaint.assigned_staff,
            title=title,
            message=msg,
            notification_type=Notification.TYPE_REOPENED,
            complaint=complaint,
            send_email=True,
        )


def notify_feedback_submitted(complaint: Complaint, rating: int):
    title = f"Feedback ({rating}/5) for {complaint.complaint_id}"
    msg = f"{complaint.student.full_name} rated resolution of '{complaint.title}' {rating}/5 stars."
    notify_admins(
        title=title,
        message=msg,
        notification_type=Notification.TYPE_FEEDBACK,
        complaint=complaint,
    )
    if complaint.assigned_staff:
        notify_user(
            complaint.assigned_staff,
            title=title,
            message=msg,
            notification_type=Notification.TYPE_FEEDBACK,
            complaint=complaint,
        )
