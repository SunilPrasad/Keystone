-- Rentals postings balance (RNT-FUN-009, D-040): one balance for the whole team.
--   opening + added − used = closing; used = the team's postings count for the month (the
--   "Postings" box of Team counts, RNT-FUN-001). The first month with an opening starts the
--   balance; every later month opens on the previous closing, so only one month of a team may
--   hold an opening. The sums and the runway are worked out in @keystone/rules (postings.ts).

create table public.rentals_postings_balance (
  tenant_id  uuid not null,
  team_id    uuid not null,
  month      date not null check (month = date_trunc('month', month)::date),
  opening    integer check (opening between 0 and 1000000),
  added      integer not null default 0 check (added between 0 and 1000000),
  updated_at timestamptz not null default now(),
  updated_by uuid,
  foreign key (tenant_id, team_id) references public.teams(tenant_id, id) on delete restrict,
  primary key (team_id, month)
);

-- Only one opening per team: the month that starts the balance (backstop for the check below).
create unique index rentals_postings_balance_one_start on public.rentals_postings_balance (team_id) where opening is not null;

-- An opening on any other month than the start is refused with a clear message.
create or replace function app.rentals_check_postings_opening() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  started date;
begin
  if new.opening is not null then
    select b.month into started from public.rentals_postings_balance b
     where b.team_id = new.team_id and b.opening is not null and b.month <> new.month;
    if started is not null then
      raise exception 'The postings balance started in % (opening typed there). Later months open on the previous month''s closing; change the opening of % instead.',
        to_char(started, 'Mon-YY'), to_char(started, 'Mon-YY')
        using errcode = 'check_violation';
    end if;
  end if;
  return new;
end $$;

create trigger a_stamp before insert or update on public.rentals_postings_balance for each row execute function app.stamp_row();
create trigger b_lock  before insert or update or delete on public.rentals_postings_balance for each row execute function app.guard_locked_month('month');
create trigger c_check before insert or update on public.rentals_postings_balance for each row execute function app.rentals_check_postings_opening();
create trigger z_audit after insert or update or delete on public.rentals_postings_balance for each row execute function app.audit_row('month');

alter table public.rentals_postings_balance enable row level security;
revoke all on public.rentals_postings_balance from public, anon, authenticated;
grant select on public.rentals_postings_balance to authenticated;
grant insert (team_id, month, opening, added), update (opening, added) on public.rentals_postings_balance to authenticated;

-- The same people as the team counts: admins, managers and coordinators read; those who may
-- enter data write. Executives see nothing (RNT-FUN-011).
create policy postings_balance_read on public.rentals_postings_balance for select to authenticated
  using (tenant_id = app.current_tenant()
         and (app.is_admin(team_id) or app.has_role(team_id, 'manager') or app.has_role(team_id, 'coordinator')));
create policy postings_balance_add on public.rentals_postings_balance for insert to authenticated
  with check (tenant_id = app.current_tenant() and app.can_write(team_id));
create policy postings_balance_change on public.rentals_postings_balance for update to authenticated
  using (tenant_id = app.current_tenant() and app.can_write(team_id))
  with check (tenant_id = app.current_tenant() and app.can_write(team_id));

-- Saves a month's opening and added, with the caller's own rights. Blank added = 0.
create or replace function public.rentals_save_postings_balance(p_team uuid, p_month date, p_opening integer, p_added integer)
returns void language sql security invoker set search_path = '' as $$
  insert into public.rentals_postings_balance (team_id, month, opening, added)
  values (p_team, date_trunc('month', p_month)::date, p_opening, coalesce(p_added, 0))
  on conflict (team_id, month) do update set opening = excluded.opening, added = excluded.added
$$;

-- The balance up to p_to: {start, months: [{month, opening, added, used}]}. Only the first listed
-- month carries an opening: the one typed, or, when the reader may not see months that early
-- (PLT-006), the closing carried into their first month. used null = not entered (counted as 0).
-- Null for those who may not read it; start null when no balance has been started.
create or replace function public.rentals_postings_months(p_team uuid, p_to date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  t       date := date_trunc('month', p_to)::date;
  start   date;
  v_open  integer;
  shown   date;
  carried integer;
begin
  if not app.is_member(p_team)
     or not (app.is_admin(p_team) or app.has_role(p_team, 'manager') or app.has_role(p_team, 'coordinator')) then
    return null;
  end if;
  select b.month, b.opening into start, v_open
    from public.rentals_postings_balance b where b.team_id = p_team and b.opening is not null;
  if start is null then
    return jsonb_build_object('start', null, 'months', '[]'::jsonb);
  end if;
  shown := greatest(start, app.first_month(p_team));
  if shown > t then
    return jsonb_build_object('start', start, 'months', '[]'::jsonb);
  end if;

  select v_open + coalesce(sum(coalesce(b.added, 0) - coalesce(tc.postings, 0)), 0) into carried
    from generate_series(start, shown - interval '1 month', interval '1 month') as g(m)
    left join public.rentals_postings_balance b on b.team_id = p_team and b.month = g.m::date
    left join public.rentals_team_counts tc on tc.team_id = p_team and tc.month = g.m::date;

  return jsonb_build_object('start', start, 'months', (
    select coalesce(jsonb_agg(jsonb_build_object(
             'month', g.m::date, 'opening', case when g.m::date = shown then carried end,
             'added', coalesce(b.added, 0), 'used', tc.postings) order by g.m), '[]')
      from generate_series(shown, t, interval '1 month') as g(m)
      left join public.rentals_postings_balance b on b.team_id = p_team and b.month = g.m::date
      left join public.rentals_team_counts tc on tc.team_id = p_team and tc.month = g.m::date));
end $$;

revoke all on function public.rentals_save_postings_balance(uuid, date, integer, integer) from public, anon;
grant execute on function public.rentals_save_postings_balance(uuid, date, integer, integer) to authenticated;
revoke all on function public.rentals_postings_months(uuid, date) from public, anon;
grant execute on function public.rentals_postings_months(uuid, date) to authenticated;
revoke all on all functions in schema app from public;
grant execute on all functions in schema app to authenticated, service_role;
