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
