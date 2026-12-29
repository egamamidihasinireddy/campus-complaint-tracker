"""Seed realistic demo data for Campus Complaint Tracker with QR."""
import random
from datetime import timedelta

from django.core.management.base import BaseCommand
from django.utils import timezone
from django.utils.text import slugify

from complaints.models import (
    Complaint,
    ComplaintCategory,
    ComplaintStatusHistory,
    EscalationRule,
    Feedback,
    Location,
    Notification,
    Role,
    StaffAssignment,
    User,
)
from complaints.services.qr_service import generate_qr_for_location
from complaints.services.smart_priority import recommend_priority

CATEGORIES = [
    ("Electrical", "high", 24, "zap", "Lighting, fans, sockets, wiring, power outages, and panels."),
    ("Plumbing", "high", 24, "droplets", "Pipes, taps, washbasins, drainage, and flush systems."),
    ("Furniture", "medium", 72, "armchair", "Desks, benches, chairs, cupboards, and whiteboard fixtures."),
    ("Cleanliness and Sanitation", "medium", 36, "sparkles", "Housekeeping, waste bins, restrooms, and hygiene issues."),
    ("IT and Wi-Fi", "medium", 48, "wifi", "Campus Wi-Fi, projectors, lab computers, and network ports."),
    ("Safety and Security", "high", 8, "shield-alert", "Fire hazards, CCTV, lighting in dark areas, and emergency locks."),
    ("Infrastructure", "high", 48, "building-2", "Doors, windows, roofs, stairs, ramps, and structural repairs."),
    ("Water Supply", "high", 24, "glass-water", "Water coolers, drinking water availability, and tank pressure."),
    ("Transportation", "medium", 36, "bus", "College buses, shuttle timings, parking gates, and signage."),
    ("Others", "low", 72, "circle-help", "General campus suggestions and miscellaneous issues."),
]

LOCATIONS = [
    ("LOC-BH01", "Boys Hostel", "Hostel Block A", "Ground - 3rd Floor", "Residential", "Main residential wing for male students."),
    ("LOC-GH01", "Girls Hostel", "Hostel Block B", "Ground - 3rd Floor", "Residential", "Main residential wing for female students."),
    ("LOC-A101", "Classroom A101", "Academic Block A", "1st Floor", "Academic", "Lecture hall with 80 seating capacity and smart board."),
    ("LOC-B205", "Classroom B205", "Academic Block B", "2nd Floor", "Academic", "Tutorial and seminar classroom with projector."),
    ("LOC-CL01", "Computer Lab", "Tech Center", "2nd Floor", "Labs", "60-system programming and networking laboratory."),
    ("LOC-LIB1", "Library", "Central Knowledge Center", "1st Floor", "Academic", "Main reading hall, digital library, and book stacks."),
    ("LOC-WR01", "Washrooms", "Academic Block A", "Ground Floor", "Sanitation", "Shared student restrooms near main atrium."),
    ("LOC-BUS1", "College Bus", "Transport Fleet", "Route 1-6", "Transport", "Daily campus shuttle and commuter buses."),
    ("LOC-CNT1", "Canteen", "Student Center", "Ground Floor", "Dining", "Main cafeteria, kitchen, and seating court."),
    ("LOC-AUD1", "Auditorium", "Cultural Block", "Ground Floor", "Events", "500-seat auditorium for seminars and college fests."),
    ("LOC-PRK1", "Parking Area", "West Gate", "Ground Level", "Outdoor", "Student two-wheeler and faculty car parking lot."),
    ("LOC-ELB1", "Electronics Lab", "Engineering Wing", "3rd Floor", "Labs", "Embedded systems and circuit prototyping lab."),
    ("LOC-GYM1", "Sports Complex & Gym", "Recreation Zone", "Ground Floor", "Outdoor", "Indoor gymnasium and outdoor court facilities."),
    ("LOC-SEM1", "Seminar Hall", "Admin Block", "2nd Floor", "Academic", "Air-conditioned conference and placement hall."),
    ("LOC-MED1", "Campus Health Center", "South Wing", "Ground Floor", "Essential", "First-aid clinic and student wellness room."),
]

