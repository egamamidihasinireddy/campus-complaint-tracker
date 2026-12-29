"""Optional SMTP email notification service."""
import logging

from django.conf import settings
from django.core.mail import send_mail

logger = logging.getLogger(__name__)


def send_complaint_email(recipient_email: str, subject: str, body: str) -> bool:
    """Send email only when EMAIL_ENABLED=True and SMTP credentials are configured."""
    if not getattr(settings, "EMAIL_ENABLED", False):
        return False
    if not recipient_email:
        return False
    if not getattr(settings, "EMAIL_HOST_USER", ""):
        return False

    try:
        send_mail(
            subject=subject,
            message=body,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[recipient_email],
            fail_silently=False,
        )
        return True
    except Exception as exc:
        logger.warning("Failed to send email to %s: %s", recipient_email, exc)
        return False
