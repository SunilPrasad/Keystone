-- Rentals funnel: team counts, coordinators' own counts, closers' own counts, coordinator shares
-- of the plan, and the month's funnel figures. Specs: RNT-FUN-001 to RNT-FUN-008, RNT-FUN-010.
-- The postings ledger (RNT-FUN-009) is not built yet: where "postings used" per coordinator comes
-- from is open (SRS §4.8 against §3.5 and §5.4).
-- Settings used (team level, by month, PLT-012):
--   rentals.benchmarks        CFG-006  {postings_leads, lead_prospect, prospect_visited, snt_offer, offer_deal, band_low, band_high}
--   rentals.coordinator_plan  CFG-005  {depth_gate, points: {type: n}, agent_types: [type]}  (moves into the pay plan with spec 16)
--   rentals.se_minimums       CFG-009  {active_offers, hot_prospects}

-- ---------------------------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------------------------

-- The team's own counts for a month (RNT-FUN-001). Visited, S&T and offers are the coordinators' sum.
create table public.rentals_team_counts (
  tenant_id   uuid not null,
  team_id     uuid not null,
  month       date not null check (month = date_trunc('month', month)::date),
  postings    integer check (postings between 0 and 1000000),
  leads       integer check (leads between 0 and 1000000),
  prospects   integer check (prospects between 0 and 1000000),
  scheduled   integer check (scheduled between 0 and 1000000),
  verified    boolean not null default false,
  verified_by uuid,
  updated_at  timestamptz not null default now(),
  updated_by  uuid,
  foreign key (tenant_id, team_id) references public.teams(tenant_id, id) on delete restrict,
  primary key (team_id, month)
);

-- A coordinator's own counts for a month, with the agent-client counts beside them (RNT-FUN-001).
create table public.rentals_coordinator_counts (
  tenant_id   uuid not null,
  team_id     uuid not null,
  roster_id   uuid not null,
  month       date not null check (month = date_trunc('month', month)::date),
  visited     integer check (visited between 0 and 1000000),
  snt         integer check (snt between 0 and 1000000),
  offers      integer check (offers between 0 and 1000000),
  agr_visited integer check (agr_visited between 0 and 1000000),
  agr_snt     integer check (agr_snt between 0 and 1000000),
  agr_offers  integer check (agr_offers between 0 and 1000000),
  updated_at  timestamptz not null default now(),
  updated_by  uuid,
  foreign key (tenant_id, team_id, roster_id) references public.rentals_roster(tenant_id, team_id, id) on delete restrict,
  primary key (team_id, roster_id, month)
);

-- A Sales Executive's or Manager's own counts for a month (RNT-FUN-010).
create table public.rentals_closer_counts (
  tenant_id     uuid not null,
  team_id       uuid not null,
  roster_id     uuid not null,
  month         date not null check (month = date_trunc('month', month)::date),
  visited       integer check (visited between 0 and 1000000),
  snt           integer check (snt between 0 and 1000000),
  offers        integer check (offers between 0 and 1000000),
  active_offers integer check (active_offers between 0 and 1000000),
  hot_prospects integer check (hot_prospects between 0 and 1000000),
  updated_at    timestamptz not null default now(),
  updated_by    uuid,
  foreign key (tenant_id, team_id, roster_id) references public.rentals_roster(tenant_id, team_id, id) on delete restrict,
  primary key (team_id, roster_id, month)
);

-- Each coordinator's share of the plan, from a month on (RNT-FUN-005). Saved only through
-- rentals_save_shares, so a month's shares always add up to 100.
create table public.rentals_coordinator_shares (
  tenant_id  uuid not null,
  team_id    uuid not null,
  from_month date not null check (from_month = date_trunc('month', from_month)::date),
  roster_id  uuid not null,
  share      numeric(5, 2) not null check (share between 0 and 100),
  updated_at timestamptz not null default now(),
  updated_by uuid,
  foreign key (tenant_id, team_id, roster_id) references public.rentals_roster(tenant_id, team_id, id) on delete restrict,
  primary key (team_id, from_month, roster_id)
);

-- ---------------------------------------------------------------------------------------------
-- Checks
-- ---------------------------------------------------------------------------------------------

