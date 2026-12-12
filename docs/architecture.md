# Keystone architecture

Status: agreed · 10-Dec-2026

This document says how Keystone is built. **What** it does is in `specs/`; this file never adds behaviour, it only says where each requirement lives in the system. Each section starting with an `ARC-` id is one decision to review.

```
Browser: Angular app (screens only, no secrets)
   │   uses the rules package (pure TypeScript) to work out figures
   │   publishable key + the person's sign-in token
   ▼
Supabase (Mumbai)
   ├─ Auth: Google, username + password, two-step for admins; adds the company to the token
   ├─ API: generated from the tables; every call passes the database rules (RLS)
   ├─ Realtime: tells open screens what changed
   ├─ Edge Functions (TypeScript): actions that need the secret key (logins)
   └─ PostgreSQL: tables, RLS on every table, check functions, triggers, audit
```

---

## ARC-001 Repository layout
Specs: VIS-005

One repository, npm workspaces.

```
apps/web/               Angular app
packages/rules/         business rules: pure TypeScript, no screen, database or clock
supabase/migrations/    SQL, one file per change, applied in order, never edited after merge
supabase/functions/     Edge Functions (TypeScript)
supabase/tests/         database tests (run on the keystone test project)
specs/  docs/           requirements and this document
.github/workflows/      checks on every pull request
```

- TypeScript everywhere, `strict` on.
- Node 22 LTS or later.

## ARC-002 Angular app
Specs: PLT-016–022

- The current Angular release, standalone components, signals, zoneless change detection.
- **Layers inside `apps/web/src/app`:**

| Folder | Holds | Rule |
|---|---|---|
| `core/` | Supabase client, session, current company and team, `can()` permission helper, write queue, realtime | one instance each |
| `shared/` | the pieces built once: dialog, confirm-delete, Deleted list, money and number formatters, money input, month picker, tile, sortable table, chart wrapper, empty state, pace sentence | every screen reuses them; no second copy |
| `data/` | one repository per table: load, save, soft delete, live updates | the only code that calls Supabase |
| `features/<tab>/` | one folder per tab (home, business, deals, inventory, sourcing, incentives, payable, payroll, plan, log, users, help) | a screen shows a view model; it never contains a formula |

- **Screen pattern:** repository signals → view model (`computed`, using `packages/rules`) → template. Saving goes through the repository's write queue, which sends one write at a time and shows "saving…" / "saved".
- **`can()`** reads the person's roles in the current team and the module's ability table. It only hides buttons; the database decides (SEC-001).
- **Look:** Angular Material with the Material 3 design (D-038, replaces "no large component library"): fields, buttons, cards, tables, dialogs, tabs, menus and date pickers all come from it. Colours, type and density are set in one theme file (`apps/web/src/theme.scss`), so a company's branding can be added later. Charts: Chart.js.

## ARC-003 Rules package
Specs: VIS-005, PLT-017

- `packages/rules` holds every business rule as pure functions. Inputs include **today** and the **settings in force** for the month; nothing reads a clock, the database or the screen.
- Modules: `calendar` (working days, pace), `money` (parse and format), `settings` (value in force for a month), `targets` (part-month share, Pod Pay, target line, zones), `slab` (revenue and count), `funnel` (back-solve, conversions, depth, weakest step), `coordinators` (who a deal counts to, points, AGR), `ledger` (postings), `inventory` (band, clock, contact, posting), `deals` (status, delayed, carried), `register` (book, payable, recompute, lapse), `sourcing`.
- The old app's rule files are the reference; each is rewritten in TypeScript and proven with the worked examples in the specs.
- Used by the Angular app, including the admin's browser when it works out incentive amounts (D-008), and later by a backend without change (D-006).

## ARC-004 Database conventions
Specs: SEC-002, SEC-004, PLT-001, PLT-002

- Every business table has `id uuid`, `tenant_id`, `team_id`, `created_at/by`, `updated_at/by`, and `deleted_at/by` where records can be deleted.
- `tenant_id` and `team_id` are filled by a trigger from the session and the team the person is working in, and can never change (SEC-002).
- Links between rows use **composite foreign keys** that include `tenant_id` and `team_id`, so a link cannot cross a company or team.
- A month is stored as its first day (`date`). Money is whole rupees (`bigint`); shares and rates are `numeric`.
- Counts live in proper columns, not in free JSON, so the database can check them (whole numbers, never negative).
- One table definition per object; no repeated "create if not exists" blocks (B-01, B-25).

**Platform tables:** `tenants`, `teams`, `members` (person × team × role, active, can enter data, sees from), `logins` (username, method, must change password, active), `login_log`, `settings` (one row per version), `month_locks`, `audit_log`.

**Rentals tables** (detailed in the Rentals specs): `roster`, `roster_pay` (fixed pay, kept apart), `targets`, `history`, `deals`, `team_funnel`, `coordinator_counts`, `closer_counts`, `coordinator_shares`, `posting_ledger`, `vacancies`, `inventory_activity`, `sourcing_entries`, `incentive_targets`, `incentive_register`, `payroll_locks`.

## ARC-005 Shared database mechanisms
Specs: PLT-012–015, SEC-012

| Mechanism | How |
|---|---|
| **Settings by month** | each version is a row (`from_month`, `values`, `version`). A save sends the version it started from; if it changed meanwhile the database refuses (D-014). A function returns the value in force for a month |
| **Audit** | one trigger function on every business table writes who, when and the changed fields to `audit_log`; nobody may change or delete audit rows |
| **Delete and restore** | no table grants DELETE. `soft_delete(table, id)` and `restore(table, id)` check rights and the 30-day window; unique rules apply only to rows not deleted |
| **Month lock** | `month_locks` per team and month; one trigger on every monthly table refuses changes to a locked month; seat closing after the month passes (D-013) |

