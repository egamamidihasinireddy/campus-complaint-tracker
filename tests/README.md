# Automated Test Suite Overview

Tests live alongside each stack so CI and local runners execute natively:

- **Backend API & Workflow Tests:** `backend/complaints/tests/test_api.py`
  - Student registration, duplicate roll number rejection, login validation, role mismatch rejection
  - Role-based access control (unauthenticated, student, staff, admin boundaries)
  - Smart priority recommendation & safety hazard detection
  - Complete end-to-end QR workflow: admin creates location → generates QR → downloads PNG → student scans QR (`scan_count` increments) → submits complaint with photo → ownership isolation → admin assigns staff → staff resolves with proof image → notifications verified → student reopens → admin/staff notified → student rates 5 stars & closes → dashboard analytics & CSV export verified
- **Frontend Component & Route Tests:** `frontend/src/test/App.test.jsx`
  - Status, priority, and safety hazard badges
  - Landing page rendering & navigation CTA
  - Login page role switcher

Run commands:
```powershell
# Backend
cd backend
.\venv\Scripts\python.exe manage.py test complaints.tests.test_api -v 2

# Frontend
cd frontend
npm test
```
