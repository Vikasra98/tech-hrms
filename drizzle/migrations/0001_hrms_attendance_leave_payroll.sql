-- HRMS attendance, leave, salary structures and payroll.

create table public.attendance (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees (id) on delete cascade,
  vendor_id uuid not null references public.vendors (id),
  work_date date not null,
  status text not null check (status in ('present', 'absent', 'half_day', 'leave', 'weekly_off', 'holiday')),
  check_in time,
  check_out time,
  working_hours numeric(4,2),
  remarks text,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (employee_id, work_date)
);

create index attendance_vendor_date_idx on public.attendance (vendor_id, work_date);

create table public.attendance_locks (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendors (id),
  month_date date not null,
  is_locked boolean not null default false,
  locked_by uuid references public.profiles (id),
  locked_at timestamptz,
  unlocked_by uuid references public.profiles (id),
  unlocked_at timestamptz,
  unlock_reason text,
  unique (vendor_id, month_date)
);

create table public.attendance_corrections (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees (id) on delete cascade,
  vendor_id uuid not null references public.vendors (id),
  work_date date not null,
  requested_status text not null,
  reason text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewed_by uuid references public.profiles (id),
  reviewed_at timestamptz,
  remarks text,
  created_at timestamptz not null default now()
);

create table public.leave_policies (
  id uuid primary key default gen_random_uuid(),
  leave_type text not null unique,
  annual_days numeric(4,1) not null default 0,
  is_paid boolean not null default true,
  description text,
  created_at timestamptz not null default now()
);

create table public.leave_requests (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees (id) on delete cascade,
  vendor_id uuid not null references public.vendors (id),
  leave_type text not null,
  start_date date not null,
  end_date date not null,
  days numeric(4,1) not null,
  reason text not null,
  attachment_path text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  reviewed_by uuid references public.profiles (id),
  reviewed_at timestamptz,
  remarks text,
  created_at timestamptz not null default now()
);

create index leave_requests_employee_idx on public.leave_requests (employee_id);

create table public.salary_structures (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees (id) on delete cascade,
  vendor_id uuid not null references public.vendors (id),
  effective_from date not null,
  basic numeric(12,2) not null default 0 check (basic >= 0),
  hra numeric(12,2) not null default 0 check (hra >= 0),
  other_allowances numeric(12,2) not null default 0 check (other_allowances >= 0),
  pf_deduction numeric(12,2) not null default 0 check (pf_deduction >= 0),
  esic_deduction numeric(12,2) not null default 0 check (esic_deduction >= 0),
  tds numeric(12,2) not null default 0 check (tds >= 0),
  advance_recovery numeric(12,2) not null default 0 check (advance_recovery >= 0),
  other_deductions numeric(12,2) not null default 0 check (other_deductions >= 0),
  gross numeric(12,2) generated always as (basic + hra + other_allowances) stored,
  total_deductions numeric(12,2) generated always as (pf_deduction + esic_deduction + tds + advance_recovery + other_deductions) stored,
  net numeric(12,2) generated always as (basic + hra + other_allowances - pf_deduction - esic_deduction - tds - advance_recovery - other_deductions) stored,
  check (net >= 0),
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  unique (employee_id, effective_from)
);

create index salary_structures_employee_idx on public.salary_structures (employee_id, effective_from desc);

create table public.payrolls (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendors (id),
  payroll_month date not null,
  working_days numeric(4,1) not null,
  status text not null default 'draft' check (status in ('draft', 'submitted', 'approved', 'rejected')),
  submitted_by uuid references public.profiles (id),
  submitted_at timestamptz,
  approved_by uuid references public.profiles (id),
  approved_at timestamptz,
  rejection_reason text,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  unique (vendor_id, payroll_month)
);

create table public.payroll_items (
  id uuid primary key default gen_random_uuid(),
  payroll_id uuid not null references public.payrolls (id) on delete cascade,
  employee_id uuid not null references public.employees (id) on delete cascade,
  vendor_id uuid not null references public.vendors (id),
  working_days numeric(4,1) not null,
  paid_days numeric(4,1) not null,
  unpaid_days numeric(4,1) not null default 0,
  monthly_gross numeric(12,2) not null,
  prorated_gross numeric(12,2) not null,
  additional_earnings numeric(12,2) not null default 0 check (additional_earnings >= 0),
  pf numeric(12,2) not null default 0 check (pf >= 0),
  esic numeric(12,2) not null default 0 check (esic >= 0),
  tds numeric(12,2) not null default 0 check (tds >= 0),
  advance_recovery numeric(12,2) not null default 0 check (advance_recovery >= 0),
  other_deductions numeric(12,2) not null default 0 check (other_deductions >= 0),
  total_deductions numeric(12,2) not null default 0,
  net_salary numeric(12,2) not null,
  payment_status text not null default 'pending' check (payment_status in ('pending', 'paid', 'on_hold')),
  payment_date date,
  payment_mode text check (payment_mode in ('bank_transfer', 'cash', 'cheque')),
  payment_reference text,
  payment_remarks text,
  unique (payroll_id, employee_id)
);

