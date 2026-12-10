-- Shared mechanisms every module reuses (ARC-005): stamping rows, audit, last-admin guard,
-- month lock, delete and restore, settings by month, first sign-in.
-- Specs: PLT-003, PLT-004, PLT-012 to PLT-015, SEC-002, SEC-004, SEC-012

-- ---------------------------------------------------------------------------------------------
-- Stamp rows (SEC-002): on insert the company comes from the session and "created by/at" are
-- set; on update the company, team and creation fields can never change. Works on any table:
-- it only touches the columns the table has.
-- ---------------------------------------------------------------------------------------------
create or replace function app.stamp_row() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  n jsonb := to_jsonb(new);
  o jsonb;
  patch jsonb := '{}';
  k text;
begin
  if tg_op = 'INSERT' then
    if app.current_tenant() is not null then
      patch := patch || jsonb_build_object('tenant_id', app.current_tenant());
    elsif n ->> 'tenant_id' is null then
      raise exception 'There is no company in this session.' using errcode = '42501';
    end if;
    if n ? 'created_at' then patch := patch || jsonb_build_object('created_at', now()); end if;
    if n ? 'created_by' then patch := patch || jsonb_build_object('created_by', auth.uid()); end if;
  else
    o := to_jsonb(old);
    foreach k in array array['tenant_id', 'team_id', 'created_at', 'created_by'] loop
      if n ? k and (n -> k) is distinct from (o -> k) then
        raise exception 'The % of a record cannot be changed.', k using errcode = '42501';
      end if;
    end loop;
  end if;
  if n ? 'updated_at' then patch := patch || jsonb_build_object('updated_at', now()); end if;
  if n ? 'updated_by' then patch := patch || jsonb_build_object('updated_by', auth.uid()); end if;
  new := jsonb_populate_record(new, patch);
  return new;
end $$;

-- ---------------------------------------------------------------------------------------------
-- Audit (PLT-013): who, when, and each changed field's old and new value. Attached AFTER
-- insert/update/delete. The optional trigger argument names the column used as the row label.
-- ---------------------------------------------------------------------------------------------
create or replace function app.audit_row() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  o jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  n jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  r jsonb := coalesce(n, o);
  diff jsonb := '{}';
  act text := lower(tg_op);
  k text;
begin
  if tg_op = 'UPDATE' then
    for k in select jsonb_object_keys(n) loop
      if k not in ('updated_at', 'updated_by', 'version') and (o -> k) is distinct from (n -> k) then
        diff := diff || jsonb_build_object(k, jsonb_build_array(o -> k, n -> k));
      end if;
    end loop;
    if diff = '{}' then return null; end if;
    if o ->> 'deleted_at' is null and n ->> 'deleted_at' is not null then act := 'soft_delete';
    elsif o ->> 'deleted_at' is not null and n ->> 'deleted_at' is null then act := 'restore';
    end if;
  else
    diff := r;
  end if;

  insert into public.audit_log (tenant_id, team_id, user_id, user_label, action, table_name, row_id, row_label, changes)
  values (
    coalesce(r ->> 'tenant_id', r ->> 'id')::uuid,
    case when tg_table_name = 'teams' then (r ->> 'id')::uuid else (r ->> 'team_id')::uuid end,
    auth.uid(),
    (select u.email from auth.users u where u.id = auth.uid()),
    act,
    tg_table_name,
    r ->> 'id',
    r ->> coalesce(tg_argv[0], 'id'),
    diff);
  return null;
end $$;

-- ---------------------------------------------------------------------------------------------
-- A team always keeps at least one active admin (PLT-011, D-023).
-- ---------------------------------------------------------------------------------------------
create or replace function app.keep_one_admin() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.role = 'admin' and old.active
     and (tg_op = 'DELETE' or new.role <> 'admin' or not new.active)
     and not exists (
       select 1 from public.members m
       where m.team_id = old.team_id and m.role = 'admin' and m.active and m.id <> old.id) then
    raise exception 'A team must keep at least one active admin.' using errcode = '23514';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;

-- ---------------------------------------------------------------------------------------------
-- Month lock guard (PLT-015, D-013). Attached BEFORE insert/update/delete on monthly tables;
-- the trigger argument names the date column that decides the month.
-- ---------------------------------------------------------------------------------------------
create or replace function app.guard_locked_month() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  col text := tg_argv[0];
  team uuid := coalesce((to_jsonb(new) ->> 'team_id'), (to_jsonb(old) ->> 'team_id'))::uuid;
  m date;
