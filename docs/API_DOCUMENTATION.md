# API Documentation

Interactive OpenAPI / Swagger UI is served directly by the backend at:
- **Swagger UI:** `http://localhost:8000/api/docs/`
- **OpenAPI Schema JSON:** `http://localhost:8000/api/schema/`

## Authentication
All protected endpoints require a JWT Bearer token:
```
Authorization: Bearer <access_token>
```

| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| POST | `/api/auth/register/` | Public | Register a new student account |
| POST | `/api/auth/login/` | Public | Authenticate (optional `role` check) and receive JWT pair |
| POST | `/api/auth/refresh/` | Public | Exchange refresh token for a new access token |
| POST | `/api/auth/logout/` | Auth | Blacklist refresh token |
| GET / PATCH | `/api/auth/me/` | Auth | Retrieve or update current user profile |
| POST | `/api/auth/change-password/` | Auth | Change password with current password verification |

## Public & Lookup
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| GET | `/api/public/summary/` | Public | Live aggregated stats for landing page |
| GET | `/api/categories/` | Public | List active complaint categories |
| GET | `/api/locations/lookup/<code>/?scan=1` | Public | Lookup location by QR code and increment scan count |
| POST | `/api/complaints/suggest-priority/` | Public | Rule-based smart priority & safety hazard detection |

## Locations & QR Codes
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| GET | `/api/locations/` | Public / Admin | List active locations (all for Admin) with QR details |
| POST | `/api/locations/` | Admin | Create location & auto-generate unique QR PNG |
| PATCH / DELETE | `/api/locations/<id>/` | Admin | Edit or deactivate location |
| POST | `/api/locations/<id>/qr/generate/` | Admin | Regenerate QR PNG (accepts optional `base_url`) |
| GET | `/api/locations/<id>/qr/download/` | Admin | Download branded QR PNG image |
| GET | `/api/locations/<id>/complaints/` | Admin | List complaints associated with location |

## Complaints & Workflow
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| GET | `/api/complaints/` | Role-scoped | List complaints with filtering (`search`, `status`, `priority`, `location`, `category`, `assigned_staff`, `date_from`, `date_to`, `overdue`) |
| POST | `/api/complaints/` | Student / Admin | Submit complaint (multipart supported for `image`), auto-generates `CMP-XXXX` |
| GET | `/api/complaints/<id>/` | Owner / Assigned / Admin | Complaint details with full audit history |
| GET | `/api/complaints/track/<complaint_id>/` | Owner / Assigned / Admin | Track by `CMP-XXXX` |
| POST | `/api/complaints/<id>/assign/` | Admin | Assign complaint to maintenance staff |
| POST | `/api/complaints/<id>/status/` | Staff / Admin | Accept, mark In Progress, upload `resolution_proof`, Resolve, or Close |
| POST | `/api/complaints/<id>/priority/` | Admin | Override priority with reason |
| POST | `/api/complaints/<id>/escalate/` | Admin | Manually escalate complaint |
| POST | `/api/complaints/<id>/remark/` | Staff / Admin | Add administrative/resolution remarks |
| POST | `/api/complaints/<id>/reopen/` | Student (Owner) | Reopen resolved/closed complaint & notify admin/staff |
| POST | `/api/complaints/<id>/feedback/` | Student (Owner) | Submit 1–5 star rating, comment & confirm resolved |
| GET | `/api/complaints/export/csv/` | Admin | Export filtered complaints report as CSV |

## Dashboards, Analytics & Notifications
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| GET | `/api/dashboard/admin/` | Admin | 8 KPIs + 7 chart datasets + overdue list (filter-aware) |
| GET | `/api/dashboard/student/` | Student | Student KPIs + recent complaints + unread notifications |
| GET | `/api/dashboard/staff/` | Staff | Staff KPIs + recent assigned tasks |
| GET | `/api/analytics/` | Admin | Top locations, categories, monthly trends, recurring issues, staff performance |
| GET / PATCH | `/api/escalation-rules/` | Admin | View/update configurable SLA & auto-escalation rules |
| POST | `/api/escalation-rules/run/` | Admin | Trigger immediate overdue SLA escalation check |
| GET | `/api/notifications/` | Auth | List notifications + unread count |
| POST | `/api/notifications/<id>/read/` | Auth | Mark single notification read |
| POST | `/api/notifications/read-all/` | Auth | Mark all notifications read |
| GET / POST / PATCH | `/api/admin/users/` | Admin | Manage students, maintenance staff, and admins |
| GET | `/api/admin/staff-list/` | Admin | Active staff dropdown with live workload count |
