# 00 Vision

Status of this file: draft

## VIS-001 What Keystone is
Status: draft

Keystone helps a property company's sales teams answer four questions each month:

1. **Are we on target?** Money earned against one monthly target line, with pace and a year-end forecast.
2. **Is the funnel healthy?** Postings → leads → prospects → visits → showings → offers → deals, against benchmarks.
3. **Is stock moving?** Every vacant property on a clock, with contact discipline.
4. **What does each person earn?** Fixed pay plus incentive, from booked to paid.

It stores counts, money totals and dates. It is not a CRM: no client lists, contacts or notes about people (P10).

## VIS-002 Who it is for
Status: draft

- **Customers:** property companies in India with one or more sales teams. LHS is the first.
- **Users inside a customer:** the owner, admins (operations, accounts), managers, coordinators and sales executives.
- **The Keystone operator:** a platform admin who sets up companies and plans. Never sees a company's business data unless that company grants it.

## VIS-003 The company → team → person → role model
Status: draft

| Level | Meaning | Example |
|---|---|---|
| **Company** (tenant) | A paying customer. All its data is invisible to every other company | LHS |
| **Team** | A sales team inside a company, of one team type | LHS Rentals |
| **Team type** | The module that sets a team's screens and rules | Rentals (first); ISD, P2, Service later |
| **Person** | A login, a member of one or more companies | |
| **Role** | What a person may see and do in one team. A person may hold several (D-007) | owner, admin, manager, coordinator, executive |
| **Pay seat** | How a person is paid in a team, for a period. Separate from roles | ASM, SE, SC |

A role answers "what may this person see and do?". A pay seat answers "how is this person paid?". The two are always kept separate.

## VIS-004 First release
Status: draft

- **Platform:** companies, sign-in (Google, and username + password), memberships and roles, company settings, audit log, soft delete with a Deleted list.
- **Module:** Rentals, with the same scope as LHS's current Rentals tracker (see `docs/source/Rentals_Requirements_10Dec26_v2.md`), minus the bugs listed there.
- **Not in the first release:** billing and self sign-up (LHS is set up by hand), the other team types, integrations (Zoho stays manual).

## VIS-005 Principles
Status: draft

- **Same for every company, set per company.** No company-specific value in code; LHS's values are the defaults.
- **The database is the guard.** Every permission is enforced by RLS, and tested.
- **Rules are pure TypeScript.** One rules package, unit-tested with the worked examples from the specs.
- **Consistent everywhere.** The same kind of data is shown, entered and named the same way on every screen and team.

## Open questions

| ID | Question |
|---|---|
| Q-VIS-01 | Should the Keystone operator ever see a company's data (for support), and if so only with that company's permission each time? |
| Q-VIS-02 | Is the first release Rentals for LHS only, or should a second company be able to start on Rentals at the same time? |
