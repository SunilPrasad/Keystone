# 01 Platform

Status of this file: agreed (owner, 10-Dec-2026)

The platform is everything every module shares: companies, teams, people, sign-in, roles, settings, audit, delete and restore, month locks, live updates and formats. Modules (Rentals first) build on it and never re-implement it.

Words used: **company** = tenant; **team** = a sales team inside a company, of one team type; **person** = someone who can sign in; **member** = a person's link to a company and team; **role** = what a member may see and do; **pay seat** = how someone is paid (defined by each module).

---

## Companies and teams

### PLT-001 Companies
Status: agreed · Decisions: D-002, D-003, D-011, D-012

- A company has a name, a short code (lower-case letters and digits, unique across Keystone) and its own settings (see the config catalog).
- Every business row in every table carries the company's id. No row is shared between companies.
- Companies are created by a setup script run by the development team. No screen and no role can see or act across companies.
- A new company starts with the default settings (LHS's values) and changes them afterwards.

**Acceptance**
- Given two companies A and B with data, when any person of A reads any table, then no row of B is returned.
- Given a new company created by the setup script, then its settings equal the defaults and it has at least one admin.
- There is no screen, role or database function that lists more than one company's data.

### PLT-002 Teams and team types
Status: agreed · Decisions: D-012

- A company has one or more teams. Each team has a name and one team type (Rentals in the first release; ISD, P2 and Service later).
- The team type decides the team's screens, rules and settings. Team-level settings sit under the company's settings.
- Adding or changing a team never changes another team's numbers.

**Acceptance**
- Given company A with teams Rentals-1 and Rentals-2, when a deal is added in Rentals-1, then no figure of Rentals-2 changes.
- Given a person who is a member of Rentals-1 only, when they read Rentals-2 data, then nothing is returned.

---

## People, members and roles

### PLT-003 Members and roles
Status: agreed · Decisions: D-007, D-010, D-037

- A member row links a person to one company and one team with one role. A person may hold several roles in the same team (one row each) and may be a member of several teams of the same company. Within a company an email is one person; the same email may also be a member of other companies (D-037).
- Roles and rank: **admin 4, manager 3, coordinator 2, executive 1.** There is no separate owner role: the admin does everything, including what an owner did in the old app (D-023). The names shown on screen are company settings (LHS: Admin, Sales Manager, Sales Coordinator, Sales Executive).
- A person's rights in a team are the sum of the rights of all their roles there.
- Each member row has: active (yes/no), can enter data (yes/no), sees from (month), added by, added at.

**Acceptance**
- Given a person with roles coordinator and executive in one team, then they can do everything either role allows, and nothing neither allows.
- Given a person who is admin of team A and executive of team B, when they read team B, then they get only what an executive gets.

### PLT-004 Access list and first sign-in
Status: agreed

- Only people on a team's access list can use it. An admin adds a person by email (for Google sign-in) or by creating a username login (PLT-008).
- At first sign-in the login is linked to the person's member rows automatically.
- Someone who signs in but is on no access list sees "You are not on the access list. Ask your manager to add you." and receives no data.

**Acceptance**
- Given an email on no access list, when it signs in, then every table returns nothing and the message is shown.
- Given an email added to team Rentals as executive, when it signs in for the first time, then it lands in Rentals with executive rights.

### PLT-005 Can enter data
Status: agreed

- An admin can always enter data.
- A manager or coordinator can enter team data only when "can enter data" is ticked on their member row.
- An executive never enters team data. They enter only their own counts and log entries, where a module allows it.
- This is enforced by the database, not only by hiding buttons.

**Acceptance**
- Given a manager without "can enter data", when they save a deal through the API directly, then the database refuses it.
- Given an executive, when they try to tick "can enter data" for themselves or anyone else, then it is refused.

### PLT-006 Visible months
Status: agreed

- Admins see every month.
- Everyone else sees from their "sees from" month. It is filled automatically from the month they joined the team; an admin may change it.
- The database enforces the same limit on every monthly read, and the month picker offers only visible months.

**Acceptance**
- Given an executive with sees from Nov-2026, when they open any screen, then no month before Nov-2026 is offered, and the database returns no row dated before 1-Nov-2026.

### PLT-007 View as (preview)
Status: agreed

- An admin can view the app as any lower role, or as a particular member, to check what they see.
- A preview is read-only unless the admin ticks "can enter data" in the preview; saves are then made as that admin.
- A preview of a member also uses that member's visible months.
- A banner shows "Viewing as …" with a button to stop.

**Acceptance**
- Given an admin previews as an executive, then the tabs, tiles and months match what that executive sees, and Save buttons are off.

---

## Sign-in and logins

### PLT-008 Sign-in methods
Status: agreed

- **Continue with Google.**
- **Username and password**, for staff without a Google account:
  - Usernames are 3–30 characters of lower-case letters, digits and dots, unique across Keystone (the sign-in box does not ask for the company).
  - Passwords are 8–72 characters with at least one digit.
  - A new or reset login must set its own password before anything else ("Set your password").
- The header shows the company name, the team, the financial year, the save state ("saving…", "saved"), who is signed in, and Sign out.

**Acceptance**
- Given a password of 7 characters, or with no digit, then it is refused with the rule shown.
- Given a login after a reset, when it signs in, then only "Set your password" is shown until a new password is saved.

### PLT-009 Session, company and team
Status: agreed · Decisions: D-010, D-037

- After sign-in the session carries the company only. Roles are read from the member rows on every request, so a change takes effect at once.
- A person in one company gets that company. A person in several companies picks the company (a switcher on the dashboard comes later, D-037); switching refreshes the session. A person in several teams picks the team. The database confirms the membership on every request.
- The company is never taken from the request, the URL or anything the person can edit.

**Acceptance**
- Given a person whose role is removed, when they make their next request, then it is refused without signing out.
- Given a request that names another company in its body or URL, then it returns nothing.

### PLT-010 Deactivation
Status: agreed

- Deactivating a login blocks every read and write at once, in every team and company.
- Reactivating restores it as it was.
- Setting a leaving date on someone's roster row does not deactivate the login; an admin does that.

**Acceptance**
- Given a deactivated login with a token still valid, when it reads any table, then nothing is returned.

### PLT-011 Users screen
Status: agreed · Decisions: D-015

- The admins of a team see its logins and can create, reset, deactivate and reactivate them. Only for their own company and team.
- Creating a username login shows a temporary password once. It is never stored in readable form or written to any log.
- An admin may give the admin role to someone in the same company and team, and may remove it (D-023). The first admin of a new company is created by the setup script.
- A team always keeps at least one active admin: removing or deactivating the last one is refused.
- Every action is written to a login log: when, by whom, what, for whom.
- These actions run in a server function that checks the caller's rights again; the secret key never reaches the browser.

**Acceptance**
- Given an admin of team A, when they try to create a login for team B (same or another company), then it is refused.
- Given an admin of team A, when they make a member of team A an admin, then it is allowed and written to the login log.
- Given team A has one active admin, when that admin removes their own admin role or deactivates themselves, then it is refused.
- Given a reset, then the login log shows who reset whom and when, and no password.

---

## Settings, audit and records

### PLT-012 Settings by month
Status: agreed · Decisions: D-014

- Every setting a company can change is stored as versions: "from month M, value V". The value in force for a month is the latest version from that month or earlier, over the defaults.
- Past months are always worked out under the settings that were in force then.
- Each version is its own row, so changes to different months never collide. If two people change the same version at once, the second save is refused: "Settings were changed by someone else. Reload and try again."
- Only admins change settings, unless a module says otherwise.

**Acceptance**
- Given a rate of 5% from Apr-2026 and 6% from Jan-2027, then Dec-2026 uses 5% and Feb-2027 uses 6%.
- Given two admins editing the Jan-2027 version, when both save, then the second is refused with the message and nothing is lost.

### PLT-013 Audit log
Status: agreed

- Every insert, update and delete on business data writes an audit row: when, who (name and email), what (area and record label), and each changed field's old and new value.
- The database writes it; nobody can edit or delete it.
- The Log screen (admins) filters by person, area, from date and to date, shows 100 rows per page, uses friendly field names and formats money.

**Acceptance**
- Given a deal's net changed from ₹20,000 to ₹25,000, then the Log shows who, when, "Net: ₹20,000 → ₹25,000".
- Given a manager, when they read the audit log through the API, then nothing is returned.

### PLT-014 Delete and restore
Status: agreed · Old bug: B-03

- Every business record type uses the same delete: a confirmation that names the record (Cancel is the default), then a soft delete.
- Deleted records disappear from every screen and total, and appear in one **Deleted list** (admins), where they can be restored within 30 days.
- Unique values (for example a vacancy's IV number) are freed by deletion and checked again on restore.
- Nobody, including an admin, can hard-delete a business record from the app.

**Acceptance**
- Given a deal is deleted, then it leaves the Deals table and every total, and appears in the Deleted list; restoring it brings both back.
- Given a record deleted 31 days ago, then it can no longer be restored from the screen.

### PLT-015 Month lock
Status: agreed · Decisions: D-013 · Old bug: B-07

- An admin locks a team's month once its pay is final. A locked month refuses any change to that month's deals, counts, history and roster, in the database.
- An admin may unlock a month to make a correction; unlock and relock are audited with a reason.
- Setting a leaving date on a roster row, or closing a seat for a pay or role change, stays allowed when the change falls after the locked month.

**Acceptance**
- Given Nov-2026 is locked, when a coordinator with "can enter data" edits a November deal, then the database refuses it.
- Given Nov-2026 is locked, when an admin sets a leaving date of 20-Dec-2026 on a seat that started in October, then it is allowed.

---

## Behaviour on every screen

### PLT-016 Live updates
Status: agreed · NFR-07, NFR-12

- A change made by one person appears for everyone else on the same team within about a second, without reloading.
- Only what changed is fetched again; a growing log is never downloaded whole on each change.

**Acceptance**
- Given two people on Deals, when one saves a deal, then the other sees it within 2 seconds.

### PLT-017 One clock
Status: agreed · Old bug: B-23

- "Today" is the company's time zone (LHS: Asia/Kolkata), the same on the server and the screen.
- Business rules receive "today" as an input; they never read a clock themselves.

**Acceptance**
- Given 23:30 IST on 30-Nov, when the browser is set to UTC, then the app still treats the day as 30-Nov.

### PLT-018 Money and number formats
Status: agreed · NFR-06

- Amount boxes accept the company's formats. For LHS: 25,000 · 25k · 1L · 1.2Cr.
- Amounts are shown in the company's format (LHS: ₹5,25,000, or short ₹5.25L / ₹25k), by one shared set of formatters.
- Count boxes accept whole numbers only, never negative.

**Acceptance**
- Given "1.2Cr" typed in an amount box, then ₹1,20,00,000 is saved.

### PLT-019 Financial year
Status: agreed · Old bugs: B-05, B-24

- The financial year start is a company setting (LHS: April). Month lists, year-to-date figures and the header follow it. Nothing in code names a particular year.

**Acceptance**
- Given today is 2-Apr-2027, then the app opens on Apr-2027 in FY 2027-28, and FY 2026-27 is still reachable.

### PLT-020 Empty states and errors
Status: agreed

- A screen or table with no data shows a one-line note saying what is missing and, where useful, what to do; never a blank area.
- A refused save shows the reason next to the button, in plain words. "Saved" names what was saved.

### PLT-021 Phones
Status: agreed · NFR-09

- Every screen is usable on a phone: tiles wrap and wide tables scroll sideways.

### PLT-022 Labels, not names
Status: agreed · Old bugs: B-10, B-11, B-12, B-13

- Screen text uses role names, never a person's name, and never internal decision numbers or design notes.

### PLT-023 Backups
Status: agreed · NFR-13

- Daily backups exist outside the hosting plan, and a restore is tested at least once a quarter.

---

## Open questions

None at present.
