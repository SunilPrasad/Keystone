-- Rentals core: roster and pay, monthly targets and history, deals, and the month summary.
-- Specs: RNT-OV-004, RNT-OV-007, RNT-OV-008, RNT-TGT-001 to RNT-TGT-005, RNT-DEAL-001 to RNT-DEAL-007
-- Settings used (team level, by month, PLT-012): rentals.deal_types, rentals.deal_logging_start,
-- rentals.multiples, rentals.weekly_off, rentals.planning_net_per_deal, rentals.movein_ready_days,
-- rentals.manager_sees_all_deals, rentals.manager_sees_salary_totals, rentals.manager_sees_individual_pay

-- ---------------------------------------------------------------------------------------------
-- Audit: optionally hide the values of private columns (RNT-OV-008). The second trigger argument
-- is a comma list of columns whose old and new values are recorded only as "changed".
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
  private text[] := string_to_array(coalesce(tg_argv[1], ''), ',');
begin
  if tg_op = 'UPDATE' then
    for k in select jsonb_object_keys(n) loop
      if k not in ('updated_at', 'updated_by', 'version') and (o -> k) is distinct from (n -> k) then
        diff := diff || jsonb_build_object(k,
          case when k = any(private) then to_jsonb('changed'::text) else jsonb_build_array(o -> k, n -> k) end);
      end if;
    end loop;
    if diff = '{}' then return null; end if;
    if o ->> 'deleted_at' is null and n ->> 'deleted_at' is not null then act := 'soft_delete';
    elsif o ->> 'deleted_at' is not null and n ->> 'deleted_at' is null then act := 'restore';
    end if;
  else
    diff := r;
    foreach k in array private loop
      if diff ? k and diff ->> k is not null then diff := diff || jsonb_build_object(k, 'set'); end if;
    end loop;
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
    r ->> coalesce(nullif(tg_argv[0], ''), 'id'),
    diff);
  return null;
end $$;

-- ---------------------------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------------------------

-- The roster: one row per person per stint (RNT-OV-004).
create table public.rentals_roster (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null,
  team_id     uuid not null,
  name        text not null check (length(trim(name)) between 1 and 60),
  designation text not null default '' check (length(designation) <= 40),
  seat        text not null check (seat in ('manager', 'executive', 'coordinator', 'none')),
  joined_on   date not null,
  left_on     date check (left_on is null or left_on >= joined_on),
  in_pod_pay  boolean not null default false,
  can_close   boolean not null default false,
  member_id   uuid references public.members(id) on delete set null,
  created_at  timestamptz not null default now(),
  created_by  uuid,
  updated_at  timestamptz not null default now(),
  updated_by  uuid,
  foreign key (tenant_id, team_id) references public.teams(tenant_id, id) on delete restrict,
  unique (tenant_id, team_id, id),
  -- Only Manager and Sales Executive seats can be in Pod Pay (RNT-TGT-003).
  constraint pod_pay_seats check (not in_pod_pay or seat in ('manager', 'executive'))
);

-- Fixed pay by month: a change starts on the 1st and past months keep theirs (RNT-OV-004, D-030).
create table public.rentals_roster_pay (
  id         uuid primary key default gen_random_uuid(),
  tenant_id  uuid not null,
  team_id    uuid not null,
  roster_id  uuid not null,
  from_month date not null check (from_month = date_trunc('month', from_month)::date),
  fixed      integer not null check (fixed between 0 and 10000000),
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  foreign key (tenant_id, team_id, roster_id) references public.rentals_roster(tenant_id, team_id, id) on delete cascade,
  unique (roster_id, from_month)
);

-- One row per team and month: the admin's target override and, before deal logging, the typed history.
create table public.rentals_months (
  tenant_id         uuid not null,
  team_id           uuid not null,
  month             date not null check (month = date_trunc('month', month)::date),
  target_override   integer check (target_override between 0 and 1000000000),
  history_brokerage integer check (history_brokerage between 0 and 1000000000),
  history_rented    integer check (history_rented between 0 and 100000),
  updated_at        timestamptz not null default now(),
  updated_by        uuid,
  foreign key (tenant_id, team_id) references public.teams(tenant_id, id) on delete restrict,
  primary key (team_id, month)
);

-- Finance budget by month: admins only (RNT-TGT-004).
create table public.rentals_budgets (
  tenant_id  uuid not null,
  team_id    uuid not null,
  month      date not null check (month = date_trunc('month', month)::date),
  amount     integer not null check (amount between 0 and 1000000000),
  updated_at timestamptz not null default now(),
  updated_by uuid,
  foreign key (tenant_id, team_id) references public.teams(tenant_id, id) on delete restrict,
  primary key (team_id, month)
);

