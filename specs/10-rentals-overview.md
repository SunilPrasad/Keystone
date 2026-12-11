# 10 Rentals overview

Status of this file: **agreed** (owner, 11-Dec-2026).

The Rentals module is the first module of Keystone. This file gives the words the other Rentals specs use, the roles and pay seats, the tabs each role gets, and the rules that apply to every Rentals screen. The detailed rules live in specs 11 to 17; each item here names where.

Source: `docs/source/Rentals_Requirements_10Dec26_v2.md` (called "the SRS" below), with the owner's decisions D-001 to D-038.

---

## Scope

### RNT-OV-001 What Rentals is for
Status: agreed · Source: SRS §1.1–1.3

A Rentals team rents out residential properties for landlords. Each month the module answers four questions:

1. **Are we on target?** Brokerage earned against one monthly target line, with zone, pace and the financial-year run-rate (Home; spec 11).
2. **Is the funnel healthy?** Postings → leads → prospects → visited renters → S&T showings → offers → deals, against benchmarks (Business; spec 12).
3. **Is vacant stock moving?** Every vacancy on a clock from notice to escalation, with landlord-contact discipline (Inventory; spec 14).
4. **What does each person earn?** Fixed pay plus incentive for each pay seat, booked, made payable and marked paid (Incentives, Payable, Payroll; spec 16).

**In scope:** the Rentals tabs listed in RNT-OV-006 and their rules, on top of the platform (sign-in, members, settings, audit, delete and restore, month lock).

**Out of scope:** ISD (resale), P2 (PropSafe sign-ups) and Service (property management) teams of the old app; any Zoho connection (the IV number and Zoho ID are typed by hand).

**Acceptance**
- Given the first release, then a company can have Rentals teams only (the team type `rentals`), and no screen or table for ISD, P2 or Service exists.

---

## Words

### RNT-OV-002 Glossary
Status: agreed · Source: SRS §1.4 · Decisions: D-029, D-031–D-034

Every Rentals screen, help text and spec uses these words with these meanings.

| Term | Meaning |
|---|---|
| **Brokerage: gross, share, net** | Gross = the brokerage on the deal. Share = the part the company keeps. **Net = gross × share**: the money that counts toward the target |
| **Booked / Collected** | A deal is booked in the month of its deal-done date. It is collected when the brokerage is received |
| **Deal types** | **Direct-Portfolio**: a property the company manages, 100% share. **Direct-Open Market** (old code OMV): an open-market property, 100% share. **Intake**: another broker brought the renter, about 50%. **Release**: an outside agent rents our vacancy, about 50%; allowed at any vacancy age (D-033). **Service**: no brokerage (₹0), still a rented deal. The list and shares are settings (CFG-007) |
| **Vacancy** | A property that is vacant or under notice and that the team must rent out: one Inventory row |
| **MV / IV** | The two sources of a vacancy. **MV (Mop Vacancy)**: a property the company already manages; its clock starts at move-out. **IV (Invoiced Vacancy)**: a new sign-up, just invoiced; its clock starts at the available-from date |
| **Ticket number** | The Zoho Desk ticket of a vacancy or deal (IV / MV / OMV number), typed by hand and used to match with Zoho (D-031) |
| **Days vacant, band** | Days from vacant-from to rented (or today). Bands Green, Yellow, Red, Black; limits are settings (CFG-008) |
| **Posting** | An advertisement of a vacancy on a portal. Also a funnel count and a purchased quota (postings ledger) |
| **Lead** | An enquiry from a renter, counted per month |
| **Prospect** | A renter whose **requirement, budget and move-in date are verified**. It does not depend on our inventory: a prospect may have no matching property (D-034) |
| **Visited renter** | A renter who visited at least one property in the month |
| **S&T (Show & Tell)** | A property shown to a visited renter |
| **Depth** | S&T showings ÷ visited renters. Rentals uses it as a warning, never to stop pay (D-020) |
| **Offer** | A written offer from a renter on a property |
| **Funnel / Business** | The monthly counts above, for the team and for each coordinator. The tab is called **Business** |
| **Benchmarks** | Expected conversion between funnel stages, set by month (CFG-006). Postings → Leads ×8 is a starting guess (D-035) |
| **AGR** | Renters brought by outside agents; counted apart from the team's funnel and never in depth |
| **Points** | A coordinator's credit per rented deal, weighted by deal type (CFG-005) |
| **Pod / Pod Pay** | The pod is the Managers plus the Sales Executives. **Pod Pay** = the sum of their fixed pay for the month (prorated for joiners and leavers). It sets the target |
| **Target line** | One monthly target everyone sees: an admin's override if set, otherwise Target multiple × Pod Pay (D-025) |
| **Zones** | **Poor, Needs improvement, Good, Excellent** (four). Reaching the target is a **milestone** that adds the Target Bonus; it is not a zone (D-032) |
| **Team Salary / envelope** | Team Salary = fixed + incentive of everyone on the roster. The envelope is its ceiling as a share of brokerage (CFG-004). Never called "team pay" |
| **Working day** | Any day except the company's weekly off (LHS: Tuesday; CFG-003) |
| **Pace** | What should be done by today: target × working days so far ÷ working days in the month |
| **Booked → Payable → Paid** | The incentive register statuses; side statuses Lapsed and Recovery (spec 16) |

