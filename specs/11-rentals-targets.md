# 11 Rentals targets

Status of this file: **agreed** (owner, 11-Dec-2026).

How a Rentals team's monthly brokerage, Pod Pay, target line, zones and pace are worked out, and the financial-year view built on them. The tiles and charts that show these numbers are spec 17 (Home); the incentive slabs that use the same levels are spec 16.

Source: `docs/source/Rentals_Requirements_10Dec26_v2.md` ("the SRS") §3.2, §3.11, §4.1, §4.7, §4.13, AC-2 and AC-7, with decisions D-013, D-019, D-025, D-029, D-030 and D-032. Settings: CFG-003, CFG-004, CFG-005.

---

### RNT-TGT-001 The month's brokerage (A)
Status: agreed · Source: SRS §3.2, §4.13 · Settings: CFG-003

- **A** for a month = the sum of **net** brokerage (gross × share) of the team's deals **booked** in that month (deal-done date in the month). Deleted deals never count.
- **Before deal logging started** (the team's "deal logging starts" month, CFG-003), deals were not entered one by one. For those months an admin types the month's brokerage and rented count once, in Plan › History, and A is that typed amount.
- History can be typed only for months before the logging start, and deals can be entered only from the logging start onward. Each team has exactly one logging start.
- A is the same number on every screen and for every role: it comes from one function.

**Acceptance**
- Given deals of net ₹40,000 and ₹25,000 booked in December and a deleted deal of ₹30,000, then December's A = ₹65,000.
- Given the logging start is Nov-2026 and October's history says ₹3,10,000, then October's A = ₹3,10,000.
- Given the logging start is Nov-2026, when someone enters a deal dated 20-Oct-2026, then it is refused: "Deals before Nov-2026 are entered as monthly history."

### RNT-TGT-002 Fixed pay for part of a month
Status: agreed · Source: SRS R-4.1.2, AC-2.3 · Decisions: D-030

- share = days on the roster that month ÷ days in the month. The joining day and the leaving day both count.
- Fixed for the month = round(fixed pay in force that month × share), to the rupee.
- The fixed pay in force is the one set "from" that month or the latest earlier month (RNT-OV-004); pay changes only start on the 1st, so one month never mixes two pay figures.

**Acceptance**
- Given an SE joins on 15-Jan-2027 (31 days) with fixed ₹31,000, then January's fixed = ₹17,000.
- Given someone leaves on 10-Feb-2027 (28 days) with fixed ₹28,000, then February's fixed = ₹10,000.

### RNT-TGT-003 Pod Pay
Status: agreed · Source: SRS R-4.1.3, glossary · Decisions: D-029

- **Pod Pay** for a month = the sum of the month's fixed (RNT-TGT-002) of every roster row marked **in Pod Pay**.
- Only Manager and Sales Executive seats can be in Pod Pay; it is on for them by default. A Coordinator's or a "None" seat's pay is never in Pod Pay.
- Every Manager counts, so a team with both an ASM and a Sales Manager has both salaries in Pod Pay (D-029).

**Acceptance**
- Given the ASM on ₹35,000 and one SE on ₹25,000, both for the full month, and a coordinator on ₹27,000, then Pod Pay = ₹60,000.

### RNT-TGT-004 The target line
Status: agreed · Source: SRS R-4.1.4, §3.11, AC-2.1, AC-2.2 · Decisions: D-019, D-025 · Old bug: B-28

- The month's **target** = the admin's **override** for that month, if one is set; otherwise **Target multiple × Pod Pay** (the Target multiple of the Manager pay plan, LHS 7×; D-025).
- Screens say which applies: "(override)" or "(pod Target 7×)".
- **Everyone in the team sees the same target line**, including people who may not see Pod Pay or any salary. The target is worked out in the database from the roster, so it is always current; it is never a copy saved by an admin's browser (the old app's saved copy could go stale).
- An admin may also set a **finance budget** per month. Only admins see it.
- Only admins set overrides and budgets; a locked month's override cannot change (PLT-015).

**Acceptance**
- Given Pod Pay ₹60,000 and no override, then the target is ₹4,20,000 "(pod Target 7×)".
- Given an admin sets an override of ₹5,00,000, when a manager with both salary switches off opens Home, then the target shows ₹5,00,000 "(override)", and the database returns no Pod Pay or salary figure to them.
- Given an admin adds an SE to the roster, then the target of the months they are on the roster changes at once for everyone, with nobody having to reopen Plan.

### RNT-TGT-005 Levels and zones
Status: agreed · Source: SRS R-4.1.5 · Decisions: D-025, D-032 · Settings: CFG-005