-- Deals (RNT-DEAL-001). Net is always gross × share (RNT-DEAL-002).
create table public.rentals_deals (
  id               uuid primary key default gen_random_uuid(),
  tenant_id        uuid not null,
  team_id          uuid not null,
  property         text not null check (length(trim(property)) between 1 and 120),
  renter           text check (renter is null or length(renter) <= 80),
  deal_type        text not null check (length(deal_type) between 1 and 40),
  closer_id        uuid not null,
  coordinator_id   uuid,
  gross            integer not null default 0 check (gross between 0 and 100000000),
  share            numeric(5, 4) not null check (share between 0 and 1),
  net              integer generated always as (round(gross * share)::integer) stored,
  deal_date        date not null,
  status           text not null default 'open' check (status in ('open', 'collected')),
  collected_on     date,
  move_in          date not null,
  maintenance_done date,
  paperwork_done   date,
  zoho_ref         text check (zoho_ref is null or length(zoho_ref) <= 40),
  deleted_at       timestamptz,
  deleted_by       uuid,
  created_at       timestamptz not null default now(),
  created_by       uuid,
  updated_at       timestamptz not null default now(),
  updated_by       uuid,
  foreign key (tenant_id, team_id) references public.teams(tenant_id, id) on delete restrict,
  foreign key (tenant_id, team_id, closer_id) references public.rentals_roster(tenant_id, team_id, id) on delete restrict,
  foreign key (tenant_id, team_id, coordinator_id) references public.rentals_roster(tenant_id, team_id, id) on delete restrict,
  constraint status_matches_collected check ((status = 'collected') = (collected_on is not null)),
  constraint move_in_not_before_deal check (move_in >= deal_date)
);
create index rentals_deals_month_idx on public.rentals_deals (team_id, deal_date) where deleted_at is null;

-- ---------------------------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------------------------

-- A team setting in force for a month, without the membership check (for triggers and summaries).
create or replace function app.rentals_setting(p_team uuid, p_key text, p_month date) returns jsonb
language sql stable security definer set search_path = '' as $$
  select s.value from public.settings s
   where s.team_id = p_team and s.key = p_key and s.from_month <= date_trunc('month', p_month)::date
   order by s.from_month desc
   limit 1
$$;

-- The first month deals are entered one by one (CFG-003).
create or replace function app.rentals_logging_start(p_team uuid) returns date
language sql stable security definer set search_path = '' as $$
  select coalesce((app.rentals_setting(p_team, 'rentals.deal_logging_start', 'infinity') ->> 'month')::date, '-infinity')
$$;

-- The roster rows linked to the signed-in person in this team.
create or replace function app.rentals_my_roster_ids(p_team uuid) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select r.id from public.rentals_roster r
    join public.members m on m.id = r.member_id
   where r.team_id = p_team and m.user_id = auth.uid() and m.active and m.tenant_id = app.current_tenant()
$$;

-- A boolean team switch in force today, with its default.
create or replace function app.rentals_switch(p_team uuid, p_key text, p_default boolean) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((app.rentals_setting(p_team, p_key, app.today()) ->> 'on')::boolean, p_default)
$$;

-- May see the team's salary totals (Pod Pay, Team Salary): admins; managers while the switch is on.
create or replace function app.rentals_sees_pay_totals(p_team uuid) returns boolean
language sql stable set search_path = '' as $$
  select app.is_admin(p_team)
      or (app.has_role(p_team, 'manager') and app.rentals_switch(p_team, 'rentals.manager_sees_salary_totals', true))
$$;

-- Fixed pay of a roster row in force in a month.
create or replace function app.rentals_fixed_in_force(p_roster uuid, p_month date) returns integer
language sql stable security definer set search_path = '' as $$
  select p.fixed from public.rentals_roster_pay p
   where p.roster_id = p_roster and p.from_month <= date_trunc('month', p_month)::date
   order by p.from_month desc limit 1
$$;

-- Fixed pay for the days on the roster in a month (RNT-TGT-002).
create or replace function app.rentals_month_fixed(p_roster uuid, p_month date) returns integer
language sql stable security definer set search_path = '' as $$
  with m as (
    select date_trunc('month', p_month)::date as first,
           (date_trunc('month', p_month) + interval '1 month - 1 day')::date as last)
  select coalesce(round(
           app.rentals_fixed_in_force(r.id, m.first)::numeric
           * greatest(0, least(coalesce(r.left_on, m.last), m.last) - greatest(r.joined_on, m.first) + 1)
           / (m.last - m.first + 1))::integer, 0)
    from public.rentals_roster r, m
   where r.id = p_roster
