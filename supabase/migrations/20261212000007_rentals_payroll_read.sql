-- Rentals Payroll, read side (spec 16, R-4.1.12, RNT-OV-007, D-019): each roster seat's fixed
-- pay for the days on the roster in a month, and the team's fixed total. Who sees what:
--   * a person's fixed: admins; a manager for Sales Executives (D-019), and for everyone while
--     "Show individual salary details" is on;
--   * the fixed total: those who see the team's salary totals (admins; managers while
--     "Show team total salary" is on).
-- Incentives are worked out in @keystone/rules from rentals_incentive_month (SRS B-08).

create or replace function public.rentals_payroll_month(p_team uuid, p_month date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  m          date := date_trunc('month', p_month)::date;
  m_end      date := (date_trunc('month', p_month) + interval '1 month - 1 day')::date;
  admin      boolean := app.is_admin(p_team);
  manager    boolean := app.has_role(p_team, 'manager');
  individual boolean := admin or (manager and app.rentals_switch(p_team, 'rentals.manager_sees_individual_pay', false));
  totals     boolean := app.rentals_sees_pay_totals(p_team);
  people     jsonb;
  fixed_sum  integer;
begin
  if not (admin or manager) or not app.is_member(p_team) or m < app.first_month(p_team) then
    return null;
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
           'roster_id', r.id,
           'name', r.name,
           'designation', r.designation,
           'seat', r.seat,
           'in_pod_pay', r.in_pod_pay,
           'fixed', case when individual or (manager and r.seat = 'executive')
                         then app.rentals_month_fixed(r.id, m) end)
           order by case r.seat when 'manager' then 1 when 'executive' then 2 when 'coordinator' then 3 else 4 end,
                    r.joined_on, r.name), '[]'),
         sum(app.rentals_month_fixed(r.id, m))
    into people, fixed_sum
    from public.rentals_roster r
   where r.team_id = p_team and r.joined_on <= m_end and (r.left_on is null or r.left_on >= m);
  return jsonb_build_object(
    'month', m,
    'people', people,
    'fixed_total', case when totals then coalesce(fixed_sum, 0) end);
end $$;

revoke all on function public.rentals_payroll_month(uuid, date) from public, anon;
grant execute on function public.rentals_payroll_month(uuid, date) to authenticated;
