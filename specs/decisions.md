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

## Proposed, waiting for the owner

| Topic | Proposal |
|---|---|
| Role in the sign-in token | The token carries the company (tenant) only. Roles live in a `memberships` table (person, team, role) that RLS reads, so a role change or deactivation takes effect at once |