STAFF_DATA = [
    ("staff1@campus.edu", "Rajesh Kumar", "EMP-101", "Maintenance", "Electrical", "9876543201"),
    ("staff2@campus.edu", "Suresh Patel", "EMP-102", "Maintenance", "Plumbing & Water", "9876543202"),
    ("staff3@campus.edu", "Anita Sharma", "EMP-103", "IT Services", "IT and Wi-Fi", "9876543203"),
    ("staff4@campus.edu", "Vikram Singh", "EMP-104", "Housekeeping", "Sanitation & Furniture", "9876543204"),
    ("staff5@campus.edu", "Meena Nair", "EMP-105", "Campus Security", "Safety & Infrastructure", "9876543205"),
]

STUDENT_NAMES = [
    ("Aarav Mehta", "CSE", "3rd Year"),
    ("Priya Verma", "ECE", "2nd Year"),
    ("Rohan Deshmukh", "ME", "4th Year"),
    ("Sneha Iyer", "IT", "1st Year"),
    ("Karan Joshi", "CSE", "2nd Year"),
    ("Ananya Reddy", "CE", "3rd Year"),
    ("Siddharth Rao", "EEE", "4th Year"),
    ("Ishita Kapoor", "CSE", "1st Year"),
    ("Aditya Nair", "IT", "3rd Year"),
    ("Neha Gupta", "ECE", "2nd Year"),
    ("Manish Kulkarni", "ME", "3rd Year"),
    ("Pooja Chatterjee", "CSE", "4th Year"),
    ("Rahul Tiwari", "CE", "1st Year"),
    ("Divya Menon", "IT", "2nd Year"),
    ("Harshvardhan Jain", "EEE", "3rd Year"),
    ("Kritika Saxena", "ECE", "4th Year"),
    ("Nikhil Bhat", "CSE", "2nd Year"),
    ("Tanvi Kulkarni", "IT", "1st Year"),
    ("Varun Malhotra", "ME", "3rd Year"),
    ("Riya Banerjee", "CE", "4th Year"),
]

