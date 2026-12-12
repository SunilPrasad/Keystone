-- Rentals sourcing counts (spec 15, draft).
-- Specs: RNT-SRC-001, RNT-SRC-003, PLT-015, P10 (counts only)
-- The cards, rates and trend are worked out in @keystone/rules (sourcing.ts).

-- ---------------------------------------------------------------------------------------------
-- Table: one row per person × month × kind (RNT-SRC-001)
-- ---------------------------------------------------------------------------------------------
create table public.rentals_sourcing (
  id               uuid primary key default gen_random_uuid(),
  tenant_id        uuid not null,
  team_id          uuid not null,
  roster_id        uuid not null references public.rentals_roster(id) on delete restrict,
  month            date not null check (month = date_trunc('month', month)::date),
  kind             text not null check (kind in ('agent', 'direct', 'others', 'client')),
  meetings         integer check (meetings >= 0),
  prop_sourced     integer check (prop_sourced >= 0),
  visited_props    integer check (visited_props >= 0),
  client_visits    integer check (client_visits >= 0),
  deals            integer check (deals >= 0),
  clients_sourced  integer check (clients_sourced >= 0),
  clients_visited  integer check (clients_visited >= 0),
  visits_portfolio integer check (visits_portfolio >= 0),
  visits_direct    integer check (visits_direct >= 0),
  deal_closed      integer check (deal_closed >= 0),
  hours            numeric(5, 1) not null default 0 check (hours >= 0),
  created_at       timestamptz not null default now(),
  created_by       uuid,
  updated_at       timestamptz not null default now(),
  updated_by       uuid,
  foreign key (tenant_id, team_id) references public.teams(tenant_id, id) on delete restrict,
  unique (team_id, roster_id, month, kind),
  -- Exactly one field set per kind: property fields on agent / direct / others, client fields on client.
  constraint sourcing_shape check (
    case when kind = 'client' then
      num_nonnulls(meetings, prop_sourced, visited_props, client_visits, deals) = 0
      and num_nulls(clients_sourced, clients_visited, visits_portfolio, visits_direct, deal_closed) = 0
    else
      num_nonnulls(clients_sourced, clients_visited, visits_portfolio, visits_direct, deal_closed) = 0
      and num_nulls(meetings, prop_sourced, visited_props, client_visits, deals) = 0
    end)
);
create index rentals_sourcing_month_idx on public.rentals_sourcing (team_id, month);

-- ---------------------------------------------------------------------------------------------
-- Checks: the person is on this team's roster; no month after the running month.
-- ---------------------------------------------------------------------------------------------
create or replace function app.rentals_check_sourcing() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.rentals_roster r where r.id = new.roster_id and r.team_id = new.team_id) then
    raise exception 'Pick the person from this team''s roster.' using errcode = '23514';
  end if;
  if new.month > date_trunc('month', app.today())::date then
    raise exception 'A month after this one cannot be entered yet.' using errcode = '23514';
  end if;
  return new;
end $$;

-- Who may enter this person's row for this month (RNT-SRC-003); never a month they may not see (PLT-006).
create or replace function app.rentals_may_enter_sourcing(p_team uuid, p_roster uuid, p_month date)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_month <= date_trunc('month', app.today())::date
     and p_month >= app.first_month(p_team)
     and (app.is_admin(p_team)
          or (app.has_role(p_team, 'manager') and app.can_write(p_team))
          or (p_month = date_trunc('month', app.today())::date
              and (app.can_write(p_team) or p_roster in (select app.rentals_my_roster_ids(p_team)))))
$$;

-- Who may see everyone's rows: admins, managers, and those who enter data.
create or replace function app.rentals_sees_all_sourcing(p_team uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.is_admin(p_team) or app.has_role(p_team, 'manager') or app.can_write(p_team)
$$;

create trigger a_stamp before insert or update on public.rentals_sourcing for each row execute function app.stamp_row();
create trigger b_lock  before insert or update or delete on public.rentals_sourcing for each row execute function app.guard_locked_month('month');
create trigger c_check before insert or update on public.rentals_sourcing for each row execute function app.rentals_check_sourcing();
create trigger z_audit after insert or update or delete on public.rentals_sourcing for each row execute function app.audit_row('kind');

-- ---------------------------------------------------------------------------------------------
-- Rights (RNT-SRC-003)
-- ---------------------------------------------------------------------------------------------
alter table public.rentals_sourcing enable row level security;
revoke all on public.rentals_sourcing from public, anon, authenticated;
grant select on public.rentals_sourcing to authenticated;
grant insert (team_id, roster_id, month, kind, meetings, prop_sourced, visited_props, client_visits, deals,
              clients_sourced, clients_visited, visits_portfolio, visits_direct, deal_closed, hours),
      update (meetings, prop_sourced, visited_props, client_visits, deals,
              clients_sourced, clients_visited, visits_portfolio, visits_direct, deal_closed, hours)
   on public.rentals_sourcing to authenticated;

create policy sourcing_read on public.rentals_sourcing for select to authenticated
  using (tenant_id = app.current_tenant() and app.is_member(team_id)
         and month >= app.first_month(team_id)
         and (app.rentals_sees_all_sourcing(team_id) or roster_id in (select app.rentals_my_roster_ids(team_id))));
create policy sourcing_add on public.rentals_sourcing for insert to authenticated
  with check (tenant_id = app.current_tenant() and app.is_member(team_id)
              and app.rentals_may_enter_sourcing(team_id, roster_id, month));
create policy sourcing_change on public.rentals_sourcing for update to authenticated
  using (tenant_id = app.current_tenant() and app.rentals_may_enter_sourcing(team_id, roster_id, month))
  with check (tenant_id = app.current_tenant() and app.rentals_may_enter_sourcing(team_id, roster_id, month));

-- The people whose sourcing the caller may see in a month (for the person filter): everyone on
-- the roster that month for those who see all, otherwise their own rows.
create or replace function public.rentals_sourcing_people(p_team uuid, p_month date)
returns table (roster_id uuid, name text, may_enter boolean)
language sql stable security definer set search_path = '' as $$
  select r.id, r.name, app.rentals_may_enter_sourcing(p_team, r.id, date_trunc('month', p_month)::date)
    from public.rentals_roster r
   where r.team_id = p_team and app.is_member(p_team)
     and r.joined_on <= (date_trunc('month', p_month) + interval '1 month - 1 day')::date
     and (r.left_on is null or r.left_on >= date_trunc('month', p_month)::date)
     and (app.rentals_sees_all_sourcing(p_team) or r.id in (select app.rentals_my_roster_ids(p_team)))
   order by r.name
$$;

revoke all on function public.rentals_sourcing_people(uuid, date) from public, anon;
grant execute on function public.rentals_sourcing_people(uuid, date) to authenticated;
revoke all on all functions in schema app from public;
grant execute on all functions in schema app to authenticated, service_role;
