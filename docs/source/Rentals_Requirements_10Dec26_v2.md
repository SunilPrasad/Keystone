# Rentals Team Tracker: Software Requirements Specification

| | |
|---|---|
| Version | v2, 10-Dec-2026 (includes the owner's decisions of 10-Dec-2026, see *Owner decisions*) |
| Scope | Rentals team only (Lisa Home Solutions, Pimple Saudagar) |
| Extracted from | branch `incentives`, commit `e4f6bba`. Every `file:line` below is at that commit |
| Method | Read-only extraction from code, SQL, edge function, tests and handoff documents, then the owner's answers to the open questions |
| Audience | Sunil, the developer rebuilding the Rentals tracker from scratch, with no prior LHS background |

## Owner decisions (10-Dec-2026)

These answer questions raised while writing this document. Each is a requirement; the section named in the last column holds the full rule.

| Topic | Rule to build | See |
|---|---|---|
| Incentive targets | One target row per person, month and source (`x` set by the owner, or a manager `override`); both can exist in the same month | §5.7, §8 B-01 |
| Salaries seen by the Sales Manager | The Sales Manager's target depends on the pod's pay, so the Sales Manager sees the salary **totals** (Pod Pay and Team Salary). Each person's salary is hidden unless the owner switches it on. Two owner switches: *Show team total salary (sum)*, default on; *Show individual salary details*, default off | §2.4, R-4.1.12 |
| SE levels | The ASM always sees each SE's levels (threshold / target / excellent), and so each SE's fixed (Threshold ÷ 5). Nobody else's fixed is shown to the ASM unless the second switch is on | R-4.1.12 |
| Offer → Deal benchmark | 75% | R-4.1.1, R-4.2.2 |
| Depth gate | Warning only for Rentals: the incentive is always paid and a warning is shown. Rentals has no Hold option | R-4.3.2 |
| Payroll and Incentives screens | Keep both. Incentives shows each person's incentive and the formula behind it; Payroll shows the team's salary | §3.9, §3.10 |
| MV / IV / S&T | MV = **Mop Vacancy**, IV = **Invoiced Vacancy**, S&T = **Show & Tell** | §1.4 |

## How to read this document

- **Requirement text describes the intended behaviour.** It comes from what the code does today. Where the code and a handoff disagree, the requirement follows the code and the disagreement is listed in §8 or §9. It is not silently resolved.
- **Citations.** `deploy/index.html:725` means line 725 of that file at commit `e4f6bba`. Open a cited line with `git show e4f6bba:deploy/index.html` (the working tree has moved on since that commit). Rules that come from the owner's decisions cite "owner, 10-Dec-2026" instead of a line. `001:1412` is short for `supabase/001_multi_vertical.sql:1412`. Handoff files live in `Resource Files by Ratnesh/` and are cited by file name only, for example `Tracker_Requirements_27Nov26_v5.md:50`.
- **Bugs are not requirements.** Anything listed in §8 must not be rebuilt as it is.
- **Conventions:**
  - Money is Indian rupees (₹), shown in en-IN grouping (₹5,25,000) or short form (₹5.25L, ₹25k) (`deploy/index.html:692-694`).
  - Dates and "today" are Asia/Kolkata (IST) (`001:375`, `deploy/incentive_app.js:16`, `deploy/sourcing_app.js:11`).
  - A **month key** is `YYYY-MM`. A month is stored as its first day (`date_trunc('month')` checks on every monthly table, for example `001:83`).
  - The financial year runs April to March (`deploy/index.html:664`).
- **P10 (counts and trends only).** The tracker stores counts, money totals and dates per deal or vacancy. It never stores client lists, contacts, notes about people, follow-up dates or per-record status beyond what is listed here (project rule, `CLAUDE.md`).

---

## 1. Purpose, scope and glossary

### 1.1 Purpose

The Rentals tracker is a web app for one sales team that rents out residential properties for landlords. It answers four questions each month:

1. **Are we on target?** Brokerage earned against one monthly target line, the zone and pace, and the financial-year run-rate (Home).
2. **Is the funnel healthy?** Postings → leads → prospects → visited renters → S&T showings → offers → deals, against benchmarks (Business tab).
3. **Is vacant stock moving?** Every vacant property on a clock from notice to escalation, with landlord-contact discipline (Inventory tab).
4. **What does each person earn?** Fixed pay plus incentive per seat, booked, made payable and marked paid (Incentives, Payable and Payroll tabs).

### 1.2 In scope

- Rentals screens: Home (team view, Sales Coordinator hero, Sales Executive Home), Business (funnel), Deals, Inventory, Sourcing, Incentives, Payable, Payroll, Plan, Log, Users, Help.
- Rentals rules: target line, zones, slabs, pace, back-solved funnel plan, coordinator ladder and points, agent-client counts, postings ledger, inventory clock, deal status and move-in, incentive register.
- The shared platform pieces Rentals uses: sign-in, access list, roster, config, audit log, soft delete, realtime reload.

### 1.3 Out of scope

- **ISD** (resale), **P2** (PropSafe signups) and **Service** (property management, Landlord Balance). They run in the same app and database and are mentioned only where a shared table or function carries Rentals data.
- **No integration with Zoho.** The IV number and Zoho ID are typed by hand; there is no Zoho API call (see §6).

### 1.4 Glossary

| Term | Meaning in Rentals | Source |
|---|---|---|
| **Brokerage (gross / net)** | Gross = the brokerage on the deal. LHS share = the fraction LHS keeps. **Net** = gross × share, the money that counts toward target. | `deploy/index.html:1143-1180`, `001:113-114` |
| **Booked / Collected** | A deal is booked in the month of its *deal done* date. It is collected when the brokerage is received (status *Brk Collected* and a collected date). | `deploy/index.html:794`, `001:1319-1330` |
| **Deal type** | One of five, defined in the next five rows. The type sets the default LHS share. | `deploy/index.html:666`, `002_seed.sql:21`, `deploy/index.html:356-362` |
| **Direct-Portfolio** | A deal on a property LHS manages, whether it came in as MV or IV. 100% share. | `deploy/index.html:356-362` |
| **Direct-Open Market (OMV)** | A deal on an open-market property that LHS does not manage. 100% share. "OMV" is the older code for this type. | `deploy/index.html:356-362`, `Tracker_Requirements_27Nov26_v5.md:50` |
| **Intake** | A deal where another broker brought the renter. About 50% share. | `deploy/index.html:356-362`, `deploy/index.html:1143-1180` |
| **Release** | A co-broke deal on our vacancy, done by an outside agent. About 50% share. Allowed only once the vacancy has passed the release gate (Red band onward). | `deploy/index.html:356-362`, `deploy/rent_inventory_engine.js:47-60` |
| **Service** | A deal done as a service with no brokerage (₹0). It still counts as a rented deal. | `deploy/index.html:356-362`, `deploy/index.html:518` |
| **MV / IV** | The two sources of a vacancy. **MV = Mop Vacancy**: a vacancy in a property LHS already manages; its clock starts at the move-out date. **IV = Invoiced Vacancy**: a vacancy in a property that is a **new signup**, just invoiced; its clock starts at the "IsAvailableFrom" date. The *IV number* is the Zoho Desk ticket raised to rent the property; there is one ticket per vacancy. | owner, 10-Dec-2026; `deploy/rent_inventory_engine.js:20`, `001:146`, `Tracker_Requirements_27Nov26_v5.md:70` |
| **Vacancy** | A property that is vacant or under notice and that the team must rent out. It is the Inventory row. | `001:143-159`, `001:1114-1134` |
| **Days vacant / band** | The number of days from the vacant-from date to the rented date (or to today if not yet rented). Bands: Green 0–15, Yellow 16–30, Red 31–45, Black 46+. | `deploy/rent_inventory_engine.js:9-10`, `deploy/rent_inventory_engine.js:47-60` |
| **Day 0 / 30 / 33 / 48 clock** | Day 0 = the renter gives notice (or the vacancy starts). Day 30 = move-out. Day 33 = the property must be *presentable*. Then 15 viewing days follow. Day 48 = escalate. | `deploy/index.html:397`, `deploy/rent_inventory_engine.js:11` |
| **Contact gap** | The longest time allowed between landlord calls or emails, by band: Black 48 h, Red 72 h, Yellow 120 h, Green 168 h. | `deploy/rent_inventory_engine.js:13`, `002_seed.sql:22` |
| **Posting** | An advertisement of a vacancy on a portal (99acres, MagicBricks, NoBroker, Housing.com, Google, Facebook/Instagram, Other). A posting is stale after 7 days. Postings are also a funnel count and a purchased quota (see Postings ledger). | `deploy/rent_inventory_engine.js:36-38`, `deploy/index.html:678` |
| **Postings ledger** | A per-coordinator monthly balance of posting credits: opening + added − used = closing. The closing balance carries forward. | `001:930-939`, `deploy/sc_engine.js:100-131` |
| **Lead** | An enquiry from a renter, counted per month. | `deploy/index.html:1676-1693` |
| **Prospect** | A lead whose renter has been verified ("Prospects (renters verified)"). Stored under the count key `renters`. The repo does not say what verification involves (see §9 Q-02). | `deploy/index.html:1686`, `deploy/bench_engine.js:16`, `deploy/sc_engine.js:10-11` |
| **Visited renter** | A renter who visited at least one property in the month. | `001:785` |
| **S&T (Show & Tell)** | Properties shown to visited renters ("S&T showings"). | owner, 10-Dec-2026; `deploy/index.html:390`, `deploy/index.html:1006` |
| **Depth** | S&T showings ÷ visited renters. The operating band is 4–6 and the gate is ≥ 5. | `deploy/index.html:805`, `deploy/index.html:390`, `deploy/index.html:665` |
| **Offer** | A written offer from a renter on a property. | `deploy/index.html:519` |
| **Funnel / Business** | The monthly counts above, for the team and per coordinator. The tab is labelled *Business*; its code name is `funnel`. | `deploy/index.html:872`, `deploy/index.html:1321-1361` |
| **Benchmarks** | The expected conversion rates between stages: Postings→Leads ×8, Lead→Prospect 40%, Prospect→Visited 40%, S&T→Offer 20%, Offer→Deal 75%. They are versioned. | `deploy/index.html:665`, `deploy/bench_engine.js:14-20` |
| **Back-solve / funnel plan** | Working back from the revenue target to how many deals, offers, showings, visits, prospects, leads and postings are needed. | `deploy/sc_engine.js:33-37` |
| **AGR / AGB** | Agent-client counts: renters (AGR) or buyers (AGB) brought by outside agents. They are counted apart from the team's own funnel and never enter depth. "AGV" is only a constant name in code. | `deploy/agent_app.js:5-26`, `deploy/sc_engine.js:134-144`, `deploy/index.html:390` |
| **Points** | Coordinator credit per rented deal, weighted by type. The current plan gives Direct-Portfolio and Direct-Open Market 2 points each, and Intake, Release and Service 1 point each. | `deploy/incentive/bridge.js:51`, `Agent_Clients_Points_Handoff_07Dec26_v6.md` |
| **Roster / seat** | One row per person per stint on the team, with their incentive engine (`asm`, `se`, `sc`, `none`), dates, fixed pay and flags. | `001:61-77` |
| **ASM** | Area Sales Manager. Leads the pod and closes deals. Logs in with the access role `sm`. | `deploy/index.html:667`, `supabase/functions/manage-login/core.mjs:9` |
| **SE** | Sales Executive. Closes deals and sees own numbers only. | `deploy/index.html:667` |
| **SC** | Sales Coordinator. Keeps the funnel counts, inventory and deals up to date and earns on a count ladder. | `deploy/index.html:518-519` |
| **Pod / Pod Pay** | The pod is the ASM plus the SEs (`in_sales_fixed`). Pod Pay is the sum of their prorated fixed pay. It sets the target. | `deploy/index.html:785`, `001:70` |
| **Team Salary / envelope** | Team Salary = fixed + incentive of everyone on the roster. The envelope is the ceiling as a share of brokerage: Rentals 40%. Never call it "team pay". | `deploy/index.html:494`, `deploy/index.html:665` |
| **Target line** | One monthly target everyone sees: the owner's override if one is set, otherwise 7 × Pod Pay. | `deploy/index.html:787`, `deploy/index.html:521` |
| **F, multiples, zones** | F = the fixed pay the slab is measured against. Threshold T = 5F, Target G = 7F, Excellent E = 10F. Zones: Poor, Needs improvement, Target, Good, Excellent. | `deploy/index.html:724-725`, `deploy/index.html:522` |
| **x, threshold, excellent (count seats)** | For the coordinator: x = the monthly count target, threshold = floor(t·x), excellent = floor(excl·x). | `deploy/incentive/incentive.js:18-21`, `deploy/incentive/bridge.js:46` |
| **Booked → Payable → Paid** | The incentive register statuses. Two side statuses exist: Lapsed (the person left before payment) and Recovery (money owed back). | `001:2787`, `deploy/incentive/register.js:11-71` |
| **Depth gate mode** | *Warning* (the default): low depth shows a warning and pay continues. *Hold*: pay is nil. | `deploy/incentive/bridge.js:42`, memory `project_depth_warning` |
| **Working day** | Any day except Tuesday (the weekly off). Used for pace. | `deploy/index.html:849` |
| **Pace** | What should be done by today: target × (working days so far ÷ working days in the month). | `deploy/index.html:851`, `deploy/index.html:1223` |
| **Deal logging start** | The first month deals are entered one by one (2026-11). Earlier months read a typed monthly total from `history`. | `deploy/index.html:673`, `deploy/index.html:796`, `001:89` |
| **Sees-from** | The first month a non-manager login may see. Defaults to the month they joined. | `001:1366-1381`, `deploy/index.html:707-713` |
| **Emp** | The employee a vacancy is assigned to. It drives the My/Team inventory tabs. | `deploy/rent_inventory_engine.js:126-130` |

---

## 2. Roles and permissions

### 2.1 Two independent role systems

A person has **one access role per team** and **one roster seat (engine) per stint**. These are separate, and the rebuild must keep them separate.

| Access role (login, `user_access.view`) | Rank | Typical person | Roster engine(s) |
|---|---|---|---|
| `owner` | 5 | business owner | none |
| `admin` | 4 | operations head, accounts | none |
| `sm` | 3 | **ASM** (in Rentals the "Sales Manager" login is the ASM) | `asm` |
| `sc` | 2 | Sales Coordinator | `sc` |
| `se` | 1 | Sales Executive | `se` |

- Ranks come from `HRANK` (`deploy/index.html:912`). Roster engines come from the `team.engine` check (`001:69`), with Rentals labels at `deploy/index.html:667`.
- When the `manage-login` function creates a login, the seat decides the role (`se→se`, `asm→sm`, `sc→sc`), and it never creates an owner or admin (`supabase/functions/manage-login/core.mjs:9-10`).
- **Regional Manager (`rm`) is an ISD-only engine.** Rentals has no RM seat. The Rentals pay code has no `rm` branch (`deploy/index.html:809-821`). The "Who can close a deal" card that names an RM is ISD help (`deploy/index.html:505-509`).
- A roster row flagged `can_close` may be picked as a deal's closer without being in Pod Pay. For example, a coordinator who also closes (`001:71`, `deploy/index.html:518`). Their closings count toward pod brokerage and add no pay of their own.

### 2.2 Tabs per role

`VIEWS` is at `deploy/index.html:872`. It is adjusted by `viewsFor`/`viewsFor0` at `deploy/index.html:875-876`:
- Users is added after Log for owner and admin.
- Incentives is added for everyone.
- Payable is added only for owner/admin/pay-scope logins (`incHasPayTab`, `deploy/incentive_app.js:316`), and never for se/sc/sm.
- Help is removed for sc and sm.

| Tab | owner | admin | sm (ASM) | sc | se |
|---|---|---|---|---|---|
| Home | ✔ team | ✔ team | ✔ team | ✔ SC hero, then team | ✔ SE Home |
| Business (funnel) | ✔ | ✔ | ✔ | ✔ | Business (own, `sebiz`) |
| Deals | ✔ | ✔ | ✔ | ✔ | — |
| Inventory | ✔ | ✔ | ✔ | ✔ | ✔ (opens on *My*) |
| Sourcing | ✔ | ✔ | ✔ | ✔ | ✔ |
| Incentives | ✔ | ✔ | ✔ | ✔ | ✔ (own) |
| Payable | ✔ | ✔ with pay scope | — | — | — |
| Payroll | ✔ | ✔ | ✔ | — | — |
| Plan | ✔ | ✔ | ✔ | — | — |
| Log | ✔ | ✔ | — | — | — |
| Users | ✔ | ✔ | — | — | — |
| Help | ✔ | ✔ | removed (§8 B-09) | removed (§8 B-09) | — |

### 2.3 Abilities (`CAN` table)

Screens ask `can('…')`. The table is at `deploy/index.html:889-907`. `ROLE` is the role being viewed (it can be a preview) and `REAL_ROLE` is the signed-in role.

| Ability | Granted to | Used for |
|---|---|---|
| `pay` | owner and admin, in both ROLE and REAL_ROLE | salary figures, verify funnel, Deleted list |
| `owner` | owner | owner-only edits |
| `envelope` | not se and not sc; a Rentals sm only with `payTotal` | Team Salary and envelope tiles |
| `seller` | se | seller-only behaviour |
| `coordinator` | sc | coordinator hero and own counts |
| `payReal` | REAL_ROLE owner or admin | `paySeen` (`deploy/index.html:784`) |
| `users` | owner and admin | Users tab |
| `write` | `CAN_WRITE` | any data entry |
| `srcEdit` | rank ≥ 3 (sm and above) | Sourcing: may edit any past month |
| `log` | Rentals and ISD | activity-log buttons on Inventory |
| `payTotal` | `pay`, or Rentals sm while either salary switch is on | Pod Pay and Team Salary totals |
| `payIndividual` | `pay`, or Rentals sm with *Show individual salary details* | each person's fixed and total pay |
| `podPay` | everyone except a Rentals sm with both switches off | the Pod Pay figure on Home |

**Write rule.** `CAN_WRITE` is true for the owner and admin. For `sm` and `sc` it follows the `user_access.can_write` tick. For `se` it is always false for team data (`deploy/index.html:1491-1500`). An SE writes only their own sourcing and closer counts and inventory activity, each through its own policy.

**Preview ("View as").** The owner or admin can view the app as any strictly lower role and seat (`deploy/index.html:918`). A preview is read-only unless the owner ticks "can enter data" (`deploy/index.html:925`). A preview of a person also uses that person's visible months (`deploy/index.html:707-711`).

### 2.4 Object-level permissions (database is the authority)

✔ = allowed by RLS. "own" = only rows on the caller's own roster seat (`my_team_ids`, `001:3698-3699`). "w" = only when `can_write` is ticked.

| Object | View | Create / Edit | Delete | Assign | Source |
|---|---|---|---|---|---|
| Access list (`user_access`) | owner (own row for all) | owner | owner | — | `001:547-548`, `001:3730` |
| Logins (`staff_login`, function) | owner, admin | owner, admin (via function only) | deactivate only | — | `core.mjs:49-50`, `001:3596-3624` |
| Roster (`team`) | owner, admin, sm, sc + own row | owner | owner (blocked once deals exist: `on delete restrict`) | — | `001:1422-1423`, `001:116` |
| Fixed pay | owner, admin; own row if `sm_sees_own_pay`; **Rentals ASM: each SE's fixed always (their levels show it), everyone's when *Show individual salary details* is on** | owner | — | — | `001:66`, `001:1425-1430`; ASM and switch rule: owner, 10-Dec-2026 |
| Pay totals (Pod Pay, Team Salary, a locked month's totals) | owner, admin; Rentals sm while either switch is on; never one person's figure | — | — | — | owner, 10-Dec-2026 |
| Targets / finance budget | targets all readers; budget owner+admin | owner | — | — | `001:557-560`, `001:88` |
| Deals | admin all; sm/se/sc own seat from `sees_from`; sm and sc all when `sm_sees_all` | admin, sc(w), sm(w) only for own team ids | same as create, **hard** | closer picked on form | `001:1412-1416`, `001:845-852` |
| Team funnel | readers of team data | admin, sc(w), sm(w); **verify** admin+owner | — | — | `001:856-858`, `001:324+` |
| SC own counts (`sc_funnel`) | readers of team data | admin; sc own (w) | — | — | `001:820-826`, `001:3795` |
| SC target shares | readers | owner/admin | owner/admin | — | `001:925-926` |
| Postings ledger | readers | admin; sc own | — | — | `001:958-960` |
| Vacancies | readers of team data + se; deleted rows only admin | admin, sc(w), sm(w) | **soft** only (no DELETE right); restore admin | Emp field | `001:1225-1238`, `deploy/rent_inventory_app.js:48-54` |
| Inventory activity log | everyone with Inventory | everyone with Inventory adds | own (sm, sc) or any (owner, admin); se add-only | — | `001:1240-1251` |
| Sourcing entries | `sourcing_people` RPC scope | own; sm+ any month | soft | — | `001:2135-2141`, `deploy/sourcing_app.js:205-243` |
| Closer counts | own; managers | own; managers | — | — | `001:3574` |
| Incentive plans | anyone on the team | owner | — | — | `001:2972-2975` |
| Incentive targets | anyone on the team | owner (x); owner, read_all, ASM (override) | owner | — | `001:2747`, `deploy/incentive_app.js:382-383` |
| Incentive register (`payroll`) | own; ASM sees SEs; `read_all` | owner/admin/pay scope | never (Paid rows only undone by owner) | — | `001:2793-2799`, `001:2801+` |
| Payroll locks | admin; Rentals sm only with *Show individual salary details* (the snapshot holds every person's pay; not `sm_sees_all`, §8 B-02) | admin (owner, admin) | admin | — | `001:600-601`, `001:1407-1408`; switch rule: owner, 10-Dec-2026 |
| Audit log | admin | trigger only | — | — | `001:597-603` |
| Config / settings | readers | owner | — | — | `001:550-551` |

**Visibility window.** Every non-manager read of deals and roster is limited to `deal_date >= my_from()` (`001:1414`, `001:1423`). `my_from` gives no limit (−infinity) for owner and admin. For anyone else it is the first of the `sees_from` month, or the current month if no date is set (`001:1376-1381`). `sees_from` is filled automatically from the person's roster joining date (`001:1461-1478`). The screen applies the same rule to the months shown (`deploy/index.html:707-713`).

---

## 3. Screens

Every screen shows one month chosen from the visible months of the financial year (§2.4). The default is the running month. All money uses the shared formatters (`deploy/index.html:692-694`). Every screen re-renders after a realtime change, debounced by 300 ms (`deploy/index.html:1857-1859`).

### 3.1 Sign-in and shell

- **Sign-in box** (`deploy/index.html:273-282`):
  - **Continue with Google** (`deploy/index.html:1953`).
  - **Username + password** (`deploy/index.html:1943`).
  - **Set your password**, shown when `must_change_password` is true (`001:3602`).
  - An unknown email sees a "not on the access list" message.
  - On sign-in the app calls `claim_access()` to attach the login to its access row (`deploy/index.html:1915-1918`, `001:46`).
- **Header** (`deploy/index.html:285`): company name, financial year, sync state ("connecting…", "saved"), who is signed in, Sign out.
- **Team switch.** A person with access to more than one team picks the team; Rentals is entered via `enterVertical` (`deploy/index.html:1888`).
- **View as.** Owner/admin only (§2.3).
- **Navigation.** One tab per entry in §2.2 (`deploy/index.html:290-311`, `deploy/index.html:951`).
- **Empty state.** A tab that has no rows shows a one-line note, never a blank area (for example `deploy/rent_inventory_app.js:143-144`).

### 3.2 Home: team view (owner, admin, sm; sc below its hero)

Source: `renderHome`, `deploy/index.html:1015-1060`. Notation for month *k*:
- **A** = deal-done brokerage (`revenue(k)`, `deploy/index.html:797`): the sum of `net` of the deals booked in *k*, or the typed history amount before deal logging started.
- **F** = Pod Pay (`deploy/index.html:785`).
- **tgt** = target line (`deploy/index.html:787`).

The **lead line** reads "Month · Pod Pay ₹F · target ₹tgt" plus "(override)" or "(pod Target 7×)" (`deploy/index.html:1030`).

**Tiles** (`deploy/index.html:1029-1042`):

| Tile | Value | Detail line / colour |
|---|---|---|
| *Month* deal-done brokerage | A | "vs target tgt · round(A/tgt×100)%"; green when A ≥ tgt |
| Pod zone | `zoneOf(A,F)` (§4.1) | "depth gate open" / "DEPTH GATE FAILED — no incentive" (hold mode) / "depth below 5 — warning only, incentive paid" |
| MTD pace (running month) | A − pace, where pace = tgt × wEl ÷ wTot; wEl = working days 1..today, wTot = working days in month | the pace sentence from `paceNote()` (`deploy/index.html:1223`) |
| Month variance (past month) | A − tgt | "actual − target" |
| Still needed this month | still = max(0, tgt − A) | "≈ ceil(still ÷ deal) deals at ₹deal" plus working days left; *deal* = planning net per deal, default ₹20,000 |
| YTD vs target (closed months) | Σ A − Σ tgt over closed months of the FY | "ytdA of ytdT through *last closed month*" |
| Required run-rate | req = (FY target − YTD actual) ÷ months remaining | "current run/mo (avg of last *n* reported)", where run = the average A of the last 3 reported months; red when req > run |
| vs finance budget (owner, admin) | A − budget(k) | plus YTD vs YTD budget |
| FY landing at current run-rate | landing = YTD actual + run × months remaining | vs FY target, or vs FY budget for owner/admin |
| Team Salary % of brokerage (`can('envelope')`) | pct = (Σ fixed + Σ incentive) ÷ A | "envelope 40% · Team Salary ₹…"; red when pct > envelope |

**Till-date card** (`deploy/index.html:832-847`, `deploy/index.html:1044`): FY-to-date target versus done, and month-to-date via `mtdRent` (`deploy/index.html:851`).

**Charts** (`drawHomeCharts`, `deploy/index.html:854`):
- cumulative brokerage against cumulative target over the FY
- Team Salary against the envelope per month (`deploy/index.html:1056`)
- deal mix by type (`deploy/index.html:1057-1058`)

**Month table** (`deploy/index.html:1052`): one row per visible month with A, target, zone and, where permitted, Team Salary.

**Team Salary breakdown** (owner/admin): per person, fixed for the days on the team (for example "17/31 days of ₹30k") plus incentive (`deploy/index.html:1046`).

### 3.3 Home: Sales Coordinator hero (sc)

Source: `renderScHero`, `deploy/index.html:983-1013`. Shown above the team Home.

- **When an incentive plan exists** for `sc_rentals` that month, the hero is not drawn. The Incentives tile is used instead (`deploy/index.html:1013`).
- **When no plan exists**, the hero shows:
  - "Your offers": month-to-date offer target by pace, offers done, pending (red when behind)
  - the ladder position (unlock 17 · target 22 · good 25 · excellent 28, `deploy/index.html:735`)
  - visited and rented against the whole-month targets
  - the depth gate with its working, for example "S&T showings ÷ visited renters = 52 ÷ 10 = 5.2. Needs 5 or more." (`deploy/index.html:1006`)
  - last month's offers
  - own pay so far
- **Empty state:** "Enter your visited and S&T counts to see this." (`deploy/index.html:1006`).
- **Coordinator cards** (`scBoardHtml`, `deploy/index.html:1280-1304`):
  - one card per active SC: own counts, the weakest funnel step, and "what it takes" to reach target
  - an *unassigned* flag when deals have no coordinator (`deploy/sc_engine.js:67`)

### 3.4 Home: Sales Executive (se) and Business (`sebiz`)

Source: `deploy/se_home/se_home_app.js:80-122`, with pure rules in `deploy/se_home/pace.js` and `deploy/se_home/doNext.js`.

**1 · Do next** (running month only, `deploy/se_home/doNext.js:48`):
- At most one instruction, chosen by the largest shortfall.
- Priority order: offers, visits, hot prospects, active offers, deals, depth, brokerage (`deploy/se_home/doNext.js:11-38`).
- Hidden for past months.

**2 · Activity & pipeline tiles** (`deploy/closer_stand.js`, `deploy/se_home/pace.js:19-32`), each shown as *done* against *expected by today*:

| Tile | Formula |
|---|---|
| Flow tiles: visited, offers, deals | expected = round(target × fraction of the month's working days elapsed), with target from the person's back-solved plan (`deploy/closer_stand_app.js:25-32`) |
| Depth | S&T ÷ visited against 5; amber warning, never a hold |
| Active offers | ≥ 2 |
| Hot prospects | ≥ 10 (`deploy/se_home/pace.js:13`) |

**3 · Money** (`deploy/se_home/se_home_app.js:110-122`, `deploy/se_home/pace.js:38-64`):

| Figure | Formula |
|---|---|
| Target to date | target × working-day fraction |
| Booked | Σ own net |
| Vs pace | booked − target to date. Also shown in deals: gap ÷ average own deal, else ÷ ₹20,000 |
| Collected | Σ net of own deals with a collected date |
| Needed per month | for the incentive level |

Worked example (`tests/se_home/pace.test.js`): target ₹2.02L to date and ₹1.8L booked gives 89%.

**Graphs:** own monthly brokerage against target.

**Enter my counts** (`canEnter`, `deploy/se_home/se_home_app.js:89`): the SE types their own visited, offers, S&T, active offers and hot prospects into `closer_counts` (`001:3535-3543`).

**Business tab** (`renderSeBiz`, `deploy/se_home/se_home_app.js:160`): the same figures by month, as a table.

### 3.5 Business (team funnel)

Source: `renderFunnel`, `deploy/index.html:1321-1361`.

**KPI cards.**
- The first three counts are grouped under "Database": postings, leads, prospects.
- The rest are under "Deal Funnel": visited, S&T, offers, deals.
- Each card shows the count, the plan (§4.2) and the gap.
- Stages and labels come from `rentFunnel` (`deploy/index.html:1676-1693`): Postings, Leads, Prospects (`renters`), Visits scheduled (`sched`), Visited renters, S&T, Offered renters, Deals.

**Where the counts come from:**
- Team visited, S&T and offers = Σ of the coordinators' own counts (`funnelOf0`, `deploy/index.html:800-804`).
- Postings, leads, prospects and scheduled are typed at team level by the ASM or SC (`deploy/index.html:519`).
- Deals = rented deals that month (`deploy/index.html:798`).

**Conversion grid:**
- Rate per step = next stage ÷ previous stage, compared with its benchmark.
- Colour (`deploy/index.html:1355`): green when ≥ benchmark; amber when ≥ 80% of benchmark; red when below.

**Agent-client cards:**
- AGR counts: visited, offers, rented by agent clients (`deploy/agent_app.js:72-110`).
- Shown apart from own counts and never in depth.

**Month compare:** two months side by side (`renderCmp`, `deploy/index.html:1188`).

**Depth chart:**
- Depth per month, with the operating band 4–6 drawn (`deploy/index.html:390`).
- Own counts only.

**History table:** counts by month.

**Coordinator counts table:**
- One row per SC: visited, S&T, offers, rented.
- Rented is read from deals and not typed: own or points split, see §4.5.
- Edited with *Enter my counts* (`agScFunnelForm`, `deploy/agent_app.js:119`).

**Postings ledger:**
- Per SC: opening, added, used, closing and runway (`renderLedger`/`ledgerForm`, `deploy/index.html:1225-1265`).
- Whole numbers only.

**Team counts form** (`funnelForm`, `deploy/index.html:1362-1368`):
- Fields: one whole-number box per team stage not fed by coordinators.
- "Verified by" Yes/No, shown only with `can('pay')` (`deploy/index.html:1364`).
- The database lets only admin/owner set *verified* (`001:324+`).

**Benchmarks card** (`deploy/bench_engine.js:14-20`, `deploy/bench_app.js`):
- Editable rates: Postings→Leads ×, Lead→Prospect %, Prospect→Visited %, Visited→Offered %, Offer→Deal %.
- Visited→Offered is stored as S&T→Offer: bSO = vOff ÷ depth (`deploy/bench_engine.js:102-105`).
- The owner applies a change from a chosen month (`deploy/bench_engine.js:76`).

### 3.6 Deals

Source: `renderDeals`, `deploy/index.html:1117-1142`. A row belongs to the month of its *deal done* date, or of its collected date if there is no deal-done date (`deploy/index.html:1120`).

**Tiles** (`deploy/index.html:1129-1134`):

| Tile | Formula |
|---|---|
| Deal-done brokerage | Σ net of the month's rows; before deal logging, the history amount ("from Plan › History") |
| Rented in *month* | count of rented deals, Service included |
| Open — brokerage not yet collected | count, and Σ net, of rows with no collected date and status ≠ *Brk Collected*, plus open rows carried from earlier months (`DealTrackEngine.pendingBefore`) |
| Delayed | rows where move-in has passed, or is ≤ 3 days away, with maintenance or paperwork not done (§4.6) |
| Avg net per deal | Σ net ÷ rows, compared with the planning ₹20,000 |

**Table** (`deploy/index.html:1127-1128`):
- Columns: deal done, status badge, move-in (red when delayed), property, renter, type, agent-client tag, gross, LHS %, net, closer, coordinator (only when SCs are active), tags, edit.
- Ordered by most recent date.
- Row colour from `dealTrack` (§4.6).
- Carried earlier-month open deals are listed with their deal month.

**Before deal logging started** (`deploy/index.html:1136`): a note says the month totals come from Plan › History, and listed deals do not change them.

**Deal form** (`dealForm`, `deploy/index.html:1143-1180`):

| Field | Rule |
|---|---|
| Property | required text |
| Renter | text |
| Type | five types; on change sets the share: Service 0 (and gross 0), Intake/Release 50%, else 100% |
| Closer | roster rows with engine asm/se/sc or `can_close` (`001:299-321` checks same team) |
| Coordinator | picker only when more than one SC is active that month |
| Gross ₹ | Indian formats |
| LHS share % | 0–100 |
| Net ₹ | auto = gross × share; editable |
| Deal done date | required; sets the month |
| Status | Open / Brk Collected; the collected date follows the status, and the status follows the date (`001:1319-1330`) |
| Collected on | date |
| Move-in date | required on a new deal; must not be in the past while Open (`deploy/deal_track_engine.js`, `validateMoveIn`) |
| Maintenance done / Paperwork done | dates |
| Zoho ID | text; optional for Rentals (`001:299-321`) |
| Vacancy | optional link to an Inventory row (`vacancy_id`) |
| *Assisted by …?* | ISD field shown on the Rentals form; see §8 B-10 |

Delete is a hard delete today (§8 B-03). The requirement is soft delete with the Deleted list.

### 3.7 Inventory

Source: `deploy/rent_inventory_app.js:108-281`, with rules in `deploy/rent_inventory_engine.js`.

**Tabs:**
- **My** shows vacancies whose Emp is the viewer.
- **Team** shows all vacancies.
- An SE opens on My; others open on Team (`deploy/rent_inventory_engine.js:126-130`).

**Tiles** (`deploy/rent_inventory_app.js:137-141`), counted over open (not rented) vacancies:

| Tile | Count |
|---|---|
| Open vacancies | all open; detail: number with no vacant-from date yet (band *Notice*) |
| Green 0–15 / Yellow 16–30 / Red 31–45 / Black 46+ | open vacancies by band (Red: "release to agents allowed"; Black: "signup at risk") |
| Escalations due | clock past Day 48 |
| Landlord contact overdue | no landlord call or email within the band's gap (§4.4) |
| Posting stale | last posting more than 7 days ago, or never posted |

**Open table** (`deploy/rent_inventory_app.js:142-143`):
- Columns: S. No, IV (Zoho Desk), Property, Source, Days vacant, Band, Work done, Emp.
- Sorted by days vacant, highest first (`deploy/rent_inventory_engine.js:123`).
- Empty state: "No open vacancies entered."

**Rented table:** the same columns, with "Rented on" in place of Band, newest first. Empty state: "None yet."

**Work done column** (`deploy/rent_inventory_engine.js:70-92`): last landlord contact (red when overdue), last posting (red when stale), visits and offers logged.

**Row panel** (`deploy/rent_inventory_app.js:108-132`):
- Clock boxes: notice, vacant-from, presentable-by, escalate-by.
- The plan (text, owner, next action).
- The activity log.
- Buttons: Log call, Log email, Log posting, Log visit, Log offer, Add note (`can('log')`).
- *Update plan* is shown when the user can write and is not an SE.

**Activity entry rules** (`deploy/rent_inventory_engine.js:99-120`, `001:1137-1152`):
- A summary is always required.
- Renter name only on visit/offer.
- Offered rent only on offer, and it must be ≥ 0.
- A posting names one or more portals.

**Vacancy form** (`vacForm`, `deploy/rent_inventory_app.js:229-258`):

| Field | Rule |
|---|---|
| IV number | required; unique among non-deleted rows (`001:1134`) |
| Property, Landlord | text |
| Source | MV / IV |
| Notice received from renter | date |
| Move-out / Available from (vacant-from) | required |
| Presentable on | date |
| Rented on | date |
| Expected rent | ₹, Indian formats |
| Released to agents | Yes/No |
| Emp | roster person; a change writes the note "Emp: A -> B" to the log (`deploy/rent_inventory_engine.js:126-130`) |
| Plan, Plan owner, Next action date | text, text, date |

**Delete:**
- Available when the user can write and is not an SE.
- Asks for confirmation, then soft deletes (`deploy/rent_inventory_app.js:48-54`).
- **Deleted list** (`can('pay')`, `deploy/rent_inventory_app.js:261-281`): restore within 30 days.

**Settings card** (owner, `deploy/rent_inventory_app.js:308-330`): contact gaps per band in hours, move-in ready days and posting refresh days, all saved to `config` (`002_seed.sql:22-24`).

### 3.8 Sourcing

Source: `deploy/sourcing_app.js`, with rules in `deploy/sourcing_engine.js`. This tab records month-till-date counts of how stock and clients were sourced.

**Filters:** month, span (1 or 3 months), person (managers see everyone through the `sourcing_people` RPC; others see themselves) (`deploy/sourcing_app.js:15-31`).

**Four tables** (`deploy/sourcing_engine.js:10-15`):
- **Property tables:** Agent, Direct and Others, each with meetings, properties sourced, visited properties, client visits, deals and hours.
- **Client table:** clients sourced, clients visited, visits on portfolio, visits direct, deal closed and hours.

**Cards** (`deploy/sourcing_engine.js:28-57`):
- Each card is the sum over the tables.
- Visit rate = visited ÷ sourced, worked out from the sums and never as an average of rates.
- Average visits.
- Closed rate.
- Productivity: hours per sourced, hours per deal, deals per 10 hours, hours per client.

**Trend:** one series per month (`deploy/sourcing_engine.js:62`).

**Entry form** (`deploy/sourcing_app.js:205-243`):
- Counts are whole numbers; hours have one decimal place (`deploy/sourcing_engine.js:75-80`).
- Who may edit which month:
  - sm and above (`srcEdit`): any month up to the current one.
  - Others: the running month only.

### 3.9 Incentives and Payable

Source: `deploy/incentive_app.js:271-366`.

This screen and Payroll (§3.10) are both required: this one shows each person's incentive and the formula behind it (owner, 10-Dec-2026).

**Incentives tab:**
- One row per person and month the viewer may see: own; the ASM also sees the SEs; `read_all`, owner and admin see everyone (`deploy/incentive_app.js:11-15`, `001:2793-2796`).
- Each row shows: the plan type, the levels (threshold / target / excellent), the value achieved, the zone, the incentive, the depth state (warning or hold) and the register status.
- Rows come from `incRowsRentals` (`deploy/incentive_app.js:50-70`).
- **Targets panel** (`incRenderTargets`, `deploy/incentive_app.js:384`):
  - The owner sets x for coordinators.
  - The owner, `read_all` scope or ASM may override revenue levels with a reason (`deploy/incentive_app.js:382-383`).

**Payable tab** (owner, admin, pay scope; `incHasPayTab`, `deploy/incentive_app.js:316`):
- Lists rows that are Payable, plus totals (`deploy/incentive_app.js:317-348`).
- **Mark Paid** takes the date, the mode (Bank transfer, UPI, Cheque, With salary), a reference and the amount (`deploy/incentive_app.js:349-361`, `001:2773`). It goes through the RPC `incentive_mark_paid`; there is no direct update to Paid.
- **Undo paid** (owner) needs a reason (`deploy/incentive/inc_repo.js:55`).
- **CSV export** (`deploy/incentive_app.js:366`).

### 3.10 Payroll (the team's monthly salary sheet)

Source: `renderPayroll`, `deploy/index.html:1375-1395`.
- One row per roster seat for the month: fixed prorated, basis, line, zone, incentive. Fixed and total pay per person need `payIndividual` (R-4.1.12).
- The total line is **Team Salary** (fixed + incentives of everyone on the roster) and its % of brokerage; it needs `payTotal`. Without it only the incentives total is shown. A Sales Manager who may not read the locked snapshot sees a locked month's totals from the database and today's working per person.
- **Lock month** (owner) saves a snapshot to `payroll_locks` (`deploy/index.html:1397`).
- **Copy for Accounts** copies the figures.
- **True-up** (`deploy/index.html:1390-1394`): the 3-month average re-run; a positive difference is added and nothing is ever clawed back (`deploy/index.html:407-415`).
- Text on the screen: "Signed by the 5th, paid on the 15th".

**Both screens are required** (owner, 10-Dec-2026): Incentives answers "what did each person earn, and by which formula"; Payroll answers "what does the team cost this month". The incentive amount must be worked out once and read by both (§8 B-08).

### 3.11 Plan (owner; admin and sm read)

Source: `renderPlan`, `deploy/index.html:1402-1416`, and roster/settings `deploy/index.html:1426-1500`.

| Card | Content |
|---|---|
| Targets | per month: Pod Target 7× (computed), Override (owner types), Target used, Finance budget (owner/admin); "Deal logging from" month; Save writes `targets` and `target_effective`/`pod_pay_effective` (`deploy/index.html:789-793`, `deploy/index.html:1461`) |
| History | for months before deal logging: brokerage amount and rented count (`001:94-101`) |
| Roster | per seat: name, seat label, engine, fixed ₹, date of joining/leaving, in Pod Pay, can close, linked login, note (`rosterCard`, `deploy/index.html:1426-1455`); quick-add ASM (F 0), SE (F ₹25,000), SC (F ₹27,000) (`deploy/index.html:1456-1460`) |
| Settings | the `DEF` keys (§4.1), saved as a new version from a chosen month (`deploy/index.html:1466-1489`); reset to defaults |
| SC target shares | owner, ≥ 2 SCs; percentages must add up to 100 ± 0.5 (`renderShares`, `deploy/index.html:1268-1278`) |
| Benchmarks | see §3.5 |
| Access | per login: view, can enter data, sees from, remove; SE "can enter data" forced off (`renderRoles`, `deploy/index.html:1491-1500`) |

### 3.12 Log (owner, admin)

Source: `deploy/index.html:1570-1612`.
- Shows the audit log for the team.
- Filters: user, area (deals, funnel, inventory, roster, …), from date, to date.
- 100 rows per page.
- Each change is shown field by field with friendly labels (`FLD`, `deploy/index.html:1572`). Money fields are formatted.

### 3.13 Users (owner, admin)

- Logins for each roster seat: create (username + temporary password, shown once), reset, deactivate, reactivate.
- Everything goes through the `manage-login` function (`supabase/functions/manage-login/core.mjs:1-60`, `deploy/login_repo.js:29`).
- Every action writes `login_audit` (`001:3612-3619`).

### 3.14 Help

- Cards: pay terms, the target line, zones, the SC view and own counts, and "What to enter, and when" (`deploy/index.html:491-530`).
- SC sees only its own incentive rules (`renderHelpRaw`, `deploy/index.html:1202-1219`), but see §8 B-09.

---

## 4. Business rules and workflows

### 4.1 Target line, Pod Pay, zones and the revenue slab

**R-4.1.1 Settings.** The defaults (`deploy/index.html:665`, `002_seed.sql:17-26`) are:

| Group | Values |
|---|---|
| Multiples | mT 5, mG 7, mE 10 |
| Slab | r1 5%, r2 10%, r3 15%, bonus ₹5,000 |
| Envelope and planning | envelope 40%, planning net per deal ₹20,000 |
| Legacy SC targets | visited 56, offers 22, rented 12 |
| Depth gate | 5 |
| Benchmarks | bLR 0.4, bRV 0.4, bSO 0.2, bOR 0.75, pLR 8 |

Every value is versioned by month (§4.10). The Offer → Deal benchmark `bOR` = 75% is confirmed by the owner (10-Dec-2026).

**R-4.1.2 Part-month share.**

```
share(person, month) = days on the roster that month ÷ days in month
```

Both the joining and leaving dates count (`deploy/index.html:777-779`). Fixed for the month = round(F × share) (`deploy/index.html:780`).

**R-4.1.3 Pod Pay.**

```
Pod Pay = Σ prorated fixed of the roster seats with engine asm or se, that month
```

(`deploy/index.html:785`). A Sales Coordinator's pay is not in Pod Pay.

**R-4.1.4 Target line.**

```
target(month) = owner override, if one is typed
              = mG × Pod Pay, otherwise
```

(`deploy/index.html:787`). Roles that may not see salaries must still see the same target and zone lines. So the owner's session stores `target_effective` and `pod_pay_effective` per month. It does this whenever the roster, targets or settings change, and at sign-in when the stored values are stale. Non-pay roles read those stored values (`deploy/index.html:782-793`, `001:87`).

**R-4.1.5 Lines and zones.** With T = mT·F, G = mG·F, E = mE·F (`deploy/index.html:724-725`):

| Zone | Range |
|---|---|
| Poor | A < T |
| Needs improvement | T ≤ A < G |
| Target | A = G exactly |
| Good | G < A < E |
| Excellent | A ≥ E |

**R-4.1.6 Revenue slab.** Nil below T (`deploy/index.html:726-732`, `deploy/incentive/incentive.js:36-44`):

```
incentive(A) = r1·(min(A,G) − T)
             + bonus, if A ≥ G
             + r2·(min(A,E) − G), if A > G
             + r3·(A − E), if A > E
```

There is no cap.

> **Worked example (SE, F = ₹25,000 → T ₹1.25L, G ₹1.75L, E ₹2.5L)** (`tests/incentive/engine.test.js`):
> - ₹1.25L → ₹0
> - ₹1.75L → 5% × 50,000 + 5,000 = **₹7,500**
> - ₹2.5L → 7,500 + 10% × 75,000 = **₹15,000**
> - ₹3.5L → 15,000 + 15% × 1,00,000 = **₹30,000**
>
> **Worked example (ASM, Pod Pay ₹35,000 → T ₹1.75L, G ₹2.45L, E ₹3.5L):**
> - ₹1.75L → ₹0
> - ₹2.45L → **₹8,500**
> - ₹3.5L → **₹19,000**
> - ₹4.5L → **₹34,000**

**R-4.1.7 Who is measured on what** (`deploy/index.html:809-821`):

| Seat | Measure | F |
|---|---|---|
| ASM | the pod's total deal-done brokerage A | Pod Pay |
| SE | own closings: Σ net of deals where they are the closer | own prorated fixed |
| SC | the count ladder (§4.5) | — |
| Any other roster row | "no incentive plan" | — |

**R-4.1.8 Manager override.** An owner, a `read_all` holder or the ASM may replace one person's three revenue levels for one month. A reason is required. The override is never carried forward to the next month (`deploy/incentive/bridge.js:47-48`, `deploy/incentive/levels.js:27-28`, `001:3337-3348`).

**R-4.1.9 New-seller ramp.** For the first months in a revenue seat, the threshold multiple comes from `ramp_th`, for example [3, 5]. Months are counted from the joining month (`deploy/incentive/levels.js:27-33`, `deploy/incentive/levels.js:51-55`).

**R-4.1.10 Averaging window.** A plan's `avg_months` (1–12) averages the measure over that many months, counting only months in the seat (`deploy/incentive/levels.js:40-48`, `001:2956`).

**R-4.1.12 What the Sales Manager sees of salaries.** The Sales Manager's target depends on the pod's pay, so the Sales Manager needs the salary totals. Two owner switches, Rentals only, set in Plan › Access (owner, 10-Dec-2026):

| Switch | Default | The Sales Manager sees |
|---|---|---|
| Show team total salary (sum) | on | Pod Pay, the Team Salary total and its % of brokerage, the Team Salary % tile and chart; a locked month's totals. Never one person's figure |
| Show individual salary details | off | as well: each person's fixed on the roster and Payroll, total pay per person, the locked snapshot |

With both off, the Pod Pay figure, the Team Salary figures and the envelope tile are hidden from the Sales Manager; the target line stays. An SE's levels (and so their fixed, Threshold ÷ 5) stay visible to the ASM in every case. Each case must be enforced in the database (roster, payroll snapshot and totals), not only hidden on screen.

**R-4.1.11 Team Salary and envelope.**

```
Team Salary = Σ (prorated fixed + incentive) over every roster seat
pct         = Team Salary ÷ A
```

The tile is red when pct exceeds the envelope (40%) (`deploy/index.html:819-820`, `deploy/index.html:1042`).

### 4.2 Renter funnel and the month plan (back-solve)

**R-4.2.1 Stages.** In order:
1. Postings
2. Leads
3. Prospects (`renters`)
4. Visits scheduled (`sched`, counted but not planned)
5. Visited renters
6. S&T showings
7. Offers
8. Rented

(`deploy/sc_engine.js:10-11`, `deploy/index.html:1676-1693`).

**R-4.2.2 Back-solve from the revenue target.** `bOR` (Offer → Deal) is 75%, confirmed by the owner. Every step rounds up (`deploy/sc_engine.js:33-37`):

```
deals    = ceil(target ÷ planning net per deal)
offers   = ceil(deals ÷ bOR)
snt      = ceil(offers ÷ bSO)
visited  = ceil(snt ÷ depth)
renters  = ceil(visited ÷ bRV)
leads    = ceil(renters ÷ bLR)
postings = ceil(leads ÷ pLR)
```

> **Worked example** (`tests/sc_engine.test.js`, `docs/sc-individual-performance-design.md` §3): target ₹5,25,000 with defaults gives:
>
> | Step | Calculation | Result |
> |---|---|---|
> | Deals | 5,25,000 ÷ 20,000 = 26.25 | 27 |
> | Offers | 27 ÷ 0.75 | 36 |
> | S&T | 36 ÷ 0.2 | 180 |
> | Visited | 180 ÷ 5 | 36 |
> | Prospects | 36 ÷ 0.4 | 90 |
> | Leads | 90 ÷ 0.4 | 225 |
> | Postings | 225 ÷ 8 = 28.1 | 29 |
>
> Split 50/50 between two coordinators, the plan is 14 / 18 / 90 / 18 / 45 / 113 / 15.

**R-4.2.3 Splitting the plan between coordinators.**
- Each SC's share comes from the latest `sc_targets` month on or before the month (`deploy/sc_engine.js:43-52`, `001:900-908`).
- With no row, the shares come from roster weights. If the weights add up to zero, the plan is split equally.
- Shares are typed as percentages that must add up to 100 ± 0.5 (`deploy/index.html:1268-1278`).

**R-4.2.4 Closer's personal plan.** An SE's or ASM's visited, offers and deals targets are back-solved from their own revenue target level, using the same chain (`deploy/closer_stand_app.js:25-29`).

> **Example** (`tests/closer_stand.test.js`): 7 × ₹30,000 = ₹2.1L, so 11 deals.

**R-4.2.5 Conversion check.** For each step the app computes actual = next ÷ previous and compares it with the benchmark (`deploy/sc_engine.js:78-88`).
- The **weakest step** is the one with the lowest actual ÷ benchmark.
- Grid colour: ≥ 100% of benchmark green, ≥ 80% amber, otherwise red (`deploy/index.html:1355`).

**R-4.2.6 What it takes.** For each stage: need = max(0, plan − done), and per day = need ÷ working days left, to one decimal (`deploy/sc_engine.js:93-95`).

**R-4.2.7 Benchmarks are edited as the business reads them.**
- The card shows Visited → Offered. The stored value is S&T → Offer (`bSO`), where bSO = Visited→Offered ÷ depth.
- Example: 90% Visited→Offered with depth 5 is stored as bSO 0.18 (`deploy/bench_engine.js:14-20`, `deploy/bench_engine.js:101-105`, `tests/bench_engine.test.js`).

### 4.3 Depth gate

**R-4.3.1 Depth.**

```
depth = S&T showings ÷ visited renters
```

When nothing has been visited, depth is empty and the gate is treated as **open** (`deploy/index.html:805-806`, `deploy/sc_engine.js:90-91`).

> **Example:** 52 ÷ 10 = 5.2, which passes.

**R-4.3.2 Gate mode.** Each plan sets `depth_gate` (default 5) and `depth_gate_mode`. **Rentals is warning only (owner, 10-Dec-2026):** below the gate the incentive is still paid and a warning is shown. The Rentals plan editor offers no Hold option, and the database must refuse a Rentals plan set to hold. Other teams may still use *hold* (nil for the month) (`deploy/incentive/incentive.js:54-69`, `deploy/incentive/bridge.js:42`).
- **warning** (the default): below the gate, the incentive is still paid and a warning is shown.
- **hold**: below the gate, the incentive for the month is nil.

> **Example:** depth 4.6 with ₹15,000 earned pays ₹15,000 with a warning, or ₹0 in hold mode.

**R-4.3.3 Agent clients never enter depth.** AGR showings and visits are kept apart (`deploy/index.html:390`, `deploy/index.html:799`).

### 4.4 Inventory: the rent-or-cancel clock

**R-4.4.1 Vacant days and band.**

```
days vacant = days from the vacant-from date to the rented date (or today)
```

- Bands: Green ≤ 15, Yellow ≤ 30, Red ≤ 45, Black > 45.
- A vacancy with no vacant-from date is in band *Notice*.

(`deploy/rent_inventory_engine.js:9-10`, `deploy/rent_inventory_engine.js:47-60`)

**R-4.4.2 Clock.**
- Day 0 = the renter's notice date, or the vacant-from date when there is no notice (IV).
- Presentable due = Day 0 + 33.
- Escalate due = Day 0 + 48.
- An escalation is due on or after the escalate date while the vacancy is not rented.
- Release to outside agents is allowed from the Red band.

(`deploy/rent_inventory_engine.js:11`, `deploy/rent_inventory_engine.js:54-55`, `deploy/index.html:397`)

> **Worked example** (`tests/rent_inventory_engine.test.js`):
> - MV, notice 17-Oct-2026: presentable by **19-Nov-2026**, escalate **04-Dec-2026**.
> - IV, available from 01-Oct-2026: presentable **03-Nov-2026**, escalate **18-Nov-2026**.

**R-4.4.3 Landlord contact discipline.**
- Last contact = the latest landlord call or email logged against the vacancy.
- It is **overdue** when now − last contact exceeds the gap for the vacancy's band: Black 48 h, Red 72 h, Yellow 120 h, Green 168 h. A vacancy in band Notice uses the Green gap.
- A rented vacancy is never overdue.
- The gaps are owner-editable.

(`deploy/rent_inventory_engine.js:13`, `deploy/rent_inventory_engine.js:70-92`, `002_seed.sql:22`)

> **Example:** in Black, a call 47 h ago is fine and 49 h ago is overdue.

**R-4.4.4 Posting staleness.** A vacancy's posting is stale when its last posting is older than `posting_refresh_days` (7), or when it has never been posted (`deploy/rent_inventory_engine.js:82`, `002_seed.sql:24`).

**R-4.4.5 Activity log.**
- The log is append-mostly.
- The database stamps who wrote each entry (`001:1155-1160`).
- An SE may only add entries.
- An sm or sc may edit or delete their own entries; owner and admin may edit or delete any.
- Deletion is soft.

(`001:1240-1251`)

**R-4.4.6 Uniqueness.** An IV number is unique among vacancies that are not deleted. A deleted vacancy frees its IV number (`001:1132-1134`).

### 4.5 Sales Coordinator ladder, points and agent clients

**R-4.5.1 Who a deal counts to.** From the deal-logging month on, rented is counted from deals and never typed (`deploy/index.html:758-769`, `deploy/sc_engine.js:54-67`):
- With **one** active SC that month, every deal of the month is theirs.
- With **two or more**, a deal counts to the SC named on it.
- A deal that names no SC is *unassigned*. It counts toward the team total and to no coordinator, and it is flagged on the board.

**R-4.5.2 Own, AGR and points** (`deploy/sc_engine.js:61-66`, `deploy/incentive/bridge.js:50-54`):

| Measure | Meaning |
|---|---|
| **own** | the SC's deals whose type is not an agent type. This is their funnel "Rented" |
| **agr** | the SC's deals whose type is in the plan's `agent_types` (default `['Release']`). These are "AGR rented" |
| **points** | Σ deal weight over all the SC's deals (`deal_weights`; a type not listed counts 1). This is the pay measure |

**R-4.5.3 Count slab** (`deploy/incentive/incentive.js:18-33`, `deploy/incentive/bridge.js:56-73`):

```
x  = the owner-typed monthly target × part-month share
lo = floor(t·x)
hi = floor(excl·x)

incentive(n) = r1·max(0, min(n,x) − lo)
             + b, if n ≥ x
             + r2·max(0, min(n,hi) − x)
             + r3·max(0, n − hi)
```

- There is no cap.
- With no x set, the result is nil: "no target x is set".
- x carries forward from the latest earlier month until it is changed (`deploy/incentive/levels.js:19-23`).
- Zone:

| Zone | Range |
|---|---|
| Poor | n ≤ lo |
| Needs improvement | lo < n < x |
| Target | n = x |
| Good | x < n ≤ hi |
| Excellent | n > hi |

> **Worked example (current SC-Rentals plan: t 0.7, excl 1.5, r1 ₹500, b ₹5,000, r2 ₹1,000, r3 ₹1,500;** `Incentive_Dashboard_Handoff_06Dec26_v2.md`, `tests/incentive/engine.test.js`**):**
>
> x = 12 gives lo 8 and hi 18:
>
> | Points n | Incentive |
> |---|---|
> | 8 | ₹0 |
> | 9 | ₹500 |
> | 12 | ₹7,000 |
> | 16 | ₹11,000 |
> | 18 | ₹13,000 |
> | 20 | ₹16,000 |
>
> x = 15 gives lo 10 and hi 22 (`tests/agent_clients.test.js`):
>
> | Points n | Incentive |
> |---|---|
> | 10 | ₹0 |
> | 11 | ₹500 |
> | 14 | ₹2,000 |
> | 15 | ₹7,500 |
> | 16 | ₹8,500 |
> | 22 | ₹14,500 |
> | 24 | ₹17,500 |
>
> 6 direct deals (2 points each) + 3 Release (1 point each) = 15 points = **₹7,500**.
>
> A joiner on the 15th of a 31-day month has share 17/31, so x = 12 becomes **6.58** (`tests/incentive/bridge.test.js`).

**R-4.5.4 Legacy ladder (months with no `sc_rentals` plan).** (`deploy/index.html:735`, `deploy/index.html:744-750`)
- Gate: depth ≥ 5 and offers ≥ 17 × share. Otherwise nil on every line.
- Pay: ₹1,500 unlock, plus per-unit rates on three lines:

| Line | Band | Rate |
|---|---|---|
| Offers | 17 → 22 | ₹350 each |
| Offers | above 22 | ₹500 each |
| Visited | 42 → 56 | ₹125 each |
| Visited | above 56 | ₹175 each |
| Rented | 9 → 12 | ₹600 each |
| Rented | above 12 | ₹900 each |

- All thresholds scale with the share.
- Kept only so that past months recompute the same; a rebuild needs it only if those months must be re-derived.

**R-4.5.5 Own counts.**
- Each SC types their own visited, S&T and offers. AGR visited, AGR S&T and AGR offers are typed beside them.
- Values are whole numbers, never negative, and only these keys are allowed (`001:792-800`).
- The team's visited, S&T and offers are the sum of all SCs.
- **Transition rule.** While exactly one SC is active and no SC has typed counts for the month, that SC's counts fall back to the team funnel (`deploy/index.html:753-757`).

### 4.6 Deal status and move-in

**R-4.6.1 Status and collected date move together** (trigger `001:1319-1330`, `deploy/deal_track_engine.js:38`):
- Choosing *Brk Collected* with no date fills today (IST).
- Choosing *Open* clears the date.
- Entering a collected date sets *Brk Collected*; clearing it sets *Open*.
- On insert, *Open* with a date becomes *Brk Collected*.

**R-4.6.2 Move-in.**
- Required on a new Rentals deal.
- While the deal is Open, the date may not be in the past (`deploy/deal_track_engine.js:31-36`).
- Move-in, maintenance and paperwork dates exist only on Rentals deals (`001:1316-1317`).

**R-4.6.3 Delayed.** An Open deal with a move-in date is *delayed* when either:
- the move-in date has passed, or
- it is ≤ `movein_ready_days` (3) away with maintenance or paperwork still not done.

(`deploy/deal_track_engine.js:16-29`, `002_seed.sql:23`)

**R-4.6.4 Carried collections.** The running month also lists deals from earlier months that are not yet collected, oldest first (`deploy/deal_track_engine.js:43-46`).

**R-4.6.5 Default share by type.**

| Type | Default share | Gross |
|---|---|---|
| Service | 0 | 0 |
| Intake | 50% | as typed |
| Release | 50% | as typed |
| Direct-Portfolio, Direct-Open Market | 100% | as typed |

Net = gross × share (`deploy/index.html:1143-1180`).

**R-4.6.6 Database checks on a deal** (`001:299-321`):
- The type must be one of the team's deal types.
- The closer must be on the same team's roster.
- The Zoho ID is not required for Rentals.

### 4.7 Pace (working days)

**R-4.7.1 Working days.** Every day except Tuesday is a working day (`deploy/index.html:849`).

**R-4.7.2 Pace.**

```
pace to date = target × (working days from the 1st to today ÷ working days in month)
```

(`deploy/index.html:1029`, `deploy/index.html:851`)

For a past month the variance is against the whole target. The sentence under every pace figure comes from the one shared `paceNote()` (`deploy/index.html:1223`).

> **Derived example:**
> - December 2026 has five Tuesdays (1, 8, 15, 22, 29), so it has 26 working days.
> - On 10-Dec, 8 working days have passed.
> - Pace on a ₹5,25,000 target = 5,25,000 × 8 ÷ 26 = **₹1,61,538**.

**R-4.7.3 Expected count by today.** For the SE tiles (`deploy/se_home/pace.js:16-25`):

```
expected = round(monthly target × fraction of the month gone)
```

> **Example:** 20 visits done against 14 expected shows "+6".

### 4.8 Postings ledger

**R-4.8.1 Balance.** One ledger per SC (`deploy/sc_engine.js:97-111`, `001:930-939`):
- The first month with a typed opening starts the ledger.
- Every later month's opening is the previous closing. A typed later opening is ignored.
- closing = opening + added − used.
- *used* = the SC's postings count for the month.

> **Worked example:** opening 60, used 15 → 45. Next month: 45 + 20 added − 18 used = 47 (`tests/sc_engine.test.js`).

**R-4.8.2 Team view and runway** (`deploy/sc_engine.js:113-131`):
- The team ledger is the sum of the SCs' ledgers.
- runway = closing ÷ planned postings per month (or the average use of the last 3 months).
- The ledger is flagged *low* when runway < 1 month.

### 4.9 Incentive register: booking, payable, paid, lapse, recovery

**R-4.9.1 Book.** A month stays live while it runs and is frozen as **Booked** on the 1st of the next month (`deploy/incentive/register.js:17-19`, `deploy/incentive_app.js:227-265`).

**R-4.9.2 Payable.** A row becomes **Payable** when every deal counted in its calculation is collected. For a multi-month window, that means every deal in the window. The register keeps a `waiting` count (`deploy/incentive/register.js:21-26`, `001:2780`).

**R-4.9.3 Recompute after freeze** (`deploy/incentive/register.js:28-37`):
- Not yet paid: the amount changes.
- Paid and the new figure is lower: a **Recovery** row holds the negative difference.
- Paid and the new figure is higher: a catch-up row holds the difference.
- A Paid row itself never changes.

**R-4.9.4 Lapse.** When a date of leaving is set, every unpaid row (Booked or Payable) of that person becomes **Lapsed** (`deploy/incentive/register.js:39-40`).

**R-4.9.5 Mark Paid** (`deploy/incentive/register.js:52-64`, `001:2801+`):
- The rows must belong to **one person** and be Payable or Recovery.
- The paid date and mode are required. A reference/UTR is required unless the mode is *With salary*.
- The amount must equal the net (Payable − Recovery).
- It goes only through the RPC `incentive_mark_paid`. A database guard refuses any other change to Paid.
- An owner may undo with a reason (`001:2779`).

**R-4.9.6 Totals.** The FY totals per status are shown above the tab. Recovery is shown as a positive deduction (`deploy/incentive/register.js:66-71`).

### 4.10 Versioned settings ("apply from month")

**R-4.10.1 Rule in force.** Every setting (§4.1.1, benchmarks, the legacy ladder) is stored as a list of versions `{from: 'YYYY-MM', values}`. The value in force for month *k* is the latest version with `from ≤ k`, applied over the defaults (`deploy/sc_engine.js:19-30`, `deploy/index.html:738-742`).

**R-4.10.2 Past months recompute under their own rules.** Every per-month calculation runs under the rules of that month (`inRule`, `deploy/index.html:742`, `deploy/index.html:786`, `deploy/index.html:807`).

**R-4.10.3 Incentive plans.** Plans are also versioned. The plan in force is the latest `effective_from ≤ month` (`deploy/incentive/bridge.js:35-40`, `001:2951-2971`).

### 4.11 Assignment (Emp, My / Team)

**R-4.11.1** Each vacancy carries an Emp: the roster person working it, matched by name ignoring case and spaces (`deploy/rent_inventory_engine.js:126-128`).

**R-4.11.2** *My* shows the viewer's own vacancies. An SE opens on My; everyone else opens on Team (`deploy/rent_inventory_engine.js:129`).

**R-4.11.3** Changing Emp writes "Emp: *old* -> *new*" to the vacancy's activity log (`deploy/rent_inventory_engine.js:130`).

**R-4.11.4** The SC picked on a deal decides which coordinator the deal counts to (R-4.5.1). The coordinator picker is shown only when more than one SC is active (`deploy/index.html:1143-1180`).

### 4.12 Sourcing counts

**R-4.12.1 Rows.** A sourcing row is one person × month × kind (`001:2020-2050`):
- *agent*, *direct* and *others* rows carry the property fields.
- *client* rows carry the client fields.
- The database enforces that shape.

**R-4.12.2 Rates.** Every rate is computed from the summed counts, never as an average of row rates (`deploy/sourcing_engine.js:28-57`). Hours accept one decimal place (`deploy/sourcing_engine.js:80`).

**R-4.12.3 Editable months.** A person edits only the running month. Sales manager and above may edit any month up to now (`deploy/sourcing_app.js:205-243`, `deploy/index.html:889-907`).

### 4.13 History before deal logging

**R-4.13.1 Typed history.** For months before the logging start (2026-11), brokerage and rented count are typed once per month in Plan › History (`001:94-101`). They are read in place of deals (`deploy/index.html:796-798`).

**R-4.13.2 Logging start.** Exactly one month may be marked as the logging start (`001:92`).

### 4.14 Month locking

**R-4.14.1 Payroll lock.** The owner locks a payroll month by the 5th. This saves a snapshot (`deploy/index.html:1397`, `001:214-221`).

**R-4.14.2 Edit lock.** When `lock_edits` is on, a locked month refuses edits to deals, funnel, history and roster (`001:242-296`). In Rentals `lock_edits` is **off** (`002_seed.sql:26`); see §9 Q-07.

---

## 5. Data model

The database is a single PostgreSQL schema shared by all teams. The `vertical` column (enum `vertical_t`) separates the teams, and every Rentals read and write filters on `vertical = 'rentals'`. The schema is built by `supabase/001_multi_vertical.sql`, the folded migrations 001–026, and seeded by `supabase/002_seed.sql`.

**Marks used in this section:**
- **[R]** used by Rentals
- **[other]** belongs to another team; a Rentals rebuild can drop it
- **[dup]** defined more than once in the migration file
- **[unused]** present but never read or written by Rentals

### 5.1 Access and login

**`user_access`** [R] (`001:16-26`, `001:1367`)

| Column | Type | Rules |
|---|---|---|
| id | uuid PK | |
| user_id | uuid | filled at first sign-in by `claim_access()` |
| email | text | lower-case; unique with vertical |
| name | text | |
| vertical | vertical_t | |
| view | text | owner / admin / sm / sc / se (sc added later, `001:741`) |
| can_write | bool | default false |
| sees_from | date | first visible month; auto-filled from the roster (`001:1461-1478`) |

RLS:
- Write: owner only (`001:548`).
- Read: own row, and the owner reads all (`001:3730`).

**`staff_login`** [R] (`001:3596-3610`)

| Column | Type | Rules |
|---|---|---|
| email | PK | |
| auth_user_id | uuid | |
| name | text | |
| auth_method | text | google / password |
| username | text | unique, `^[a-z0-9.]{3,30}$`; present exactly when the method is password |
| must_change_password | bool | |
| is_active | bool | false blocks every RLS read via `login_active()` |
| last_login_at | timestamptz | |
| team_id | FK team, `on delete set null` | |
| created_by, created_at, updated_at | | |

**`login_audit`** [R] (`001:3612-3619`): id, at, by_user, action (create/reset/deactivate/reactivate), target_team_id, target_username.

**`incentive_access`** [R] (`001:2647-2652` [dup ×3]): (email, scope) PK. Scope values:
- `pay` = may mark Paid
- `owner` = pay + undo
- `read_all` = sees every row and may override levels, never pays

### 5.2 Configuration and planning

**`config`** [R] (`001:52-56`): one row per vertical; `values` jsonb. Rentals keys (`002_seed.sql:15-27`):

| Key | Used for |
|---|---|
| fy_start | — |
| mT, mG, mE, r1, r2, r3, bonus, env, deal, scV, scO, scR, depth, bLR, bRV, bSO, bOR | the `DEF` keys |
| funnel_stages | stage list |
| deal_types | allowed deal types |
| contact_gap_hours | Inventory contact gaps |
| movein_ready_days | delayed-deal window |
| posting_refresh_days | stale-posting window |
| sm_sees_all | sm/sc read all deals |
| lock_edits | edit lock on locked months |
| rule_history | the versions list, written by the app (`deploy/index.html:1787`) |

**`targets`** [R] (`001:81-92`, `001:772`): PK (vertical, month).

| Column | Rules |
|---|---|
| target_override | |
| thr, exc | [other: P2] |
| target_effective | written by the owner's app |
| pod_pay_effective | written by the owner's app |
| finance_budget | secret: owner/admin only through `targets_view` (`001:776`) |
| log_start | unique per vertical where true |

**`history`** [R] (`001:94-101`): PK (vertical, month).
- amount (brokerage before deal logging)
- rented
- data jsonb [other: P2]

**`incentive_plans`** [R] (`001:2951-2971` [dup ×3], `001:3251`, `001:3785`): PK (seat, effective_from).

| Column | Rules |
|---|---|
| type | count / revenue / manager |
| avg_months | 1–12 |
| t, excl | count levels |
| r1, b, r2, r3 | rates and bonus |
| m_th, m_t, m_e | revenue multiples |
| ramp_th | jsonb |
| line_pct | [Rentals unused: manager only] |
| depth_gate | |
| depth_gate_mode | warning / hold, default warning |
| deal_weights | jsonb |
| agent_types | jsonb |
| status | final / proposed |
| set_by, set_at | |

Rentals seats: `sc_rentals` (count), `se_rentals` (revenue), `asm_rentals` (revenue) (`deploy/incentive/bridge.js:12-13`).

**`incentive_targets`** [R] [dup ×3, conflicting PK; §8 B-01] (`001:2724-2735`, `001:3000-3011`, `001:3337-3348`)

| Column | Rules |
|---|---|
| team_id | FK, cascade |
| month | |
| vertical | |
| source | `x` / `override` |
| x | count target |
| th, t, e | override levels in ₹ |
| reason | |
| set_by, set_at | |

Check: `x` rows carry x; `override` rows carry th ≤ t ≤ e. The intended PK is (team_id, month, source).

**`sc_targets`** [R] (`001:900-927`): PK (vertical, month, team_id).
- share_pct 0–100; the person must be an SC on the Rentals roster.
- RLS: read by team readers; write by owner/admin.

### 5.3 Roster

**`team`** [R] (`001:61-77`)

| Column | Type | Rules |
|---|---|---|
| id | uuid PK | |
| vertical | vertical_t | |
| name | text | |
| seat | text | label |
| fixed | int | secret: no direct SELECT; read through `team_view`, which masks it (`001:1425-1430`) |
| date_from | date | not null |
| date_to | date | ≥ date_from |
| engine | text | se / asm / sc / none; rm and p2_ladder are [other] |
| in_sales_fixed | bool | Pod Pay |
| can_close | bool | |
| login_user_id | uuid | |
| member_email | text | |
| note | text | |

- A person with deals cannot be deleted (`deals.closer_id … on delete restrict`, `001:116`).
- One person may have several rows, for example after a pay change. The incentive engine follows a person across rows by name (`deploy/incentive/bridge.js:27-30`).

### 5.4 Deals and funnel

**`deals`** [R] (`001:104-128`, `001:867`, `001:1306-1317`)

| Column | Rentals meaning |
|---|---|
| id, vertical | |
| property | text, required |
| counterparty | renter |
| deal_type | one of five |
| gross | int ₹ |
| share | fraction 0–1 |
| net | int ₹, the target measure |
| closer_id | FK team, restrict |
| sc_id | FK team, restrict: the credited coordinator (`001:867`) |
| deal_date | deal done; sets the month |
| collected_date | |
| status | Open / Brk Collected (`001:1315`) |
| move_in_date, maintenance_done_date, paperwork_done_date | Rentals only (`001:1317`) |
| zoho_id | optional |
| vacancy_id | uuid **without FK** (`001:122`; §8 B-17) |
| is_sample | |
| created_at | |
| attrib_pct, lhs, lead_tag, assisted, assisted_with, inventory_id | [other: ISD] |

Triggers:
- before insert/update: type, closer and Zoho rules (`001:299-321`)
- status follow (`001:1319-1330`)
- audit

RLS: see §2.4 (`001:845-852`, `001:1412-1416`).

**`funnel`** [R] (`001:131-141`): PK (vertical, month).
- `stages` jsonb: postings, leads, renters, sched, visited, snt, offers. Keys are validated per vertical (`001:324+`).
- verified, verified_by (only admin/owner may set), is_sample, updated_at, updated_by.

**`sc_funnel`** [R] (`001:781-800`): PK (vertical, month, team_id).
- `counts` jsonb: visited, snt, offers, rented, plus agr_visited, agr_snt, agr_offers. Whole numbers ≥ 0.
- The person must be an SC.
- `rented` is [unused] from the deal-logging month on (it is derived from deals).

**`closer_counts`** [R] [dup ×2] (`001:3198`, `001:3535-3560`): PK (vertical, month, team_id).
- `counts` jsonb: visited, offers, snt, active_offers, hot_prospects.
- The person must be an se or asm.

**`posting_ledger`** [R] (`001:930-939`): PK (vertical, month, team_id). Columns: opening (nullable), added ≥ 0, updated_at, updated_by. The person must be an SC.

### 5.5 Inventory

**`vacancies`** [R] (`001:143-159`, `001:1114-1134`)

| Column | Rules |
|---|---|
| id | |
| vertical | = rentals |
| iv_no | required; unique among non-deleted rows (`001:1134`) |
| property | |
| landlord | |
| source | MV / IV |
| notice_from_renter_date | renamed from `notice` |
| vacant_from_date | renamed from `moveout` |
| presentable | |
| rented | |
| rent | int |
| released | bool |
| owner_name | the **Emp** |
| plan_text, plan_owner, plan_next_action_date | |
| plan_updated_at, plan_updated_by | |
| deleted_at, deleted_by | |
| created_at | |

- No DELETE right exists; deletion is soft through the RPCs `soft_delete_record` / `restore_record`.

**`inventory_activity`** [R] (`001:1137-1160`)

| Column | Rules |
|---|---|
| id | |
| vacancy_id | FK, restrict |
| type | call_landlord / email_landlord / posting / visit / offer / note (`posting` added at `001:1351-1357`) |
| portals | text[]: at least one portal on a posting, empty otherwise (`001:1363`) |
| occurred_at | |
| summary | required |
| renter_name | visit/offer only |
| offer_rent | offer only, ≥ 0 |
| created_by, created_at | stamped by the database |
| deleted_at, deleted_by | |

### 5.6 Sourcing

**`sourcing_entries`** [R] (`001:2020-2050`)

| Column | Rules |
|---|---|
| id | |
| vertical | rentals or isd |
| month | |
| person_id | FK team, restrict |
| kind | agent / direct / others / client |
| meetings, prop_sourced, visited_props, client_visits, deals | property kinds |
| clients_sourced, clients_visited, visits_portfolio, visits_direct, deal_closed | client kind |
| hours | numeric(5,1) |
| created_by, created_at, updated_by, updated_at | |
| deleted_at, deleted_by | |

The shape check enforces exactly one field set per kind. RLS is at `001:2135-2141`.

### 5.7 Pay

**`payroll`** [R] (`001:194-213`, `001:2770-2788`): the incentive register.

| Column | Rules |
|---|---|
| id | |
| vertical | |
| month | |
| kind | month / quarter / recovery / catchup; quarter is [other: P2] |
| team_id | FK, restrict |
| person | |
| fixed_prorated | |
| basis_avg3, line, target, zone, working_text | legacy Payroll sheet |
| incentive | |
| status | Booked / Payable / Paid / Lapsed / Recovery |
| status_date | |
| locked_at | |
| detail | jsonb |
| booked_on, payable_on, paid_on | |
| pay_mode | |
| pay_ref | never a bank account number |
| amount_paid, paid_by, paid_at, pay_note, undo_reason | |
| waiting | |

- Unique (vertical, month, team_id, kind).
- A guard trigger allows Paid only through the RPC (`001:2801+`).

**`payroll_locks`** [R] (`001:214-221`): PK (vertical, month). Columns: snapshot, locked_at, locked_by.

### 5.8 Audit

**`audit_log`** [R] (`001:223-235`)
- Columns: id, at, vertical, user_email, user_name, action, table_name, row_label, changes jsonb.
- Written by the `audit_row()` trigger on every audited table, for example `001:919-920`.
- Read by admin and owner only (`001:597-603`).

### 5.9 Key database functions used by Rentals

| Function | Purpose | Source |
|---|---|---|
| `today_ist()` | today in IST | `001:375` |
| `my_view(v)`, `my_can_write(v)`, `is_owner`, `is_admin`, `can_read_team_data` | caller's role on a team | `001:32-43` |
| `sc_can_write(v)` | SC with can_write ([dup]: `001:838`, redefined at `001:1015`) | `001:1015-1016` |
| `my_team_ids(v)` | caller's own roster rows (active login only) | `001:3698-3699` |
| `my_from(v)` | first visible month | `001:1376-1381` |
| `cfg_flag(v,k)` | config boolean | `001:57-58` |
| `claim_access()` | link login to access row | `001:46` |
| `login_is_manager()` | owner/admin on any team | `001:3622-3624` |
| `soft_delete_record`, `restore_record` | soft delete with 30-day restore | `deploy/rent_inventory_app.js:48-54` |
| `incentive_mark_paid`, `incentive_undo_paid` | only path to Paid and back | `deploy/incentive/inc_repo.js:53-55` |
| `sourcing_people` | who the caller may see on Sourcing | `deploy/sourcing_app.js:15-20` |

### 5.10 Relationships (summary)

```
team 1─* deals (closer_id, sc_id)          team 1─* sc_funnel / sc_targets / posting_ledger / closer_counts / incentive_targets / payroll / sourcing_entries
vacancies 1─* inventory_activity           vacancies 1─* deals (vacancy_id, no FK)
user_access *─1 (email) ── staff_login     team 1─0..1 staff_login (team_id)
incentive_plans (seat, effective_from) ── chosen per month by seat key from team.engine
```

### 5.11 Items not to carry into the rebuild

| Item | Why | Source |
|---|---|---|
| `vacancies.notice` / `moveout` | renamed; the 24-Nov-2026 placeholder dates were cleared | `001:1116-1124` |
| ISD columns on `deals` | not Rentals | `001:111-118`, `001:1084` |
| `targets.thr/exc`, `history.data` | P2 only | `001:85-86`, `001:99` |
| `sc_funnel.counts.rented` | derived from deals since 2026-11 | `deploy/index.html:758-760` |
| `payroll.basis_avg3/line/target/zone/working_text` | only the legacy Payroll sheet uses them (§8 B-08) | `001:202-206` |
| repeated `create table if not exists` blocks for the 021 and 022 tables | folds of the same migration; the first copy wins on a fresh database | `001:2647-2735`, `001:2923-3011`, `001:3260-3348`, `001:3198`, `001:3535` |

---

## 6. Integrations

| Integration | What it does | Source |
|---|---|---|
| **Supabase Auth: Google** | Sign-in with a company Google account (OAuth, PKCE). The redirect URL must be registered per site. | `deploy/index.html:1953`, `Tracker_Requirements_27Nov26_v5.md:150` |
| **Supabase Auth: username + password** | Second method for staff without Google. A username maps to the internal email `<username>@lhs.internal` (`supabase/functions/manage-login/core.mjs:6-8`, `:25`). Password rules: 8–72 characters with at least one digit (`core.mjs:18-24`). `must_change_password` forces "Set your password" on first use and after a reset. | `deploy/index.html:1943`, `deploy/login_repo.js:29` |
| **Edge Function `manage-login`** | create, reset, deactivate, reactivate. Runs with the service key. Only an active owner or admin may call it (`core.mjs:43-52`). A temporary password is returned once and is never stored or logged (`core.mjs:3-4`). Each action writes `login_audit`. | `supabase/functions/manage-login/core.mjs:1-60` |
| **Supabase PostgREST** | All reads and writes from the browser use the publishable (anon) key. Row-level security is the only guard. Writes are queued so they apply one at a time (`queued`). | `deploy/index.html:1726-1810`, `deploy/incentive/inc_repo.js:35-55` |
| **Supabase Realtime** | Changes to team tables trigger a reload, debounced by 300 ms. | `deploy/index.html:1857-1859` |
| **Supabase RPCs** | `claim_access`, `soft_delete_record`, `restore_record`, `incentive_mark_paid`, `incentive_undo_paid`, `sourcing_people` | §5.9 |
| **CDN libraries** | supabase-js and Chart.js, loaded with subresource-integrity hashes. | `deploy/index.html` head |
| **Hosting** | Static files (`deploy/`) are built into `release/` by `tools/make_release.js`, which injects the Supabase URL and key. They are zipped with forward-slash paths (`tools/make_zip.ps1`) and uploaded to Hostinger: a test site and a production site. | `tools/make_release.js`, `tools/make_zip.ps1` |
| **Zoho (CRM / Desk)** | **No integration.** The IV number (Zoho Desk ticket) and the Zoho ID are typed by hand. Totals are reconciled with Zoho by a person once a month. | `001:121`, `001:146`, `Tracker_Requirements_27Nov26_v5.md:150` |
| **S&T Google Sheet** | **No integration.** Sourcing visit numbers are typed from it. | `Tracker_Requirements_27Nov26_v5.md:56` |
| **Email / notifications** | None. | — |

---

## 7. Non-functional requirements

| Id | Requirement | Basis in today's system |
|---|---|---|
| NFR-01 Security | Every permission in §2 is enforced in the database (RLS, column grants, triggers), never only on screen. A new table starts with no rights for app roles. | `CLAUDE.md`, `001:620` |
| NFR-02 Secrets | Fixed pay and the finance budget are never readable by roles without the pay ability, including through snapshots, views and RPCs (see §8 B-02). The publishable key is the only key in the browser; the service key lives only in the edge function. | `001:66`, `001:88`, `core.mjs:1-4` |
| NFR-03 Audit | Every insert, update and delete on business tables writes `audit_log` with who, when and a field diff. The Log tab shows it. | `001:223-235`, `deploy/index.html:1570-1612` |
| NFR-04 Soft delete | Deleting business records asks for confirmation, is soft, can be restored for 30 days and is listed in a Deleted list. Required for every record type (today only vacancies and sourcing; §8 B-03). | `Tracker_Requirements_27Nov26_v5.md:150`, `deploy/rent_inventory_app.js:48-54` |
| NFR-05 Time | All "today" logic uses Asia/Kolkata (IST) on both server and client. | `001:375`, `deploy/incentive_app.js:16` |
| NFR-06 Money input | Amount boxes accept Indian formats (25,000 · 25k · 1L · 1.2Cr). Amounts are shown in en-IN grouping. | `deploy/rent_inventory_engine.js:21`, `deploy/bench_engine.js:50` |
| NFR-07 Freshness | A change by one user appears for other users of the team within about a second, without reloading the page. | `deploy/index.html:1857-1859` |
| NFR-08 Concurrency | Writes are serialised per client. Versioned settings are written as a whole list (last writer wins; see §9 Q-10). | `deploy/index.html:1787` |
| NFR-09 Devices | Usable on a phone: tiles wrap and tables scroll sideways. | layout CSS in `deploy/index.html` |
| NFR-10 Testability | Business rules are pure functions with no DOM, database or clock, so they can be unit-tested in Node. RLS is tested per role against an in-memory Postgres. | `deploy/incentive/incentive.js:1-6`, `tests/db/rls.test.mjs` |
| NFR-11 Isolation | Adding or changing another team never changes Rentals numbers. | `Tracker_Requirements_27Nov26_v5.md:150` |
| NFR-12 Data growth | The inventory activity log must not be fully re-downloaded on each change (REVIEW M6). | `REVIEW.md:62` |
| NFR-13 Backups | Restorable backups exist outside the hosting plan (REVIEW M5). | `REVIEW.md:57` |
| NFR-14 Privacy (P10) | Counts and trends only. No client lists, contacts, notes about people, follow-up dates or per-record status beyond §5. | `CLAUDE.md` |

---

## 8. Known bugs, inconsistencies, dead code and hard-coded values

These are flagged so that they are **not** carried into the rebuild. A severity of **H** means wrong money or a security leak. **M** means wrong or confusing figures or behaviour. **L** means clean-up.

| Id | Sev | Finding | Where |
|---|---|---|---|
| B-01 | H | **Do not repeat:** one table definition per object. `incentive_targets` was created three times in `001`; the first copy had key `(team_id, month)`, so on a fresh install the app's save failed and a person could not hold both an `x` and an `override` row in one month. The key is `(team_id, month, source)` (owner: use the latest definition). | `001:2733` vs `001:3009`, `001:3346` (at `e4f6bba`); `deploy/incentive/inc_repo.js:35` |
| B-02 | H | **Do not repeat:** the payroll lock snapshot holds every person's pay, and any Rentals `sm` could read it under `sm_sees_all` (REVIEW M1). Follow R-4.1.12: the snapshot only with *Show individual salary details*; totals only through a totals-only read. | `001:1407-1408`, `002_seed.sql:25`, `REVIEW.md:24` |
| B-03 | M | Deals are **hard**-deleted, with no Deleted list or restore (REVIEW S3). | `deploy/index.html:1173`, `deploy/index.html:1810`, `001:851-852` |
| B-04 | L | The Inventory tile says "Black 45+". The engine's Black band starts at 46 days. | `deploy/rent_inventory_app.js:138` vs `deploy/rent_inventory_engine.js:9-10` |
| B-05 | M | The financial year is hard-coded: `FY_START='2026-04'`, the header text "FY 2026-27", and `'2026-04'` in the incentive code. The app stops at 31-Mar-2027 (REVIEW M2). | `deploy/index.html:664`, `deploy/index.html:285`, `deploy/incentive_app.js:212`, `deploy/incentive_app.js:232`, `deploy/incentive_app.js:270`, `REVIEW.md:29` |
| B-06 | L | The deal-logging start `'2026-11'` is repeated as a fallback in six places instead of being read from the one `targets.log_start` row. | `deploy/index.html:673`, `deploy/index.html:796`, `deploy/index.html:1411`, `deploy/index.html:1461`, `deploy/index.html:1733`, `deploy/index.html:1873` |
| B-07 | M | Edit lock is off for Rentals (`lock_edits:false`), so deals and funnel counts of a paid month can still change (REVIEW S1). | `002_seed.sql:26`, `001:242-272`, `REVIEW.md:80` |
| B-08 | M | Payroll (team salary) and Incentives (each person's incentive and formula) are both kept (owner decision). The issue is only that the incentive amount is worked out twice: `monthCalc` + its own true-up for Payroll, and `incBook`/`incTrueUps` for the register, so the two can disagree. Payroll should read the amount from the same engine. | `deploy/index.html:1375-1395`, `deploy/incentive_app.js:211-265` |
| B-09 | M | Help is removed for `sc` and `sm`, but the SC help content is still built and the help text says "They see … How it works". | `deploy/index.html:876`, `deploy/index.html:1202-1219`, `deploy/index.html:518` |
| B-10 | M | The Rentals deal form shows "Assisted by Neha?". This is an ISD field (`assisted`), and the form names a person. | `deploy/index.html:1164`, `deploy/index.html:1572`, `001:117` |
| B-11 | L | People's names are hard-coded in UI text (Neha, Lisa). Roles should be shown instead. | `deploy/index.html:285`, `deploy/index.html:423`, `deploy/index.html:461`, `deploy/index.html:509`, `deploy/index.html:526`, `deploy/index.html:1364` |
| B-12 | M | The Access help text is stale. It says an SE "sees only the Home page" and that admins are "Lisa, Neha". The SE actually has Home, Business, Inventory, Sourcing and Incentives, and the code names one admin. | `deploy/index.html:461` vs `deploy/index.html:872`, `deploy/index.html:903` |
| B-13 | L | Decision numbers and design notes are shown to users ("one target line = pod Target (Dec-107)"). | `deploy/index.html:285` |
| B-14 | L | Dead code: `seMonth`/`renderHomeSE` (replaced by `renderSeHome`), `COLPOST`, `PL_BENCH`, `SCEngine.rentedFor` (exported, never called). | `deploy/index.html:1064-1113`, `deploy/index.html:1184-1185`, `deploy/sc_engine.js:58` |
| B-15 | L | `rentedIn` is an exact copy of `dealsIn`. | `deploy/index.html:794-795` |
| B-16 | L | The variable `reg` in `renderIncentives` is computed with `cond ? false : false` and never used. | `deploy/incentive_app.js:277` |
| B-17 | L | `deals.vacancy_id` has no foreign key, so a link can point at a missing vacancy. | `001:122`, `001:128` |
| B-18 | L | The closer tiles read `r.cAO` and `r.cHP` (active-offer and hot-prospect minimums), but no setting ever writes them. The defaults 2 and 10 always apply, and the same numbers are also hard-coded in `SE_CONFIG`. | `deploy/closer_stand_app.js:29`, `deploy/se_home/pace.js:13` |
| B-19 | M | The team funnel form has no plausibility check (`check:()=>[]`). For example, visited > leads is accepted. The database checks stage ordering only for ISD (REVIEW S8). | `deploy/index.html:1688`, `001:324+`, `REVIEW.md:115` |
| B-20 | M | Inventory activity accepts future dates. Only validity is checked (REVIEW S5). | `deploy/rent_inventory_engine.js:102-103`, `REVIEW.md:100` |
| B-21 | M | Move-in may not be in the past while a deal is Open, so a deal logged late, after the tenant moved in, is refused unless it is marked collected (REVIEW S10). | `deploy/deal_track_engine.js:34`, `REVIEW.md:127` |
| B-22 | M | `manage-login` accepts an owner or admin of **any** team, then writes `user_access` with the service key. The table's own RLS lets only the team's owner write. An admin of another team can therefore grant Rentals access. | `supabase/functions/manage-login/core.mjs:49-50`, `001:548` |
| B-23 | L | MTD pace takes "today" from the browser clock (`new Date().getDate()`), not IST. Near midnight this can differ from the server. | `deploy/index.html:1029`, `deploy/index.html:851` |
| B-24 | L | The config key `fy_start` is seeded but the code uses the constant. | `002_seed.sql:17`, `deploy/index.html:664` |
| B-25 | L | `sc_can_write` is defined twice (Rentals only, then Rentals + ISD). The same applies to `closer_counts`, `incentive_plans` and `incentive_access`, from repeated folds. | `001:838`, `001:1015`, `001:3198`, `001:3535` |
| B-27 | H | **Do not repeat:** `incentive_basis()` checked access with an expression that is null (not false) for a login of another team, so `if not ok` let it through and any signed-in login could read a Rentals SE's fixed. Every access check must treat null as "refuse". | `supabase/021_incentives.sql:230-248`, `tests/db/pay_visibility.test.mjs` |
| B-28 | M | **Do not repeat:** for a Rentals Sales Manager the roster hid every fixed, so Payroll and the Team Salary tile summed ₹0 fixed and SE incentives worked out as ₹0. Hiding a figure must not change a total: totals come from the database (R-4.1.12). | `deploy/index.html:811-820`, `001:1425-1431` |
| B-26 | M | A person with two roster rows in one month (role or pay change) may be double-counted in Rentals pay (REVIEW M4). Status not re-verified. | `REVIEW.md:44`, `deploy/index.html:811` |

**Doc-versus-code conflicts.** The code wins in this SRS; each item is raised in §9.

| Topic | Handoff says | Code does | Sources |
|---|---|---|---|
| SC "Rented" | the team's deals (help text) | own, non-agent deals; pay uses points | `deploy/index.html:518` vs `deploy/index.html:765-769` |
| Depth gate | below 5 → every incentive nil | **Resolved: warning only for Rentals** (owner, 10-Dec-2026) | `deploy/index.html:516`, `Tracker_Requirements_27Nov26_v5.md:52` vs `deploy/incentive/incentive.js:54-61` |
| Offer → Deal benchmark | 75% or 55%, listed as unresolved | **Resolved: 75%** (owner, 10-Dec-2026) | `Tracker_Requirements_27Nov26_v5.md:136` vs `deploy/index.html:665` |
| Sourcing | daily log | month-till-date counts | `Sourcing_Tab_Handoff_27Nov26_v1.md` vs `001:2020-2050` |
| Deal type names | MV / IV / OMV | Direct-Portfolio / Direct-Open Market | `Tracker_Requirements_27Nov26_v5.md:50` vs `deploy/index.html:666` |
| SC Home | "Home opens with Your offers" | hero hidden when a plan exists | `deploy/index.html:518` vs `deploy/index.html:1013` |

---

## 9. Open questions (for the owner)

Q-06 (keep both pay screens) and Q-08 (depth gate) are answered; see *Owner decisions* at the top.

| Id | Question | Why it matters | Source |
|---|---|---|---|
| Q-01 | Is a coordinator's funnel "Rented" the **team's** deals or only their **own** (non-agent) deals? | Help text and code differ; this changes the conversion grid and coaching. | `deploy/index.html:518`, `deploy/index.html:765-769` |
| Q-02 | What exactly qualifies a lead as a **prospect** ("renter verified")? | Needed for training and the funnel definition. | `deploy/index.html:1686` |
| Q-03 | Is Postings → Leads ×8 a real figure or a placeholder? | It drives the postings plan. | `deploy/index.html:665`, `deploy/index.html:1185` |
| Q-04 | Should the **Target** zone be a band (for example 7×–7.5×) rather than exact equality? | Today "Target" appears only when A = G to the rupee. | `deploy/index.html:725`, `deploy/incentive/bridge.js:71` |
| Q-05 | Should the coordinator's x be prorated for part months (today it is) and should that be written in the plan? | Pay for joiners and leavers. | `deploy/incentive/bridge.js:55-58` |
| Q-07 | Should Rentals lock a month's deals and counts once it is paid (`lock_edits` on)? | Paid months can still change (B-07). | `002_seed.sql:26` |
| Q-09 | Does a Sales Manager (as distinct from the ASM) ever exist in Rentals, and with what pay rule (REVIEW S11)? | The `sm` login is used for the ASM. | `REVIEW.md:132` |
| Q-10 | Should settings changes by two owners at once be merged or refused? | Today the last writer wins on the whole version list. | `deploy/index.html:1787` |
| Q-11 | Does storing property and renter names on each deal fit P10 (no client lists)? | The deal table is the one per-record list in Rentals. | `001:107-108`, `CLAUDE.md` |
| Q-12 | Should Help be available to SC and ASM logins? | Today it is removed (B-09). | `deploy/index.html:876` |
| Q-13 | Who may create logins: any owner or admin, or only the owner of the same team? | B-22. | `core.mjs:49` |
| Q-14 | Is the "release to agents from the Red band" gate a hard block on choosing deal type Release, or guidance? | Today `releaseOK` is only shown in the Inventory row, and the deal form does not check it. | `deploy/index.html:356-362`, `deploy/rent_inventory_engine.js:59`, `deploy/rent_inventory_app.js:104` |

---

## 10. Acceptance criteria (Given / When / Then)

The numbers below are the ones the current unit tests prove. A rebuild should keep these as its first tests.

### AC-1 Access and visibility

- **AC-1.1.** **Given** an email that is not on the access list, **when** it signs in, **then** no team data is returned by any table, and the app shows "not on the access list" (`001:41-46`).
- **AC-1.2.** **Given** an SE with `sees_from` = Nov-2026, **when** they open Deals or Home, **then** no month before Nov-2026 is offered, and the database returns no deal dated before 1-Nov-2026 (`001:1412-1416`, `tests/db/rls.test.mjs`).
- **AC-1.3.** **Given** an SE login, **when** it reads deals, **then** it receives only deals where it is the closer (`tests/db/se_own.test.mjs`).
- **AC-1.4.** **Given** an `sm` or `sc` login without "can enter data", **when** it saves a deal, **then** the database refuses it (`001:845-852`).
- **AC-1.5.** **Given** a deactivated login, **when** it signs in, **then** every read returns nothing (`001:3603`, `tests/db/login_active.test.mjs`).
- **AC-1.6.** **Given** any role other than owner or admin, **when** it selects `team.fixed` or `targets.finance_budget` directly or through a snapshot, **then** no value is returned, except the Rentals ASM, who reads each SE's fixed, and everyone's when the owner allows it (R-4.1.12).
- **AC-1.7.** **Given** the Rentals switches at their defaults, **when** the Sales Manager opens Home and Payroll, **then** the Sales Manager sees Pod Pay, the Team Salary total and its % of brokerage, and no person's fixed or total pay. A locked month shows its locked totals. **When** the owner turns on *Show individual salary details*, **then** each person's fixed and total pay appear. **When** both switches are off, **then** Pod Pay and Team Salary are hidden and the database refuses to return the totals (`tests/db/pay_visibility.test.mjs`).

### AC-2 Target, zones and team pay

- **AC-2.1.** **Given** the ASM on ₹35,000 and one SE on ₹25,000, both full-month, with no override, **when** Home opens, **then** Pod Pay = ₹60,000 and the target = ₹4,20,000 "(pod Target 7×)".
- **AC-2.2.** **Given** the owner types an override of ₹5,00,000 for the month, **when** an `sm` opens Home, **then** they see a target of ₹5,00,000 "(override)", and no salary figure appears anywhere.
- **AC-2.3.** **Given** an SE joins on the 15th of a 31-day month with F = ₹31,000, **when** pay is computed, **then** the fixed for the month is ₹17,000 (17/31).
- **AC-2.4.** **Given** A = ₹2,50,000 and Team Salary = ₹1,10,000, **when** Home opens for the owner, **then** "Team Salary % of brokerage" shows 44% in red (over the 40% envelope).

### AC-3 Revenue slab (SE F = ₹25,000; ASM F = ₹35,000)

- **AC-3.1.** **Given** SE own closings of ₹1.25L / ₹1.75L / ₹2.5L / ₹3.5L, **then** the incentive is ₹0 / ₹7,500 / ₹15,000 / ₹30,000 (`tests/incentive/engine.test.js:47-48`).
- **AC-3.2.** **Given** pod totals of ₹1.75L / ₹2.45L / ₹3.5L / ₹4.5L, **then** the ASM incentive is ₹0 / ₹8,500 / ₹19,000 / ₹34,000 (`tests/incentive/engine.test.js:52`).
- **AC-3.3.** **Given** an override th/t/e for one person and month, **then** those levels replace the defaults that month only, and the following month uses the defaults again.

### AC-4 Coordinator count slab and points

- **AC-4.1.** **Given** x = 12 (t 0.7, excl 1.5, r1 ₹500, b ₹5,000, r2 ₹1,000, r3 ₹1,500), **when** points are 8 / 9 / 12 / 16 / 18 / 20, **then** the incentive is ₹0 / ₹500 / ₹7,000 / ₹11,000 / ₹13,000 / ₹16,000 (`tests/incentive/engine.test.js:22`).
- **AC-4.2.** **Given** x = 15 and 6 Direct-Portfolio deals plus 3 Release deals, **then** points = 15, own rented = 6, AGR rented = 3, and the incentive is ₹7,500 (`tests/agent_clients.test.js`).
- **AC-4.3.** **Given** two active coordinators and a deal with no coordinator, **then** it counts in the team total, to neither coordinator, and the board shows "1 unassigned".
- **AC-4.4.** **Given** no x has been typed for the month or any earlier month, **then** the incentive is ₹0 with the reason "no target x is set".
- **AC-4.5.** **Given** a coordinator joins on the 15th of a 31-day month with x = 12, **then** the x used is 6.58 (`tests/incentive/bridge.test.js`).

### AC-5 Depth gate

- **AC-5.1.** **Given** S&T 52 and visited 10, **then** depth = 5.2 and the gate is open (`tests/sc_engine.test.js:87-88`).
- **AC-5.2.** **Given** depth 4.6 and an earned ₹15,000 on a Rentals seat, **then** ₹15,000 is paid with the warning shown. **When** the owner tries to set a Rentals plan to hold, **then** the database refuses it (`tests/db/pay_visibility.test.mjs`).
- **AC-5.3.** **Given** visited = 0, **then** depth shows as empty and the gate is open.

### AC-6 Funnel plan

- **AC-6.1.** **Given** a target of ₹5,25,000 and default benchmarks, **then** the plan is 27 deals, 36 offers, 180 S&T, 36 visited, 90 prospects, 225 leads and 29 postings (`tests/sc_engine.test.js:8`).
- **AC-6.2.** **Given** two coordinators at 50/50, **then** each plan is 14 / 18 / 90 / 18 / 45 / 113 / 15.
- **AC-6.3.** **Given** coordinator shares of 60 and 30, **when** the owner saves, **then** the save is refused because the shares must total 100.
- **AC-6.4.** **Given** the owner types Visited → Offered 90% with depth 5, **then** the stored bSO = 0.18 and the grid reads 90% (`tests/bench_engine.test.js:83-85`).

### AC-7 Pace

- **AC-7.1.** **Given** December 2026 (Tuesdays off, 26 working days), today 10-Dec and a target of ₹5,25,000, **then** pace to date = ₹1,61,538.
- **AC-7.2.** **Given** an SE visits target of 15, **when** the working-day fraction gives an expected 14 and 20 are done, **then** the tile shows +6 (green). 7 offers against 14 expected shows −7 (red) (`tests/se_home/pace.test.js:5-7`).
- **AC-7.3.** **Given** a target to date of ₹2.02L and ₹1.8L booked, **then** the Money block shows 89% of pace, −₹22k, ≈ 2 deals (`tests/se_home/pace.test.js:24-26`).

### AC-8 Deals

- **AC-8.1.** **Given** the type is changed to Service, **then** share = 0 and gross = 0. Intake or Release gives 50%; Direct gives 100%.
- **AC-8.2.** **Given** a new deal with no move-in date, **when** it is saved, **then** it is refused: "The Move-In date is required".
- **AC-8.3.** **Given** an Open deal with move-in in 2 days and paperwork not done, **then** the row is *delayed* and counted in the Delayed tile.
- **AC-8.4.** **Given** a collected date is entered on an Open deal, **then** the status becomes Brk Collected. Clearing the date returns it to Open (`001:1319-1330`).
- **AC-8.5.** **Given** a deal from October that is still Open, **when** December is viewed, **then** it is listed under "from earlier months" and included in the Open tile.
- **AC-8.6.** **Given** a deal is deleted, **then** it moves to a Deleted list and can be restored for 30 days (required behaviour; today fails, B-03).

### AC-9 Inventory

- **AC-9.1.** **Given** an MV vacancy with renter notice 17-Oct-2026, **then** presentable is due 19-Nov-2026 and escalation 04-Dec-2026 (`tests/rent_inventory_engine.test.js:32`).
- **AC-9.2.** **Given** an IV vacancy available from 01-Oct-2026, **then** presentable is due 03-Nov-2026 and escalation 18-Nov-2026 (`tests/rent_inventory_engine.test.js:35`).
- **AC-9.3.** **Given** a Black-band vacancy, **when** the last landlord call was 47 h ago, **then** contact is not overdue. **When** it was 49 h ago, **then** it is overdue.
- **AC-9.4.** **Given** a vacancy with no posting in 8 days, **then** it is counted in "Posting stale".
- **AC-9.5.** **Given** an SE, **when** Inventory opens, **then** the My tab is selected. The SE can add log entries but cannot edit or delete a vacancy.
- **AC-9.6.** **Given** a vacancy is deleted, **then** its IV number can be used again, and admin or owner can restore it from the Deleted list.
- **AC-9.7.** **Given** the Emp is changed from A to B, **then** the log shows "Emp: A -> B".

### AC-10 Postings ledger

- **AC-10.1.** **Given** an opening of 60 and 15 used, **then** the closing is 45. **Given** next month 20 are added and 18 used, **then** the closing is 47 (`tests/sc_engine.test.js:102`).
- **AC-10.2.** **Given** a typed opening on a later month, **then** it is ignored and the previous closing carries forward.

### AC-11 Incentive register

- **AC-11.1.** **Given** November has ended, **when** the register is built on 1-Dec, **then** November's rows are Booked.
- **AC-11.2.** **Given** every deal counted for a row is collected, **then** the row is Payable.
- **AC-11.3.** **Given** a Paid row of ₹7,500 recomputes to ₹7,000, **then** a Recovery row of −₹500 is added and the Paid row is unchanged.
- **AC-11.4.** **Given** rows of two people are selected, **when** Mark Paid is pressed, **then** it is refused with "Choose the rows of one person at a time."
- **AC-11.5.** **Given** the mode is UPI and the reference is empty, **then** it is refused with "Enter the reference or UTR."
- **AC-11.6.** **Given** a date of leaving is set, **then** that person's Booked and Payable rows become Lapsed.

### AC-12 Sourcing

- **AC-12.1.** **Given** an Agent row and a Direct row, **then** each card equals the sum of the tables, and the visit rate = Σ visited ÷ Σ sourced (not an average of the row rates).
- **AC-12.2.** **Given** an SE, **when** they try to edit last month, **then** only the running month is editable. A Sales Manager may edit any month up to now.

### AC-13 Audit

- **AC-13.1.** **Given** any change to a deal, vacancy, funnel count, roster row or setting, **then** the Log tab shows who, when, and each field's old and new value.

---

## Appendix A. Target architecture (recommendation only)

The current app works but holds the Rentals engine and all screens in one 2,000-line inline script (`deploy/index.html:662+`), with pay worked out twice. A rebuild should keep the parts that are already clean (the pure UMD modules and the RLS tests) and separate the rest.

### A.1 Layers

```
ui/            screens only: render a view-model, raise intents. No formulas.
  home/ business/ deals/ inventory/ sourcing/ incentives/ plan/ log/ users/
app/           one use-case per action (saveDeal, logActivity, lockMonth, markPaid); permission check via can()
domain/        pure functions, no DOM / DB / clock (today's sc_engine, rent_inventory_engine, deal_track_engine,
               incentive/*, se_home/pace, bench_engine, sourcing_engine): one module per §4 subsection
data/          repositories per table (deals, vacancies, funnel, …) over Supabase; realtime subscriptions; write queue
db/migrations/ one file per change, applied in order; NO folded copies (avoids B-01, B-25)
config/        per-team settings schema + versions; FY and logging start read from data, never constants
```

### A.2 Principles

1. **One clock.** A single `today()` in IST is injected into every domain function (fixes B-23).
2. **One incentive calculation.** Keep both screens (Payroll = team salary, Incentives = each person's incentive and formula), but both read the amount from the incentive engine (fixes B-08).
3. **Everything configurable is versioned data.** This covers rates, multiples, benchmarks, gaps, the FY and the logging start. No dated literals in code (fixes B-05, B-06, B-24).
4. **The permission table is data too.** One `CAN` matrix is used by the UI, and the same matrix is mirrored by RLS helper functions. RLS tests are generated for each row of §2.4.
5. **Soft delete everywhere.** A shared `deleted_at/deleted_by` pattern, one restore RPC and one Deleted list (fixes B-03).
6. **Shared pieces reused.** Use `openModal`, `confirmDelete`, `paceNote`, the formatters and the Log tab, as the project's consistency rule requires (`CLAUDE.md`, `ARCHITECTURE.md` §10). The Service and Landlord Balance modules already follow the ui/domain/data split and are the pattern to copy.
7. **Labels, not names.** Role titles in all UI text (fixes B-10, B-11, B-12).

### A.3 Tests

| Layer | Test |
|---|---|
| domain | unit tests with the worked numbers in §4 and §10 |
| db | PGlite/Postgres tests that sign in as each role and assert every cell of §2.4, including the negative cases |
| ui | a browser smoke test per screen (load, tiles render, empty state, one save) |

### A.4 Migration path

Rebuild screen by screen behind the same database:
1. Domain modules first (most already exist).
2. Then Inventory and Deals.
3. Then Home and Business.
4. Pay last, following the owner decisions on salaries (R-4.1.12) and both pay screens.

