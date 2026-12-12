# 12 Rentals funnel

Status of this file: **agreed** (owner, 11-Dec-2026).

The renter funnel: the monthly counts, who enters them, how a deal is credited to a coordinator, the plan worked back from the target, conversion against benchmarks, depth, the postings balance, and the Business tab that shows them. Pay that uses these counts (points, slabs) is spec 16; the Sales Executive's Home is spec 17.

Source: `docs/source/Rentals_Requirements_10Dec26_v2.md` ("the SRS") §3.3–3.5, §4.2, §4.3, §4.5 (R-4.5.1, R-4.5.2, R-4.5.5), §4.8, AC-5, AC-6, AC-10, with decisions D-016, D-020, D-021, D-034, D-035. Settings: CFG-005, CFG-006, CFG-009.

---

### RNT-FUN-001 Funnel stages and who enters them
Status: agreed · Source: SRS R-4.2.1, §3.5, R-4.5.5 · Decisions: D-034 · Old bug: B-19

The stages, in order: **Postings → Leads → Prospects → Visits scheduled → Visited renters → S&T showings → Offers → Rented.**

| Count | Entered by | Level |
|---|---|---|
| Postings, Leads, Prospects, Visits scheduled | a manager or coordinator with "can enter data", or an admin | team, per month |
| Visited renters, S&T showings, Offers | each coordinator, their own; an admin may correct them | per coordinator, per month |
| AGR visited, AGR S&T, AGR offers (agent clients) | each coordinator, beside their own counts | per coordinator, per month |
| Rented | never typed: counted from the month's deals (RNT-FUN-002) | team and per coordinator |

- The team's visited, S&T and offers are the **sum of the coordinators'** counts.
- Months before deal logging started use the typed history's rented count (RNT-TGT-001).
- Every count is a whole number, 0 or more.
- **Plausibility check:** when a saved month has fewer leads than prospects, fewer prospects than visited renters, or fewer visited renters than offers, the screen shows "Check these numbers" next to them. The save still goes through, because renters can carry over from the month before.
- An admin may mark a month's team counts **verified**; only admins can set or clear it.
- A locked month's counts cannot change (PLT-015).

**Acceptance**
- Given two coordinators with visited 20 and 16, then the team's visited is 36.
- Given a coordinator without "can enter data", when they save their own counts, then the database refuses it.
- Given someone types −3 or 2.5 for leads, then it is refused.
- Given leads 30 and prospects 45, then the month is saved and "Check these numbers" is shown next to leads and prospects.
- Given a coordinator, when they try to mark the month verified, then the database refuses it.

### RNT-FUN-002 Which coordinator a deal counts to
Status: agreed · Source: SRS R-4.5.1, R-4.5.2 · Decisions: D-016 · Settings: CFG-005

- With **one** active coordinator in the month, every deal of the month counts to them.
- With **two or more**, a deal counts to the coordinator named on the deal. The coordinator box on the deal form appears only then.
- A deal that names no coordinator in such a month is **unassigned**: it counts to the team and to no coordinator, and the Business tab and Home flag it.
- For each coordinator:
  - **Rented (own)** = their deals whose type is not an agent type. This is their funnel "Rented" (D-016).
  - **AGR rented** = their deals whose type is an agent type (LHS: Release).
  - **Points** = the sum of each of their deals' weight by type; the pay measure (spec 16).

**Acceptance**
- Given one active coordinator and 9 deals in the month, then all 9 count to them.
- Given two coordinators and a deal with no coordinator named, then it counts to the team, to neither coordinator, and is flagged "unassigned".
- Given a coordinator's month has 6 Direct deals and 3 Release deals, then Rented (own) = 6, AGR rented = 3, and points = 15.

### RNT-FUN-003 Conversion against benchmarks
Status: agreed · Source: SRS §3.5, R-4.2.5 · Decisions: D-035 · Settings: CFG-006

- For each step, actual conversion = next stage ÷ previous stage, shown against its benchmark for that month.
- Colour: **green** at or above the benchmark, **amber** at 80% of it or more, **red** below that.
- The **weakest step** is the one with the lowest actual ÷ benchmark; it is named on the Business tab and the coordinator cards.
- A step whose previous stage is 0 shows "—" and is never the weakest.
- Agent-client (AGR) counts are shown on their own cards and never enter the team's conversion.