$$;

-- ---------------------------------------------------------------------------------------------
-- Deal checks (RNT-DEAL-002 to RNT-DEAL-005, RNT-TGT-001)
-- ---------------------------------------------------------------------------------------------
create or replace function app.rentals_check_deal() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  types jsonb := app.rentals_setting(new.team_id, 'rentals.deal_types', new.deal_date);
  t jsonb;
  start date := app.rentals_logging_start(new.team_id);
  today date := coalesce(app.today(), current_date);
begin
  -- Status and collected date always agree (RNT-DEAL-004).
  if tg_op = 'INSERT' then
    if new.collected_on is not null then new.status := 'collected';
    elsif new.status = 'collected' then new.collected_on := today;
    end if;
  elsif new.status is distinct from old.status then
    if new.status = 'collected' then new.collected_on := coalesce(new.collected_on, today);
    else new.collected_on := null;
    end if;
  elsif new.collected_on is distinct from old.collected_on then
    new.status := case when new.collected_on is null then 'open' else 'collected' end;
  end if;

  -- Months before deal logging use typed history (RNT-TGT-001).
  if new.deal_date < start then
    raise exception 'Deals before % are entered as monthly history.', to_char(start, 'Mon-YYYY') using errcode = '23514';
  end if;

  -- The type must be one of the team's deal types in force (CFG-007).
  select e.value into t from jsonb_array_elements(coalesce(types, '[]')) as e where e.value ->> 'name' = new.deal_type;
  if t is null then
    raise exception '"%" is not one of this team''s deal types.', new.deal_type using errcode = '23514';
  end if;
  if coalesce((t ->> 'no_brokerage')::boolean, false) then
    new.gross := 0;
    new.share := 0;
  end if;

  -- The closer is on the roster on the deal date, in a closing seat or marked "can close".
  if not exists (
       select 1 from public.rentals_roster r
        where r.id = new.closer_id and r.team_id = new.team_id
          and r.joined_on <= new.deal_date and (r.left_on is null or r.left_on >= new.deal_date)
          and (r.seat in ('manager', 'executive', 'coordinator') or r.can_close)) then
    raise exception 'The closer is not on the roster on the deal date.' using errcode = '23514';
  end if;

  if new.coordinator_id is not null and not exists (
       select 1 from public.rentals_roster r
        where r.id = new.coordinator_id and r.team_id = new.team_id and r.seat = 'coordinator'
          and r.joined_on <= new.deal_date and (r.left_on is null or r.left_on >= new.deal_date)) then
    raise exception 'The coordinator is not on the roster on the deal date.' using errcode = '23514';
  end if;
  return new;
end $$;

-- Pay changes start on the 1st (D-030): enforced by the from_month check. A roster row's seat may
-- not change once it has deals or pay in a closed month; that history comes with spec 16.

-- ---------------------------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------------------------
create trigger a_stamp before insert or update on public.rentals_roster      for each row execute function app.stamp_row();
create trigger z_audit after insert or update or delete on public.rentals_roster for each row execute function app.audit_row('name');
create trigger a_stamp before insert or update on public.rentals_roster_pay  for each row execute function app.stamp_row();
create trigger z_audit after insert or update or delete on public.rentals_roster_pay for each row execute function app.audit_row('from_month');
create trigger a_stamp before insert or update on public.rentals_months      for each row execute function app.stamp_row();
create trigger b_lock  before insert or update or delete on public.rentals_months for each row execute function app.guard_locked_month('month');
create trigger z_audit after insert or update or delete on public.rentals_months for each row execute function app.audit_row('month');
create trigger a_stamp before insert or update on public.rentals_budgets     for each row execute function app.stamp_row();
create trigger z_audit after insert or update or delete on public.rentals_budgets for each row execute function app.audit_row('month');
create trigger a_stamp before insert or update on public.rentals_deals       for each row execute function app.stamp_row();
create trigger b_lock  before insert or update or delete on public.rentals_deals for each row execute function app.guard_locked_month('deal_date');
create trigger c_check before insert or update on public.rentals_deals       for each row execute function app.rentals_check_deal();
create trigger z_audit after insert or update or delete on public.rentals_deals for each row execute function app.audit_row('property', 'renter');

insert into app.deletable_tables (table_name, label_column, who) values ('rentals_deals', 'property', 'writer');

