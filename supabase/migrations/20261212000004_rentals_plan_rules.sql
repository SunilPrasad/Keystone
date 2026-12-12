-- Rentals Plan rules (PLT-015, RNT-OV-004, D-030): a locked month refuses changes to the roster,
-- fixed pay and the finance budget, as it already does for deals, counts and history.
--   * Fixed pay and the budget: the month they are for may not be locked.
--   * A roster row: its seat, Pod Pay, can-close and joining date may not change once any month
--     of its stint is locked (close it with a leaving date and add a new row from the 1st
--     instead). A leaving date may be set or moved unless the old or new date falls in a locked
--     month (PLT-015 acceptance: a leaving date after the locked month is allowed).

-- ---------------------------------------------------------------------------------------------
-- Fixed pay and budget: the plain month guard
-- ---------------------------------------------------------------------------------------------
create trigger b_lock before insert or update or delete on public.rentals_roster_pay
  for each row execute function app.guard_locked_month('from_month');
create trigger b_lock before insert or update or delete on public.rentals_budgets
  for each row execute function app.guard_locked_month('month');

-- ---------------------------------------------------------------------------------------------
-- Roster rows
-- ---------------------------------------------------------------------------------------------
create or replace function app.rentals_month_locked(p_team uuid, p_day date) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_day is not null and exists (
    select 1 from public.month_locks l
     where l.team_id = p_team and l.month = date_trunc('month', p_day)::date)
$$;

-- Is any month from p_from to p_to (null = open) locked?
create or replace function app.rentals_span_locked(p_team uuid, p_from date, p_to date) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.month_locks l
     where l.team_id = p_team
       and l.month >= date_trunc('month', p_from)::date
       and (p_to is null or l.month <= date_trunc('month', p_to)::date))
$$;

create or replace function app.rentals_check_roster() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if app.rentals_month_locked(new.team_id, new.joined_on)
       or app.rentals_month_locked(new.team_id, new.left_on) then
      raise exception 'The joining or leaving month is locked. Ask an admin to unlock it.'
        using errcode = '42501';
    end if;
    return new;
  end if;

  if (new.seat, new.in_pod_pay, new.can_close, new.joined_on)
     is distinct from (old.seat, old.in_pod_pay, old.can_close, old.joined_on)
     and app.rentals_span_locked(old.team_id, old.joined_on, old.left_on) then
    raise exception 'This row covers a locked month, so its seat, Pod Pay, can-close and joining date stay as they are. Give it a leaving date and add a new row from the 1st of a month.'
      using errcode = '42501';
  end if;

  if new.left_on is distinct from old.left_on
     and (app.rentals_month_locked(old.team_id, old.left_on)
          or app.rentals_month_locked(old.team_id, new.left_on)) then
    raise exception 'That leaving date falls in a locked month. Ask an admin to unlock it.'
      using errcode = '42501';
  end if;
  return new;
end $$;

create trigger c_check before insert or update on public.rentals_roster
  for each row execute function app.rentals_check_roster();

revoke all on all functions in schema app from public;
grant execute on all functions in schema app to authenticated, service_role;