begin
  foreach m in array array[
    case when tg_op <> 'INSERT' then date_trunc('month', (to_jsonb(old) ->> col)::date)::date end,
    case when tg_op <> 'DELETE' then date_trunc('month', (to_jsonb(new) ->> col)::date)::date end] loop
    if m is not null and exists (select 1 from public.month_locks l where l.team_id = team and l.month = m) then
      raise exception '% is locked. Ask an admin to unlock it.', to_char(m, 'Mon-YYYY') using errcode = '42501';
    end if;
  end loop;
  return case when tg_op = 'DELETE' then old else new end;
end $$;

-- ---------------------------------------------------------------------------------------------
-- Triggers on the platform tables
-- ---------------------------------------------------------------------------------------------
create trigger members_stamp  before insert or update on public.members  for each row execute function app.stamp_row();
create trigger members_admin  before update or delete on public.members  for each row execute function app.keep_one_admin();
create trigger members_audit  after insert or update or delete on public.members for each row execute function app.audit_row('name');
create trigger settings_stamp before insert or update on public.settings for each row execute function app.stamp_row();
create trigger settings_audit after insert or update or delete on public.settings for each row execute function app.audit_row('key');
create trigger teams_audit    after insert or update or delete on public.teams   for each row execute function app.audit_row('name');
create trigger tenants_audit  after insert or update on public.tenants           for each row execute function app.audit_row('name');

-- The company's time zone must be a real one (CFG-002).
create or replace function app.check_time_zone() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names z where z.name = new.time_zone) then
    raise exception 'Unknown time zone: %', new.time_zone using errcode = '22023';
  end if;
  return new;
end $$;
create trigger tenants_time_zone before insert or update of time_zone on public.tenants
  for each row execute function app.check_time_zone();

-- ---------------------------------------------------------------------------------------------
-- Delete and restore (PLT-014). A module registers each record type here; nobody has a DELETE
-- right on business tables. "who" = 'writer' (anyone who can enter data) or 'admin'.
-- ---------------------------------------------------------------------------------------------
create table app.deletable_tables (
  table_name   text primary key,
  label_column text not null default 'id',
  who          text not null default 'writer' check (who in ('writer', 'admin'))
);

