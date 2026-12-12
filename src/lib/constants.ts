import {
  LayoutDashboard,
  Users,
  Building2,
  UserCircle,
  FileText,
  CalendarCheck,
  CalendarOff,
  Clock,
  DollarSign,
  Wallet,
  CreditCard,
  Receipt,
  Package,
  PackageCheck,
  Briefcase,
  BarChart3,
  PieChart,
  Bell,
  ClipboardList,
  Settings,
  User,
  LogOut,
  type LucideIcon,
} from "lucide-react";

// ─── Roles ────────────────────────────────────────────────────────────────────
export type AppRole = "superadmin" | "hr" | "accountant" | "operator" | "employee";

// ─── Navigation ───────────────────────────────────────────────────────────────
export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  group?: string;
}

export const NAV_ITEMS: Record<AppRole, NavItem[]> = {
  superadmin: [
    { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, group: "Overview" },
    { label: "User Management", href: "/users", icon: Users, group: "Organisation" },
    { label: "Clients & Projects", href: "/vendors", icon: Building2, group: "Organisation" },
    { label: "Employee Management", href: "/employees", icon: UserCircle, group: "People" },
    { label: "Employee Documents", href: "/documents", icon: FileText, group: "People" },
    { label: "Attendance", href: "/attendance", icon: CalendarCheck, group: "Operations" },
    { label: "Leave Management", href: "/leave", icon: CalendarOff, group: "Operations" },
    { label: "Salary Structures", href: "/salary", icon: DollarSign, group: "Finance" },
    { label: "Payroll Management", href: "/payroll", icon: Wallet, group: "Finance" },
    { label: "Billing & Payment", href: "/payments", icon: CreditCard, group: "Finance" },
    { label: "Payslips", href: "/payslips", icon: Receipt, group: "Finance" },
    { label: "Inventory Management", href: "/inventory", icon: Package, group: "Assets" },
    { label: "Recruitment", href: "/recruitment", icon: Briefcase, group: "Hiring" },
    { label: "Reports", href: "/reports", icon: BarChart3, group: "Analytics" },
    { label: "Summary Report", href: "/summary-report", icon: PieChart, group: "Analytics" },
    { label: "Notifications", href: "/notifications", icon: Bell, group: "System" },
    // { label: "Audit Logs", href: "/audit-logs", icon: ClipboardList, group: "System" },
    { label: "System Settings", href: "/settings", icon: Settings, group: "System" },
    { label: "My Profile", href: "/profile", icon: User, group: "Account" },
  ],
  hr: [
    { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, group: "Overview" },
    { label: "Employee Management", href: "/employees", icon: UserCircle, group: "People" },
    { label: "Employee Documents", href: "/documents", icon: FileText, group: "People" },
    { label: "Attendance Sheet", href: "/attendance", icon: CalendarCheck, group: "Operations" },
    { label: "Attendance Corrections", href: "/attendance-corrections", icon: Clock, group: "Operations" },
    { label: "Leave Requests", href: "/leave", icon: CalendarOff, group: "Operations" },
    { label: "Inventory Management", href: "/inventory", icon: Package, group: "Assets" },
    { label: "Inventory Assignments", href: "/inventory-assignments", icon: PackageCheck, group: "Assets" },
    { label: "Recruitment", href: "/recruitment", icon: Briefcase, group: "Hiring" },
    { label: "HR Reports", href: "/reports", icon: BarChart3, group: "Analytics" },
    { label: "Summary Report", href: "/summary-report", icon: PieChart, group: "Analytics" },
    { label: "Notifications", href: "/notifications", icon: Bell, group: "System" },
    { label: "My Profile", href: "/profile", icon: User, group: "Account" },
  ],
  accountant: [
    { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, group: "Overview" },
    { label: "Clients & Projects", href: "/vendors", icon: Building2, group: "Directory" },
    { label: "Employee Directory", href: "/employees", icon: UserCircle, group: "Directory" },
    { label: "Salary Structures", href: "/salary", icon: DollarSign, group: "Payroll" },
    { label: "Payroll Generation", href: "/payroll", icon: Wallet, group: "Payroll" },
    { label: "Payroll Approvals", href: "/payroll-approvals", icon: ClipboardList, group: "Payroll" },
    { label: "Billing & Payment", href: "/payments", icon: CreditCard, group: "Payroll" },
    { label: "Payslips", href: "/payslips", icon: Receipt, group: "Payroll" },
    { label: "Finance Reports", href: "/reports", icon: BarChart3, group: "Analytics" },
    { label: "Summary Report", href: "/summary-report", icon: PieChart, group: "Analytics" },
    { label: "Notifications", href: "/notifications", icon: Bell, group: "System" },
    { label: "My Profile", href: "/profile", icon: User, group: "Account" },
  ],
  operator: [
    { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, group: "Overview" },
    { label: "Clients & Projects", href: "/vendors", icon: Building2, group: "People & Vendors" },
    { label: "Employee Management", href: "/employees", icon: UserCircle, group: "People & Vendors" },
    { label: "Employee Documents", href: "/documents", icon: FileText, group: "People & Vendors" },
    { label: "Attendance Sheet", href: "/attendance", icon: CalendarCheck, group: "Operations" },
    { label: "Attendance Corrections", href: "/attendance-corrections", icon: Clock, group: "Operations" },
    { label: "Leave Management", href: "/leave", icon: CalendarOff, group: "Operations" },
    { label: "Inventory Management", href: "/inventory", icon: Package, group: "Assets" },
    { label: "Inventory Assignments", href: "/inventory-assignments", icon: PackageCheck, group: "Assets" },
    { label: "Recruitment", href: "/recruitment", icon: Briefcase, group: "Hiring" },
    { label: "Payroll Records", href: "/payroll", icon: Wallet, group: "Finance" },
    { label: "Payslips", href: "/payslips", icon: Receipt, group: "Finance" },
    { label: "Summary Report", href: "/summary-report", icon: PieChart, group: "Analytics" },
    { label: "Notifications", href: "/notifications", icon: Bell, group: "System" },
    { label: "My Profile", href: "/profile", icon: User, group: "Account" },
  ],
  employee: [
    { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, group: "Overview" },
    { label: "My Profile", href: "/profile", icon: User, group: "Personal" },
    { label: "My Documents", href: "/my-documents", icon: FileText, group: "Personal" },
    { label: "My Attendance", href: "/my-attendance", icon: CalendarCheck, group: "Personal" },
    { label: "Apply for Leave", href: "/my-leave", icon: CalendarOff, group: "Personal" },
    { label: "Attendance Corrections", href: "/my-corrections", icon: Clock, group: "Personal" },
    { label: "My Payslips", href: "/my-payslips", icon: Receipt, group: "Finance" },
    { label: "My Salary History", href: "/my-salary", icon: DollarSign, group: "Finance" },
    { label: "My Inventory", href: "/my-inventory", icon: Package, group: "Assets" },
    { label: "Notifications", href: "/notifications", icon: Bell, group: "System" },
  ],
};

