# 02 Security

Status of this file: agreed (owner, 10-Dec-2026)

Keystone has no backend of its own (D-006): the screens talk to the Supabase database directly. Anyone can take their own sign-in token and call the database without the app, so **every rule in this file is enforced by the database or by a server function, never only by the screen**. Module specs list who may do what; this file says how every such rule is built and proven.

---

## The guard

### SEC-001 The database is the only guard
Status: agreed · Decisions: D-006 · NFR-01

- Every table has row-level security switched on. A new table gives no rights to anyone until its rules are written.
- The browser holds only the public (publishable) key. Hiding a button is a convenience, never a control.
- "View as" (PLT-007) is a screen-only mode: the database always sees the real person.

**Acceptance**
- Given a table created without rules, when any signed-in person reads it, then nothing is returned.
- Given an executive, when they call the database directly to do something their screen hides, then it is refused.

### SEC-002 Company first
Status: agreed · Decisions: D-003, D-010

- Every business row carries `tenant_id`. Every rule first checks that the row's company is the company of the signed-in session, then anything else.
- The company comes only from the session. It is never read from the request body, the URL, or profile data the person can edit.
- `tenant_id`, the team, and "created by" are set by the database on insert and can never be changed afterwards.
- A link between rows (for example a deal's closer, a log entry's vacancy) must point to a row of the same company and team; the database refuses anything else.

**Acceptance**
- Given a person of company A, when they insert a row with company B's id in the body, then the row is saved under A or refused, never under B.
- Given a deal of company A, when someone tries to set its closer to a roster person of company B, then it is refused.
- Given any row, when anyone tries to change its `tenant_id`, then it is refused.

### SEC-003 Team and role checks
Status: agreed · Decisions: D-007, D-010, D-023 · Old bug: B-27

- Rights come from the member rows (PLT-003): company, team, role, active, can enter data, sees from. They are read on every request, so changes apply at once.
- Each check is one shared database function (for example "is admin of this team", "can enter data in this team", "first visible month"). Rules call these functions; no rule repeats the logic.
- **A check that cannot decide refuses.** A missing row, a null or an unknown value means "no". Every check function returns true or false, never null.
- A deactivated login or an inactive member row has no rights anywhere.

**Acceptance**
- Given a person with no member row in team A, when any check for team A runs, then it returns false (not null).
- Given a member row set inactive, when that person's next request arrives, then it is refused.

### SEC-004 One rule per action, and only allowed fields
Status: agreed

- Read, add, change and delete each have their own rule.
- No one has a delete right on business tables: deletion goes through the shared delete and restore functions (PLT-014).
- Changes are allowed only on the fields a role may edit. System fields (company, team, created by and at, deleted by and at, status fields owned by a function) cannot be changed directly.

**Acceptance**
- Given any role, when they send a DELETE for a deal, then it is refused; the delete function works for those allowed.
- Given a coordinator, when they try to change a deal's "deleted at" directly, then it is refused.

---

## Sensitive data

### SEC-005 Pay and budget figures
Status: agreed · Old bugs: B-02, B-27, B-28 · NFR-02

- **Fixed pay, the finance budget, the payroll snapshot and each person's incentive** are sensitive.
- They cannot be read straight from their tables. They are shown only through views or functions that check the reader's right first. Module specs say who has the right (for Rentals: admins; the Manager under the salary switches; the ASM for each SE's levels).
- **Totals come from the database.** Someone allowed to see a total but not the figures in it gets the total from a totals-only function. Hiding a figure never changes a total.
- The payroll snapshot holds everyone's pay, so only those allowed individual figures may read it.

**Acceptance**
- Given a Manager with only "show team total salary" on, when they read Pod Pay and Team Salary, then the totals are correct, and reading any person's fixed returns nothing.
- Given a login of another team, when it calls any pay function for this team, then it gets nothing (not an error that reveals data, and not a null that lets it through).

### SEC-006 Money writes
Status: agreed · Decisions: D-008, D-023