## ARC-006 Sign-in and the company in the token
Specs: PLT-008–011, SEC-009, SEC-010 · Decisions: D-010, D-024

- Supabase Auth with Google and email/password; a username signs in as an internal address `<username>@users.keystone.internal`.
- **Custom access token hook:** before each token is issued, it adds `tenant_id` only after finding an active membership. A person in several companies has a "current company" row naming the one they are working in; switching updates it and refreshes the session, and nobody can name a company they are not an active member of (D-037).
- **Two-step for admins:** Supabase's authenticator-app (TOTP) support. The admin check function requires the token's assurance level `aal2`, so an admin who skipped the second step has no admin rights even through the API.
- Tokens last at most 60 minutes.

## ARC-007 Check functions and table rules
Specs: SEC-002–SEC-007

- Shared functions in a private schema, each returning true or false and never null: `current_tenant()`, `is_member(team)`, `has_role(team, role)`, `is_admin(team)` (includes the `aal2` check), `can_write(team)`, `first_month(team)`.
- **Rule pattern for every table** (read, add, change each separately):
  `tenant_id = current_tenant() and is_member(team_id) and <role rule from the module spec>`.
- Functions that need raised rights call the same checks first, have a fixed `search_path`, and never take a company id.

## ARC-008 Pay and other sensitive figures
Specs: SEC-005, SEC-006 · Decisions: D-008

- Fixed pay sits in `roster_pay`, which nobody can read directly. Readers get it through functions that apply the Rentals visibility rules (admin; the ASM for SEs; the Manager under the two switches).
- **Totals** (Pod Pay, Team Salary) come from a totals-only function, so hiding individual figures never changes a total (B-28).
- The finance budget and the payroll snapshot follow the same pattern.
- The register is written only by admins. `mark_paid()` and `undo_paid()` are the only ways in and out of Paid; a trigger refuses any other change.

## ARC-009 Server functions
Specs: PLT-011, SEC-008 · Decisions: D-015, D-023

- Edge Functions in TypeScript. The first is `manage-login`: create, reset, deactivate, reactivate, and grant or remove admin.
- Each verifies the caller's token, checks "admin of this team" (with `aal2`), and refuses the last-admin removal.
- The secret key is stored only in Supabase's function secrets.

## ARC-010 Live updates
Specs: PLT-016

- Each open screen subscribes to changes on its team's tables through Supabase Realtime, which applies the same table rules.
- A change message carries the row; the repository updates that row in memory instead of reloading the table. A short pause (300 ms) groups bursts of changes.

## ARC-011 Tests
Specs: SEC-011, traceability

| Layer | Tool | What |
|---|---|---|
| Rules | Vitest | every worked example and acceptance test in the specs; test names start with the requirement id |
| Database | Vitest against the `keystone` test project (D-026) | for every table and function: each role, another team, another company, a deactivated login, anonymous; generated from the permission tables |
| Screens | Playwright | each screen loads, shows tiles, empty state and one save |

- **Database tests run directly on the `keystone` test project (D-026).** Each run creates its own throwaway test companies, teams and logins, runs every case, then deletes them. They never run against production. The secret key they need is kept in `.env.local` (ignored by git) and in GitHub's repository secrets.
- No Docker is needed on this computer.
- GitHub Actions runs type checks, rules tests, database tests and the build on every pull request. A failure blocks the merge.

## ARC-012 Environments and release
Decisions: D-004

| Environment | Supabase project | App hosting |
|---|---|---|
| Local | the `keystone` test project (no local database) | `ng serve` |
| Test | `keystone` (free plan, Tokyo region, D-027) | Cloudflare (Workers static assets, `apps/web/wrangler.jsonc`), deployed by the GitHub checks after every push to `main` that passes them |
| Production | a second project in Mumbai, created before the pilot (Pro plan) | Cloudflare, from release tags |

- A pull request gets a preview site on the test database.
- Database migrations are applied by GitHub Actions, test first, production on release, using a Supabase access token stored in GitHub secrets.
- The browser only ever gets the project URL and the publishable key.

## ARC-013 Moving LHS's data
Specs: VIS-004

- A one-off script copies LHS's Rentals data from the old database into the LHS company in `keystone-prod`: roster and pay, targets, history, deals, funnel and coordinator counts, ledger, vacancies and activity, sourcing, incentive targets and register.
- It runs first against `keystone-test`; the new app's figures are compared month by month with the old app's before the pilot.

## ARC-014 Build order
Each step ends with its tests passing and its board items moved to Done.

1. **Foundation:** repository, checks, Supabase projects, platform tables, token hook, check functions, isolation test harness.
2. **Sign-in and shell:** Google and username sign-in, two-step for admins, header, team switch, tabs, Users screen.
3. **Shared mechanisms:** settings by month, audit and Log screen, delete and restore with the Deleted list, month lock, live updates.
4. **Rules package:** all Rentals rules with their worked examples (can run alongside 2–3).
5. **Rentals setup:** roster and pay, settings, targets, history, access (the Plan tab).
6. **Inventory and Deals.**
7. **Business (funnel) and Sourcing.**
8. **Home screens.**
9. **Incentives, Payable and Payroll.**
10. **LHS data move and pilot.**

---

## Open points

None at present. Steps 5–9 wait on the Rentals specs, and those wait on the LHS answers (#23, #25, #27, #28, #29, #31, #33).