**Acceptance**
- Given any Rentals screen, then it never shows a "Target" zone; it shows one of the four zones, and a separate "Target reached" mark when the target is met.
- Given the help text for the funnel, then "prospect" is explained as a renter whose requirement, budget and move-in date are verified.

---

## People

### RNT-OV-003 Roles in a Rentals team
Status: agreed · Source: SRS §2.1 · Decisions: D-007, D-023, D-029

A member's **role** decides what they may see and do (PLT-003). In a Rentals team:

| Role | LHS name on screen | Typical person |
|---|---|---|
| Admin | Admin | business owner, operations head, accounts |
| Manager | Sales Manager | the **ASM or a Sales Manager**: leads the pod and closes deals. "ASM" and "Sales Manager" are only designations and change nothing in the app (D-029) |
| Coordinator | Sales Coordinator | keeps the funnel counts, inventory and deals up to date |
| Executive | Sales Executive | closes deals; sees their own numbers |

- A person may hold several roles; their rights are the sum (D-007).
- The old app's owner role does not exist; admins do what it did (D-023).

**Acceptance**
- Given an ASM and a Sales Manager in the same team, both with role Manager, then both get exactly the same tabs, data and abilities.

### RNT-OV-004 Pay seats and the roster
Status: agreed · Source: SRS §2.1, §5.3 · Decisions: D-022, D-029, D-030, D-036

The **roster** says who works on the team and how they are paid. It is separate from roles: a role decides access, a **pay seat** decides pay.