- For the team, F = Pod Pay, and the levels are **Threshold T = Threshold multiple × F**, **Target G = Target multiple × F**, **Excellent E = Excellent multiple × F** (LHS 5×, 7×, 10×; the Manager pay plan's multiples).
- **Four zones** (D-032):

| Zone | When |
|---|---|
| Poor | A < T |
| Needs improvement | T ≤ A < G |
| Good | G ≤ A < E |
| Excellent | A ≥ E |

- **Target reached** is a milestone, not a zone: it is shown when A ≥ G, and it is the point where the Target Bonus is added to the incentive (spec 16).
- When an admin overrides the target, the zones still use the multiples of Pod Pay; the override changes the target line, not the levels.

**Acceptance**
- Given Pod Pay ₹60,000 (T ₹3.0L, G ₹4.2L, E ₹6.0L): A ₹2.9L → Poor; ₹3.0L → Needs improvement; ₹4.2L → Good and "Target reached"; ₹6.0L → Excellent.
- Given any month, then no screen shows a zone called "Target".

### RNT-TGT-006 Pace
Status: agreed · Source: SRS §4.7, AC-7 · Settings: CFG-003 · Old bug: B-23

- A **working day** is any day except the team's weekly off days (LHS: Tuesday).
- **Pace to date** (running month) = target × working days from the 1st to today ÷ working days in the month. "Today" is the date in the company's time zone, never the device's clock.
- For the running month the screen shows A − pace; for a past month, A − target.
- For a count target (visits, offers and so on): **expected by today** = round(monthly target × working days so far ÷ working days in the month), and the screen shows done − expected.
- One shared sentence explains every pace figure, the same everywhere.
- These are pure rules in the rules package, tested without a database.

**Acceptance**
- Given December 2026, Tuesdays off, today 10-Dec and a target of ₹5,25,000, then working days = 26, elapsed = 8, and pace to date = ₹1,61,538.
- Given 20 visits done against 14 expected, then it shows +6; 7 offers against 14 expected shows −7.
- Given it is 11:30 pm on 9-Dec in India and the device's clock is set to another country where it is already 10-Dec, then pace still uses 9-Dec.

### RNT-TGT-007 What is still needed, and the financial year
Status: agreed · Source: SRS §3.2 tiles · Settings: CFG-002, CFG-004

For the chosen month and the financial year (company setting; LHS April–March):

| Figure | Rule |
|---|---|
| Still needed this month | max(0, target − A), with ≈ ceil(still needed ÷ planning net per deal) deals (LHS ₹20,000) and the working days left |
| Year to date vs target | Σ A − Σ target over the **closed** months of the year so far |
| Required run-rate | (year target − year-to-date A) ÷ months remaining; year target = Σ of the year's monthly targets |
| Current run-rate | the average A of the last 3 closed months with brokerage |
| Year landing | year-to-date A + current run-rate × months remaining, against the year target (admins also against the year's finance budget) |

- Required run-rate is flagged red when it is above the current run-rate.
- A closed month is any month before the running month.

**Acceptance**
- Given a target of ₹4,20,000 and A ₹3,00,000 with planning net ₹20,000, then still needed = ₹1,20,000, ≈ 6 deals.
- Given 8 closed months with Σ A ₹30L and Σ target ₹32L, then year to date shows −₹2L.

### RNT-TGT-008 Team Salary and the envelope
Status: agreed · Source: SRS R-4.1.11, R-4.1.12, AC-2.4 · Decisions: D-019, D-044 · Settings: CFG-004 · Old bug: B-28

- **Team Salary** for a month = Σ (month's fixed + incentive) over **every** roster row, including coordinators and "None" seats. The incentive is the month's incentive from spec 16.
- **Team Salary %** = Team Salary ÷ A. It is red above the envelope (LHS 40%). When A is 0, the percentage shows "—".
- Who sees it: admins; a manager only while "Show team total salary" is on, and then only the totals, never one person's figure (RNT-OV-007). **Team Salary % (team cost) is for admins only** (D-044): a manager never sees it.
- The totals come from the database for every role. Hiding a person's figure from someone never changes a total they see.

**Acceptance**
- Given A = ₹2,50,000 and Team Salary = ₹1,10,000, then Team Salary % shows 44%, in red.
- Given a manager with "Show team total salary" on and "Show individual salary details" off, then they see the same Team Salary total as an admin, and no person's fixed or incentive.
- Given both switches off, then the manager sees no Pod Pay, Team Salary or envelope figure, and the database refuses to return them.
- Given a manager with "Show team total salary" on, then they see the Team Salary total but no Team Salary % (D-044).

---

## Questions

None open.

One point for the owner to confirm in review: with the Target zone gone (D-032), brokerage exactly at the target (A = G) is **Good**, with "Target reached" (RNT-TGT-005).