**Acceptance**
- Given leads 200 and prospects 76 with Lead → Prospect 40%, then the step shows 38%, amber (95% of the benchmark).
- Given leads 200 and prospects 60, then it shows 30%, red (75% of the benchmark).

### RNT-FUN-004 The month plan, worked back from the target
Status: agreed · Source: SRS R-4.2.2, AC-6.1 · Settings: CFG-004, CFG-006

From the month's target line (RNT-TGT-004), every step rounded **up**:

```
deals    = ceil(target ÷ planning net per deal)
offers   = ceil(deals ÷ Offer→Deal)
S&T      = ceil(offers ÷ S&T→Offer)
visited  = ceil(S&T ÷ depth gate)
prospects= ceil(visited ÷ Prospect→Visited)
leads    = ceil(prospects ÷ Lead→Prospect)
postings = ceil(leads ÷ Postings→Leads)
```

- Visits scheduled are counted but not planned.
- This is a pure rule in the rules package, tested without a database.

**Acceptance**
- Given a target of ₹5,25,000 and the LHS defaults, then the plan is 27 deals, 36 offers, 180 S&T, 36 visited, 90 prospects, 225 leads, 29 postings.

### RNT-FUN-005 Splitting the plan between coordinators
Status: agreed · Source: SRS R-4.2.3, AC-6.2, AC-6.3

- An admin sets each coordinator's **share** of the plan, from a month on; the share in force is the latest set on or before the month.
- Shares are percentages that must add up to 100 (± 0.5 for rounding); otherwise the save is refused.
- With no shares set, the plan is split **equally** between the month's active coordinators.
- Each coordinator's plan = the team plan step × their share, rounded up.

**Acceptance**
- Given two coordinators at 50/50 and a ₹5,25,000 target, then each plan is 14 deals, 18 offers, 90 S&T, 18 visited, 45 prospects, 113 leads, 15 postings.
- Given shares of 60 and 30, then the save is refused: "Shares must add up to 100%."

### RNT-FUN-006 What it takes
Status: agreed · Source: SRS R-4.2.6

- For each stage: **need** = max(0, plan − done), and **per day** = need ÷ working days left in the month, to one decimal.
- Shown for the team and for each coordinator, for the running month only.

**Acceptance**
- Given an offers plan of 36, 20 done and 8 working days left, then need = 16 and per day = 2.0.

### RNT-FUN-007 Depth
Status: agreed · Source: SRS §4.3, AC-5 · Decisions: D-020 · Settings: CFG-005, CFG-006

- **Depth** = S&T showings ÷ visited renters, for the team and for each coordinator, from own counts only (never AGR).
- When visited is 0, depth shows "—" and the gate counts as open.
- Rentals is **warning only**: below the gate (LHS 5) the screen shows "depth below 5 — warning only, incentive paid"; at or above it, "depth gate open". The incentive is never held (D-020), and the database refuses a Rentals pay plan set to hold.
- The Business tab charts depth by month with the operating band (LHS 4–6).

**Acceptance**
- Given S&T 52 and visited 10, then depth = 5.2 and the gate is open.
- Given visited 0, then depth shows "—" and the gate is open.
- Given depth 4.6, then the warning is shown and no screen says "no incentive".

### RNT-FUN-008 Editing benchmarks
Status: agreed · Source: SRS §3.5 benchmarks card, R-4.2.7, AC-6.4 · Decisions: D-035 · Settings: CFG-006

- Admins edit the benchmarks from a chosen month on (PLT-012); earlier months keep theirs.
- The S&T → Offer step is edited as the business reads it, **Visited → Offered**, and stored as S&T → Offer = Visited → Offered ÷ depth gate.
- Postings → Leads ×8 is a starting guess, to be reviewed with real data (D-035).

**Acceptance**
- Given an admin types Visited → Offered 90% with a depth gate of 5, then S&T → Offer is stored as 18%, and the grid shows 90%.
- Given an admin changes Lead → Prospect to 35% from Feb-2027, then January's plan still uses 40%.

### RNT-FUN-009 Postings balance
Status: agreed · built · Source: SRS §4.8, AC-10 · Decisions: D-021, D-040