- **Pay seats:** **Manager** (revenue plan on the pod's brokerage), **Sales Executive** (revenue plan on own closings), **Coordinator** (count plan on points), **None** (fixed pay only). The plans are spec 16 and CFG-005.
- **One roster row per person per stint** on the team, with:
  - name and designation (a free label, for example "ASM" or "Sales Manager"),
  - pay seat,
  - joining date and, when they leave, leaving date,
  - fixed pay, which can change **from the 1st of a month** (each change is kept with its month, so past months keep their pay),
  - in Pod Pay (yes/no),
  - can close deals (yes/no),
  - the member (login) it belongs to, when the person signs in.
- **Changes only from the 1st (D-030).** A pay change and a pay-seat change take effect on the 1st of a month; the app and the database refuse any other date. A person joins or leaves on any day; their fixed pay for that month is prorated by days.
- Because of the rule above, a person is never two rows in the same month, so they appear once in Payroll (fixes old bug B-26).
- **Can close.** A roster row marked "can close" may be picked as a deal's closer without being in Pod Pay, for example a coordinator who also closes. Their deals count toward the pod's brokerage; they earn no revenue incentive from them, and a coordinator still earns points (D-022).
- **Several managers.** When a team has more than one Manager seat in a month, how the pod incentive is shared is a setting (D-036).
- Only admins change the roster and fixed pay. A roster row with deals cannot be deleted; it is closed with a leaving date.

**Acceptance**
- Given an admin sets an SE's new fixed pay from 16-Jan-2027, then it is refused: "Pay changes start on the 1st of a month."
- Given an admin sets it from 1-Feb-2027, then January uses the old pay and February the new one, and the SE appears once in each month's Payroll.
- Given an SE joins on 15-Jan-2027 (31-day month), then their January fixed pay is fixed × 17/31.
- Given a coordinator marked "can close" closes a deal, then its net counts toward the pod, and the coordinator's revenue incentive does not change.
- Given a roster row with deals, when an admin deletes it, then it is refused, and setting a leaving date is offered instead.

---

## Screens

### RNT-OV-005 One month at a time
Status: agreed · Source: SRS §3 intro, §2.4 visibility window · Decisions: PLT-006

- Every Rentals screen shows one month, chosen from the person's visible months (PLT-006). The default is the running month in the company's time zone.
- Money is shown in rupees with Indian grouping (₹5,25,000) or the short form (₹5.25L, ₹25k), through one shared formatter.
- The financial year follows the company setting (LHS: April to March).
- A screen with no rows shows a one-line note, never an empty area.
- When someone else saves a change, open screens refresh by themselves within a few seconds.

**Acceptance**
- Given a member with sees-from Nov-2026, then the month picker offers no month before Nov-2026.
- Given a coordinator saves a deal, then a manager with Deals open sees it without reloading.

### RNT-OV-006 Tabs for each role
Status: agreed · Source: SRS §2.2 · Decisions: D-018, D-023

| Tab | Admin | Manager | Coordinator | Executive | Spec |
|---|---|---|---|---|---|
| Home | team | team | coordinator view, then team | own Home | 17 |
| Business (funnel) | ✔ | ✔ | ✔ | own | 12 |
| Deals | ✔ | ✔ | ✔ | — | 13 |
| Inventory | ✔ | ✔ | ✔ | ✔ (opens on My) | 14 |
| Sourcing | ✔ | ✔ | ✔ | ✔ | 15 |
| Incentives | ✔ | ✔ | ✔ | own | 16 |
| Payable | ✔ | — | — | — | 16 |
| Payroll | ✔ | ✔ | — | — | 16 |
| Plan | ✔ | ✔ (read) | — | — | 11, 12 |
| Log | ✔ | — | — | — | PLT-013 |
| Users | ✔ | — | — | — | PLT-011 |
| Help | ✔ | — | — | — | 17 |

- A person with several roles gets the tabs of all of them (D-007).
- Help stays removed for managers and coordinators; the Incentives tab explains their pay (D-018).
- A hidden tab is only convenience: every rule behind it is enforced in the database.

**Acceptance**
- Given an executive, then the tabs are exactly Home, Business, Inventory, Sourcing and Incentives.
- Given an executive who calls the deals table directly, then they receive only deals where they are the closer.

### RNT-OV-007 What each role may do
Status: agreed · Source: SRS §2.3, §2.4 · Decisions: D-019, D-023, CFG-004

A summary; the detailed rule is in the spec named.

| Ability | Who | Spec |
|---|---|---|
| Enter data (deals, counts, inventory) | admin; manager and coordinator when "can enter data" is on | 12–14 |
| Executive's own entries | own sourcing counts, own closer counts and adding inventory activity (landlord contact) only; never team data | 14, 15 |
| See deals | admin: all. Manager and coordinator: all while "Manager sees all deals" is on (default), otherwise their own. Executive: only deals they closed | 13 |
| Edit past sourcing months | manager and admin; others only the running month | 15 |
| See Pod Pay and Team Salary totals | admin; manager while "Show team total salary" is on (default) | 11, 16 |
| See each person's fixed and total pay | admin; manager only while "Show individual salary details" is on (default off). A manager always sees each SE's levels, and so their fixed (D-019) | 16 |
| Settings, targets, roster, fixed pay, month lock and unlock, undo Paid | admin | 03, 11, 16 |
| View as another role (preview) | admin | PLT-007 |

**Acceptance**
- Given a manager with both salary switches at their defaults, then they see Pod Pay and the Team Salary total, and no person's fixed or total pay, on screen and from the database.
- Given a coordinator without "can enter data", when they save a deal, then the database refuses it.

### RNT-OV-008 Names on deals and vacancies
Status: agreed · Source: SRS §9 Q-11 · Decisions: D-031

Rentals keeps renter, landlord and property names and the ticket numbers, so deals can be matched with Zoho (D-031). Because these are personal details:

- Names are shown only to people who may see that deal or vacancy (RNT-OV-007, spec 13 and 14).
- No export, download or print list includes renter or landlord names; they show ticket numbers instead.
- The audit log records that a name changed, not the old and new names.
- No other personal detail is stored: no phone numbers, emails, addresses of people, notes about people or follow-up dates.

**Acceptance**
- Given an export of the month's deals, then it has ticket numbers and amounts, and no renter or landlord name.
- Given someone edits a renter's name, then the audit log shows "renter name changed" with who and when, and neither name.

---

## Questions

None open. Q-09 (Sales Manager) and Q-11 (names) are answered: D-029, D-036, D-031.