COMPLAINT_TEMPLATES = {
    "Electrical": [
        ("Exposed electrical wires near corridor switchboard", "Live exposed wires are hanging from the junction box near the staircase. Urgent attention needed before someone receives an electric shock.", "critical"),
        ("Ceiling fans not working in back rows", "Three ceiling fans in the rear seating area stopped spinning since morning lecture.", "medium"),
        ("Tube light flickering continuously", "The overhead tube light keeps flickering and makes a buzzing sound during classes.", "low"),
        ("Complete power outage in wing", "No electricity in this wing after a breaker tripped repeatedly during afternoon lab.", "high"),
        ("Damaged power socket sparking", "Wall outlet emits small sparks when laptop charger is plugged in.", "critical"),
    ],
    "Plumbing": [
        ("Major water leakage from ceiling pipe", "Overhead pipe burst slightly causing continuous water dripping onto the walkway.", "high"),
        ("Washbasin tap dripping constantly", "The right-hand tap does not close tightly and wastes water all day.", "medium"),
        ("Toilet flush tank broken", "Flush button is jammed and water keeps leaking into the drain.", "medium"),
        ("Clogged floor drain causing overflow", "Water is backing up around the washroom drain and creating slippery floors.", "high"),
    ],
    "Furniture": [
        ("Broken student benches in front row", "Two wooden desks have detached steel legs and wobble heavily.", "medium"),
        ("Loose hinge on cupboard door", "Storage cabinet door leans sideways and needs tightening.", "low"),
        ("Damaged revolving chairs at workstations", "Hydraulic height adjustment is broken on four chairs.", "medium"),
        ("Whiteboard bracket detached slightly", "Corner mounting bracket is loose; minor alignment correction required.", "low"),
    ],
    "Cleanliness and Sanitation": [
        ("Overflowing garbage bins outside entrance", "Dustbins have not been emptied since yesterday evening and emit bad smell.", "medium"),
        ("Washrooms require urgent deep cleaning", "Floor and mirrors are unclean and soap dispensers are completely empty.", "medium"),
        ("Stagnant water behind dining area", "Unclean puddle collecting near waste outlet attracting mosquitoes.", "high"),
        ("Dusty window blinds and notice board", "Minor dust accumulation on notice board glass and corners.", "low"),
    ],
    "IT and Wi-Fi": [
        ("Campus Wi-Fi signal dropping repeatedly", "Students disconnect every 5 minutes from the EduNet access point in this zone.", "medium"),
        ("Projector HDMI port not responding", "Ceiling projector shows 'No Signal' with multiple laptops during presentation.", "medium"),
        ("Three lab computers stuck on boot screen", "Systems PC-14, PC-18, and PC-22 fail to load Windows.", "medium"),
        ("Network switch offline disrupting lab", "Ethernet connectivity completely down across entire row.", "high"),
    ],
    "Safety and Security": [
        ("Gas leakage smell near pantry stove", "Strong LPG gas leakage odor detected near the service counter immediately.", "critical"),
        ("Broken door lock compromising safety", "Main entrance latch does not lock properly at night.", "high"),
        ("CCTV camera offline at gate", "Security feed appears blank on monitor for the west entry pathway.", "high"),
        ("Dark corridor due to fused streetlights", "Pathway lights are completely off after 6:30 PM making walking unsafe.", "high"),
        ("Fire extinguisher pressure gauge in red", "Emergency corridor extinguisher needs immediate inspection and recharge.", "critical"),
    ],
    "Infrastructure": [
        ("Broken window glass pane", "Cracked and shattered glass near corridor corner needs safe replacement.", "high"),
        ("Peeling wall paint near doorway", "Minor cosmetic peeling paint flakes near entrance doorframe.", "low"),
        ("Jammed main door frame", "Entrance door rubs harshly against the floor and requires hinge alignment.", "high"),
        ("Seepage stain on ceiling corner", "Small damp stain visible after last night's rain.", "low"),
    ],
    "Water Supply": [
        ("Drinking water cooler not cooling", "RO water dispenser outputs lukewarm water during peak afternoon break.", "medium"),
        ("No water supply in overhead tank", "All taps on the top floor have run completely dry since 8 AM.", "high"),
        ("Water purifier filter change indicator red", "Taste of drinking water has changed; filter cartridge replacement due.", "medium"),
    ],
    "Transportation": [
        ("College bus Route 3 delayed daily", "Morning pickup bus consistently arrives 20 minutes late causing missed lectures.", "medium"),
        ("Parking area exit barrier malfunctioning", "Boom barrier arm fails to lift smoothly during evening rush.", "high"),
        ("Faded parking lane markings", "Cosmetic repainting needed for two-wheeler bay lines.", "low"),
    ],
    "Others": [
        ("Missing directional signage board", "New students struggle to locate the entrance; updated sign would help.", "low"),
        ("Squeaky entrance gate hinges", "Gate produces loud noise whenever opened; needs lubrication.", "low"),
        ("Request for extra dustbin near seating", "High footfall during breaks leaves insufficient waste disposal capacity.", "low"),
    ],
}

FEEDBACK_COMMENTS = [
    "Resolved very quickly and neatly. Thank you!",
    "Staff arrived on time and fixed the issue properly.",
    "Good response, though initial assignment took a bit of time.",
    "Completely satisfied with the repair quality.",
    "Problem fixed, appreciated the status updates.",
    "Could be a bit faster, but issue is now sorted.",
    "Excellent work by the maintenance team!",
]


