-- Check functions: who is signed in, which company, which roles (SEC-003, ARC-007).
-- Every check returns true or false, never null: a check that cannot decide refuses (B-27).
-- They run with raised rights only to read the members and logins tables, and have a fixed
-- search path (SEC-007).

-- The company of this session, from the sign-in token (D-010). Null when there is none.
create or replace function app.current_tenant() returns uuid
language sql stable set search_path = '' as $$
  select nullif(auth.jwt() ->> 'tenant_id', '')::uuid
$$;

-- The signed-in login is active and has set its own password (PLT-008, PLT-010).
create or replace function app.login_active() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select l.active and not l.must_change_password from public.logins l where l.user_id = auth.uid()),
    false)
$$;

-- The session passed the second sign-in step (D-024).
create or replace function app.two_step_done() returns boolean
language sql stable set search_path = '' as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
$$;

-- The person holds this role, active, in this team of the session's company.
create or replace function app.has_role(p_team uuid, p_role text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    app.login_active()
    and exists (
      select 1 from public.members m
      where m.team_id = p_team and m.role = p_role and m.active
        and m.user_id = auth.uid() and m.tenant_id = app.current_tenant()),
    false)
$$;

-- The person holds any active role in this team.
create or replace function app.is_member(p_team uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    app.login_active()
    and exists (
      select 1 from public.members m
      where m.team_id = p_team and m.active
        and m.user_id = auth.uid() and m.tenant_id = app.current_tenant()),
    false)
$$;

-- Admin of this team, and only after the second sign-in step (D-023, D-024).
create or replace function app.is_admin(p_team uuid) returns boolean
language sql stable set search_path = '' as $$
  select app.has_role(p_team, 'admin') and app.two_step_done()
$$;

-- Admin of any team of the session's company: for company settings (CFG-002).
create or replace function app.is_company_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    app.login_active() and app.two_step_done()
    and exists (
      select 1 from public.members m
      where m.role = 'admin' and m.active
        and m.user_id = auth.uid() and m.tenant_id = app.current_tenant()),
    false)
$$;

-- May enter team data (PLT-005): admins always; managers and coordinators with "can enter data".
create or replace function app.can_write(p_team uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    app.is_admin(p_team)
    or (app.login_active()
        and exists (
          select 1 from public.members m
          where m.team_id = p_team and m.active and m.can_write
            and m.role in ('manager', 'coordinator')
            and m.user_id = auth.uid() and m.tenant_id = app.current_tenant())),
    false)
$$;

-- "Today" in the company's time zone (PLT-017).
create or replace function app.today() returns date
language sql stable security definer set search_path = '' as $$
  select (now() at time zone coalesce(
    (select t.time_zone from public.tenants t where t.id = app.current_tenant()), 'UTC'))::date
$$;

-- First month this person may see in a team (PLT-006). Admins: every month.
-- Not a member: nothing (infinity). Others: their "sees from", else the current month.
create or replace function app.first_month(p_team uuid) returns date
language sql stable security definer set search_path = '' as $$
  select case
    when app.is_admin(p_team) then '-infinity'::date
    when not app.is_member(p_team) then 'infinity'::date
    else coalesce(
      (select min(m.sees_from) from public.members m
       where m.team_id = p_team and m.active and m.user_id = auth.uid()),
      date_trunc('month', app.today())::date)
  end
$$;

revoke all on all functions in schema app from public;
grant execute on all functions in schema app to authenticated, service_role;
