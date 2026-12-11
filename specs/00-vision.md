# 00 Vision

Status of this file: agreed (owner, 10-Dec-2026)

## VIS-001 What Keystone is
Status: agreed

Keystone helps a property company's sales teams answer four questions each month:

1. **Are we on target?** Money earned against one monthly target line, with pace and a year-end forecast.
2. **Is the funnel healthy?** Postings → leads → prospects → visits → showings → offers → deals, against benchmarks.
3. **Is stock moving?** Every vacant property on a clock, with contact discipline.
4. **What does each person earn?** Fixed pay plus incentive, from booked to paid.

It stores counts, money totals and dates. It is not a CRM: no client lists, contacts or notes about people (P10).

## VIS-002 Who it is for
Status: agreed

- **Customers:** property companies in India with one or more sales teams. LHS is the first.
- **Users inside a customer:** admins (the business owner, operations, accounts), managers, coordinators and sales executives.
- **No operator access.** There is no Keystone role that can see a company's data, in the app or by any support path. New companies are set up by the development team with setup scripts; no screen works across companies (D-011).

## VIS-003 The company → team → person → role model
Status: agreed

| Level | Meaning | Example |
|---|---|---|
| **Company** (tenant) | A paying customer. All its data is invisible to every other company | LHS |
| **Team** | A sales team inside a company, of one team type | LHS Rentals |
| **Team type** | The module that sets a team's screens and rules | Rentals (first); ISD, P2, Service later |
| **Person** | A login, one per email. Usually in one company; the same email may belong to several companies and picks which one to open (D-037) | |
| **Role** | What a person may see and do in one team. A person may hold several (D-007) | admin, manager, coordinator, executive (one admin role; no separate owner, D-023) |
| **Pay seat** | How a person is paid in a team, for a period. Separate from roles | ASM, SE, SC |

A role answers "what may this person see and do?". A pay seat answers "how is this person paid?". The two are always kept separate.

## VIS-004 First release
Status: agreed

- **Platform:** companies, sign-in (Google, and username + password), memberships and roles, company settings, audit log, soft delete with a Deleted list.
- **Module:** Rentals, with the same scope as LHS's current Rentals tracker (see `docs/source/Rentals_Requirements_10Dec26_v2.md`), minus the bugs listed there.
- **For LHS only**, but a second company must be easy to add: `tenant_id` is on every table from the first feature, every setting has a company-level value with LHS's as the default, and no code path is LHS-only (D-012).
- **Not in the first release:** billing and self sign-up (companies are set up by script), the other team types, integrations (Zoho stays manual).

## VIS-005 Principles
Status: agreed

- **Same for every company, set per company.** No company-specific value in code; LHS's values are the defaults.
- **The database is the guard.** Every permission is enforced by RLS, and tested.
- **Rules are pure TypeScript.** One rules package, unit-tested with the worked examples from the specs.
- **Consistent everywhere.** The same kind of data is shown, entered and named the same way on every screen and team.

