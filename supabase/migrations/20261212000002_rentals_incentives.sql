-- Rentals incentives, first part (spec 16) and the closer's own figures (spec 17):
--   * each coordinator's monthly target x, carried forward until changed (CFG-005, D-017);
--   * saving a closer's own day-end counts (RNT-FUN-010);
--   * rentals_incentive_month: everything the "My incentive" card and "Where X stands" need for a
--     month, for the people the caller may see. The pay formulas themselves live in
--     @keystone/rules (incentive.ts), so the curve and the amount come from one place.
--
-- Settings read here (all versioned by month; the defaults below apply when none is saved):
--   rentals.multiples         Manager plan multiples (D-025)  {threshold, target, excellent}
--   rentals.plan.manager      {r1, r2, r3, bonus}
--   rentals.plan.executive    {multiples: {threshold, target, excellent}, r1, r2, r3, bonus}
--   rentals.coordinator_plan  {t, excl, r1, bonus, r2, r3, depth_gate, points, agent_types}
--   rentals.se_minimums       {active_offers, hot_prospects}
--
-- Not built yet (spec 16, later): the register (Booked, Payable, Paid), Payroll, a manager's
-- override of one person's levels, the new-seller ramp, averaging over months, and the other
-- manager rules and splits of D-036 (only "pod slab, split equally" is built).

-- ---------------------------------------------------------------------------------------------
-- A coordinator's monthly target x (points), from a month on
-- ---------------------------------------------------------------------------------------------
create table public.rentals_coordinator_targets (
  tenant_id  uuid not null,
  team_id    uuid not null,
  roster_id  uuid not null,
  from_month date not null check (from_month = date_trunc('month', from_month)::date),
  x          numeric(6,2) not null check (x between 0 and 1000),
  updated_at timestamptz not null default now(),
  updated_by uuid,
  foreign key (tenant_id, team_id, roster_id) references public.rentals_roster(tenant_id, team_id, id) on delete cascade,
  primary key (team_id, roster_id, from_month)
);

create trigger a_stamp before insert or update on public.rentals_coordinator_targets for each row execute function app.stamp_row();
create trigger b_lock  before insert or update or delete on public.rentals_coordinator_targets for each row execute function app.guard_locked_month('from_month');
create trigger c_check before insert or update on public.rentals_coordinator_targets for each row execute function app.rentals_check_counts_seat('coordinator');
create trigger z_audit after insert or update or delete on public.rentals_coordinator_targets for each row execute function app.audit_row('from_month');

alter table public.rentals_coordinator_targets enable row level security;
revoke all on public.rentals_coordinator_targets from public, anon, authenticated;
grant select, insert on public.rentals_coordinator_targets to authenticated;
grant update (x) on public.rentals_coordinator_targets to authenticated;

-- Admins and managers read every coordinator's x; a coordinator reads their own. Admins set it.
create policy coordinator_targets_read on public.rentals_coordinator_targets for select to authenticated
  using (tenant_id = app.current_tenant()
         and (app.is_admin(team_id) or app.has_role(team_id, 'manager')
              or roster_id in (select app.rentals_my_roster_ids(team_id))));
create policy coordinator_targets_add on public.rentals_coordinator_targets for insert to authenticated
  with check (tenant_id = app.current_tenant() and app.is_admin(team_id));
create policy coordinator_targets_change on public.rentals_coordinator_targets for update to authenticated
  using (tenant_id = app.current_tenant() and app.is_admin(team_id))
  with check (tenant_id = app.current_tenant() and app.is_admin(team_id));

-- x in force in a month: the latest set on or before it (carries forward).
create or replace function app.rentals_coordinator_x(p_roster uuid, p_month date) returns numeric
language sql stable security definer set search_path = '' as $$
  select t.x from public.rentals_coordinator_targets t
   where t.roster_id = p_roster and t.from_month <= date_trunc('month', p_month)::date
   order by t.from_month desc limit 1
$$;

-- Sets x from a month on. Runs with the caller's rights, so only admins succeed.
create or replace function public.rentals_save_coordinator_target(p_team uuid, p_roster uuid, p_from_month date, p_x numeric)
returns void language sql security invoker set search_path = '' as $$
  insert into public.rentals_coordinator_targets (team_id, roster_id, from_month, x)
  values (p_team, p_roster, date_trunc('month', p_from_month)::date, p_x)
  on conflict (team_id, roster_id, from_month) do update set x = excluded.x
$$;

-- A closer's own counts for a month (RNT-FUN-010), with the caller's rights: a closer saves
-- their own, an admin anyone's.
create or replace function public.rentals_save_closer_counts(
  p_team uuid, p_roster uuid, p_month date, p_visited integer, p_snt integer, p_offers integer,
  p_active_offers integer, p_hot_prospects integer)
returns void language sql security invoker set search_path = '' as $$
  insert into public.rentals_closer_counts (team_id, roster_id, month, visited, snt, offers, active_offers, hot_prospects)
  values (p_team, p_roster, date_trunc('month', p_month)::date, p_visited, p_snt, p_offers, p_active_offers, p_hot_prospects)
  on conflict (team_id, roster_id, month) do update
    set visited = excluded.visited, snt = excluded.snt, offers = excluded.offers,
        active_offers = excluded.active_offers, hot_prospects = excluded.hot_prospects
