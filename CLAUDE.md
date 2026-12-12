# Keystone: working rules

These rules apply to every change in this repo, whether a person or an AI agent makes it.

## Requirements first

- `specs/` is the source of truth. Nothing is built unless a requirement in `specs/` asks for it.
- Every requirement has an ID (see `specs/README.md`). Every commit and pull request names the IDs it covers, and updates their status in the same change.
- If code and spec disagree, stop and raise it with the owner. Don't silently change either one.
- `docs/source/` is reference only. Never edit it; quote it in the specs instead.

## Security

- The app is a UI layer over Supabase. **Every permission is enforced in the database** (RLS, constraints, triggers). Hiding a button is a convenience, never a control.
- Every table has `tenant_id`. RLS checks the tenant first, then the role. Deny by default; a null or unknown value means "refuse".
- The tenant comes only from the signed-in session, never from a request body, a URL or `user_metadata`.
- No service key in the browser.
- Every permission has an automated test that signs in as each role and as another tenant and checks that the action is refused where it should be.

## Product rules

- **Counts and trends only (P10).** Never store client lists, contacts, notes about people, follow-up dates or per-record status beyond what a spec lists.
- **No company-specific values in code.** Anything that is LHS-specific (weekly off, time zone, currency, financial year, rates, multiples, deal types, role names) is a tenant setting, with LHS's values as defaults.
- **Labels, not names.** UI text uses role titles, never a person's name.
- **One shared piece per job.** Reuse the existing dialog, delete/restore, Deleted list, formatters and audit log instead of building a second one.

## Stack

- Angular, TypeScript everywhere (including business rules).
- Business rules are pure functions in their own package: no DOM, no database, no clock (the date is passed in).
- Supabase (PostgreSQL, Auth, RLS, Realtime, Edge Functions). No separate backend for now.
- Every Angular component keeps its template in its own `.html` file (`templateUrl`) and its styles in its own `.css` file when it has any (`styleUrl`). No inline `template:` or `styles:`.

## Workflow

- Report what changed, then wait for the owner's approval before each commit or push.

## Code readability (agreed with the owner, 12-Dec-2026)

The aim: someone new can open any file and follow it without help. Every change follows these; the existing code is brought in line once.

**Shape**
- One job per file. A file over ~200 lines, or a function over ~40, is split.
- Formatting is Prettier's (`.prettierrc`, 100 characters). `npm run format:check` runs on every push and fails the checks.
- TypeScript `strict` and Angular `strictTemplates` are on everywhere.

**Names**
- Say what a thing is: `summary`, `budgetByMonth`, `yearView`, not `s`, `b`, `v`, `RL`. One-letter names only for a short lambda's parameter or a loop index.
- The words of the specs: the same name in the spec, the database, the rules and the screen (Pod Pay, Team Salary, postings balance). snake_case in the database, camelCase in TypeScript; the repository is where one becomes the other.
- Booleans read as yes/no questions: `isRunning`, `canEdit`, `hasCounts`.

**Where code goes** (ARC-002, ARC-003)
- A formula or a business decision lives in `packages/rules`, with its spec's worked example as a test. A screen only arranges figures and words that come from there.
- Only `data/` talks to Supabase. A repository returns finished TypeScript types: dates as `YYYY-MM-DD` strings, numbers as numbers, camelCase fields. Screens never trim dates or convert values.
- A page loads its data with Angular `resource()` keyed on team and month, not with its own effect, try/catch and loading flags.
- A page holds its signals, its view model and its event handlers. Anything else it shows is a child component with inputs and outputs.
- Text a person reads (headings, notes, error messages) sits in the template or next to the component, never built inside rules.

**Comments**
- Each file, class and exported function starts with one line saying what it is for and the spec IDs it covers.
- A comment explains why, not what. No commented-out code.

**Tests**
- A test's name starts with the requirement ID it proves, then says the case in plain words: `RNT-FUN-009 opening 60, used 15 leaves 45`.
- Test data comes from the `testing/` builders, changed only where the case needs it.

**Database**
- One migration per feature, never edited once applied anywhere; changes go in a new migration.
- Each migration starts with what it adds and its spec IDs, and groups tables, rules and functions under headed sections.
