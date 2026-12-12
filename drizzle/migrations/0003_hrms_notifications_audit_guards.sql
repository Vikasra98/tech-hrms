-- HRMS notifications, audit logs, system settings, holidays, and business guards.

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  message text,
  type text not null default 'info',
  entity_type text,
  entity_id uuid,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index notifications_user_idx on public.notifications (user_id, created_at desc);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  performed_by uuid references public.profiles (id),
  action text not null,
  entity_type text not null,
  entity_id uuid,
  before_value jsonb,
  after_value jsonb,
  remarks text,
  created_at timestamptz not null default now()
);

create index audit_logs_created_idx on public.audit_logs (created_at desc);

create table public.system_settings (
  key text primary key,
  value jsonb not null,
  updated_by uuid references public.profiles (id),
  updated_at timestamptz not null default now()
);

create table public.holidays (
  id uuid primary key default gen_random_uuid(),
  holiday_date date not null unique,
  name text not null
);

-- Trusted server-side helpers: notifications and audit entries are only
-- written through these SECURITY DEFINER functions.
create or replace function public.create_notification(
  p_user_id uuid,
  p_title text,
  p_message text,
  p_type text default 'info',
  p_entity_type text default null,
  p_entity_id uuid default null
)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.notifications (user_id, title, message, type, entity_type, entity_id)
  values (p_user_id, p_title, p_message, p_type, p_entity_type, p_entity_id);
$$;

create or replace function public.log_audit(
  p_action text,
  p_entity_type text,
  p_entity_id uuid default null,
  p_before jsonb default null,
  p_after jsonb default null,
  p_remarks text default null
)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.audit_logs (performed_by, action, entity_type, entity_id, before_value, after_value, remarks)
  values (auth.uid(), p_action, p_entity_type, p_entity_id, p_before, p_after, p_remarks);
$$;

-- Vendor transfer guard: only the superadmin may move an employee between vendors.
create or replace function public.guard_employee_vendor_transfer()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.vendor_id is distinct from new.vendor_id
     and not has_role(auth.uid(), 'superadmin') then
    raise exception 'Only the Superadmin can transfer an employee to another vendor';
  end if;
  return new;
end $$;

create trigger employee_vendor_transfer_guard
  before update on public.employees
  for each row execute function public.guard_employee_vendor_transfer();

-- Exit guard: an employee cannot be resigned or terminated while inventory is
-- outstanding, unless the superadmin overrides.
create or replace function public.guard_employee_exit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status in ('resigned', 'terminated') and coalesce(old.status, 'draft') not in ('resigned', 'terminated') then
    if exists (
      select 1 from public.inventory_assignments a
      where a.employee_id = new.id and a.status = 'issued'
    ) and not has_role(auth.uid(), 'superadmin') then
      raise exception 'This employee still has outstanding inventory. Return it first, or override as Superadmin with a reason.';
    end if;
  end if;
  return new;
end $$;

create trigger employee_exit_guard
  before update on public.employees
  for each row execute function public.guard_employee_exit();

-- Attendance lock guard: HR and accountant cannot change attendance of a locked
-- month; only the superadmin (after unlocking) can.
create or replace function public.guard_attendance_locked()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_vendor uuid;
  v_date date;
begin
  if tg_op = 'DELETE' then
    v_vendor := old.vendor_id;
    v_date := old.work_date;
  else
    v_vendor := new.vendor_id;
    v_date := new.work_date;
  end if;
  if exists (
    select 1 from public.attendance_locks
    where vendor_id = v_vendor
      and month_date = (date_trunc('month', v_date))::date
      and is_locked
  ) and not has_role(auth.uid(), 'superadmin') then
    raise exception 'Attendance for this month is locked. Only the Superadmin can unlock it.';
  end if;
  return coalesce(new, old);
end $$;

create trigger attendance_lock_guard
  before insert or update or delete on public.attendance
  for each row execute function public.guard_attendance_locked();

grant select, update on public.notifications to authenticated;
grant all on public.notifications to service_role;
grant select on public.audit_logs to authenticated;
grant all on public.audit_logs to service_role;
grant select, insert, update, delete on public.system_settings to authenticated;
grant all on public.system_settings to service_role;
grant select, insert, update, delete on public.holidays to authenticated;
grant all on public.holidays to service_role;
grant execute on function public.create_notification(uuid, text, text, text, text, uuid) to authenticated, service_role;
grant execute on function public.log_audit(text, text, uuid, jsonb, jsonb, text) to authenticated, service_role;

alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;
alter table public.system_settings enable row level security;
alter table public.holidays enable row level security;

create policy "Users read their own notifications"
  on public.notifications for select to authenticated
  using (user_id = auth.uid());

create policy "Users update their own notifications"
  on public.notifications for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "Superadmin reads audit logs"
  on public.audit_logs for select to authenticated
  using (has_role(auth.uid(), 'superadmin'));

create policy "Superadmin manages system settings"
  on public.system_settings for all to authenticated
  using (has_role(auth.uid(), 'superadmin'))
  with check (has_role(auth.uid(), 'superadmin'));

create policy "Authenticated reads system settings"
  on public.system_settings for select to authenticated
  using (true);

create policy "Superadmin manages holidays"
  on public.holidays for all to authenticated
  using (has_role(auth.uid(), 'superadmin'))
  with check (has_role(auth.uid(), 'superadmin'));

create policy "Authenticated reads holidays"
  on public.holidays for select to authenticated
  using (true);
