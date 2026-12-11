-- When a login's password changes, clear "must change password" (PLT-008).
-- A person cannot update their own logins row, so this runs inside the database. An admin reset
-- (PLT-011) changes the password first and then sets the mark again, so it still forces a change.
-- Specs: PLT-008, PLT-011 · Architecture: ARC-006

create or replace function app.password_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.logins l
     set must_change_password = false
   where l.user_id = new.id and l.must_change_password;
  return null;
end $$;

revoke all on function app.password_changed() from public;

create trigger on_password_changed
  after update of encrypted_password on auth.users
  for each row
  when (new.encrypted_password is distinct from old.encrypted_password)
  execute function app.password_changed();