// ─── Demo Accounts ────────────────────────────────────────────────────────────
export const DEMO_ACCOUNTS = [
  { role: "superadmin" as const, label: "Superadmin", email: "superadmin@techrefresh.demo", password: "TRSDemo@2026!" },
  { role: "hr" as const, label: "HR Staff", email: "hr@techrefresh.demo", password: "HRDemo@2026!" },
  { role: "accountant" as const, label: "Accountant", email: "accountant@techrefresh.demo", password: "ACCTDemo@2026!" },
  { role: "operator" as const, label: "Operator", email: "operator@techrefresh.demo", password: "EMPDemo@2026!" },
] as const;

// ─── Formatting ───────────────────────────────────────────────────────────────
export const INR = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export const ATTENDANCE_STATUS_LABELS: Record<string, string> = {
  present: "Present",
  absent: "Absent",
  half_day: "Half Day",
  leave: "Leave",
  weekly_off: "Weekly Off",
  holiday: "Holiday",
};

export const EMPLOYEE_STATUS_LABELS: Record<string, string> = {
  draft: "Draft",
  active: "Active",
  inactive: "Inactive",
  resigned: "Resigned",
  terminated: "Terminated",
};

export const PAYROLL_STATUS_LABELS: Record<string, string> = {
  draft: "Draft",
  submitted: "Submitted",
  approved: "Approved",
  rejected: "Rejected",
};

export const PAYMENT_STATUS_LABELS: Record<string, string> = {
  pending: "Pending",
  paid: "Paid",
  on_hold: "On Hold",
};

export const DOC_VERIFICATION_LABELS: Record<string, string> = {
  pending: "Pending",
  verified: "Verified",
  rejected: "Rejected",
};

export const DOCUMENT_TYPES = [
  "Aadhaar Card",
  "PAN Card",
  "Address Proof",
  "Educational Certificates",
  "Experience / Relieving Letter",
  "Bank Passbook / Cancelled Cheque",
  "Passport-Size Photograph",
  "Offer / Appointment Letter",
  "Police Verification",
  "Other",
] as const;

export const INVENTORY_CATEGORIES = [
  "Laptop",
  "Mobile",
  "SIM",
  "Uniform",
  "ID Card",
  "Tools",
  "Other",
] as const;

export const DEPARTMENTS = [
  "Administration",
  "Human Resources",
  "Finance",
  "Operations",
  "IT",
  "Sales",
  "Marketing",
  "Security",
  "Housekeeping",
  "Logistics",
] as const;

export const DESIGNATIONS = [
  "Manager",
  "Team Lead",
  "Senior Executive",
  "Executive",
  "Associate",
  "Trainee",
  "Supervisor",
  "Technician",
  "Operator",
  "Guard",
  "Housekeeping Staff",
  "Driver",
] as const;