create index payroll_items_payroll_idx on public.payroll_items (payroll_id);

-- Payroll status guard: only superadmin approves/rejects or edits approved payroll;
-- only accountant/superadmin submit.
create or replace function public.guard_payroll_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'approved' and coalesce(old.status, 'draft') is distinct from 'approved'
     and not has_role(auth.uid(), 'superadmin') then
    raise exception 'Only the Superadmin can approve payroll';
  end if;
  if coalesce(old.status, 'draft') = 'approved' and new.status is distinct from 'approved'
     and not has_role(auth.uid(), 'superadmin') then
    raise exception 'Approved payroll can only be changed by the Superadmin';
  end if;
  if new.status = 'submitted' and coalesce(old.status, 'draft') = 'draft'
     and not (has_role(auth.uid(), 'accountant') or has_role(auth.uid(), 'superadmin')) then
    raise exception 'Only the Accountant can submit payroll for approval';
  end if;
  return new;
end $$;

create trigger payroll_status_guard
  before insert or update on public.payrolls
  for each row execute function public.guard_payroll_status();

-- Payment guard: payments only after superadmin approval, by accountant/superadmin.
create or replace function public.guard_payment_recorded()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_payroll_status text;
begin
  if new.payment_status = 'paid' and coalesce(old.payment_status, 'pending') is distinct from 'paid' then
    select status into v_payroll_status from public.payrolls where id = new.payroll_id;
    if v_payroll_status is distinct from 'approved' then
      raise exception 'Payment can only be recorded after the Superadmin approves the payroll';
    end if;
    if not (has_role(auth.uid(), 'accountant') or has_role(auth.uid(), 'superadmin')) then
      raise exception 'Only the Accountant can record payments';
    end if;
  end if;
  return new;
end $$;

create trigger payment_recorded_guard
  before update on public.payroll_items
  for each row execute function public.guard_payment_recorded();

grant select, insert, update, delete on public.attendance to authenticated;
grant all on public.attendance to service_role;
grant select, insert, update, delete on public.attendance_locks to authenticated;
grant all on public.attendance_locks to service_role;
grant select, insert, update, delete on public.attendance_corrections to authenticated;
grant all on public.attendance_corrections to service_role;
grant select, insert, update, delete on public.leave_policies to authenticated;
grant all on public.leave_policies to service_role;
grant select, insert, update, delete on public.leave_requests to authenticated;
grant all on public.leave_requests to service_role;
grant select, insert, update, delete on public.salary_structures to authenticated;
grant all on public.salary_structures to service_role;
grant select, insert, update, delete on public.payrolls to authenticated;
grant all on public.payrolls to service_role;
grant select, insert, update, delete on public.payroll_items to authenticated;
grant all on public.payroll_items to service_role;

alter table public.attendance enable row level security;
alter table public.attendance_locks enable row level security;
alter table public.attendance_corrections enable row level security;
alter table public.leave_policies enable row level security;
alter table public.leave_requests enable row level security;
alter table public.salary_structures enable row level security;
alter table public.payrolls enable row level security;
alter table public.payroll_items enable row level security;

-- Attendance: superadmin full; HR full; accountant read; employee own rows.
create policy "Superadmin manages attendance"
  on public.attendance for all to authenticated
  using (has_role(auth.uid(), 'superadmin'))
  with check (has_role(auth.uid(), 'superadmin'));

create policy "HR manages attendance"
  on public.attendance for all to authenticated
  using (has_role(auth.uid(), 'hr'))
  with check (has_role(auth.uid(), 'hr'));

create policy "Accountant reads attendance"
  on public.attendance for select to authenticated
  using (has_role(auth.uid(), 'accountant'));

create policy "Employees read their own attendance"
  on public.attendance for select to authenticated
  using (is_own_employee(employee_id));

-- Locks: HR locks months; superadmin full; accountant read.
create policy "Superadmin manages attendance locks"
  on public.attendance_locks for all to authenticated
  using (has_role(auth.uid(), 'superadmin'))
  with check (has_role(auth.uid(), 'superadmin'));

create policy "HR manages attendance locks"
  on public.attendance_locks for all to authenticated
  using (has_role(auth.uid(), 'hr'))
  with check (has_role(auth.uid(), 'hr'));

