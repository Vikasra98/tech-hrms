# Tech Refresh Solution — Multi-Vendor Human Resource Management System (HRMS)

A complete, professional, responsive, and production-oriented Human Resource Management System built for **Tech Refresh Solution**.

---

## 1. Executive Summary & Architecture

Tech Refresh Solution HRMS manages the complete employee lifecycle across external partner vendors under a single Superadmin platform owner.

```
Superadmin (Platform Owner)
├── HR Staff (Cross-vendor workforce, recruitment, documents, attendance, inventory)
├── Accountant Staff (Cross-vendor salary structures, payroll generation, disbursements)
├── Vendor A (e.g. BluePeak Facility Services)
│   ├── Employees
│   ├── Attendance & Shifts
│   ├── Vendor-Specific Payroll & Payslips
│   └── Equipment & Asset Custody
├── Vendor B (e.g. NorthStar Workforce Solutions)
│   └── Employees, Attendance, Payroll
└── Vendor C (e.g. PrimeEdge Operations)
    └── Employees, Attendance, Payroll
```

### Core Architecture Highlights
- **Framework**: TanStack Start (React 19 SSR) + TypeScript
- **Routing**: TanStack Router with dynamic role-based navigation and protected routes
- **Database**: PostgreSQL (Supabase) with complete relational schema, Row Level Security (RLS), and database business guards (PL/pgSQL triggers)
- **Styling**: Tailwind CSS v4 with bespoke Tech Refresh Solution corporate navy design tokens
- **Design System & Components**: shadcn/ui component library, Lucide React icons, Recharts analytics
- **State & Data Fetching**: TanStack React Query with real-time invalidation
- **Compliance & Security**: Anti-IDOR vendor isolation, tamper-proof audit trails, and masked statutory data (PAN, Aadhaar, Bank Details)

---

## 2. Working Demo Credentials

Four working demo accounts are configured for evaluation. The login page provides an **Instant Demo Access** panel with one-click credential auto-fill and login:

| Role | Email | Password | Scope & Responsibilities |
|---|---|---|---|
| **Superadmin** | `superadmin@techrefresh.demo` | `TRSDemo@2026!` | Platform owner: Full CRUD across all vendors, payroll signoff, attendance unlock, audit log, and system settings. |
| **HR** | `hr@techrefresh.demo` | `HRDemo@2026!` | Workforce CRUD, document approvals/rejections, attendance marking & month-locking, recruitment pipeline, asset handovers. |
| **Accountant** | `accountant@techrefresh.demo` | `ACCTDemo@2026!` | Compensation structures, attendance-verified payroll calculation, payment disbursements recording, financial registers. |
| **Employee** | `employee@techrefresh.demo` | `EMPDemo@2026!` | Self-service: Own profile, document proofs, attendance history, leave applications, attendance corrections, monthly payslips, and assigned equipment. |

---

## 3. Implemented Modules & Workflows

### 3.1 Authentication & Role-Based Access Control (RBAC)
- Corporate branded login screen inspired by the Tech Refresh Solution corporate palette (`#172554` primary navy, brand blue, and neutral slate).
- Server-side session verification and client route guards.
- Dynamic sidebar navigation matching role-specific permissions without cross-role leakage.

### 3.2 Multi-Vendor Organisation Structure
- Mandatory vendor assignment for all employees.
- Vendor profiles with GST, PAN, contract dates, banking details, and live employee headcount.
- Soft-deactivation mechanism that preserves historical payroll, tax statements, and attendance records.

### 3.3 Employee Lifecycle & Document Verification
- Multi-step employee onboarding (Vendor selection, Personal details, Contact, Job, Bank & Statutory).
- Strict verification queue: Employees are activated only when mandatory identity proofs pass HR verification.
- Rejection workflow: HR can decline illegible documents with mandatory remarks, triggering employee re-upload.

### 3.4 Attendance & Leave Management
- Daily shift roster with Present, Absent, Half Day, Leave, Weekly Off, and Holiday statuses.
- Month-End Locking: HR reviews and locks the month's attendance. Once locked, edits are blocked to ensure payroll integrity.
- Administrative Unlock: Only Superadmin can unlock a finalized month, requiring an explicit audit reason.
- Leave Synchronization: Approving a leave application automatically updates daily attendance across the date range.

### 3.5 Salary Structures & Payroll Processing
- Configurable compensation components: Basic, HRA, Other Allowances, PF, ESIC, TDS, Advance, and Other Deductions.
- Attendance-Driven Payroll: Calculates payable days (`Paid Days / Working Days × Gross`), adjusts statutory deductions, and generates net take-home amounts.
- Strict Approval Gate: Accountant submits payroll drafts; Superadmin reviews and approves/rejects; payments cannot be recorded until Superadmin signs off.
- Downloadable/Printable Payslips with complete earnings/deductions breakdowns and electronic transfer references.

### 3.6 Inventory & Asset Custody
- Equipment stock tracking across categories: Laptops, Mobiles, SIMs, Tools, Uniforms, and ID Cards.
- Custody handovers with serial numbers, issue dates, and employee acknowledgements.
- Return workflow with condition grading (Good, Damaged, Needs Repair) and automatic stock recovery.
- Exit clearance protection: Employees with active assets cannot be terminated without Superadmin override.

### 3.7 Recruitment & Candidate Pipeline
- Job requisitions with vendor attribution, budget range, and Superadmin approval.
- Candidate progression pipeline: Applied → Shortlisted → Interview Scheduled → Selected → Offered → Joined.
- One-click employee onboarding: Converting a joined candidate creates a pre-populated employee record under the linked vendor.

### 3.8 Governance, Reporting & Audit Logs
- In-app notification center with read/unread tracking and real-time polling.
- Immutable audit log capturing actor, action, timestamp, and before/after payloads for Superadmin oversight.
- Multi-tab report center with CSV exports for Headcount, Salary Registers, and Attendance Logs.

---

## 4. Local Development & Testing

### Installation & Run
```sh
# Install dependencies
npm install

# Run development server
npm run dev

# Run automated test suite
npm run test

# Compile production bundle
npm run build
```

---

&copy; Tech Refresh Solution. Built for enterprise HR operations.
