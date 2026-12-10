# Owner decisions

The newest are at the bottom. A decision is changed only by a new entry that says which one it replaces.

| ID | Date | Decision | Reason |
|---|---|---|---|
| D-001 | 10-Dec-2026 | Rebuild from the requirements: requirements → architecture → build. The 1:1 port of the old app is stopped | Build the product on purpose, not as a copy of the old app's code |
| D-002 | 10-Dec-2026 | Keystone is a subscription product for many companies. LHS is the first customer and pilot | |
| D-003 | 10-Dec-2026 | Shared tables with `tenant_id` on every table; RLS checks tenant first | Cheapest and simplest to run; works with Supabase (see `docs/source/SaaS_Architecture_Discussion_10Dec26.md` §3) |
| D-004 | 10-Dec-2026 | A new repo (this one) and a new Supabase project | Clean start, separate from the old app |
| D-005 | 10-Dec-2026 | Angular, with everything in TypeScript | |
| D-006 | 10-Dec-2026 | No separate backend for now: the UI talks to Supabase, so every permission is enforced in the database. Database functions and Edge Functions are used where needed. A backend can be added later | Less to build now; business rules live in a TypeScript package that can move into a backend unchanged |
| D-007 | 10-Dec-2026 | A person may hold several roles. Their rights are the sum of their roles | Real people combine jobs, for example a coordinator who also closes |
| D-008 | 10-Dec-2026 | Incentive amounts are worked out in the browser of an admin or owner and saved to the register. RLS lets only admin and owner write the register. Each row stores the inputs it was worked out from | Simpler for now. Storing the inputs lets a later move to server-side calculation change only who runs it |
| D-009 | 10-Dec-2026 | The requirements live in `specs/` in this repo, with one GitHub issue per requirement and a Project board for progress | One source of truth that AI agents read directly |
| D-010 | 10-Dec-2026 | The sign-in token carries the company (tenant) only. Roles live in a `memberships` table (person, team, role) that RLS reads on every request | A role change or deactivation takes effect at once (approved with VIS-003) |
| D-011 | 10-Dec-2026 | No operator access: no Keystone role can see any company's data. Companies are set up by script | Customers' salaries and deals stay private to them (Q-VIS-01) |
| D-012 | 10-Dec-2026 | The first release is for LHS only, built so a second company is easy to add: `tenant_id` on every table from the first feature, settings per company, no LHS-only code | Reach the pilot fast without a rewrite later (Q-VIS-02) |
| D-013 | 10-Dec-2026 | Paid months are locked: once a payroll month is locked, the database refuses edits to that month's deals, counts, history and roster. The owner may unlock for a correction (logged). Setting a leaving date or closing a seat after the locked month stays allowed | The original requirements say "a Paid month locks the month's deals, history and working" and "paid months never change" (Tracker_Requirements v4 §4, lesson L15). Q-07 |
| D-014 | 10-Dec-2026 | When two people save settings at once, the second save is refused ("changed by someone else, reload") | Technical decision. Q-10 |
| D-015 | 10-Dec-2026 | Logins are created, reset and deactivated only by an owner or admin of the same company and the same team | Technical decision; fixes old bug B-22. Q-13 |
| D-016 | 10-Dec-2026 | A coordinator's "Rented" is the deals credited to that coordinator whose type is not an agent type. Agent deals show separately as AGR rented | Old design doc and code (sc-individual-performance-design §2). Q-01 |
| D-017 | 10-Dec-2026 | A coordinator's monthly target x is prorated by days on the roster (joiner on the 15th of 31 days: x × 17/31); written in the plan | Deliberate in the old code (incentive/bridge.js). Q-05 |
| D-018 | 10-Dec-2026 | Help stays removed for coordinator and manager logins; the Incentives tab explains their pay. The stale help text is removed | Deliberate change of 05-Dec-2026 (old commit 3569ba0). Q-12 |
| D-019 | 10-Dec-2026 | With the switches at their defaults the Manager sees salary totals (Pod Pay, Team Salary) and never a person's figure. Acceptance test AC-2.2 is rewritten to "no individual salary figure" | Follows the owner decision of 10-Dec-2026 (R-4.1.12). Q-15 |
| D-020 | 10-Dec-2026 | Rentals never shows the hold message "DEPTH GATE FAILED — no incentive"; only "gate open" or "below 5 — warning only, incentive paid" | Rentals is warning-only. Q-16 |
| D-021 | 10-Dec-2026 | Postings runway = closing balance ÷ planned postings per month when a plan exists, otherwise ÷ the last 3 months' average use. Flagged low under 1 month | Old code (sc_engine.js). Q-17 |
| D-022 | 10-Dec-2026 | A closer flagged "can close" who is not in Pod Pay gets no revenue incentive from their closings; the deals count toward the pod. A coordinator still earns points | Deliberate in the old schema ("pay stays on their own engine"). Q-18 |
| D-023 | 10-Dec-2026 | One **admin** role, no separate owner role. Everything the old app reserved for the owner (settings, targets, roster and fixed pay, month lock and unlock, undo paid, salary switches) is done by admins. An admin may make other members of the same company and team admins, and remove it; a team always keeps at least one active admin. Replaces "owner" wherever earlier decisions say it, and amends D-015 | Simpler roles; the business owner is simply an admin |
| D-024 | 10-Dec-2026 | Two-step sign-in (authenticator app code) is required for admins in the first release. A Google sign-in counts when the Google account has two-step on | Admins see all pay and can change everything (Q-SEC-01) |
| D-025 | 10-Dec-2026 | One set of revenue multiples: the team target line (Target multiple × Pod Pay) uses the ASM pay plan's Target multiple; nothing is stored twice | The requirements already define the target line and the ASM's lines from the same multiples (SRS R-4.1.4, R-4.1.5, glossary). Q-CFG-01 |
| D-026 | 10-Dec-2026 | Database tests run directly on the Supabase project `keystone`, which is the test environment. Each run creates and then deletes its own test companies and logins. Production is a separate project; tests never run there. No Docker | Nothing to install locally; real Supabase behaviour |
