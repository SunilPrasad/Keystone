-- Adds the company to the sign-in token (D-010, PLT-009, SEC-009, ARC-006).
-- Supabase calls this before issuing every token. The company is added only for an active
-- login with an active membership in it; otherwise the token carries no company and every
-- table returns nothing.
--
-- After applying, switch it on once: Supabase dashboard → Authentication → Hooks →
-- "Customize Access Token (JWT) Claims" → public.custom_access_token_hook.

create or replace function public.custom_access_token_hook(event jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  uid    uuid  := (event ->> 'user_id')::uuid;
  claims jsonb := coalesce(event -> 'claims', '{}');
  t      uuid;
begin
  if coalesce((select l.active and not l.must_change_password
                 from public.logins l where l.user_id = uid), false) then
    -- The company the person chose, if they are still an active member of it ...
    select c.tenant_id into t
      from public.current_company c
     where c.user_id = uid
       and exists (select 1 from public.members m
                    where m.user_id = uid and m.tenant_id = c.tenant_id and m.active);
    -- ... otherwise their first active membership.
    if t is null then
      select m.tenant_id into t
        from public.members m
       where m.user_id = uid and m.active
       order by m.created_at
       limit 1;
    end if;
  end if;

  if t is null then
    claims := claims - 'tenant_id';
  else
    claims := jsonb_set(claims, '{tenant_id}', to_jsonb(t::text));
  end if;
  return jsonb_set(event, '{claims}', claims);
end $$;

-- Only Supabase Auth may call it.
grant usage on schema public to supabase_auth_admin;
grant execute on function public.custom_access_token_hook(jsonb) to supabase_auth_admin;
revoke execute on function public.custom_access_token_hook(jsonb) from public, anon, authenticated;
