-- Rentals inventory: vacancies and their activity log (spec 14, draft).
-- Specs: RNT-INV-001, RNT-INV-006, RNT-INV-008, RNT-OV-008, PLT-014
-- Settings used (team level, by month, PLT-012): rentals.inventory (CFG-008), read by the app.
-- The clock, bands, contact gaps and staleness are worked out in @keystone/rules (inventory.ts).

-- ---------------------------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------------------------

-- One vacancy the team must rent out (RNT-INV-001).
create table public.rentals_vacancies (
  id                 uuid primary key default gen_random_uuid(),
  tenant_id          uuid not null,
  team_id            uuid not null,
  iv_no              text not null check (length(trim(iv_no)) between 1 and 40),
  property           text not null check (length(trim(property)) between 1 and 120),
  landlord           text check (landlord is null or length(landlord) <= 80),
  source             text not null check (source in ('MV', 'IV')),
  notice_from_renter date,
  vacant_from        date not null,
  presentable_on     date,
  rented_on          date,
  expected_rent      integer check (expected_rent is null or expected_rent >= 0),
  released           boolean not null default false,
  emp_roster_id      uuid references public.rentals_roster(id) on delete restrict,
  plan_text          text check (plan_text is null or length(plan_text) <= 300),
  plan_owner         text check (plan_owner is null or length(plan_owner) <= 80),
  plan_next_action   date,
  created_at         timestamptz not null default now(),
  created_by         uuid,
  updated_at         timestamptz not null default now(),
  updated_by         uuid,
  deleted_at         timestamptz,
  deleted_by         uuid,
  foreign key (tenant_id, team_id) references public.teams(tenant_id, id) on delete restrict,
  unique (team_id, id),
  -- Only an outgoing renter (MV) gives notice.
  constraint notice_only_mv check (source = 'MV' or notice_from_renter is null)
);
-- An IV number is unique among the team's vacancies that are not deleted (RNT-INV-001).
create unique index rentals_vacancies_iv_idx on public.rentals_vacancies (team_id, lower(trim(iv_no)))
  where deleted_at is null;
create index rentals_vacancies_team_idx on public.rentals_vacancies (team_id) where deleted_at is null;

-- What the team did for a vacancy (RNT-INV-006).
create table public.rentals_vacancy_activity (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null,
  team_id     uuid not null,
  vacancy_id  uuid not null,
  kind        text not null check (kind in ('call_landlord', 'email_landlord', 'posting', 'visit', 'offer', 'note')),
  occurred_at timestamptz not null default now(),
  summary     text check (summary is null or length(summary) <= 200),
  portals     text[] not null default '{}',
  renter_name text check (renter_name is null or length(renter_name) <= 80),
  offer_rent  integer check (offer_rent is null or offer_rent >= 0),
  created_at  timestamptz not null default now(),
  created_by  uuid,
  updated_at  timestamptz not null default now(),
  updated_by  uuid,
  deleted_at  timestamptz,
  deleted_by  uuid,
  foreign key (team_id, vacancy_id) references public.rentals_vacancies(team_id, id) on delete restrict,
  constraint posting_has_portals check ((kind = 'posting') = (cardinality(portals) > 0)),
  constraint summary_needed check (kind = 'posting' or length(trim(coalesce(summary, ''))) > 0),
  constraint renter_on_visit_offer check (renter_name is null or kind in ('visit', 'offer')),
  constraint rent_on_offer check (offer_rent is null or kind = 'offer')
);
create index rentals_vacancy_activity_idx on public.rentals_vacancy_activity (vacancy_id, occurred_at desc)
  where deleted_at is null;

-- ---------------------------------------------------------------------------------------------
-- Checks
-- ---------------------------------------------------------------------------------------------

-- The Emp is on this team's roster; friendly words for the duplicate IV number.
create or replace function app.rentals_check_vacancy() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.emp_roster_id is not null and not exists (
       select 1 from public.rentals_roster r where r.id = new.emp_roster_id and r.team_id = new.team_id) then
    raise exception 'Pick the Emp from this team''s roster.' using errcode = '23514';
  end if;
  if new.deleted_at is null and exists (
       select 1 from public.rentals_vacancies v
        where v.team_id = new.team_id and v.id <> new.id and v.deleted_at is null
          and lower(trim(v.iv_no)) = lower(trim(new.iv_no))) then
    if tg_op = 'UPDATE' and old.deleted_at is not null then
      raise exception '% is on the list again: change one of them first.', trim(new.iv_no) using errcode = '23505';
    end if;
    raise exception '% is already on the list.', trim(new.iv_no) using errcode = '23505';
  end if;
  return new;
end $$;