class Command(BaseCommand):
    help = "Populate the database with realistic demo data for Campus Complaint Tracker."

    def handle(self, *args, **options):
        rng = random.Random(42)

        # 1. Roles
        role_objs = {}
        for name, display, desc in [
            (Role.ADMIN, "Admin", "Full administrative access and analytics"),
            (Role.STAFF, "Maintenance Staff", "Assigned maintenance & resolution access"),
            (Role.STUDENT, "Student", "Submit and track campus complaints"),
        ]:
            role_objs[name], _ = Role.objects.get_or_create(
                name=name, defaults={"display_name": display, "description": desc}
            )

        # 2. Escalation Rules
        for prio, target, esc_after, desc in [
            ("critical", 4, 4, "Immediate safety & emergency hazards"),
            ("high", 12, 18, "Major outages, water leaks, and locks"),
            ("medium", 48, 60, "Standard IT, furniture, and sanitation"),
            ("low", 96, 120, "Minor cosmetic & general issues"),
        ]:
            EscalationRule.objects.update_or_create(
                priority=prio,
                defaults={
                    "target_hours": target,
                    "escalate_after_hours": esc_after,
                    "auto_escalate": True,
                    "description": desc,
                },
            )

        # 3. Admin Account
        admin_user, created = User.objects.get_or_create(
            email="admin@campus.edu",
            defaults={
                "full_name": "Dr. Arvind Kulkarni",
                "role": role_objs[Role.ADMIN],
                "employee_id": "ADM-001",
                "department": "Campus Administration",
                "phone": "9800000100",
                "is_staff": True,
                "is_superuser": True,
                "is_approved": True,
                "is_active": True,
            },
        )
        if created:
            admin_user.set_password("Admin@123")
            admin_user.save()

        # 4. Maintenance Staff (5)
        staff_users = []
        for email, full_name, emp_id, dept, spec, phone in STAFF_DATA:
            u, c = User.objects.get_or_create(
                email=email,
                defaults={
                    "full_name": full_name,
                    "role": role_objs[Role.STAFF],
                    "employee_id": emp_id,
                    "department": dept,
                    "specialization": spec,
                    "phone": phone,
                    "is_approved": True,
                    "is_active": True,
                },
            )
            if c:
                u.set_password("Staff@123")
                u.save()
            staff_users.append(u)

        # 5. Students (20)
        students = []
        for idx, (full_name, dept, year) in enumerate(STUDENT_NAMES, start=1):
            email = f"student{idx}@campus.edu"
            roll = f"2024{dept}{idx:03d}"
            u, c = User.objects.get_or_create(
                email=email,
                defaults={
                    "full_name": full_name,
                    "role": role_objs[Role.STUDENT],
                    "roll_number": roll,
                    "department": dept,
                    "year": year,
                    "phone": f"981100{idx:04d}",
                    "is_approved": True,
                    "is_active": True,
                },
            )
            if c:
                u.set_password("Student@123")
                u.save()
            students.append(u)

        # 6. Categories (10)
        categories = {}
        for name, default_prio, sla, icon, desc in CATEGORIES:
            cat, _ = ComplaintCategory.objects.update_or_create(
                slug=slugify(name),
                defaults={
                    "name": name,
                    "default_priority": default_prio,
                    "default_sla_hours": sla,
                    "icon": icon,
                    "description": desc,
                    "is_active": True,
                },
            )
            categories[name] = cat

        # 7. Locations (15) + Real QR Codes
        locations = []
        for code, name, building, floor, zone, desc in LOCATIONS:
            loc, _ = Location.objects.update_or_create(
                location_code=code,
                defaults={
                    "name": name,
                    "building": building,
                    "floor": floor,
                    "zone": zone,
                    "description": desc,
                    "is_active": True,
                },
            )
            if not hasattr(loc, "qr_code") or not loc.qr_code.image:
                qr = generate_qr_for_location(loc, created_by=admin_user)
                qr.scan_count = rng.randint(12, 145)
                qr.save(update_fields=["scan_count"])
            locations.append(loc)

        # Skip complaint seeding if already populated
        existing_count = Complaint.objects.count()
        if existing_count >= 100:
            self.stdout.write(
                self.style.WARNING(
                    f"Database already has {existing_count} complaints. Skipping sample complaints."
                )
            )
            return

        # 8. Seed 120 Realistic Complaints spanning last 95 days
        now = timezone.now()
        status_pool = (
            [Complaint.STATUS_RESOLVED] * 36
            + [Complaint.STATUS_CLOSED] * 26
            + [Complaint.STATUS_IN_PROGRESS] * 18
            + [Complaint.STATUS_ASSIGNED] * 14
            + [Complaint.STATUS_PENDING] * 14
            + [Complaint.STATUS_ESCALATED] * 7
            + [Complaint.STATUS_REOPENED] * 5
        )

        # Staff specialty matcher
        def pick_staff_for_cat(cat_name: str):
            mapping = {
                "Electrical": staff_users[0],
                "Plumbing": staff_users[1],
                "Water Supply": staff_users[1],
                "IT and Wi-Fi": staff_users[2],
                "Cleanliness and Sanitation": staff_users[3],
                "Furniture": staff_users[3],
                "Safety and Security": staff_users[4],
                "Infrastructure": staff_users[4],
                "Transportation": staff_users[4],
                "Others": rng.choice(staff_users),
            }
            return mapping.get(cat_name, rng.choice(staff_users))

        cat_names = list(categories.keys())
        total_to_create = 120

        for i in range(total_to_create):
            cat_name = rng.choices(
                cat_names,
                weights=[14, 12, 9, 13, 15, 9, 10, 8, 6, 4],
                k=1,
            )[0]
            cat = categories[cat_name]
            title, desc, base_prio = rng.choice(COMPLAINT_TEMPLATES[cat_name])
            loc = rng.choice(locations)
            student = students[i % len(students)] if i < 20 else rng.choice(students)
            target_status = rng.choice(status_pool)

            # Distribute dates across the last 95 days (recent ones more likely to be open)
            if target_status in (Complaint.STATUS_PENDING, Complaint.STATUS_ASSIGNED, Complaint.STATUS_IN_PROGRESS):
                days_ago = rng.randint(0, 12)
            elif target_status == Complaint.STATUS_ESCALATED:
                days_ago = rng.randint(3, 14)
            else:
                days_ago = rng.randint(1, 95)

            created_at = now - timedelta(
                days=days_ago, hours=rng.randint(0, 22), minutes=rng.randint(0, 59)
            )
            rec = recommend_priority(title, desc, cat_name)
            priority = base_prio

            # SLA target
            sla_hours = Complaint.DEFAULT_SLA_HOURS.get(priority, 48)
            target_res_at = created_at + timedelta(hours=sla_hours)

            assigned_staff = None
            resolved_at = None
            closed_at = None
            escalated_at = None
            is_escalated = target_status == Complaint.STATUS_ESCALATED
            reopened_count = 1 if target_status == Complaint.STATUS_REOPENED else 0
            res_remarks = ""
            admin_remarks = ""

            if target_status != Complaint.STATUS_PENDING:
                assigned_staff = pick_staff_for_cat(cat_name)

            if target_status in (Complaint.STATUS_RESOLVED, Complaint.STATUS_CLOSED):
                delta_h = rng.uniform(1.5, min(sla_hours * 1.4, 72.0))
                resolved_at = min(created_at + timedelta(hours=delta_h), now - timedelta(minutes=15))
                res_remarks = (
                    f"Inspected {loc.name} and resolved the {cat_name.lower()} issue. "
                    "Verified proper functioning after repair."
                )
                if target_status == Complaint.STATUS_CLOSED:
                    closed_at = min(resolved_at + timedelta(hours=rng.uniform(2, 36)), now)

            if is_escalated:
                escalated_at = min(created_at + timedelta(hours=sla_hours + 2), now)
                admin_remarks = "Escalated due to SLA breach. Priority follow-up required."
            elif target_status == Complaint.STATUS_REOPENED:
                admin_remarks = "Student reported issue reoccurred; reassigned for re-inspection."

            complaint = Complaint.objects.create(
                student=student,
                location=loc,
                category=cat,
                title=title,
                description=desc,
                priority=priority,
                suggested_priority=rec["suggested_priority"],
                is_safety_hazard=rec["is_safety_hazard"],
                status=target_status,
                submitted_via_qr=rng.random() < 0.72,
                assigned_staff=assigned_staff,
                resolution_remarks=res_remarks,
                admin_remarks=admin_remarks,
                target_resolution_at=target_res_at,
                is_escalated=is_escalated,
                escalated_at=escalated_at,
                resolved_at=resolved_at,
                closed_at=closed_at,
                reopened_count=reopened_count,
            )
            # Backdate created_at accurately
            Complaint.objects.filter(id=complaint.id).update(created_at=created_at)

            # History records
            h1 = ComplaintStatusHistory.objects.create(
                complaint=complaint,
                from_status="",
                to_status=Complaint.STATUS_SUBMITTED,
                action_type="created",
                changed_by=student,
                remarks="Submitted via QR code scan." if complaint.submitted_via_qr else "Submitted via web portal.",
            )
            ComplaintStatusHistory.objects.filter(id=h1.id).update(created_at=created_at)

            h2 = ComplaintStatusHistory.objects.create(
                complaint=complaint,
                from_status=Complaint.STATUS_SUBMITTED,
                to_status=Complaint.STATUS_PENDING,
                action_type="status_change",
                remarks="Logged for administrator verification.",
            )
            ComplaintStatusHistory.objects.filter(id=h2.id).update(
                created_at=created_at + timedelta(minutes=2)
            )

            if assigned_staff:
                assign_time = min(created_at + timedelta(hours=rng.uniform(0.5, 4)), now)
                sa = StaffAssignment.objects.create(
                    complaint=complaint,
                    staff=assigned_staff,
                    assigned_by=admin_user,
                    notes=f"Please attend to this {cat_name.lower()} issue at {loc.name}.",
                    status=(
                        StaffAssignment.STATUS_COMPLETED
                        if target_status in (Complaint.STATUS_RESOLVED, Complaint.STATUS_CLOSED)
                        else StaffAssignment.STATUS_IN_PROGRESS
                        if target_status == Complaint.STATUS_IN_PROGRESS
                        else StaffAssignment.STATUS_ASSIGNED
                    ),
                    is_active=True,
                )
                StaffAssignment.objects.filter(id=sa.id).update(assigned_at=assign_time)

                h3 = ComplaintStatusHistory.objects.create(
                    complaint=complaint,
                    from_status=Complaint.STATUS_PENDING,
                    to_status=Complaint.STATUS_ASSIGNED,
                    action_type="assigned",
                    changed_by=admin_user,
                    remarks=f"Assigned to {assigned_staff.full_name}.",
                )
                ComplaintStatusHistory.objects.filter(id=h3.id).update(created_at=assign_time)

                if target_status in (
                    Complaint.STATUS_IN_PROGRESS,
                    Complaint.STATUS_RESOLVED,
                    Complaint.STATUS_CLOSED,
                    Complaint.STATUS_REOPENED,
                    Complaint.STATUS_ESCALATED,
                ):
                    work_time = min(assign_time + timedelta(hours=rng.uniform(0.5, 5)), now)
                    h4 = ComplaintStatusHistory.objects.create(
                        complaint=complaint,
                        from_status=Complaint.STATUS_ASSIGNED,
                        to_status=Complaint.STATUS_IN_PROGRESS,
                        action_type="status_change",
                        changed_by=assigned_staff,
                        remarks="Technician on site inspecting the reported issue.",
                    )
                    ComplaintStatusHistory.objects.filter(id=h4.id).update(created_at=work_time)

            if resolved_at:
                h5 = ComplaintStatusHistory.objects.create(
                    complaint=complaint,
                    from_status=Complaint.STATUS_IN_PROGRESS,
                    to_status=Complaint.STATUS_RESOLVED,
                    action_type="resolved",
                    changed_by=assigned_staff or admin_user,
                    remarks=res_remarks,
                )
                ComplaintStatusHistory.objects.filter(id=h5.id).update(created_at=resolved_at)

            if closed_at:
                rating = rng.choices([5, 4, 3, 2], weights=[48, 34, 13, 5], k=1)[0]
                comment = rng.choice(FEEDBACK_COMMENTS)
                fb = Feedback.objects.create(
                    complaint=complaint,
                    student=student,
                    rating=rating,
                    comment=comment,
                    confirmed_resolved=True,
                )
                Feedback.objects.filter(id=fb.id).update(created_at=closed_at)
                h6 = ComplaintStatusHistory.objects.create(
                    complaint=complaint,
                    from_status=Complaint.STATUS_RESOLVED,
                    to_status=Complaint.STATUS_CLOSED,
                    action_type="feedback",
                    changed_by=student,
                    remarks=f"Rated {rating}/5 stars. {comment}",
                )
                ComplaintStatusHistory.objects.filter(id=h6.id).update(created_at=closed_at)
            elif is_escalated and escalated_at:
                he = ComplaintStatusHistory.objects.create(
                    complaint=complaint,
                    from_status=Complaint.STATUS_IN_PROGRESS,
                    to_status=Complaint.STATUS_ESCALATED,
                    action_type="escalated",
                    changed_by=admin_user,
                    remarks=admin_remarks,
                )
                ComplaintStatusHistory.objects.filter(id=he.id).update(created_at=escalated_at)
            elif target_status == Complaint.STATUS_REOPENED:
                hr = ComplaintStatusHistory.objects.create(
                    complaint=complaint,
                    from_status=Complaint.STATUS_RESOLVED,
                    to_status=Complaint.STATUS_REOPENED,
                    action_type="reopened",
                    changed_by=student,
                    remarks="Issue recurred after repair. Requesting another visit.",
                )
                ComplaintStatusHistory.objects.filter(id=hr.id).update(
                    created_at=min(created_at + timedelta(hours=36), now)
                )

        # 9. Seed sample notifications
        recent_complaints = Complaint.objects.select_related("student", "location", "assigned_staff").order_by("-created_at")[:15]
        for c in recent_complaints:
            Notification.objects.create(
                recipient=admin_user,
                complaint=c,
                title=f"{c.get_priority_display()} Complaint: {c.complaint_id}",
                message=f"{c.student.full_name} reported '{c.title}' at {c.location.name}.",
                notification_type=Notification.TYPE_ESCALATED if c.is_escalated else Notification.TYPE_SUBMITTED,
                is_read=rng.random() < 0.45,
            )
            Notification.objects.create(
                recipient=c.student,
                complaint=c,
                title=f"Update on {c.complaint_id}",
                message=f"Your complaint '{c.title}' is currently marked as {c.get_status_display()}.",
                notification_type=Notification.TYPE_RESOLVED if c.status in Complaint.TERMINAL_STATUSES else Notification.TYPE_STATUS_CHANGE,
                is_read=rng.random() < 0.5,
            )
            if c.assigned_staff:
                Notification.objects.create(
                    recipient=c.assigned_staff,
                    complaint=c,
                    title=f"Task {c.complaint_id} ({c.get_priority_display()})",
                    message=f"Assigned location: {c.location.name} — {c.title}.",
                    notification_type=Notification.TYPE_ASSIGNED,
                    is_read=rng.random() < 0.4,
                )

        self.stdout.write(
            self.style.SUCCESS(
                f"Seed complete! Users: {User.objects.count()} | Locations: {Location.objects.count()} | "
                f"Categories: {ComplaintCategory.objects.count()} | Complaints: {Complaint.objects.count()} | "
                f"Notifications: {Notification.objects.count()} | Feedback: {Feedback.objects.count()}"
            )
        )
