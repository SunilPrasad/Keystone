-- Two-step sign-in for admins is OFF for now, at the owner's request (11-Dec-2026, D-039).
-- Every session counts as having done the second step, so admins have admin rights with a password only.
-- TO TURN IT BACK ON (required before production, D-024): a new migration restoring
--   select coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
create or replace function app.two_step_done() returns boolean
language sql stable set search_path = '' as $$
  select true
$$;
