-- Who may read and change the platform tables (SEC-001 to SEC-004, ARC-007).
-- Pattern: company first, then team and role, each action separately. Anything not granted
-- here is refused. Writes to settings, month locks, logins and the logs go only through
-- functions (003) or server functions.

-- ---------------------------------------------------------------------------------------------
-- Table and column rights for signed-in people (the policies below then pick the rows).
-- ---------------------------------------------------------------------------------------------
grant select on public.tenants, public.teams, public.members, public.current_company,
                public.logins, public.login_log, public.settings, public.month_locks,
                public.audit_log
  to authenticated;

-- Company settings an admin may change (CFG-002); code and currency are fixed.
grant update (name, time_zone, fy_start_month, role_names) on public.tenants to authenticated;

-- Members: admins add people and change role, active, can enter data, sees from (PLT-003..006).
-- The company is set by the database; the email and team never change after adding.
grant insert (team_id, email, name, role, active, can_write, sees_from) on public.members to authenticated;
grant update (name, role, active, can_write, sees_from) on public.members to authenticated;

-- A person picks which of their companies they work in (PLT-009).
grant insert (user_id, tenant_id), update (tenant_id) on public.current_company to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Look-ups used by the policies below. They read members with raised rights, because the
-- person's own rules would hide rows of other companies (switching) or other people.
-- ---------------------------------------------------------------------------------------------
-- The person is an active member of this company, with an active login.
create or replace function app.is_in_company(p_tenant uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    app.login_active()
    and exists (select 1 from public.members m
                where m.user_id = auth.uid() and m.tenant_id = p_tenant and m.active),
    false)
$$;

-- The caller is an admin of a team, in the session's company, that this person belongs to.
create or replace function app.admin_of_person(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    exists (select 1 from public.members m
            where m.user_id = p_user and m.tenant_id = app.current_tenant()
              and app.is_admin(m.team_id)),
    false)
$$;

revoke all on function app.is_in_company(uuid), app.admin_of_person(uuid) from public;
grant execute on function app.is_in_company(uuid), app.admin_of_person(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------------------------
-- Companies: see your own company; company admins change its settings.
-- ---------------------------------------------------------------------------------------------
create policy tenants_read on public.tenants for select to authenticated
  using (id = app.current_tenant() and app.login_active());

create policy tenants_change on public.tenants for update to authenticated
  using (id = app.current_tenant() and app.is_company_admin())
  with check (id = app.current_tenant() and app.is_company_admin());

-- ---------------------------------------------------------------------------------------------
-- Teams: see the teams you belong to. Teams are created by the setup script.
-- ---------------------------------------------------------------------------------------------
create policy teams_read on public.teams for select to authenticated
  using (tenant_id = app.current_tenant() and app.is_member(id));

-- ---------------------------------------------------------------------------------------------
-- Members: see your own rows; admins see and manage their team's rows.
-- ---------------------------------------------------------------------------------------------
create policy members_read on public.members for select to authenticated
  using (tenant_id = app.current_tenant()
         and ((user_id = auth.uid() and app.login_active()) or app.is_admin(team_id)));

create policy members_add on public.members for insert to authenticated
  with check (tenant_id = app.current_tenant() and app.is_admin(team_id));

create policy members_change on public.members for update to authenticated
  using (tenant_id = app.current_tenant() and app.is_admin(team_id))
  with check (tenant_id = app.current_tenant() and app.is_admin(team_id));

-- ---------------------------------------------------------------------------------------------
-- Current company: your own row, and only a company you are an active member of.
-- ---------------------------------------------------------------------------------------------
create policy current_company_read on public.current_company for select to authenticated
  using (user_id = auth.uid());

create policy current_company_add on public.current_company for insert to authenticated
  with check (user_id = auth.uid() and app.is_in_company(tenant_id));

create policy current_company_change on public.current_company for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and app.is_in_company(tenant_id));

-- ---------------------------------------------------------------------------------------------
-- Logins: your own; admins see the logins of people in their team. Changed only by the
-- login server function (PLT-011).
-- ---------------------------------------------------------------------------------------------
create policy logins_read on public.logins for select to authenticated
  using (user_id = auth.uid() or app.admin_of_person(user_id));

create policy login_log_read on public.login_log for select to authenticated
  using (tenant_id = app.current_tenant() and app.is_admin(team_id));

-- ---------------------------------------------------------------------------------------------
-- Settings and month locks: every member of the team reads them; changes only through
-- save_setting, lock_month and unlock_month.
-- ---------------------------------------------------------------------------------------------
create policy settings_read on public.settings for select to authenticated
  using (tenant_id = app.current_tenant() and app.is_member(team_id));

create policy month_locks_read on public.month_locks for select to authenticated
  using (tenant_id = app.current_tenant() and app.is_member(team_id));

-- ---------------------------------------------------------------------------------------------
-- Audit log: admins of the team; company-level changes (no team) to company admins.
-- Nobody can change it (PLT-013).
-- ---------------------------------------------------------------------------------------------
create policy audit_log_read on public.audit_log for select to authenticated
  using (tenant_id = app.current_tenant()
         and (app.is_admin(team_id) or (team_id is null and app.is_company_admin())));
