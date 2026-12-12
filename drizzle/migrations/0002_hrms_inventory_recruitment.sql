-- HRMS inventory and recruitment.

create table public.inventory_items (
  id uuid primary key default gen_random_uuid(),
  item_code text not null unique,
  item_name text not null,
  category text not null,
  serial_number text,
  quantity integer not null default 0 check (quantity >= 0),
  available_quantity integer not null default 0 check (available_quantity >= 0),
  purchase_date date,
  cost numeric(12,2) default 0 check (cost >= 0),
  condition text not null default 'good' check (condition in ('good', 'damaged', 'needs_repair')),
  vendor_id uuid references public.vendors (id),
  status text not null default 'available' check (status in ('available', 'issued', 'under_repair', 'lost', 'scrapped')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.inventory_assignments (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.inventory_items (id),
  employee_id uuid not null references public.employees (id) on delete cascade,
  vendor_id uuid not null references public.vendors (id),
  quantity integer not null default 1 check (quantity > 0),
  issued_by uuid references public.profiles (id),
  issue_date date not null default current_date,
  acknowledgement text,
  status text not null default 'issued' check (status in ('issued', 'returned')),
  returned_date date,
  return_condition text,
  returned_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);

create index inventory_assignments_item_idx on public.inventory_assignments (item_id);
create index inventory_assignments_employee_idx on public.inventory_assignments (employee_id);

-- Stock guard: issuing reduces available stock and must never go negative;
-- returning restores stock.
create or replace function public.guard_inventory_stock()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_available integer;
begin
  if coalesce(old.status, '') is distinct from 'issued' and new.status = 'issued' then
    select available_quantity into v_available from public.inventory_items where id = new.item_id for update;
    if v_available is null or v_available < new.quantity then
      raise exception 'Not enough available stock for this item';
    end if;
    update public.inventory_items
      set available_quantity = available_quantity - new.quantity,
          status = 'issued',
          updated_at = now()
      where id = new.item_id;
  end if;
  if coalesce(old.status, '') = 'issued' and new.status = 'returned' then
    if old.returned_date is not null then
      raise exception 'This assignment has already been returned';
    end if;
    update public.inventory_items
      set available_quantity = available_quantity + old.quantity,
          status = case
            when new.return_condition = 'damaged' then 'under_repair'
            else 'available'
          end,
          condition = coalesce(new.return_condition, condition),
          updated_at = now()
      where id = old.item_id;
  end if;
  return new;
end $$;

create trigger inventory_stock_guard
  before insert or update on public.inventory_assignments
  for each row execute function public.guard_inventory_stock();

create table public.job_openings (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  vendor_id uuid not null references public.vendors (id),
  positions integer not null default 1 check (positions > 0),
  location text,
  salary_min numeric(12,2),
  salary_max numeric(12,2),
  required_skills text,
  description text,
  requested_by uuid references public.profiles (id),
  approval_status text not null default 'pending' check (approval_status in ('pending', 'approved', 'rejected')),
  publication_status text not null default 'draft' check (publication_status in ('draft', 'open', 'closed')),
  approval_remarks text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.candidates (
  id uuid primary key default gen_random_uuid(),
  job_opening_id uuid not null references public.job_openings (id) on delete cascade,
  name text not null,
  email text,
  mobile text,
  status text not null default 'applied' check (status in ('applied', 'shortlisted', 'interview_scheduled', 'selected', 'offered', 'joined', 'rejected', 'on_hold', 'declined')),
  source text not null default 'manual',
  resume_path text,
  notes text,
  offer_approved boolean not null default false,
  status_history jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index candidates_opening_idx on public.candidates (job_opening_id);

create table public.interviews (
  id uuid primary key default gen_random_uuid(),
  candidate_id uuid not null references public.candidates (id) on delete cascade,
  round text not null,
  interviewer text,
  scheduled_at timestamptz,
  mode text,
  feedback text,
  score numeric(3,1),
  result text check (result in ('pending', 'pass', 'fail')),
  next_steps text,
  created_at timestamptz not null default now()
);

-- Job opening approval guard: only superadmin approves or rejects.
create or replace function public.guard_opening_approval()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.approval_status <> coalesce(old.approval_status, 'pending')
     and new.approval_status in ('approved', 'rejected')
     and not has_role(auth.uid(), 'superadmin') then
    raise exception 'Only the Superadmin can approve or reject job openings';
  end if;
  return new;
end $$;

create trigger opening_approval_guard
  before insert or update on public.job_openings
  for each row execute function public.guard_opening_approval();

grant select, insert, update, delete on public.inventory_items to authenticated;
grant all on public.inventory_items to service_role;
grant select, insert, update, delete on public.inventory_assignments to authenticated;
grant all on public.inventory_assignments to service_role;
grant select, insert, update, delete on public.job_openings to authenticated;
grant all on public.job_openings to service_role;
grant select, insert, update, delete on public.candidates to authenticated;
grant all on public.candidates to service_role;
grant select, insert, update, delete on public.interviews to authenticated;
grant all on public.interviews to service_role;

alter table public.inventory_items enable row level security;
alter table public.inventory_assignments enable row level security;
alter table public.job_openings enable row level security;
alter table public.candidates enable row level security;
alter table public.interviews enable row level security;

-- Inventory items: superadmin full; HR full; accountant read;
-- employee sees items assigned to them.
create policy "Superadmin manages inventory"
  on public.inventory_items for all to authenticated
  using (has_role(auth.uid(), 'superadmin'))
  with check (has_role(auth.uid(), 'superadmin'));

create policy "HR manages inventory"
  on public.inventory_items for all to authenticated
  using (has_role(auth.uid(), 'hr'))
  with check (has_role(auth.uid(), 'hr'));

create policy "Accountant reads inventory"
  on public.inventory_items for select to authenticated
  using (has_role(auth.uid(), 'accountant'));

create policy "Employees read their assigned inventory"
  on public.inventory_items for select to authenticated
  using (exists (
    select 1 from public.inventory_assignments a
    where a.item_id = inventory_items.id
      and public.is_own_employee(a.employee_id)
  ));

-- Assignments: superadmin full; HR full; accountant read; employee sees own.
create policy "Superadmin manages assignments"
  on public.inventory_assignments for all to authenticated
  using (has_role(auth.uid(), 'superadmin'))
  with check (has_role(auth.uid(), 'superadmin'));

create policy "HR manages assignments"
  on public.inventory_assignments for all to authenticated
  using (has_role(auth.uid(), 'hr'))
  with check (has_role(auth.uid(), 'hr'));

create policy "Accountant reads assignments"
  on public.inventory_assignments for select to authenticated
  using (has_role(auth.uid(), 'accountant'));

create policy "Employees read their own assignments"
  on public.inventory_assignments for select to authenticated
  using (is_own_employee(employee_id));

-- Job openings: HR creates and maintains; superadmin approves; accountant reads.
create policy "Superadmin manages job openings"
  on public.job_openings for all to authenticated
  using (has_role(auth.uid(), 'superadmin'))
  with check (has_role(auth.uid(), 'superadmin'));

create policy "HR creates job openings"
  on public.job_openings for insert to authenticated
  with check (has_role(auth.uid(), 'hr'));

create policy "HR reads job openings"
  on public.job_openings for select to authenticated
  using (has_role(auth.uid(), 'hr'));

create policy "HR updates job openings"
  on public.job_openings for update to authenticated
  using (has_role(auth.uid(), 'hr'))
  with check (has_role(auth.uid(), 'hr'));

create policy "Accountant reads job openings"
  on public.job_openings for select to authenticated
  using (has_role(auth.uid(), 'accountant'));

-- Candidates: HR manages; superadmin full; accountant reads.
create policy "Superadmin manages candidates"
  on public.candidates for all to authenticated
  using (has_role(auth.uid(), 'superadmin'))
  with check (has_role(auth.uid(), 'superadmin'));

create policy "HR manages candidates"
  on public.candidates for all to authenticated
  using (has_role(auth.uid(), 'hr'))
  with check (has_role(auth.uid(), 'hr'));

create policy "Accountant reads candidates"
  on public.candidates for select to authenticated
  using (has_role(auth.uid(), 'accountant'));

-- Interviews: HR manages; superadmin full; accountant reads.
create policy "Superadmin manages interviews"
  on public.interviews for all to authenticated
  using (has_role(auth.uid(), 'superadmin'))
  with check (has_role(auth.uid(), 'superadmin'));

create policy "HR manages interviews"
  on public.interviews for all to authenticated
  using (has_role(auth.uid(), 'hr'))
  with check (has_role(auth.uid(), 'hr'));

create policy "Accountant reads interviews"
  on public.interviews for select to authenticated
  using (has_role(auth.uid(), 'accountant'));