create or replace function public.soft_delete(p_table text, p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  reg app.deletable_tables;
  team uuid;
begin
  select * into reg from app.deletable_tables where table_name = p_table;
  if not found then
    raise exception 'This kind of record cannot be deleted.' using errcode = '42501';
  end if;
  execute format('select team_id from public.%I where id = $1 and tenant_id = $2 and deleted_at is null', p_table)
    into team using p_id, app.current_tenant();
  -- "Not found" and "not allowed" give the same answer (SEC-007).
  if team is null
     or not (case when reg.who = 'admin' then app.is_admin(team) else app.can_write(team) end) then
    raise exception 'Record not found.' using errcode = 'P0002';
  end if;
  execute format('update public.%I set deleted_at = now(), deleted_by = auth.uid() where id = $1', p_table)
    using p_id;
end $$;

create or replace function public.restore(p_table text, p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  team uuid;
begin
  if not exists (select 1 from app.deletable_tables where table_name = p_table) then
    raise exception 'This kind of record cannot be restored.' using errcode = '42501';
  end if;
  execute format(
    'select team_id from public.%I where id = $1 and tenant_id = $2
       and deleted_at is not null and deleted_at > now() - interval ''30 days''', p_table)
    into team using p_id, app.current_tenant();
  if team is null or not app.is_admin(team) then
    raise exception 'Record not found, or deleted more than 30 days ago.' using errcode = 'P0002';
  end if;
  execute format('update public.%I set deleted_at = null, deleted_by = null where id = $1', p_table)
    using p_id;
end $$;

-- The Deleted list (PLT-014): everything deleted in the last 30 days in a team. Admins only.
create or replace function public.deleted_list(p_team uuid)
returns table (table_name text, id uuid, label text, deleted_at timestamptz, deleted_by uuid)
language plpgsql stable security definer set search_path = '' as $$
declare
  reg app.deletable_tables;
begin
  if not app.is_admin(p_team) then return; end if;
  for reg in select * from app.deletable_tables order by 1 loop
    return query execute format(
      'select %L::text, id, (%I)::text, deleted_at, deleted_by from public.%I
        where team_id = $1 and tenant_id = $2 and deleted_at > now() - interval ''30 days''',
      reg.table_name, reg.label_column, reg.table_name)
      using p_team, app.current_tenant();
  end loop;
end $$;

-- ---------------------------------------------------------------------------------------------
-- Settings by month (PLT-012, D-014). Admins only. A save names the version it started from;
-- if someone saved in between, it is refused.
-- ---------------------------------------------------------------------------------------------
create or replace function public.save_setting(
  p_team uuid, p_key text, p_from_month date, p_value jsonb, p_expected_version integer)
returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v integer;
begin
  if not app.is_admin(p_team) then
    raise exception 'Only an admin can change settings.' using errcode = '42501';
  end if;
  if p_expected_version is null then
    insert into public.settings (team_id, key, from_month, value)
    values (p_team, p_key, p_from_month, p_value)
    on conflict (team_id, key, from_month) do nothing
    returning version into v;
  else
    update public.settings s
       set value = p_value, version = s.version + 1
     where s.team_id = p_team and s.key = p_key and s.from_month = p_from_month
       and s.tenant_id = app.current_tenant() and s.version = p_expected_version
    returning s.version into v;
  end if;
  if v is null then
    raise exception 'Settings were changed by someone else. Reload and try again.' using errcode = '40001';
  end if;
  return v;
end $$;

-- The value in force for a month: the latest version from that month or earlier (PLT-012).
-- Defaults are applied by the rules package.
create or replace function public.setting_in_force(p_team uuid, p_key text, p_month date) returns jsonb
language sql stable security definer set search_path = '' as $$
  select s.value from public.settings s
   where app.is_member(p_team)
     and s.team_id = p_team and s.tenant_id = app.current_tenant()
     and s.key = p_key and s.from_month <= date_trunc('month', p_month)::date
   order by s.from_month desc
   limit 1
$$;

-- ---------------------------------------------------------------------------------------------
-- Month lock and unlock (PLT-015). Admins only; both are audited, unlock with a reason.
-- ---------------------------------------------------------------------------------------------
create or replace function public.lock_month(p_team uuid, p_month date) returns void
language plpgsql security definer set search_path = '' as $$
declare
  m date := date_trunc('month', p_month)::date;
begin
  if not app.is_admin(p_team) then
    raise exception 'Only an admin can lock a month.' using errcode = '42501';
  end if;
  insert into public.month_locks (tenant_id, team_id, month, locked_by)
  values (app.current_tenant(), p_team, m, auth.uid())
  on conflict do nothing;
  insert into public.audit_log (tenant_id, team_id, user_id, action, table_name, row_label)
  values (app.current_tenant(), p_team, auth.uid(), 'lock', 'month_locks', to_char(m, 'Mon-YYYY'));
end $$;

create or replace function public.unlock_month(p_team uuid, p_month date, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  m date := date_trunc('month', p_month)::date;
begin
  if not app.is_admin(p_team) then
    raise exception 'Only an admin can unlock a month.' using errcode = '42501';
  end if;
  if coalesce(length(trim(p_reason)), 0) < 3 then
    raise exception 'Give a reason for unlocking.' using errcode = '22023';
  end if;
  delete from public.month_locks l where l.team_id = p_team and l.month = m;
  insert into public.audit_log (tenant_id, team_id, user_id, action, table_name, row_label, reason)
  values (app.current_tenant(), p_team, auth.uid(), 'unlock', 'month_locks', to_char(m, 'Mon-YYYY'), trim(p_reason));
end $$;

-- ---------------------------------------------------------------------------------------------
-- First sign-in (PLT-004): link the person's member rows to their login by their verified email,
-- once. After this, access follows the user id only (SEC-009). Returns how many rows were linked.
-- The app then refreshes the session so the token hook can add the company.
-- ---------------------------------------------------------------------------------------------
create or replace function public.claim_access() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  u record;
  linked integer;
begin
  select au.email, au.email_confirmed_at, au.raw_app_meta_data ->> 'provider' as provider
    into u from auth.users au where au.id = auth.uid();
  if u.email is null or u.email_confirmed_at is null then
    return 0;
  end if;
  update public.members m set user_id = auth.uid()
   where m.email = lower(u.email) and m.user_id is null;
  get diagnostics linked = row_count;
  if u.provider = 'google' then
    insert into public.logins (user_id, auth_method) values (auth.uid(), 'google')
    on conflict (user_id) do nothing;
  end if;
  update public.logins l set last_login_at = now() where l.user_id = auth.uid();
  return linked;
end $$;

-- ---------------------------------------------------------------------------------------------
-- Function rights: signed-in people only; never anonymous (SEC-001).
-- ---------------------------------------------------------------------------------------------
revoke all on function
  public.soft_delete(text, uuid), public.restore(text, uuid), public.deleted_list(uuid),
  public.save_setting(uuid, text, date, jsonb, integer), public.setting_in_force(uuid, text, date),
  public.lock_month(uuid, date), public.unlock_month(uuid, date, text), public.claim_access()
from public, anon;
grant execute on function
  public.soft_delete(text, uuid), public.restore(text, uuid), public.deleted_list(uuid),
  public.save_setting(uuid, text, date, jsonb, integer), public.setting_in_force(uuid, text, date),
  public.lock_month(uuid, date), public.unlock_month(uuid, date, text), public.claim_access()
to authenticated;

revoke all on all functions in schema app from public;
grant execute on all functions in schema app to authenticated, service_role;
revoke all on app.deletable_tables from public, anon, authenticated;