- **One balance for the whole team** (D-040), by month: **opening + added − used = closing**. Used = the team's postings count for the month (Team counts, RNT-FUN-001); a month with no postings entered counts as 0 used and is named under the table.
- The first month with a typed opening starts the balance; every later month opens on the previous closing. An opening typed on any other month is refused; the start month's opening may be changed.
- **Runway** = closing ÷ the month's planned postings (RNT-FUN-004) when a plan exists, otherwise ÷ the average use of the last 3 months. It is flagged **low** under 1 month (D-021).
- Whole numbers only. Opening and added are typed by those who may enter team data (admins; managers and coordinators with "can enter data"), as the team counts are. This differs from the SRS (admins and coordinators only, §2) and is kept until LHS answers Q-1 below (owner, 12-Dec-2026). Admins, managers and coordinators see it; executives do not.
- A person who may see only from a later month (PLT-006) sees the balance from that month, opening on the closing carried into it.
- Not carried over from the old app: the balance per coordinator (D-040) and the burndown chart.

**Acceptance**
- Given opening 60 and 15 used, then closing = 45. Next month, 20 added and 18 used gives 47.
- Given the balance started in Oct-26, when someone types an opening for Dec-26, then it is refused, and Dec-26 opens on Nov-26's closing.
- Given closing 20 and planned postings 29 a month, then runway = 0.7 months, flagged low.
- Given an executive, then the database returns no balance to them.

### RNT-FUN-010 A closer's own counts and plan
Status: agreed · Source: SRS §3.4, R-4.2.4 · Settings: CFG-009 · Old bug: B-18

- A Sales Executive or Manager types their **own** visited, S&T, offers, active offers and hot prospects for the month. An executive may enter only these, never team counts.
- Their **personal plan** (visited, offers, deals) is worked back from their own Target level with the same chain as RNT-FUN-004.
- Active offers and hot prospects are compared with their minimums (CFG-009; LHS 2 and 10), which are settings, not fixed in code.

**Acceptance**
- Given an SE whose Target level is 7 × ₹30,000 = ₹2,10,000, then their deals plan is 11.
- Given an executive, when they try to save team leads, then the database refuses it.
- Given an admin changes the hot-prospects minimum to 8, then the executive's tile compares with 8.

### RNT-FUN-011 The Business tab
Status: agreed · Source: SRS §3.3, §3.5

For the chosen month:

- **Count cards**, grouped as *Database* (postings, leads, prospects) and *Deal funnel* (visited, S&T, offers, rented), each with plan and gap.
- The **conversion grid** (RNT-FUN-003) with the weakest step named.
- **Agent-client cards**: AGR visited, offers and rented, apart from own counts.
- **Coordinator table**: one row per coordinator: visited, S&T, offers, Rented (own), AGR rented, depth, weakest step, what it takes; plus the unassigned-deals flag.
- **Postings balance** (RNT-FUN-009): one for the team.
- **Month compare**: two months side by side.
- **Depth chart** and a **history table** of counts by month.
- Forms: *Team counts*, *Enter my counts* (coordinator) and the postings balance, each shown only to those who may save it.
- An executive's Business tab shows only their own figures by month (spec 17).

**Acceptance**
- Given a coordinator opens Business, then they see the team's cards and every coordinator's row, and only their own row has *Enter my counts*.
- Given an executive opens Business, then no team count or other person's figure is shown.

---

## Questions

Open, with LHS (sent 12-Dec-2026):
- **Q-1 Who types the postings opening and added?** A: anyone who may enter team data (built, owner's interim choice). B: admins and coordinators only, as the SRS says. If B, the database rule and the button change.

Points to confirm in review:
1. Plausibility (RNT-FUN-001) warns but does not refuse, since renters carry over between months.
2. With no coordinator shares set, the plan splits equally (RNT-FUN-005). The old app first tried "roster weights", which no setting defines.
3. The old "transition rule" (a single coordinator's counts falling back to typed team counts) is not carried over: in Keystone the coordinators' counts are the only source for visited, S&T and offers.
4. The old pre-plan coordinator ladder (SRS R-4.5.4) is not carried over: it only recomputed months before the incentive plans existed, and Keystone starts with plans.