$$;

-- A coordinator's points for a month: the deals credited to them, weighted by type (RNT-FUN-002,
-- the same crediting as rentals_funnel_month).
create or replace function app.rentals_coordinator_points(p_team uuid, p_roster uuid, p_month date, p_plan jsonb)
returns numeric language sql stable security definer set search_path = '' as $$
  with m as (select date_trunc('month', p_month)::date as first,
                    (date_trunc('month', p_month) + interval '1 month - 1 day')::date as last),
       act as (select array(select r.id from public.rentals_roster r, m
                             where r.team_id = p_team and r.seat = 'coordinator'
                               and r.joined_on <= m.last and (r.left_on is null or r.left_on >= m.first)) as ids)
  select case when p_roster = any(act.ids) then
           coalesce((select sum(coalesce((p_plan -> 'points' ->> x.deal_type)::numeric, 1))
                       from public.rentals_deals x
                      where x.team_id = p_team and x.deleted_at is null and x.deal_date between m.first and m.last
                        and (cardinality(act.ids) = 1 or x.coordinator_id = p_roster)), 0)
         else 0 end
    from m, act
$$;

-- ---------------------------------------------------------------------------------------------
-- The month's incentive inputs and closers' figures, for the people the caller may see:
-- admins everyone in a pay seat; a manager themselves and the Sales Executives (D-019); anyone
-- else only themselves. A person's fixed pay is given only to those who may see it (R-4.1.12).
-- ---------------------------------------------------------------------------------------------
create or replace function public.rentals_incentive_month(p_team uuid, p_month date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  m        date := date_trunc('month', p_month)::date;
  m_end    date := (date_trunc('month', p_month) + interval '1 month - 1 day')::date;
  days     integer := (date_trunc('month', p_month) + interval '1 month - 1 day')::date - date_trunc('month', p_month)::date + 1;
  logged   boolean := date_trunc('month', p_month)::date >= app.rentals_logging_start(p_team);
  mult     jsonb := '{"threshold":5,"target":7,"excellent":10}'::jsonb
                    || coalesce(app.rentals_setting(p_team, 'rentals.multiples', p_month), '{}');
  p_mgr    jsonb := '{"r1":0.05,"r2":0.10,"r3":0.15,"bonus":5000}'::jsonb
                    || coalesce(app.rentals_setting(p_team, 'rentals.plan.manager', p_month), '{}');
  p_se     jsonb := '{"multiples":{"threshold":5,"target":7,"excellent":10},"r1":0.05,"r2":0.10,"r3":0.15,"bonus":5000}'::jsonb
                    || coalesce(app.rentals_setting(p_team, 'rentals.plan.executive', p_month), '{}');
  p_sc     jsonb := '{"t":0.7,"excl":1.5,"r1":500,"bonus":5000,"r2":1000,"r3":1500,"depth_gate":5,
                      "points":{"Direct-Portfolio":2,"Direct-Open Market":2,"Intake":1,"Release":1,"Service":1},
                      "agent_types":["Release"]}'::jsonb
                    || coalesce(app.rentals_setting(p_team, 'rentals.coordinator_plan', p_month), '{}');
  admin    boolean := app.is_admin(p_team);
  manager  boolean := app.has_role(p_team, 'manager');
  totals   boolean := app.rentals_sees_pay_totals(p_team);
  mine     uuid[] := array(select app.rentals_my_roster_ids(p_team));
  pod      integer;
  a        integer;
  pod_deals integer;
  managers integer;
  team_visited integer;
  team_snt integer;
  people   jsonb;
