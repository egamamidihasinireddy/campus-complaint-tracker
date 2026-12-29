# System Architecture & Database Schema

## 1. High-Level System Architecture

```mermaid
flowchart LR
    subgraph Clients["Users & Devices"]
        S["Student (Mobile QR / Web)"]
        M["Maintenance Staff (Web / Mobile)"]
        A["Administrator (Desktop Web)"]
    end

    subgraph Frontend["React.js + Tailwind CSS (Vite)"]
        UI["Role-Based Dashboards & QR Pages"]
        AX["Axios Client (JWT + Auto Refresh)"]
    end

    subgraph Backend["Python Django REST Framework"]
        API["REST API Endpoints (/api/*)"]
        AUTH["SimpleJWT Auth + RBAC Permissions"]
        SVC["Services: QR Gen, Smart Priority, Notifications, Email"]
    end

    subgraph Data["Storage Layer"]
        DB[("PostgreSQL (Prod) / SQLite (Dev)")]
        FS["Media Storage (QR PNGs, Issue Photos, Proof)"]
    end

    S -->|"Scan QR → /report?loc=LOC-XXX"| UI
    M --> UI
    A --> UI
    UI --> AX --> API
    API --> AUTH
    API --> SVC
    API --> DB
    SVC --> FS
    SVC -.->|"Optional SMTP"| EMAIL["Campus Email Server"]
```

## 2. Complaint Lifecycle Workflow

```mermaid
stateDiagram-v2
    [*] --> Submitted: Student submits (QR / Web)
    Submitted --> Pending: Auto-queued for review
    Pending --> Assigned: Admin assigns Maintenance Staff
    Assigned --> InProgress: Staff accepts & starts work
    InProgress --> Resolved: Staff uploads proof & remarks
    Resolved --> Closed: Student rates 1-5 & confirms
    Resolved --> Reopened: Student reports unresolved issue
    Closed --> Reopened: Student reopens ticket
    Reopened --> Assigned: Reassigned to staff
    Pending --> Escalated: SLA breach / Manual escalation
    Assigned --> Escalated: SLA breach / Manual escalation
    InProgress --> Escalated: SLA breach / Manual escalation
    Escalated --> InProgress: Urgent action started
```

## 3. Database Entity-Relationship (ER) Diagram

```mermaid
erDiagram
    ROLES ||--o{ USERS : "assigns"
    USERS ||--o{ COMPLAINTS : "submits (student)"
    USERS ||--o{ COMPLAINTS : "assigned_to (staff)"
    LOCATIONS ||--|| QR_CODES : "has unique"
    LOCATIONS ||--o{ COMPLAINTS : "location of"
    COMPLAINT_CATEGORIES ||--o{ COMPLAINTS : "categorizes"
    COMPLAINTS ||--o{ STAFF_ASSIGNMENTS : "tracked by"
    USERS ||--o{ STAFF_ASSIGNMENTS : "staff / assigned_by"
    COMPLAINTS ||--o{ COMPLAINT_STATUS_HISTORY : "audit trail"
    USERS ||--o{ COMPLAINT_STATUS_HISTORY : "changed_by"
    COMPLAINTS ||--o{ NOTIFICATIONS : "triggers"
    USERS ||--o{ NOTIFICATIONS : "recipient"
    COMPLAINTS ||--o| FEEDBACK : "rated via"
    USERS ||--o{ FEEDBACK : "submitted_by"

    ROLES {
        int id PK
        string name UK
        string display_name
    }
    USERS {
        int id PK
        string email UK
        string full_name
        int role_id FK
        string roll_number UK
        string employee_id UK
        string department
        string year
        string specialization
        bool is_approved
        bool is_active
    }
    LOCATIONS {
        int id PK
        string location_code UK
        string name UK
        string building
        string floor
        string zone
        bool is_active
    }
    QR_CODES {
        int id PK
        int location_id FK
        uuid qr_token UK
        url target_url
        string image
        int scan_count
        bool is_active
    }
    COMPLAINT_CATEGORIES {
        int id PK
        string name UK
        string slug UK
        string default_priority
        int default_sla_hours
    }
    COMPLAINTS {
        int id PK
        string complaint_id UK
        int student_id FK
        int location_id FK
        int category_id FK
        int assigned_staff_id FK
        string title
        text description
        string priority
        string suggested_priority
        bool is_safety_hazard
        string status
        string image
        string resolution_proof
        datetime target_resolution_at
        bool is_escalated
        datetime resolved_at
        datetime closed_at
        int reopened_count
    }
    STAFF_ASSIGNMENTS {
        int id PK
        int complaint_id FK
        int staff_id FK
        int assigned_by_id FK
        string status
        bool is_active
        datetime assigned_at
    }
    COMPLAINT_STATUS_HISTORY {
        int id PK
        int complaint_id FK
        string from_status
        string to_status
        string action_type
        int changed_by_id FK
        text remarks
        json metadata
        datetime created_at
    }
    NOTIFICATIONS {
        int id PK
        int recipient_id FK
        int complaint_id FK
        string title
        text message
        string notification_type
        bool is_read
    }
    FEEDBACK {
        int id PK
        int complaint_id FK
        int student_id FK
        int rating
        text comment
        bool confirmed_resolved
    }
    ESCALATION_RULES {
        int id PK
        string priority UK
        int target_hours
        int escalate_after_hours
        bool auto_escalate
    }
```