-- ---------------------------------------------------------------------------------------------
-- Rights and rules (SEC-001: nothing until granted here)
-- ---------------------------------------------------------------------------------------------
alter table public.rentals_roster     enable row level security;
alter table public.rentals_roster_pay enable row level security;
alter table public.rentals_months     enable row level security;
alter table public.rentals_budgets    enable row level security;
alter table public.rentals_deals      enable row level security;
revoke all on public.rentals_roster, public.rentals_roster_pay, public.rentals_months,
              public.rentals_budgets, public.rentals_deals from anon, authenticated;

grant select on public.rentals_roster, public.rentals_roster_pay, public.rentals_months,
                public.rentals_budgets, public.rentals_deals to authenticated;
grant insert (team_id, name, designation, seat, joined_on, left_on, in_pod_pay, can_close, member_id),
      update (name, designation, seat, joined_on, left_on, in_pod_pay, can_close, member_id)
   on public.rentals_roster to authenticated;
grant insert (team_id, roster_id, from_month, fixed), update (fixed) on public.rentals_roster_pay to authenticated;
grant insert (team_id, month, target_override, history_brokerage, history_rented),
      update (target_override, history_brokerage, history_rented) on public.rentals_months to authenticated;
grant insert (team_id, month, amount), update (amount) on public.rentals_budgets to authenticated;
grant insert (team_id, property, renter, deal_type, closer_id, coordinator_id, gross, share, deal_date,
              status, collected_on, move_in, maintenance_done, paperwork_done, zoho_ref),
      update (property, renter, deal_type, closer_id, coordinator_id, gross, share, deal_date,
              status, collected_on, move_in, maintenance_done, paperwork_done, zoho_ref)
   on public.rentals_deals to authenticated;

-- Roster: admins, managers and coordinators see the team's roster; executives their own row.
create policy roster_read on public.rentals_roster for select to authenticated
  using (tenant_id = app.current_tenant()
         and (app.is_admin(team_id) or app.has_role(team_id, 'manager') or app.has_role(team_id, 'coordinator')
              or id in (select app.rentals_my_roster_ids(team_id))));
create policy roster_add on public.rentals_roster for insert to authenticated
  with check (tenant_id = app.current_tenant() and app.is_admin(team_id));
create policy roster_change on public.rentals_roster for update to authenticated
  using (tenant_id = app.current_tenant() and app.is_admin(team_id))
  with check (tenant_id = app.current_tenant() and app.is_admin(team_id));

-- Fixed pay (RNT-OV-007, D-019): admins; a manager always sees Sales Executives' pay, and
-- everyone's while "Show individual salary details" is on.
create policy roster_pay_read on public.rentals_roster_pay for select to authenticated
  using (tenant_id = app.current_tenant()
         and (app.is_admin(team_id)
              or (app.has_role(team_id, 'manager')
                  and (app.rentals_switch(team_id, 'rentals.manager_sees_individual_pay', false)
                       or exists (select 1 from public.rentals_roster r
                                   where r.id = roster_id and r.seat = 'executive')))));
create policy roster_pay_add on public.rentals_roster_pay for insert to authenticated
  with check (tenant_id = app.current_tenant() and app.is_admin(team_id));
create policy roster_pay_change on public.rentals_roster_pay for update to authenticated
  using (tenant_id = app.current_tenant() and app.is_admin(team_id))
  with check (tenant_id = app.current_tenant() and app.is_admin(team_id));

-- Months (override, history): everyone in the team reads; admins write.
create policy months_read on public.rentals_months for select to authenticated
  using (tenant_id = app.current_tenant() and app.is_member(team_id) and month >= app.first_month(team_id));
create policy months_add on public.rentals_months for insert to authenticated
  with check (tenant_id = app.current_tenant() and app.is_admin(team_id));
create policy months_change on public.rentals_months for update to authenticated
  using (tenant_id = app.current_tenant() and app.is_admin(team_id))
  with check (tenant_id = app.current_tenant() and app.is_admin(team_id));

-- Finance budget: admins only.
create policy budgets_read on public.rentals_budgets for select to authenticated
  using (tenant_id = app.current_tenant() and app.is_admin(team_id));
create policy budgets_add on public.rentals_budgets for insert to authenticated
  with check (tenant_id = app.current_tenant() and app.is_admin(team_id));
create policy budgets_change on public.rentals_budgets for update to authenticated
  using (tenant_id = app.current_tenant() and app.is_admin(team_id))
  with check (tenant_id = app.current_tenant() and app.is_admin(team_id));

