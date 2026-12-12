-- Admin role changes go to the login log (PLT-011, D-023): giving someone the admin role in a
-- team, removing it (the admin row made inactive) and giving it back are written as
-- grant_admin / remove_admin with when, by whom and for whom. "Keep one admin" is already
-- enforced by app.keep_one_admin.

create or replace function app.log_admin_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  act text;
begin
  if new.role <> 'admin' then return null; end if;
  if tg_op = 'INSERT' and new.active then
    act := 'grant_admin';
  elsif tg_op = 'UPDATE' and old.active and not new.active then
    act := 'remove_admin';
  elsif tg_op = 'UPDATE' and not old.active and new.active then
    act := 'grant_admin';
  end if;
  if act is not null then
    insert into public.login_log (tenant_id, team_id, by_user, action, target_user, target_label)
    values (new.tenant_id, new.team_id, auth.uid(), act, new.user_id, new.name || ' (' || new.email || ')');
  end if;
  return null;
end $$;

create trigger members_login_log after insert or update on public.members
  for each row execute function app.log_admin_change();

revoke all on function app.log_admin_change() from public;