-- An entry is not in the future (a few minutes' clock difference allowed).
create or replace function app.rentals_check_activity() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.occurred_at > now() + interval '10 minutes' then
    raise exception 'An entry cannot be in the future.' using errcode = '23514';
  end if;
  new.summary := nullif(trim(new.summary), '');
  new.renter_name := nullif(trim(new.renter_name), '');
  return new;
end $$;

-- A change of Emp writes "Emp: A → B" to the vacancy's log (RNT-INV-006).
create or replace function app.rentals_log_emp_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  before_name text := (select r.name from public.rentals_roster r where r.id = old.emp_roster_id);
  after_name  text := (select r.name from public.rentals_roster r where r.id = new.emp_roster_id);
begin
  if new.emp_roster_id is distinct from old.emp_roster_id then
    insert into public.rentals_vacancy_activity (tenant_id, team_id, vacancy_id, kind, summary, created_by)
    values (new.tenant_id, new.team_id, new.id, 'note',
            'Emp: ' || coalesce(before_name, '(blank)') || ' → ' || coalesce(after_name, '(blank)'), auth.uid());
  end if;
  return null;
end $$;

-- ---------------------------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------------------------
create trigger a_stamp before insert or update on public.rentals_vacancies for each row execute function app.stamp_row();
create trigger c_check before insert or update on public.rentals_vacancies for each row execute function app.rentals_check_vacancy();
create trigger y_emp   after update on public.rentals_vacancies for each row execute function app.rentals_log_emp_change();
create trigger z_audit after insert or update or delete on public.rentals_vacancies for each row execute function app.audit_row('iv_no', 'landlord');
create trigger a_stamp before insert or update on public.rentals_vacancy_activity for each row execute function app.stamp_row();
create trigger c_check before insert or update on public.rentals_vacancy_activity for each row execute function app.rentals_check_activity();
create trigger z_audit after insert or update or delete on public.rentals_vacancy_activity for each row execute function app.audit_row('kind', 'renter_name');

-- A deleted vacancy is on the Deleted list, restored by an admin within 30 days (PLT-014).
insert into app.deletable_tables (table_name, label_column, who) values ('rentals_vacancies', 'iv_no', 'writer');

-- ---------------------------------------------------------------------------------------------
-- Rights (RNT-INV-008)
-- ---------------------------------------------------------------------------------------------
alter table public.rentals_vacancies enable row level security;
alter table public.rentals_vacancy_activity enable row level security;
revoke all on public.rentals_vacancies, public.rentals_vacancy_activity from public, anon, authenticated;
grant select on public.rentals_vacancies, public.rentals_vacancy_activity to authenticated;
grant insert (team_id, iv_no, property, landlord, source, notice_from_renter, vacant_from, presentable_on,
              rented_on, expected_rent, released, emp_roster_id, plan_text, plan_owner, plan_next_action),
      update (iv_no, property, landlord, source, notice_from_renter, vacant_from, presentable_on,
              rented_on, expected_rent, released, emp_roster_id, plan_text, plan_owner, plan_next_action)
   on public.rentals_vacancies to authenticated;
grant insert (team_id, vacancy_id, kind, occurred_at, summary, portals, renter_name, offer_rent),
      update (occurred_at, summary, portals, renter_name, offer_rent)
   on public.rentals_vacancy_activity to authenticated;

-- Every member of the team sees the vacancies and their log, executives included.
create policy vacancies_read on public.rentals_vacancies for select to authenticated
  using (tenant_id = app.current_tenant() and app.is_member(team_id)
         and (deleted_at is null or app.is_admin(team_id)));
create policy vacancies_add on public.rentals_vacancies for insert to authenticated
  with check (tenant_id = app.current_tenant() and app.can_write(team_id));
create policy vacancies_change on public.rentals_vacancies for update to authenticated
  using (tenant_id = app.current_tenant() and app.can_write(team_id) and deleted_at is null)
  with check (tenant_id = app.current_tenant() and app.can_write(team_id));

create policy activity_read on public.rentals_vacancy_activity for select to authenticated
  using (tenant_id = app.current_tenant() and app.is_member(team_id) and deleted_at is null);
-- Anyone in the team adds an entry to a vacancy that is not deleted.
create policy activity_add on public.rentals_vacancy_activity for insert to authenticated
  with check (tenant_id = app.current_tenant() and app.is_member(team_id)
              and exists (select 1 from public.rentals_vacancies v
                           where v.id = vacancy_id and v.deleted_at is null));
-- Its writer changes it while they may enter data; an admin changes any. An executive only adds.
create policy activity_change on public.rentals_vacancy_activity for update to authenticated
  using (tenant_id = app.current_tenant() and deleted_at is null
         and (app.is_admin(team_id) or (created_by = auth.uid() and app.can_write(team_id))))
  with check (tenant_id = app.current_tenant()
              and (app.is_admin(team_id) or (created_by = auth.uid() and app.can_write(team_id))));

-- Deletes a log entry (soft), under the same rule as changing it.
create or replace function public.rentals_delete_activity(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  entry public.rentals_vacancy_activity;
begin
  select * into entry from public.rentals_vacancy_activity a
   where a.id = p_id and a.tenant_id = app.current_tenant() and a.deleted_at is null;
  -- "Not found" and "not allowed" give the same answer (SEC-007).
  if not found or not (app.is_admin(entry.team_id)
                       or (entry.created_by = auth.uid() and app.can_write(entry.team_id))) then
    raise exception 'Record not found.' using errcode = 'P0002';
  end if;
  update public.rentals_vacancy_activity set deleted_at = now(), deleted_by = auth.uid() where id = p_id;
end $$;

revoke all on function public.rentals_delete_activity(uuid) from public, anon;
grant execute on function public.rentals_delete_activity(uuid) to authenticated;
revoke all on all functions in schema app from public;
grant execute on all functions in schema app to authenticated, service_role;