create policy "Accountant reads attendance locks"
  on public.attendance_locks for select to authenticated
  using (has_role(auth.uid(), 'accountant'));

-- Corrections: HR reviews; employees submit and view their own.
create policy "Superadmin manages attendance corrections"
  on public.attendance_corrections for all to authenticated
  using (has_role(auth.uid(), 'superadmin'))
  with check (has_role(auth.uid(), 'superadmin'));

create policy "HR reviews attendance corrections"
  on public.attendance_corrections for select to authenticated
  using (has_role(auth.uid(), 'hr'));

create policy "HR updates attendance corrections"
  on public.attendance_corrections for update to authenticated
  using (has_role(auth.uid(), 'hr'))
  with check (has_role(auth.uid(), 'hr'));

create policy "Accountant reads attendance corrections"
  on public.attendance_corrections for select to authenticated
  using (has_role(auth.uid(), 'accountant'));

create policy "Employees read their own corrections"
  on public.attendance_corrections for select to authenticated
  using (is_own_employee(employee_id));

create policy "Employees submit corrections"
  on public.attendance_corrections for insert to authenticated
  with check (is_own_employee(employee_id));

-- Leave policies: superadmin manages, everyone reads.
create policy "Superadmin manages leave policies"
  on public.leave_policies for all to authenticated
  using (has_role(auth.uid(), 'superadmin'))
  with check (has_role(auth.uid(), 'superadmin'));

create policy "Authenticated reads leave policies"
  on public.leave_policies for select to authenticated
  using (true);

-- Leave requests: HR reviews; employees apply, view and cancel their own.
create policy "Superadmin manages leave requests"
  on public.leave_requests for all to authenticated
  using (has_role(auth.uid(), 'superadmin'))
  with check (has_role(auth.uid(), 'superadmin'));

create policy "HR reads leave requests"
  on public.leave_requests for select to authenticated
  using (has_role(auth.uid(), 'hr'));

create policy "HR reviews leave requests"
  on public.leave_requests for update to authenticated
  using (has_role(auth.uid(), 'hr'))
  with check (has_role(auth.uid(), 'hr'));

create policy "Accountant reads leave requests"
  on public.leave_requests for select to authenticated
  using (has_role(auth.uid(), 'accountant'));

create policy "Employees read their own leave requests"
  on public.leave_requests for select to authenticated
  using (is_own_employee(employee_id));

create policy "Employees apply for leave"
  on public.leave_requests for insert to authenticated
  with check (is_own_employee(employee_id));

create policy "Employees cancel pending leave"
  on public.leave_requests for update to authenticated
  using (is_own_employee(employee_id) and status = 'pending')
  with check (is_own_employee(employee_id));

-- Salary structures: accountant manages; HR reads; employee sees own.
create policy "Superadmin manages salary structures"
  on public.salary_structures for all to authenticated
  using (has_role(auth.uid(), 'superadmin'))
  with check (has_role(auth.uid(), 'superadmin'));

create policy "HR reads salary structures"
  on public.salary_structures for select to authenticated
  using (has_role(auth.uid(), 'hr'));

create policy "Accountant manages salary structures"
  on public.salary_structures for all to authenticated
  using (has_role(auth.uid(), 'accountant'))
  with check (has_role(auth.uid(), 'accountant'));

create policy "Employees read their own salary structures"
  on public.salary_structures for select to authenticated
  using (is_own_employee(employee_id));

-- Payrolls: accountant creates and submits; superadmin approves; HR reads.
create policy "Superadmin manages payrolls"
  on public.payrolls for all to authenticated
  using (has_role(auth.uid(), 'superadmin'))
  with check (has_role(auth.uid(), 'superadmin'));

create policy "HR reads payrolls"
  on public.payrolls for select to authenticated
  using (has_role(auth.uid(), 'hr'));

create policy "Accountant manages payrolls"
  on public.payrolls for all to authenticated
  using (has_role(auth.uid(), 'accountant'))
  with check (has_role(auth.uid(), 'accountant'));

-- Payroll items: accountant manages; HR reads; employee sees own payslips.
create policy "Superadmin manages payroll items"
  on public.payroll_items for all to authenticated
  using (has_role(auth.uid(), 'superadmin'))
  with check (has_role(auth.uid(), 'superadmin'));

create policy "HR reads payroll items"
  on public.payroll_items for select to authenticated
  using (has_role(auth.uid(), 'hr'));

create policy "Accountant manages payroll items"
  on public.payroll_items for all to authenticated
  using (has_role(auth.uid(), 'accountant'))
  with check (has_role(auth.uid(), 'accountant'));

create policy "Employees read their own payslips"
  on public.payroll_items for select to authenticated
  using (is_own_employee(employee_id));
