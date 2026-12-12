-- HRMS foundation: role enum, profiles, user roles, and security helper functions.
create type public.app_role as enum ('superadmin', 'hr', 'accountant', 'employee');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  email text not null default '',
  avatar_url text,
  created_at timestamptz not null default now()
);

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.app_role not null,
  unique (user_id, role)
);

create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_roles
    where user_id = _user_id
      and role = _role
  )
$$;

create or replace function public.current_role()
returns app_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.user_roles where user_id = auth.uid() limit 1
$$;

-- Profiles: users see and edit their own; superadmin manages all.
grant select, insert, update, delete on public.profiles to authenticated;
grant all on public.profiles to service_role;
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;

alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;

create policy "Users can view their own profile"
  on public.profiles for select to authenticated
  using (id = auth.uid());

create policy "Users can update their own profile"
  on public.profiles for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

create policy "Superadmin manages all profiles"
  on public.profiles for all to authenticated
  using (has_role(auth.uid(), 'superadmin'))
  with check (has_role(auth.uid(), 'superadmin'));

create policy "Superadmin reads all roles"
  on public.user_roles for select to authenticated
  using (has_role(auth.uid(), 'superadmin'));

grant execute on function public.has_role(uuid, app_role) to authenticated, service_role;
grant execute on function public.current_role() to authenticated, service_role;

-- HRMS core: vendors, employees, employee documents with role-based RLS.
create table public.vendors (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  contact_person text,
  mobile text,
  email text,
  address text,
  city text,
  state text,
  pincode text,
  gst_number text,
  pan_number text,
  bank_account_name text,
  bank_account_number text,
  bank_ifsc text,
  contract_start_date date,
  contract_end_date date,
  agreement_path text,
  gst_cert_path text,
  pan_doc_path text,
  status text not null default 'active' check (status in ('active', 'inactive')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.employees (
  id uuid primary key default gen_random_uuid(),
  employee_code text not null unique,
  vendor_id uuid not null references public.vendors (id),
  user_id uuid references public.profiles (id) on delete set null,
  full_name text not null,
  father_spouse_name text,
  date_of_birth date,
  gender text check (gender in ('male', 'female', 'other')),
  marital_status text,
  blood_group text,
  mobile text,
  email text,
  current_address text,
  permanent_address text,
  emergency_contact_name text,
  emergency_contact_phone text,
  designation text,
  department text,
  date_of_joining date not null default current_date,
  employment_type text not null default 'permanent' check (employment_type in ('permanent', 'contract')),
  work_location text,
  reporting_person text,
  status text not null default 'draft' check (status in ('draft', 'active', 'inactive', 'resigned', 'terminated')),
  bank_account_holder text,
  bank_account_number text,
  bank_ifsc text,
  bank_name text,
  pan_number text,
  aadhaar_number text,
  uan_number text,
  pf_number text,
  esic_number text,
  photo_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index employees_vendor_idx on public.employees (vendor_id);
create index employees_status_idx on public.employees (status);

create table public.employee_documents (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees (id) on delete cascade,
  document_type text not null,
  file_path text,
  file_name text,
  mime_type text,
  file_size bigint,
  uploaded_by uuid references public.profiles (id),
  uploaded_at timestamptz not null default now(),
  verification_status text not null default 'pending' check (verification_status in ('pending', 'verified', 'rejected')),
  reviewed_by uuid references public.profiles (id),
  reviewed_at timestamptz,
  remarks text,
  created_at timestamptz not null default now()
);

create index employee_documents_employee_idx on public.employee_documents (employee_id);

create or replace function public.is_own_employee(_employee_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.employees
    where id = _employee_id
      and user_id = auth.uid()
  )
$$;

grant select, insert, update, delete on public.vendors to authenticated;
grant all on public.vendors to service_role;
grant select, insert, update, delete on public.employees to authenticated;
grant all on public.employees to service_role;
grant select, insert, update, delete on public.employee_documents to authenticated;
grant all on public.employee_documents to service_role;
grant execute on function public.is_own_employee(uuid) to authenticated, service_role;

alter table public.vendors enable row level security;
alter table public.employees enable row level security;
alter table public.employee_documents enable row level security;

-- Vendors: superadmin manages; HR and accountant read-only.
create policy "Superadmin manages vendors"
  on public.vendors for all to authenticated
  using (has_role(auth.uid(), 'superadmin'))
  with check (has_role(auth.uid(), 'superadmin'));

create policy "HR and accountant read vendors"
  on public.vendors for select to authenticated
  using (has_role(auth.uid(), 'hr') or has_role(auth.uid(), 'accountant'));

-- Employees: superadmin full; HR create/read/update; accountant read; employee own row.
create policy "Superadmin manages employees"
  on public.employees for all to authenticated
  using (has_role(auth.uid(), 'superadmin'))
  with check (has_role(auth.uid(), 'superadmin'));

create policy "HR reads all employees"
  on public.employees for select to authenticated
  using (has_role(auth.uid(), 'hr'));

create policy "HR creates employees"
  on public.employees for insert to authenticated
  with check (has_role(auth.uid(), 'hr'));

create policy "HR updates employees"
  on public.employees for update to authenticated
  using (has_role(auth.uid(), 'hr'))
  with check (has_role(auth.uid(), 'hr'));

create policy "Accountant reads employees"
  on public.employees for select to authenticated
  using (has_role(auth.uid(), 'accountant'));

create policy "Employees read their own record"
  on public.employees for select to authenticated
  using (user_id = auth.uid());

-- Documents: superadmin full; HR full; accountant read; employee sees own and
-- can upload or replace their own documents.
create policy "Superadmin manages documents"
  on public.employee_documents for all to authenticated
  using (has_role(auth.uid(), 'superadmin'))
  with check (has_role(auth.uid(), 'superadmin'));

create policy "HR manages documents"
  on public.employee_documents for all to authenticated
  using (has_role(auth.uid(), 'hr'))
  with check (has_role(auth.uid(), 'hr'));

create policy "Accountant reads documents"
  on public.employee_documents for select to authenticated
  using (has_role(auth.uid(), 'accountant'));

create policy "Employees read their own documents"
  on public.employee_documents for select to authenticated
  using (is_own_employee(employee_id));

create policy "Employees upload their own documents"
  on public.employee_documents for insert to authenticated
  with check (is_own_employee(employee_id));

create policy "Employees replace their rejected documents"
  on public.employee_documents for update to authenticated
  using (is_own_employee(employee_id) and verification_status = 'rejected')
  with check (is_own_employee(employee_id));