-- Only admins set or clear "verified" (RNT-FUN-001). An insert that becomes an update (a save of
-- a month that already has counts) is compared with the saved row.
create or replace function app.rentals_check_team_counts() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  was boolean := case when tg_op = 'UPDATE' then old.verified
                      else coalesce((select t.verified from public.rentals_team_counts t
                                      where t.team_id = new.team_id and t.month = new.month), false) end;
begin
  if new.verified is distinct from was then
    if not app.is_admin(new.team_id) then
      raise exception 'Only an admin can mark a month verified.' using errcode = '42501';
    end if;
    new.verified_by := case when new.verified then auth.uid() end;
  end if;
  return new;
end $$;

-- The roster row is in the right seat: a coordinator, or a closer (manager or executive).
create or replace function app.rentals_check_counts_seat() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  want text[] := string_to_array(tg_argv[0], ',');
begin
  if not exists (select 1 from public.rentals_roster r
                  where r.id = new.roster_id and r.team_id = new.team_id and r.seat = any(want)) then
    raise exception 'These counts are only for a %.', replace(tg_argv[0], ',', ' or ') using errcode = '23514';
  end if;
  return new;
end $$;

-- The latest shares on or before a month, as {roster_id: percent}; null when none are set.
create or replace function app.rentals_shares_in_force(p_team uuid, p_month date) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_object_agg(s.roster_id::text, s.share)
    from public.rentals_coordinator_shares s
   where s.team_id = p_team
     and s.from_month = (select max(x.from_month) from public.rentals_coordinator_shares x
                          where x.team_id = p_team and x.from_month <= date_trunc('month', p_month)::date)
$$;

