# Campus Complaint Tracker with QR

A full-stack, QR-enabled campus complaint management and analytics platform built with **React.js + Tailwind CSS** and **Python Django REST Framework**. Students scan location-specific QR codes to report maintenance, safety, sanitation, IT, and infrastructure issues — giving administrators full SLA visibility, staff clear task queues, and students transparent live tracking.

---

## Table of Contents
- [Problem Statement](#problem-statement)
- [Project Objectives](#project-objectives)
- [Key Features](#key-features)
- [Technology Stack](#technology-stack)
- [Project Structure](#project-structure)
- [User Roles & Permissions](#user-roles--permissions)
- [Quick Start (Windows PowerShell)](#quick-start-windows-powershell)
- [Environment Configuration](#environment-configuration)
- [Demo Login Credentials (Local Testing Only)](#demo-login-credentials-local-testing-only)
- [QR Code Scanning & Mobile Access (Local Wi-Fi)](#qr-code-scanning--mobile-access-local-wi-fi)
- [API Documentation](#api-documentation)
- [System Architecture & Database ER Diagram](#system-architecture--database-er-diagram)
- [Automated Testing](#automated-testing)
- [Deployment Instructions](#deployment-instructions)
- [Git & GitHub Upload Commands](#git--github-upload-commands)
- [Future Enhancements](#future-enhancements)
- [License](#license)

---

## Problem Statement
Traditional college campus complaint registers rely on paper logs, scattered emails, or word-of-mouth reports. Students rarely know whether an issue was received, who is fixing it, or when it will be resolved — while administrators lack structured analytics on recurring infrastructure failures or staff turnaround time.

## Project Objectives
- Enable instant location-tagged reporting via unique printable QR codes.
- Enforce role-based transparency and accountability across Students, Maintenance Staff, and Administrators.
- Provide smart rule-based priority recommendations and automated SLA escalation tracking.
- Replace manual spreadsheets with live, filter-aware analytics and one-click CSV reporting.

---

## Key Features
- **Authentication & RBAC:** Secure JWT authentication (`SimpleJWT` with token refresh & blacklist), PBKDF2 password hashing, student registration with validation, and admin-managed staff/admin accounts.
- **Unique Location QR System:** Generate, preview, download branded PNG posters, print, deactivate, and track scan counts for every campus location (15 pre-seeded locations).
- **QR-Prefilled Complaint Form:** Scanning opens `/report?loc=LOC-XXX` with location prefilled, live **Smart Priority Suggestion**, **Emergency Safety Hazard Alert** banner, optional photo upload, and automatic `CMP-XXXX` ID generation.
- **6-Step Complaint Tracking Timeline:** Visual stepper (Submitted → Admin Review → Assigned → Work Started → Resolved → Feedback) plus complete immutable audit history trail.
- **Admin Command Dashboard:** 8 dynamic KPI cards, overdue SLA alert banner, 7 global filters, and **7 interactive Recharts visualizations** (Category Pie, Location Bar, Trends Line, Status Donut, Priority Bar, Staff Performance Bar, Resolution Time vs Target).
- **Maintenance Staff Portal:** View assigned tasks only, accept assignments, mark In Progress, add resolution remarks, upload **Proof of Resolution** photos, and resolve tickets.
- **In-App Notifications & Optional SMTP Email:** Auto-refreshing bell badge with unread count, mark read / mark all read, and environment-controlled SMTP email hooks (works smoothly with no email credentials).
- **Feedback & Reopening:** After resolution, students rate 1–5 stars, confirm resolution to close, or reopen the issue (automatically notifying Admin & Staff).
- **Dedicated Analytics & SLA Rules:** Recurring infrastructure hotspots, top locations/categories, staff workload & ratings, configurable escalation thresholds, and filtered CSV export.

---

## Technology Stack
- **Frontend:** React 18, Vite, Tailwind CSS, React Router v6, Axios, Recharts, Lucide Icons, Vitest + React Testing Library
- **Backend:** Python, Django 5.2, Django REST Framework, SimpleJWT, django-filter, drf-spectacular (OpenAPI/Swagger), Pillow, qrcode
- **Database:** SQLite (local development) / PostgreSQL (production via `DATABASE_URL`)
- **CI/CD & DevOps:** GitHub Actions (`.github/workflows/ci.yml`), Docker Compose, Vercel/Netlify (`frontend/`), Render (`backend/render.yaml`)

---

## Project Structure
```text
studentcomplaints/
├── frontend/                  # React + Vite + Tailwind CSS SPA
│   ├── src/
│   │   ├── api/               # Axios client with JWT auto-refresh
│   │   ├── components/        # Layout, ProtectedRoute, Badges, Modal, Timeline, Bell
│   │   ├── context/           # AuthContext & ToastContext
│   │   ├── pages/             # Landing, Auth, Report, Student, Staff, Admin, Shared
│   │   └── test/              # Vitest component & page tests
│   ├── vercel.json / netlify.toml
│   └── package.json
├── backend/                   # Django REST Framework API
│   ├── config/                # settings.py, urls.py, wsgi.py, asgi.py
│   ├── complaints/
│   │   ├── models.py          # 11 normalized relational tables
│   │   ├── serializers.py     # Validation & nested API representations
│   │   ├── views.py           # ViewSets, dashboards, analytics, CSV export
│   │   ├── permissions.py     # Role-based & object-level access control
│   │   ├── services/          # smart_priority, qr_service, notifications, email
│   │   ├── management/commands/ # seed_data, escalate_overdue
│   │   └── tests/             # End-to-end API & lifecycle tests
│   ├── requirements.txt / requirements-prod.txt
│   └── render.yaml / Procfile / Dockerfile
├── docs/                      # ARCHITECTURE.md, API_DOCUMENTATION.md, DEPLOYMENT.md
├── tests/                     # Test suite documentation
├── screenshots/               # Working module screenshots
├── .github/workflows/ci.yml   # Automated CI workflow
├── .env.example               # Safe environment variable template
├── docker-compose.yml         # Optional PostgreSQL + Full-stack containers
└── README.md
```

---

## User Roles & Permissions
| Role | Access |
|------|--------|
| **Student** | Register, report complaints (QR/web), track & view **only their own** complaints, submit 1–5 star feedback, reopen resolved complaints, view own notifications. |
| **Maintenance Staff** | View **only assigned** complaints, accept tasks, update progress, upload resolution proof, add remarks, mark resolved. |
| **Admin** | Full visibility across all complaints, assign staff, override priority, escalate/close, manage locations & QR posters, manage users/staff, configure SLA rules, view analytics, export CSV. |

---

## Quick Start (Windows PowerShell)

### 1. Backend Setup (Terminal 1)
```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
python manage.py migrate
python manage.py seed_data
python manage.py runserver 0.0.0.0:8000
```
The backend runs at `http://localhost:8000` (Swagger API Docs at `http://localhost:8000/api/docs/`).

### 2. Frontend Setup (Terminal 2)
```powershell
cd frontend
npm install
npm run dev
```
The frontend runs at `http://localhost:5173`.

> **Tip:** Vite automatically proxies `/api` and `/media` to `http://127.0.0.1:8000` during local development, so mobile phones connected to your PC's Wi-Fi can reach both frontend and backend seamlessly.

---

## Environment Configuration
Copy `.env.example` to `.env` (or `backend/.env`) to customize secrets, PostgreSQL, or optional SMTP email:
- `DJANGO_SECRET_KEY` — Secret key (required in production)
- `DJANGO_DEBUG` — `True` locally, `False` in production
- `DATABASE_URL` — Leave blank for SQLite; set `postgresql://...` for PostgreSQL
- `FRONTEND_URL` — Base URL encoded into generated QR codes (set to LAN IP for phone testing or deployed URL in production)
- `EMAIL_ENABLED` — `False` by default; set `True` with SMTP vars for email alerts

---

## Demo Login Credentials (Local Testing Only)
Seeded automatically by `python manage.py seed_data` (creates 1 admin, 5 staff, 20 students, 15 locations with QR PNGs, 10 categories, and 120 sample complaints):

| Role | Email | Password |
|------|-------|----------|
| **Admin** | `admin@campus.edu` | `Admin@123` |
| **Maintenance Staff** | `staff1@campus.edu` *(through `staff5@campus.edu`)* | `Staff@123` |
| **Student** | `student1@campus.edu` *(through `student20@campus.edu`)* | `Student@123` |

*(Do not use demo passwords in production.)*

---

## QR Code Scanning & Mobile Access (Local Wi-Fi)
1. Ensure your smartphone and development PC are connected to the **same Wi-Fi network**.
2. Find your PC's IPv4 address in Windows PowerShell:
   ```powershell
   ipconfig
   ```
   Look for **IPv4 Address** (e.g., `192.168.1.15`).
3. Start backend with `0.0.0.0:8000` and frontend with `npm run dev` (already configured with `--host`).
4. Log in as **Admin** → **Locations & QR**.
5. Set **QR Target Base URL** to `http://<YOUR_IPV4>:5173` (e.g., `http://192.168.1.15:5173`), open any location's QR modal, and click **Regenerate URL**.
6. Scan the displayed or printed QR code using your phone's camera app! The browser opens `/report?loc=LOC-XXX` with the location prefilled after sign-in.

---

## API Documentation
- Full reference: [docs/API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md)
- Live Swagger UI: `http://localhost:8000/api/docs/`

## System Architecture & Database ER Diagram
See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for Mermaid diagrams covering:
- High-level System Architecture
- Complaint Lifecycle State Machine
- Complete 11-table Database Entity-Relationship (ER) Diagram

## Screenshots
Save captured screenshots of the Landing Page, Student Dashboard, QR Report Form, Staff Portal, Admin Dashboard, and Locations/QR Manager inside [`screenshots/`](screenshots/).

---

## Automated Testing
Run the backend API & lifecycle tests:
```powershell
cd backend
.\venv\Scripts\python.exe manage.py test complaints.tests.test_api -v 2
```
Run the frontend tests and production build:
```powershell
cd frontend
npm test
npm run build
```

---

## Deployment Instructions
Step-by-step instructions for deploying **PostgreSQL + Django API on Render** and **React SPA on Vercel / Netlify** are available in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

---

## Git & GitHub Upload Commands
Review `git status` before pushing to verify no `.env`, `db.sqlite3`, `node_modules/`, or `venv/` files are staged:
```powershell
git init
git add .
git commit -m "Initial commit - Campus Complaint Tracker"
git branch -M main
git remote add origin <GITHUB_REPOSITORY_URL>
git push -u origin main
```

---

## Future Enhancements
- AI/NLP automatic complaint category classification from text
- Voice-to-text complaint submission for faster mobile reporting
- Computer-vision photo issue identification (e.g., detecting broken fixtures)
- SMS / WhatsApp alerts via Twilio or campus gateway
- Single Sign-On (SSO) & Campus ERP integration
- Offline PWA complaint queuing with background sync
- Predictive maintenance analytics for aging equipment

---

## License
Released under the [MIT License](LICENSE).