- Only admins write incentive amounts to the register. Each row stores the inputs it was worked out from.
- A row becomes Paid only through the Mark Paid function, which checks the rules (one person, required fields, amount). Any other change to Paid is refused by the database.
- A Paid row never changes. Undo Paid is a separate function for admins and needs a reason.

**Acceptance**
- Given an admin, when they set a row's status to Paid with a direct update, then it is refused; through Mark Paid it works.
- Given a Paid row, when anyone changes its amount, then it is refused.

---

## Functions and secrets

### SEC-007 Database functions
Status: agreed

- A function that runs with raised rights checks the caller's company, team and role as its first step, with the same check functions as the rules (SEC-003).
- No function accepts a company id as input.
- Functions run with a fixed search path, so a planted object cannot hijack them.
- "Not found" and "not allowed" give the same answer, so a function never reveals that a row exists.

**Acceptance**
- Given every function with raised rights, then an automatic check confirms it calls a rights check first and has a fixed search path.

### SEC-008 Server functions and the secret key
Status: agreed · Decisions: D-015, D-023 · Old bug: B-22

- The secret (service) key lives only in server functions, never in the browser or the repo.
- A server function verifies the caller's token, then checks their rights **in the same company and team** before acting. For logins (PLT-011): only an admin of that team.
- Temporary passwords are returned once and never stored readably or logged.
- Every login action is written to the login log.

**Acceptance**
- Given an admin of team A, when they call the login function for team B, then it is refused and logged.
- Given the repo and the built app, then a scan finds no secret key.

---

## Sign-in

### SEC-009 Tokens and sign-in
Status: agreed · Decisions: D-010

- Access tokens are short-lived (at most 60 minutes) and renewed with a refresh token.
- At sign-in the database adds the company to the token only after confirming an active membership.
- Access is linked to the login's user id, never to the email address inside the token.
- A Google sign-in is accepted only with a verified email.
- Repeated failed password sign-ins are slowed down.

**Acceptance**
- Given a login whose membership was removed, when its token renews, then it carries no company and every read returns nothing.

### SEC-010 Two-step sign-in for admins
Status: agreed · Decisions: D-024

- Required in the first release (D-024). Admins must use a second step at sign-in (an authenticator app code), because they can see all pay and change everything.
- Google sign-in counts as two-step when the Google account itself has it on.

**Acceptance**
- Given an admin with a username login and no authenticator set up, when they sign in, then they must set one up before using the app.

---

## Proof and operations

### SEC-011 Isolation tests
Status: agreed

- An automatic test suite signs in as **every role of a team, a member of another team of the same company, a member of another company, a deactivated login and an anonymous visitor**, and tries to read, add, change and delete on every table and call every function.
- The expected result for each case comes from the module specs' permission tables. Every "not allowed" case must fail.
- The suite runs on every change. A new table or function without tests fails the build.

**Acceptance**
- Given a new table added with a rule mistake that lets another company read it, then the test suite fails before the change can be merged.

### SEC-012 Security events
Status: agreed

- These are always logged, with who and when: role and admin changes, login create/reset/deactivate/reactivate, month lock and unlock, Mark Paid and Undo Paid, settings changes, restores.
- Security logs can be added to but never changed or deleted.

**Acceptance**
- Given an admin removes another admin's role, then the login log shows who, whom and when.

### SEC-013 Infrastructure
Status: agreed · NFR-13

- HTTPS only. The database is reached only through Supabase's API; its direct port is never opened to the internet.
- Region: Mumbai. Backups are encrypted (PLT-023).
- Secrets are kept in the hosting settings, never in the repo.
- The app sends security headers (content security policy, no framing).
- Dependencies are updated at least monthly, and known-vulnerable versions block a release.

### SEC-014 Personal data
Status: agreed · P10

- Keystone stores the least personal data it needs: staff names, emails and pay; no client lists or contacts (P10). Whether deals keep renter and landlord names is open (question #23).
- When a company leaves, its data can be exported and then deleted completely by script.

**Acceptance**
- Given the delete-company script is run for company A, then no row with A's id remains, and company B is unchanged.

---

## Open questions

None at present.