-- Sets the shares from a month on (RNT-FUN-005). p_shares = {roster_id: percent}; an empty
-- object removes that month's shares, so the plan splits equally again.
create or replace function public.rentals_save_shares(p_team uuid, p_from_month date, p_shares jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  m date := date_trunc('month', p_from_month)::date;
  total numeric;
begin
  if not app.is_admin(p_team) then
    raise exception 'Only an admin can set the coordinators'' shares.' using errcode = '42501';
  end if;
  if jsonb_typeof(p_shares) <> 'object' then
    raise exception 'Shares must be a list of coordinators and percentages.' using errcode = '22023';
  end if;
  if exists (select 1 from public.month_locks l where l.team_id = p_team and l.month = m) then
    raise exception '% is locked. Ask an admin to unlock it.', to_char(m, 'Mon-YYYY') using errcode = '42501';
  end if;
  if p_shares <> '{}' then
    select sum((e.value)::numeric) into total from jsonb_each_text(p_shares) e;
    if abs(total - 100) > 0.5 then
      raise exception 'Shares must add up to 100%%.' using errcode = '23514';
    end if;
    if exists (select 1 from jsonb_each_text(p_shares) e
                where not exists (select 1 from public.rentals_roster r
                                   where r.id::text = e.key and r.team_id = p_team and r.seat = 'coordinator')) then
      raise exception 'Shares can only be given to coordinators.' using errcode = '23514';
    end if;
  end if;
  delete from public.rentals_coordinator_shares s where s.team_id = p_team and s.from_month = m;
  insert into public.rentals_coordinator_shares (team_id, from_month, roster_id, share)
  select p_team, m, e.key::uuid, (e.value)::numeric from jsonb_each_text(p_shares) e;
end $$;

-- ---------------------------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------------------------
create trigger a_stamp before insert or update on public.rentals_team_counts for each row execute function app.stamp_row();
create trigger b_lock  before insert or update or delete on public.rentals_team_counts for each row execute function app.guard_locked_month('month');
create trigger c_check before insert or update on public.rentals_team_counts for each row execute function app.rentals_check_team_counts();
create trigger z_audit after insert or update or delete on public.rentals_team_counts for each row execute function app.audit_row('month');

create trigger a_stamp before insert or update on public.rentals_coordinator_counts for each row execute function app.stamp_row();
create trigger b_lock  before insert or update or delete on public.rentals_coordinator_counts for each row execute function app.guard_locked_month('month');
create trigger c_check before insert or update on public.rentals_coordinator_counts for each row execute function app.rentals_check_counts_seat('coordinator');
create trigger z_audit after insert or update or delete on public.rentals_coordinator_counts for each row execute function app.audit_row('month');

create trigger a_stamp before insert or update on public.rentals_closer_counts for each row execute function app.stamp_row();
create trigger b_lock  before insert or update or delete on public.rentals_closer_counts for each row execute function app.guard_locked_month('month');
create trigger c_check before insert or update on public.rentals_closer_counts for each row execute function app.rentals_check_counts_seat('manager,executive');
create trigger z_audit after insert or update or delete on public.rentals_closer_counts for each row execute function app.audit_row('month');

create trigger a_stamp before insert or update on public.rentals_coordinator_shares for each row execute function app.stamp_row();
create trigger z_audit after insert or update or delete on public.rentals_coordinator_shares for each row execute function app.audit_row('from_month');

-- ---------------------------------------------------------------------------------------------
-- Rights and rules (SEC-001: nothing until granted here)
-- ---------------------------------------------------------------------------------------------
alter table public.rentals_team_counts        enable row level security;
alter table public.rentals_coordinator_counts enable row level security;
alter table public.rentals_closer_counts      enable row level security;
alter table public.rentals_coordinator_shares enable row level security;
revoke all on public.rentals_team_counts, public.rentals_coordinator_counts, public.rentals_closer_counts,
              public.rentals_coordinator_shares from anon, authenticated;

grant select on public.rentals_team_counts, public.rentals_coordinator_counts, public.rentals_closer_counts,
                public.rentals_coordinator_shares to authenticated;
grant insert (team_id, month, postings, leads, prospects, scheduled, verified),
      update (postings, leads, prospects, scheduled, verified) on public.rentals_team_counts to authenticated;
grant insert (team_id, roster_id, month, visited, snt, offers, agr_visited, agr_snt, agr_offers),
      update (visited, snt, offers, agr_visited, agr_snt, agr_offers) on public.rentals_coordinator_counts to authenticated;
grant insert (team_id, roster_id, month, visited, snt, offers, active_offers, hot_prospects),
      update (visited, snt, offers, active_offers, hot_prospects) on public.rentals_closer_counts to authenticated;

-- Team counts: admins, managers and coordinators read; those who may enter data write (RNT-FUN-001).
-- Executives see no team count (RNT-FUN-011).
create policy team_counts_read on public.rentals_team_counts for select to authenticated
  using (tenant_id = app.current_tenant() and month >= app.first_month(team_id)
         and (app.is_admin(team_id) or app.has_role(team_id, 'manager') or app.has_role(team_id, 'coordinator')));
create policy team_counts_add on public.rentals_team_counts for insert to authenticated
  with check (tenant_id = app.current_tenant() and app.can_write(team_id));
create policy team_counts_change on public.rentals_team_counts for update to authenticated
  using (tenant_id = app.current_tenant() and app.can_write(team_id))
  with check (tenant_id = app.current_tenant() and app.can_write(team_id));

-- Coordinators' counts: the same readers; each coordinator writes their own while they may enter
-- data; admins write anyone's.
create policy coord_counts_read on public.rentals_coordinator_counts for select to authenticated
  using (tenant_id = app.current_tenant() and month >= app.first_month(team_id)
         and (app.is_admin(team_id) or app.has_role(team_id, 'manager') or app.has_role(team_id, 'coordinator')));
create policy coord_counts_add on public.rentals_coordinator_counts for insert to authenticated
  with check (tenant_id = app.current_tenant()
              and (app.is_admin(team_id)
                   or (app.can_write(team_id) and roster_id in (select app.rentals_my_roster_ids(team_id)))));
create policy coord_counts_change on public.rentals_coordinator_counts for update to authenticated
  using (tenant_id = app.current_tenant()
         and (app.is_admin(team_id)
              or (app.can_write(team_id) and roster_id in (select app.rentals_my_roster_ids(team_id)))))
  with check (tenant_id = app.current_tenant()
              and (app.is_admin(team_id)
                   or (app.can_write(team_id) and roster_id in (select app.rentals_my_roster_ids(team_id)))));

-- Closers' counts: admins and managers read all; a closer reads and writes their own (RNT-FUN-010).
create policy closer_counts_read on public.rentals_closer_counts for select to authenticated
  using (tenant_id = app.current_tenant() and month >= app.first_month(team_id)
         and (app.is_admin(team_id) or app.has_role(team_id, 'manager')
              or roster_id in (select app.rentals_my_roster_ids(team_id))));
create policy closer_counts_add on public.rentals_closer_counts for insert to authenticated
  with check (tenant_id = app.current_tenant()
              and (app.is_admin(team_id) or roster_id in (select app.rentals_my_roster_ids(team_id))));
create policy closer_counts_change on public.rentals_closer_counts for update to authenticated
  using (tenant_id = app.current_tenant()
         and (app.is_admin(team_id) or roster_id in (select app.rentals_my_roster_ids(team_id))))
  with check (tenant_id = app.current_tenant()
              and (app.is_admin(team_id) or roster_id in (select app.rentals_my_roster_ids(team_id))));

-- Shares: admins, managers and coordinators read; changes only through rentals_save_shares.
create policy shares_read on public.rentals_coordinator_shares for select to authenticated
  using (tenant_id = app.current_tenant()
         and (app.is_admin(team_id) or app.has_role(team_id, 'manager') or app.has_role(team_id, 'coordinator')));

-- ---------------------------------------------------------------------------------------------
-- Saving a month's counts: insert or change in one call. These run with the caller's own rights,
-- so the rules above decide; only the count columns are ever changed.
-- ---------------------------------------------------------------------------------------------
create or replace function public.rentals_save_team_counts(
  p_team uuid, p_month date, p_postings integer, p_leads integer, p_prospects integer, p_scheduled integer, p_verified boolean)
returns void language sql security invoker set search_path = '' as $$
  insert into public.rentals_team_counts (team_id, month, postings, leads, prospects, scheduled, verified)
  values (p_team, date_trunc('month', p_month)::date, p_postings, p_leads, p_prospects, p_scheduled, coalesce(p_verified, false))
  on conflict (team_id, month) do update
    set postings = excluded.postings, leads = excluded.leads, prospects = excluded.prospects,
        scheduled = excluded.scheduled, verified = excluded.verified
$$;

create or replace function public.rentals_save_coordinator_counts(
  p_team uuid, p_roster uuid, p_month date, p_visited integer, p_snt integer, p_offers integer,
  p_agr_visited integer, p_agr_snt integer, p_agr_offers integer)
returns void language sql security invoker set search_path = '' as $$
  insert into public.rentals_coordinator_counts (team_id, roster_id, month, visited, snt, offers, agr_visited, agr_snt, agr_offers)
  values (p_team, p_roster, date_trunc('month', p_month)::date, p_visited, p_snt, p_offers, p_agr_visited, p_agr_snt, p_agr_offers)
  on conflict (team_id, roster_id, month) do update
    set visited = excluded.visited, snt = excluded.snt, offers = excluded.offers,
        agr_visited = excluded.agr_visited, agr_snt = excluded.agr_snt, agr_offers = excluded.agr_offers
$$;

-- ---------------------------------------------------------------------------------------------
-- The month's funnel (RNT-FUN-001, RNT-FUN-002): counts only, never names of renters.
-- Deals are credited here, so the figures are the same for every reader whatever deals they may
-- open. Executives get nothing: their own figures come with spec 17.
-- ---------------------------------------------------------------------------------------------
create or replace function public.rentals_funnel_month(p_team uuid, p_month date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  m        date := date_trunc('month', p_month)::date;
  m_end    date := (date_trunc('month', p_month) + interval '1 month - 1 day')::date;
  start    date := app.rentals_logging_start(p_team);
  plan     jsonb := coalesce(app.rentals_setting(p_team, 'rentals.coordinator_plan', m),
                     '{"depth_gate":5,"points":{"Direct-Portfolio":2,"Direct-Open Market":2,"Intake":1,"Release":1,"Service":1},"agent_types":["Release"]}');
  bench    jsonb := coalesce(app.rentals_setting(p_team, 'rentals.benchmarks', m),
                     '{"postings_leads":8,"lead_prospect":0.4,"prospect_visited":0.4,"snt_offer":0.2,"offer_deal":0.75,"band_low":4,"band_high":6}');
  agent    text[];
  active   uuid[];
  tc       public.rentals_team_counts;
  coords   jsonb;
  hist     integer;
  team_own integer := 0;
  team_agr integer := 0;
  unassigned integer := 0;
begin
  if not app.is_member(p_team) or m < app.first_month(p_team)
     or not (app.is_admin(p_team) or app.has_role(p_team, 'manager') or app.has_role(p_team, 'coordinator')) then
    return null;
  end if;

  agent := array(select jsonb_array_elements_text(coalesce(plan -> 'agent_types', '[]')));
  active := array(select r.id from public.rentals_roster r
                   where r.team_id = p_team and r.seat = 'coordinator'
                     and r.joined_on <= m_end and (r.left_on is null or r.left_on >= m)
                   order by r.joined_on, r.name);
  select * into tc from public.rentals_team_counts t where t.team_id = p_team and t.month = m;

  if m >= start then
    -- Each of the month's deals, credited to a coordinator (RNT-FUN-002).
    with d as (
      select x.deal_type, x.deal_type = any(agent) as is_agent,
             coalesce((plan -> 'points' ->> x.deal_type)::numeric, 1) as pts,
             case when cardinality(active) = 1 then active[1]
                  when x.coordinator_id = any(active) then x.coordinator_id end as credited
        from public.rentals_deals x
       where x.team_id = p_team and x.deleted_at is null and x.deal_date between m and m_end)
    select count(*) filter (where not is_agent), count(*) filter (where is_agent),
           count(*) filter (where credited is null and cardinality(active) > 1)
      into team_own, team_agr, unassigned
      from d;
  else
    select mo.history_rented into hist from public.rentals_months mo where mo.team_id = p_team and mo.month = m;
    team_own := coalesce(hist, 0);
  end if;

  -- One entry per coordinator who is on the roster in the month or has counts for it.
  select coalesce(jsonb_agg(jsonb_build_object(
           'roster_id', r.id, 'name', r.name, 'active', r.id = any(active),
           'mine', r.id in (select app.rentals_my_roster_ids(p_team)),
           'has_counts', c.roster_id is not null,
           'visited', c.visited, 'snt', c.snt, 'offers', c.offers,
           'agr_visited', c.agr_visited, 'agr_snt', c.agr_snt, 'agr_offers', c.agr_offers,
           'rented_own', case when m >= start then cr.own end,
           'agr_rented', case when m >= start then cr.agr end,
           'points', case when m >= start then cr.points end)
           order by r.joined_on, r.name), '[]')
    into coords
    from public.rentals_roster r
    left join public.rentals_coordinator_counts c on c.team_id = p_team and c.roster_id = r.id and c.month = m
    left join lateral (
      select count(*) filter (where not (x.deal_type = any(agent)))::int as own,
             count(*) filter (where x.deal_type = any(agent))::int as agr,
             coalesce(sum(coalesce((plan -> 'points' ->> x.deal_type)::numeric, 1)), 0) as points
        from public.rentals_deals x
       where x.team_id = p_team and x.deleted_at is null and x.deal_date between m and m_end
         and r.id = any(active)
         and (cardinality(active) = 1 or x.coordinator_id = r.id)) cr on true
   where r.team_id = p_team and r.seat = 'coordinator' and (r.id = any(active) or c.roster_id is not null);

  return jsonb_build_object(
    'month', m,
    'logging_started', m >= start,
    'team', jsonb_build_object(
      'postings', tc.postings, 'leads', tc.leads, 'prospects', tc.prospects, 'scheduled', tc.scheduled,
      'verified', coalesce(tc.verified, false), 'entered', tc.team_id is not null),
    'rented_own', team_own,
    'agr_rented', team_agr,
    'unassigned', unassigned,
    'coordinators', coords,
    'shares', app.rentals_shares_in_force(p_team, m),
    'benchmarks', bench,
    'depth_gate', coalesce((plan ->> 'depth_gate')::numeric, 5));
end $$;

revoke all on function public.rentals_funnel_month(uuid, date) from public, anon;
grant execute on function public.rentals_funnel_month(uuid, date) to authenticated;
revoke all on function public.rentals_save_shares(uuid, date, jsonb) from public, anon;
grant execute on function public.rentals_save_shares(uuid, date, jsonb) to authenticated;
revoke all on function public.rentals_save_team_counts(uuid, date, integer, integer, integer, integer, boolean) from public, anon;
grant execute on function public.rentals_save_team_counts(uuid, date, integer, integer, integer, integer, boolean) to authenticated;
revoke all on function public.rentals_save_coordinator_counts(uuid, uuid, date, integer, integer, integer, integer, integer, integer) from public, anon;
grant execute on function public.rentals_save_coordinator_counts(uuid, uuid, date, integer, integer, integer, integer, integer, integer) to authenticated;
revoke all on all functions in schema app from public;
grant execute on all functions in schema app to authenticated, service_role;
