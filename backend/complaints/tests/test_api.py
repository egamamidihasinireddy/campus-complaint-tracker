from io import BytesIO

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from PIL import Image
from rest_framework import status
from rest_framework.test import APITestCase

from complaints.models import (
    Complaint,
    ComplaintCategory,
    EscalationRule,
    Location,
    Notification,
    Role,
    User,
)


def _create_test_image(name="test.png"):
    buf = BytesIO()
    img = Image.new("RGB", (64, 64), color=(15, 37, 68))
    img.save(buf, format="PNG")
    buf.seek(0)
    return SimpleUploadedFile(name, buf.read(), content_type="image/png")


@override_settings(MEDIA_ROOT="/tmp/campus_test_media")
class CampusComplaintTrackerAPITests(APITestCase):
    def setUp(self):
        self.role_admin, _ = Role.objects.get_or_create(
            name=Role.ADMIN, defaults={"display_name": "Admin"}
        )
        self.role_staff, _ = Role.objects.get_or_create(
            name=Role.STAFF, defaults={"display_name": "Maintenance Staff"}
        )
        self.role_student, _ = Role.objects.get_or_create(
            name=Role.STUDENT, defaults={"display_name": "Student"}
        )

        self.admin = User.objects.create_user(
            email="admin@test.edu",
            full_name="Test Admin",
            password="AdminPass123!",
            role=self.role_admin,
            is_staff=True,
            is_superuser=True,
        )
        self.staff1 = User.objects.create_user(
            email="staff1@test.edu",
            full_name="Staff One",
            password="StaffPass123!",
            role=self.role_staff,
            employee_id="EMP-T1",
            specialization="Electrical",
        )
        self.staff2 = User.objects.create_user(
            email="staff2@test.edu",
            full_name="Staff Two",
            password="StaffPass123!",
            role=self.role_staff,
            employee_id="EMP-T2",
            specialization="Plumbing",
        )
        self.student1 = User.objects.create_user(
            email="student1@test.edu",
            full_name="Student One",
            password="StudentPass123!",
            role=self.role_student,
            roll_number="2024CS001",
            department="CSE",
            year="2nd Year",
        )
        self.student2 = User.objects.create_user(
            email="student2@test.edu",
            full_name="Student Two",
            password="StudentPass123!",
            role=self.role_student,
            roll_number="2024CS002",
            department="ECE",
            year="3rd Year",
        )

        self.cat_electrical = ComplaintCategory.objects.create(
            name="Electrical",
            slug="electrical",
            default_priority="high",
            default_sla_hours=24,
        )
        self.cat_wifi = ComplaintCategory.objects.create(
            name="IT and Wi-Fi",
            slug="it-and-wi-fi",
            default_priority="medium",
            default_sla_hours=48,
        )
        EscalationRule.objects.create(
            priority="critical", target_hours=4, escalate_after_hours=4, auto_escalate=True
        )
        EscalationRule.objects.create(
            priority="high", target_hours=12, escalate_after_hours=18, auto_escalate=True
        )

    def _auth_as(self, email, password, role=None):
        payload = {"email": email, "password": password}
        if role:
            payload["role"] = role
        resp = self.client.post("/api/auth/login/", payload, format="json")
        self.assertEqual(resp.status_code, status.HTTP_200_OK, resp.data)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {resp.data['access']}")
        return resp.data

    def test_student_registration_and_login_validations(self):
        # Register a new student
        resp = self.client.post(
            "/api/auth/register/",
            {
                "full_name": "New Student",
                "roll_number": "2024IT099",
                "email": "newstudent@test.edu",
                "department": "IT",
                "year": "1st Year",
                "password": "StrongPassword!99",
                "confirm_password": "StrongPassword!99",
            },
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED, resp.data)
        self.assertIn("access", resp.data)
        self.assertEqual(resp.data["user"]["role"], "student")

        # Duplicate roll number rejected
        dup = self.client.post(
            "/api/auth/register/",
            {
                "full_name": "Dup Student",
                "roll_number": "2024IT099",
                "email": "dup@test.edu",
                "department": "IT",
                "year": "1st Year",
                "password": "StrongPassword!99",
                "confirm_password": "StrongPassword!99",
            },
            format="json",
        )
        self.assertEqual(dup.status_code, status.HTTP_400_BAD_REQUEST)

        # Invalid password rejected on login
        bad = self.client.post(
            "/api/auth/login/",
            {"email": "newstudent@test.edu", "password": "WrongPassword!"},
            format="json",
        )
        self.assertEqual(bad.status_code, status.HTTP_401_UNAUTHORIZED)

        # Role mismatch rejected
        mismatch = self.client.post(
            "/api/auth/login/",
            {"email": "newstudent@test.edu", "password": "StrongPassword!99", "role": "admin"},
            format="json",
        )
        self.assertEqual(mismatch.status_code, status.HTTP_403_FORBIDDEN)

    def test_role_based_access_restrictions(self):
        # Unauthenticated blocked from private APIs
        self.assertEqual(
            self.client.get("/api/dashboard/admin/").status_code,
            status.HTTP_401_UNAUTHORIZED,
        )
        # Student blocked from admin dashboard & CSV export
        self._auth_as("student1@test.edu", "StudentPass123!", "student")
        self.assertEqual(
            self.client.get("/api/dashboard/admin/").status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.get("/api/complaints/export/csv/").status_code,
            status.HTTP_403_FORBIDDEN,
        )
        # Staff blocked from admin dashboard & creating locations
        self._auth_as("staff1@test.edu", "StaffPass123!", "staff")
        self.assertEqual(
            self.client.get("/api/dashboard/admin/").status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.post(
                "/api/locations/",
                {"location_code": "LOC-X1", "name": "Secret Room"},
                format="json",
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_smart_priority_and_safety_hazard_detection(self):
        resp = self.client.post(
            "/api/complaints/suggest-priority/",
            {
                "title": "Exposed live wire near switchboard",
                "description": "Strong sparking and possible electric shock hazard.",
            },
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data["suggested_priority"], "critical")
        self.assertTrue(resp.data["is_safety_hazard"])
        self.assertIsNotNone(resp.data["emergency_message"])

        resp2 = self.client.post(
            "/api/complaints/suggest-priority/",
            {"title": "Wi-Fi slow in library", "description": "Internet keeps disconnecting."},
            format="json",
        )
        self.assertEqual(resp2.data["suggested_priority"], "medium")
        self.assertFalse(resp2.data["is_safety_hazard"])

    def test_full_end_to_end_qr_complaint_lifecycle(self):
        # 1. Admin creates location (QR automatically generated)
        self._auth_as("admin@test.edu", "AdminPass123!", "admin")
        loc_resp = self.client.post(
            "/api/locations/",
            {
                "location_code": "LOC-LAB9",
                "name": "Robotics Lab 9",
                "building": "Innovation Block",
                "floor": "3rd Floor",
                "zone": "Labs",
            },
            format="json",
        )
        self.assertEqual(loc_resp.status_code, status.HTTP_201_CREATED, loc_resp.data)
        loc_id = loc_resp.data["id"]
        self.assertIsNotNone(loc_resp.data["qr_code"])
        self.assertIn("LOC-LAB9", loc_resp.data["qr_code"]["target_url"])

        # 2. Admin downloads QR PNG
        dl_resp = self.client.get(f"/api/locations/{loc_id}/qr/download/")
        self.assertEqual(dl_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(dl_resp["Content-Type"], "image/png")

        # 3. Student scans QR (public lookup increments scan count)
        self.client.credentials()
        lookup_resp = self.client.get("/api/locations/lookup/LOC-LAB9/?scan=1")
        self.assertEqual(lookup_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(lookup_resp.data["name"], "Robotics Lab 9")
        self.assertEqual(lookup_resp.data["qr_code"]["scan_count"], 1)

        # 4. Student submits complaint with image via QR
        self._auth_as("student1@test.edu", "StudentPass123!", "student")
        cmp_resp = self.client.post(
            "/api/complaints/",
            {
                "location_code": "LOC-LAB9",
                "category": self.cat_electrical.id,
                "title": "Exposed electrical wires near workbench",
                "description": "Two live wires are hanging open behind bench 4.",
                "submitted_via_qr": True,
                "image": _create_test_image("hazard.png"),
            },
            format="multipart",
        )
        self.assertEqual(cmp_resp.status_code, status.HTTP_201_CREATED, cmp_resp.data)
        cmp_pk = cmp_resp.data["id"]
        cmp_code = cmp_resp.data["complaint_id"]
        self.assertTrue(cmp_code.startswith("CMP-"))
        self.assertEqual(cmp_resp.data["priority"], "critical")
        self.assertTrue(cmp_resp.data["is_safety_hazard"])

        # 5. Another student CANNOT access student1's complaint
        self._auth_as("student2@test.edu", "StudentPass123!", "student")
        self.assertEqual(
            self.client.get(f"/api/complaints/{cmp_pk}/").status_code,
            status.HTTP_404_NOT_FOUND,
        )
        self.assertEqual(
            self.client.get(f"/api/complaints/track/{cmp_code}/").status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # 6. Admin assigns staff1
        self._auth_as("admin@test.edu", "AdminPass123!", "admin")
        assign_resp = self.client.post(
            f"/api/complaints/{cmp_pk}/assign/",
            {"staff_id": self.staff1.id, "notes": "Inspect immediately."},
            format="json",
        )
        self.assertEqual(assign_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(assign_resp.data["status"], "assigned")
        self.assertEqual(assign_resp.data["assigned_staff"], self.staff1.id)

        # 7. Staff2 CANNOT access complaint assigned to staff1
        self._auth_as("staff2@test.edu", "StaffPass123!", "staff")
        self.assertEqual(
            self.client.get(f"/api/complaints/{cmp_pk}/").status_code,
            status.HTTP_404_NOT_FOUND,
        )

        # 8. Staff1 accepts, marks In Progress, resolves with proof
        self._auth_as("staff1@test.edu", "StaffPass123!", "staff")
        prog_resp = self.client.post(
            f"/api/complaints/{cmp_pk}/status/",
            {"status": "in_progress", "remarks": "Power turned off, isolating wire."},
            format="json",
        )
        self.assertEqual(prog_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(prog_resp.data["status"], "in_progress")

        res_resp = self.client.post(
            f"/api/complaints/{cmp_pk}/status/",
            {
                "status": "resolved",
                "remarks": "Replaced damaged conduit and insulated wiring safely.",
                "resolution_proof": _create_test_image("fixed.png"),
            },
            format="multipart",
        )
        self.assertEqual(res_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(res_resp.data["status"], "resolved")
        self.assertIsNotNone(res_resp.data["resolution_proof_url"])

        # 9. Student1 receives notification & tracks complaint
        self._auth_as("student1@test.edu", "StudentPass123!", "student")
        notif_resp = self.client.get("/api/notifications/")
        self.assertGreaterEqual(notif_resp.data["unread_count"], 1)
        track_resp = self.client.get(f"/api/complaints/track/{cmp_code}/")
        self.assertEqual(track_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(track_resp.data["status"], "resolved")

        # Mark all notifications read
        self.client.post("/api/notifications/read-all/")
        self.assertEqual(self.client.get("/api/notifications/").data["unread_count"], 0)

        # 10. Student1 reopens complaint -> Admin & Staff notified
        reopen_resp = self.client.post(
            f"/api/complaints/{cmp_pk}/reopen/",
            {"reason": "Cover plate is still loose."},
            format="json",
        )
        self.assertEqual(reopen_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(reopen_resp.data["status"], "reopened")
        self.assertEqual(reopen_resp.data["reopened_count"], 1)
        self.assertTrue(
            Notification.objects.filter(
                recipient=self.staff1, notification_type=Notification.TYPE_REOPENED
            ).exists()
        )

        # 11. Staff1 resolves again, Student1 gives 5-star feedback & confirms resolved -> Closed
        self._auth_as("staff1@test.edu", "StaffPass123!", "staff")
        self.client.post(
            f"/api/complaints/{cmp_pk}/status/",
            {"status": "resolved", "remarks": "Tightened cover plate."},
            format="json",
        )
        self._auth_as("student1@test.edu", "StudentPass123!", "student")
        fb_resp = self.client.post(
            f"/api/complaints/{cmp_pk}/feedback/",
            {"rating": 5, "comment": "Super fast and safe fix!", "confirmed_resolved": True},
            format="json",
        )
        self.assertEqual(fb_resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(fb_resp.data["status"], "closed")
        self.assertEqual(fb_resp.data["feedback"]["rating"], 5)

        # 12. Admin dashboard analytics & CSV export reflect the complaint
        self._auth_as("admin@test.edu", "AdminPass123!", "admin")
        dash = self.client.get("/api/dashboard/admin/")
        self.assertEqual(dash.status_code, status.HTTP_200_OK)
        self.assertEqual(dash.data["kpis"]["total_complaints"], 1)
        self.assertEqual(dash.data["kpis"]["resolved_complaints"], 1)
        self.assertEqual(dash.data["kpis"]["resolution_rate"], 100.0)

        analytics = self.client.get("/api/analytics/")
        self.assertEqual(analytics.status_code, status.HTTP_200_OK)
        self.assertEqual(analytics.data["summary"]["reopened_complaints"], 1)
        self.assertEqual(analytics.data["summary"]["avg_feedback_rating"], 5.0)

        csv_resp = self.client.get("/api/complaints/export/csv/")
        self.assertEqual(csv_resp.status_code, status.HTTP_200_OK)
        self.assertIn("text/csv", csv_resp["Content-Type"])
        self.assertIn(cmp_code, csv_resp.content.decode("utf-8"))