-- Deals (RNT-DEAL-007): admins all; managers and coordinators all while "Manager sees all deals"
-- is on, else their own; executives the deals they closed. Always within visible months.
create policy deals_read on public.rentals_deals for select to authenticated
  using (tenant_id = app.current_tenant() and deleted_at is null
         and deal_date >= app.first_month(team_id)
         and (app.is_admin(team_id)
              or ((app.has_role(team_id, 'manager') or app.has_role(team_id, 'coordinator'))
                  and (app.rentals_switch(team_id, 'rentals.manager_sees_all_deals', true)
                       or closer_id in (select app.rentals_my_roster_ids(team_id))
                       or coordinator_id in (select app.rentals_my_roster_ids(team_id))))
              or (app.has_role(team_id, 'executive')
                  and closer_id in (select app.rentals_my_roster_ids(team_id)))));
create policy deals_add on public.rentals_deals for insert to authenticated
  with check (tenant_id = app.current_tenant() and app.can_write(team_id) and deleted_at is null);
create policy deals_change on public.rentals_deals for update to authenticated
  using (tenant_id = app.current_tenant() and app.can_write(team_id) and deleted_at is null)
  with check (tenant_id = app.current_tenant() and app.can_write(team_id) and deleted_at is null);

-- ---------------------------------------------------------------------------------------------
-- The month summary (RNT-TGT-001 to RNT-TGT-005): one call, the same numbers for everyone.
-- Pod Pay and the levels are returned only to those who may see salary totals; everyone gets
-- the target line and the zone.
-- ---------------------------------------------------------------------------------------------
create or replace function public.rentals_month_summary(p_team uuid, p_month date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  m        date := date_trunc('month', p_month)::date;
  start    date := app.rentals_logging_start(p_team);
  mult     jsonb := coalesce(app.rentals_setting(p_team, 'rentals.multiples', m), '{"threshold":5,"target":7,"excellent":10}');
  mo       public.rentals_months;
  a        integer;
  rented   integer;
  pod      integer;
  target   integer;
  t_lvl    numeric;
  g_lvl    numeric;
  e_lvl    numeric;
  zone     text;
  pay_ok   boolean := app.rentals_sees_pay_totals(p_team);
begin
  if not app.is_member(p_team) or m < app.first_month(p_team) then
    return null;
  end if;
  select * into mo from public.rentals_months where team_id = p_team and month = m;

  if m < start then
    a := coalesce(mo.history_brokerage, 0);
    rented := coalesce(mo.history_rented, 0);
  else
    select coalesce(sum(d.net), 0), count(*) into a, rented
      from public.rentals_deals d
     where d.team_id = p_team and d.deleted_at is null
       and d.deal_date >= m and d.deal_date < (m + interval '1 month');
  end if;

  select coalesce(sum(app.rentals_month_fixed(r.id, m)), 0) into pod
    from public.rentals_roster r where r.team_id = p_team and r.in_pod_pay;

  t_lvl := (mult ->> 'threshold')::numeric * pod;
  g_lvl := (mult ->> 'target')::numeric * pod;
  e_lvl := (mult ->> 'excellent')::numeric * pod;
  target := coalesce(mo.target_override, round(g_lvl)::integer);
  zone := case when pod = 0 then null
               when a < t_lvl then 'poor'
               when a < g_lvl then 'needs_improvement'
               when a < e_lvl then 'good'
               else 'excellent' end;

  return jsonb_build_object(
    'month', m,
    'today', app.today(),
    'logging_started', m >= start,
    'brokerage', a,
    'rented', rented,
    'target', target,
    'target_source', case when mo.target_override is not null then 'override' else 'pod' end,
    'target_multiple', (mult ->> 'target')::numeric,
    'zone', zone,
    'target_reached', pod > 0 and a >= g_lvl,
    'weekly_off', coalesce(app.rentals_setting(p_team, 'rentals.weekly_off', m), '[2]'),
    'planning_net_per_deal', coalesce((app.rentals_setting(p_team, 'rentals.planning_net_per_deal', m) ->> 'amount')::integer, 20000),
    'pod_pay', case when pay_ok then pod end,
    'levels', case when pay_ok then jsonb_build_object('threshold', round(t_lvl), 'target', round(g_lvl), 'excellent', round(e_lvl)) end);
end $$;

revoke all on function public.rentals_month_summary(uuid, date) from public, anon;
grant execute on function public.rentals_month_summary(uuid, date) to authenticated;
revoke all on all functions in schema app from public;
grant execute on all functions in schema app to authenticated, service_role;
