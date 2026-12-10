-- Platform tables: companies, teams, members, logins, settings, month locks, audit.
-- Specs: PLT-001 to PLT-015, SEC-001, SEC-002, CFG-002 · Architecture: ARC-004, ARC-005

-- ---------------------------------------------------------------------------------------------
-- A new table gives nobody any rights (SEC-001). Undo Supabase's default grants for tables and
-- functions created by migrations from now on.
-- ---------------------------------------------------------------------------------------------
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke execute on functions from public, anon, authenticated;

-- Private schema for check functions and internal helpers. Not exposed through the API.
create schema if not exists app;
revoke all on schema app from public;
grant usage on schema app to authenticated, service_role;

-- ---------------------------------------------------------------------------------------------
-- Companies (PLT-001, CFG-002). Company-level settings are columns: set once, not versioned.
-- ---------------------------------------------------------------------------------------------
create table public.tenants (
  id             uuid primary key default gen_random_uuid(),
  code           text not null unique check (code ~ '^[a-z0-9]{2,20}$'),
  name           text not null check (length(trim(name)) between 1 and 100),
  time_zone      text not null default 'Asia/Kolkata',
  currency       text not null default 'INR' check (currency = 'INR'),
  fy_start_month smallint not null default 4 check (fy_start_month between 1 and 12),
  role_names     jsonb not null default
    '{"admin":"Admin","manager":"Sales Manager","coordinator":"Sales Coordinator","executive":"Sales Executive"}',
  created_at     timestamptz not null default now()
);

-- ---------------------------------------------------------------------------------------------
-- Teams (PLT-002). unique (tenant_id, id) lets other tables link to a team of the same company.
-- ---------------------------------------------------------------------------------------------
create table public.teams (
  id         uuid primary key default gen_random_uuid(),
  tenant_id  uuid not null references public.tenants(id) on delete restrict,
  name       text not null check (length(trim(name)) between 1 and 60),
  team_type  text not null check (team_type in ('rentals')),
  created_at timestamptz not null default now(),
  unique (tenant_id, name),
  unique (tenant_id, id)
);

-- ---------------------------------------------------------------------------------------------
-- Members: one row per person, team and role (PLT-003, PLT-005, PLT-006, D-007, D-023).
-- user_id is filled at first sign-in by claim_access().
-- ---------------------------------------------------------------------------------------------
create table public.members (
  id         uuid primary key default gen_random_uuid(),
  tenant_id  uuid not null,
  team_id    uuid not null,
  user_id    uuid references auth.users(id) on delete set null,
  email      text not null check (email = lower(trim(email)) and email like '%_@_%'),
  name       text not null check (length(trim(name)) between 1 and 80),
  role       text not null check (role in ('admin', 'manager', 'coordinator', 'executive')),
  active     boolean not null default true,
  can_write  boolean not null default false,
  sees_from  date check (sees_from = date_trunc('month', sees_from)::date),
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  foreign key (tenant_id, team_id) references public.teams(tenant_id, id) on delete restrict,
  unique (team_id, email, role),
  -- An executive never enters team data (PLT-005).
  constraint executive_never_writes check (role <> 'executive' or not can_write)
);
create index members_user_idx on public.members (user_id) where active;
create index members_email_idx on public.members (email) where user_id is null;

-- The company a person in several companies is working in (PLT-009).
create table public.current_company (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  tenant_id  uuid not null references public.tenants(id) on delete cascade,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------------------------
-- Logins (PLT-008, PLT-010). One row per person, across companies.
-- ---------------------------------------------------------------------------------------------
create table public.logins (
  user_id              uuid primary key references auth.users(id) on delete cascade,
  auth_method          text not null check (auth_method in ('google', 'password')),
  username             text unique check (username ~ '^[a-z0-9.]{3,30}$'),
  must_change_password boolean not null default false,
  active               boolean not null default true,
  last_login_at        timestamptz,
  created_at           timestamptz not null default now(),
  created_by           uuid,
  -- A username exists exactly when the login uses a password.
  constraint username_iff_password check ((auth_method = 'password') = (username is not null))
);

-- Every login action (PLT-011, SEC-012). Written only by server functions.
create table public.login_log (
  id           bigint generated always as identity primary key,
  tenant_id    uuid not null,
  team_id      uuid not null,
  at           timestamptz not null default now(),
  by_user      uuid,
  action       text not null check (action in
                 ('create', 'reset', 'deactivate', 'reactivate', 'grant_admin', 'remove_admin')),
  target_user  uuid,
  target_label text,
  foreign key (tenant_id, team_id) references public.teams(tenant_id, id) on delete restrict
);
create index login_log_team_idx on public.login_log (team_id, at desc);

-- ---------------------------------------------------------------------------------------------
-- Settings by month (PLT-012, CFG-001, D-014). One row per version; "version" detects a
-- conflicting save.
-- ---------------------------------------------------------------------------------------------
create table public.settings (
  id         uuid primary key default gen_random_uuid(),
  tenant_id  uuid not null,
  team_id    uuid not null,
  key        text not null check (key ~ '^[a-z][a-z0-9_.]{1,60}$'),
  from_month date not null check (from_month = date_trunc('month', from_month)::date),
  value      jsonb not null,
  version    integer not null default 1,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  foreign key (tenant_id, team_id) references public.teams(tenant_id, id) on delete restrict,
  unique (team_id, key, from_month)
);

-- ---------------------------------------------------------------------------------------------
-- Month locks (PLT-015, D-013).
-- ---------------------------------------------------------------------------------------------
create table public.month_locks (
  tenant_id uuid not null,
  team_id   uuid not null,
  month     date not null check (month = date_trunc('month', month)::date),
  locked_at timestamptz not null default now(),
  locked_by uuid,
  primary key (team_id, month),
  foreign key (tenant_id, team_id) references public.teams(tenant_id, id) on delete restrict
);

-- ---------------------------------------------------------------------------------------------
-- Audit log (PLT-013, SEC-012). Written only by triggers and functions; never changed.
-- ---------------------------------------------------------------------------------------------
create table public.audit_log (
  id         bigint generated always as identity primary key,
  tenant_id  uuid not null,
  team_id    uuid,
  at         timestamptz not null default now(),
  user_id    uuid,
  user_label text,
  action     text not null check (action in
               ('insert', 'update', 'delete', 'soft_delete', 'restore', 'lock', 'unlock')),
  table_name text not null,
  row_id     text,
  row_label  text,
  reason     text,
  changes    jsonb not null default '{}'
);
create index audit_log_team_idx on public.audit_log (team_id, at desc);

-- ---------------------------------------------------------------------------------------------
-- Row-level security on, and no rights for anyone until 004 grants them (SEC-001).
-- ---------------------------------------------------------------------------------------------
alter table public.tenants         enable row level security;
alter table public.teams           enable row level security;
alter table public.members         enable row level security;
alter table public.current_company enable row level security;
alter table public.logins          enable row level security;
alter table public.login_log       enable row level security;
alter table public.settings        enable row level security;
alter table public.month_locks     enable row level security;
alter table public.audit_log       enable row level security;

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
