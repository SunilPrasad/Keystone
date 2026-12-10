-- A person belongs to exactly one company (D-028). Replaces the "current company" choice of
-- PLT-009: the token hook now uses the person's only company.
-- Specs: VIS-003, PLT-003, PLT-009 · Architecture: ARC-006

drop table public.current_company;
drop function app.is_in_company(uuid);

-- A person (by email, or by linked login) may be active in one company only. Inactive rows in
-- a former company do not count, so someone who moves to another customer can be added there.
create or replace function app.one_company_per_person() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.active and exists (
       select 1 from public.members m
        where m.tenant_id <> new.tenant_id and m.active
          and (m.email = new.email or (new.user_id is not null and m.user_id = new.user_id))) then
    raise exception 'This person already belongs to another company.' using errcode = '23505';
  end if;
  return null;
end $$;

-- AFTER, so it sees the company set by the stamp trigger.
create trigger members_one_company
  after insert or update of email, user_id, active on public.members
  for each row execute function app.one_company_per_person();

revoke all on function app.one_company_per_person() from public;

-- The token hook: the person's only company, for an active login with an active membership.
create or replace function public.custom_access_token_hook(event jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  uid    uuid  := (event ->> 'user_id')::uuid;
  claims jsonb := coalesce(event -> 'claims', '{}');
  t      uuid;
begin
  if coalesce((select l.active and not l.must_change_password
                 from public.logins l where l.user_id = uid), false) then
    select m.tenant_id into t
      from public.members m
     where m.user_id = uid and m.active
     limit 1;
  end if;

  if t is null then
    claims := claims - 'tenant_id';
  else
    claims := jsonb_set(claims, '{tenant_id}', to_jsonb(t::text));
  end if;
  return jsonb_set(event, '{claims}', claims);
end $$;
