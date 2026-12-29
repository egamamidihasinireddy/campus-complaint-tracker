from datetime import timedelta

from django.core.management.base import BaseCommand
from django.utils import timezone

from complaints.models import Complaint, ComplaintStatusHistory, EscalationRule
from complaints.services.notification_service import notify_status_changed


class Command(BaseCommand):
    help = "Check unresolved complaints against escalation rules and escalate overdue ones."

    def handle(self, *args, **options):
        now = timezone.now()
        rules = {r.priority: r for r in EscalationRule.objects.filter(auto_escalate=True)}
        escalated_count = 0

        open_complaints = Complaint.objects.exclude(
            status__in=[
                Complaint.STATUS_RESOLVED,
                Complaint.STATUS_CLOSED,
                Complaint.STATUS_ESCALATED,
            ]
        )

        for complaint in open_complaints:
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
                    remarks=(
                        f"Auto-escalated after exceeding {rule.escalate_after_hours}h "
                        f"threshold for {complaint.get_priority_display()} priority."
                    ),
                    metadata={"auto": True, "threshold_hours": rule.escalate_after_hours},
                )
                notify_status_changed(complaint, old_status, Complaint.STATUS_ESCALATED)
                escalated_count += 1

        self.stdout.write(self.style.SUCCESS(f"Escalated {escalated_count} overdue complaint(s)."))
