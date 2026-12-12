import type { AppRole } from "./constants";

/** Modules in the HRMS and what each role can do. */
export type Permission = "read" | "create" | "update" | "delete" | "approve";

export type Module =
  | "dashboard"
  | "users"
  | "vendors"
  | "employees"
  | "employee_documents"
  | "attendance"
  | "attendance_corrections"
  | "leave"
  | "salary"
  | "payroll"
  | "payments"
  | "payslips"
  | "inventory"
  | "inventory_assignments"
  | "recruitment"
  | "reports"
  | "notifications"
  | "audit_logs"
  | "settings"
  | "profile";

const ALL: Permission[] = ["read", "create", "update", "delete", "approve"];
const CRUD: Permission[] = ["read", "create", "update", "delete"];
const CRU: Permission[] = ["read", "create", "update"];
const RU: Permission[] = ["read", "update"];
const R: Permission[] = ["read"];
const RA: Permission[] = ["read", "approve"];

/**
 * Central permission matrix.
 * If a module is absent for a role, access is denied entirely.
 */
export const PERMISSION_MATRIX: Record<AppRole, Partial<Record<Module, Permission[]>>> = {
  superadmin: {
    dashboard: ALL,
    users: ALL,
    vendors: ALL,
    employees: ALL,
    employee_documents: ALL,
    attendance: ALL,
    attendance_corrections: RA,
    leave: RA,
    salary: ALL,
    payroll: RA,
    payments: RU,
    payslips: R,
    inventory: ALL,
    inventory_assignments: ALL,
    recruitment: ALL,
    reports: R,
    notifications: R,
    audit_logs: R,
    settings: ALL,
    profile: RU,
  },
  hr: {
    dashboard: R,
    vendors: R,
    employees: CRU,
    employee_documents: CRU,
    attendance: CRUD,
    attendance_corrections: RA,
    leave: RA,
    salary: R,
    payroll: R,
    inventory: CRU,
    inventory_assignments: CRU,
    recruitment: CRU,
    reports: R,
    notifications: R,
    profile: RU,
  },
  accountant: {
    dashboard: R,
    vendors: R,
    employees: R,
    employee_documents: R,
    attendance: R,
    leave: R,
    salary: CRU,
    payroll: CRU,
    payments: RU,
    payslips: R,
    reports: R,
    notifications: R,
    profile: RU,
  },
  operator: {
    dashboard: ALL,
    vendors: CRU,
    employees: CRU,
    employee_documents: CRU,
    attendance: CRUD,
    attendance_corrections: CRU,
    leave: CRU,
    salary: R,
    payroll: R,
    payments: R,
    payslips: R,
    inventory: CRU,
    inventory_assignments: CRU,
    recruitment: CRU,
    reports: R,
    notifications: R,
    profile: RU,
  },
  employee: {
    dashboard: R,
    employees: R, // own record only (enforced by RLS)
    employee_documents: ["read", "create", "update"], // own docs
    attendance: R,
    attendance_corrections: ["read", "create"],
    leave: ["read", "create"],
    salary: R,
    payslips: R,
    inventory: R,
    notifications: R,
    profile: RU,
  },
};

/**
 * Check if a role has a specific permission on a module.
 */
export function hasPermission(role: AppRole, module: Module, permission: Permission): boolean {
  const perms = PERMISSION_MATRIX[role]?.[module];
  return perms?.includes(permission) ?? false;
}

/**
 * Check if a role can access a module at all (has any permission).
 */
export function canAccess(role: AppRole, module: Module): boolean {
  return !!PERMISSION_MATRIX[role]?.[module]?.length;
}

/**
 * Map a route path to its module for permission checking.
 */
export function routeToModule(path: string): Module | null {
  const map: Record<string, Module> = {
    "/dashboard": "dashboard",
    "/users": "users",
    "/vendors": "vendors",
    "/employees": "employees",
    "/documents": "employee_documents",
    "/attendance": "attendance",
    "/attendance-corrections": "attendance_corrections",
    "/leave": "leave",
    "/salary": "salary",
    "/payroll": "payroll",
    "/payroll-approvals": "payroll",
    "/payments": "payments",
    "/payslips": "payslips",
    "/inventory": "inventory",
    "/inventory-assignments": "inventory_assignments",
    "/recruitment": "recruitment",
    "/reports": "reports",
    "/summary-report": "reports",
    "/notifications": "notifications",
    "/audit-logs": "audit_logs",
    "/settings": "settings",
    "/profile": "profile",
    // Employee-specific routes
    "/my-documents": "employee_documents",
    "/my-attendance": "attendance",
    "/my-leave": "leave",
    "/my-corrections": "attendance_corrections",
    "/my-payslips": "payslips",
    "/my-salary": "salary",
    "/my-inventory": "inventory",
  };
  // Match the first path segment
  const base = "/" + (path.split("/").filter(Boolean)[0] ?? "");
  return map[base] ?? null;
}