begin
  if not app.is_member(p_team) or m < app.first_month(p_team) then
    return null;
  end if;

  select coalesce(sum(app.rentals_month_fixed(r.id, m)), 0) into pod
    from public.rentals_roster r where r.team_id = p_team and r.in_pod_pay;
  select count(*) into managers
    from public.rentals_roster r
   where r.team_id = p_team and r.seat = 'manager' and r.in_pod_pay
     and r.joined_on <= m_end and (r.left_on is null or r.left_on >= m);
  if logged then
    select coalesce(sum(d.net), 0), count(*) into a, pod_deals
      from public.rentals_deals d
     where d.team_id = p_team and d.deleted_at is null and d.deal_date between m and m_end;
  else
    select coalesce(mo.history_brokerage, 0), coalesce(mo.history_rented, 0) into a, pod_deals
      from public.rentals_months mo where mo.team_id = p_team and mo.month = m;
    a := coalesce(a, 0);
    pod_deals := coalesce(pod_deals, 0);
  end if;
  select sum(c.visited), sum(c.snt) into team_visited, team_snt
    from public.rentals_coordinator_counts c where c.team_id = p_team and c.month = m;

  select coalesce(jsonb_agg(x.o order by x.ord, x.joined, x.name), '[]') into people
  from (
    select r.joined_on as joined, r.name,
           case r.seat when 'manager' then 1 when 'executive' then 2 else 3 end as ord,
           jsonb_build_object(
             'roster_id', r.id,
             'name', r.name,
             'designation', r.designation,
             'seat', r.seat,
             'mine', r.id = any(mine),
             'joined_on', r.joined_on,
             'left_on', r.left_on,
             'share', round((greatest(0, least(coalesce(r.left_on, m_end), m_end) - greatest(r.joined_on, m) + 1))::numeric / days, 4),
             'kind', case when r.seat = 'coordinator' then 'count'
                          when not r.in_pod_pay then 'none'             -- D-022
                          when r.seat = 'manager' then 'pod'
                          else 'revenue' end,
             'plan', case r.seat when 'manager' then p_mgr || jsonb_build_object('multiples', mult)
                                 when 'executive' then p_se
                                 else p_sc end,
             'depth_gate', coalesce((p_sc ->> 'depth_gate')::numeric, 5),
             'base', case
                       when r.seat = 'manager' then pod
                       when r.seat = 'executive' then app.rentals_month_fixed(r.id, m) end,
             'fixed', case
                        when r.seat = 'coordinator' then null
                        when admin then case when r.seat = 'manager' then pod else app.rentals_month_fixed(r.id, m) end
                        when r.seat = 'manager' and totals then pod
                        when r.seat = 'executive' and (r.id = any(mine) or manager) then app.rentals_month_fixed(r.id, m) end,
             'managers', case when r.seat = 'manager' then greatest(managers, 1) end,
             'value', case
                        when r.seat = 'manager' then a
                        when r.seat = 'executive' then case when logged then
                          (select coalesce(sum(d.net), 0) from public.rentals_deals d
                            where d.team_id = p_team and d.deleted_at is null and d.closer_id = r.id
                              and d.deal_date between m and m_end) end
                        else case when logged then app.rentals_coordinator_points(p_team, r.id, m, p_sc) end end,
             'x', case when r.seat = 'coordinator' then app.rentals_coordinator_x(r.id, m) end,
             'depth_visited', case when r.seat = 'coordinator' then cc.visited when r.seat = 'manager' then team_visited else kc.visited end,
             'depth_snt',     case when r.seat = 'coordinator' then cc.snt     when r.seat = 'manager' then team_snt     else kc.snt end,
             'counts', case when r.seat <> 'coordinator' and kc.roster_id is not null then jsonb_build_object(
                         'visited', kc.visited, 'snt', kc.snt, 'offers', kc.offers,
                         'active_offers', kc.active_offers, 'hot_prospects', kc.hot_prospects,
                         'updated_at', kc.updated_at) end,
             'deals', case when r.seat <> 'coordinator' and logged then
                        (select count(*) from public.rentals_deals d
                          where d.team_id = p_team and d.deleted_at is null and d.closer_id = r.id
                            and d.deal_date between m and m_end) end,
             'pod_deals', case when r.seat = 'manager' then pod_deals end
           ) as o
      from public.rentals_roster r
      left join public.rentals_closer_counts kc on kc.team_id = p_team and kc.roster_id = r.id and kc.month = m
      left join public.rentals_coordinator_counts cc on cc.team_id = p_team and cc.roster_id = r.id and cc.month = m
     where r.team_id = p_team and r.seat in ('manager', 'executive', 'coordinator')
       and r.joined_on <= m_end and (r.left_on is null or r.left_on >= m)
       and (admin or r.id = any(mine) or (manager and r.seat = 'executive'))
  ) x;

  return jsonb_build_object(
    'month', m,
    'logging_started', logged,
    'benchmarks', coalesce(app.rentals_setting(p_team, 'rentals.benchmarks', m),
                    '{"postings_leads":8,"lead_prospect":0.4,"prospect_visited":0.4,"snt_offer":0.2,"offer_deal":0.75,"band_low":4,"band_high":6}'),
    'planning_net_per_deal', coalesce((app.rentals_setting(p_team, 'rentals.planning_net_per_deal', m) ->> 'amount')::integer, 20000),
    'minimums', '{"active_offers":2,"hot_prospects":10}'::jsonb || coalesce(app.rentals_setting(p_team, 'rentals.se_minimums', m), '{}'),
    'people', people);
end $$;

revoke all on function public.rentals_incentive_month(uuid, date) from public, anon;
grant execute on function public.rentals_incentive_month(uuid, date) to authenticated;
revoke all on function public.rentals_save_coordinator_target(uuid, uuid, date, numeric) from public, anon;
grant execute on function public.rentals_save_coordinator_target(uuid, uuid, date, numeric) to authenticated;
revoke all on function public.rentals_save_closer_counts(uuid, uuid, date, integer, integer, integer, integer, integer) from public, anon;
grant execute on function public.rentals_save_closer_counts(uuid, uuid, date, integer, integer, integer, integer, integer) to authenticated;
revoke all on all functions in schema app from public;
grant execute on all functions in schema app to authenticated, service_role;
