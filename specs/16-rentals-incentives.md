# 16 Rentals incentives

Status of this file: **draft** (12-Dec-2026). RNT-INC-001 to RNT-INC-006 are built (the owner asked to build them before the spec was agreed). RNT-INC-007 and RNT-INC-008 were written and built on 12-Dec-2026 while the owner was away, to be agreed. RNT-INC-009 (the register) is drafted and **not built**: it waits for the owner's choice in Q-16-1.

How each pay seat's incentive is worked out and shown. This first part covers the plans, the two slabs, the levels and zones, and the "My incentive" card on Home. Still to come: the register (Booked → Payable → Paid, Lapsed, Recovery), Payroll, a manager's override of one person's levels, the new-seller ramp, averaging over months, and the other manager rules and splits of D-036.

Source: `docs/source/Rentals_Requirements_10Dec26_v2.md` ("the SRS") R-4.1.1, R-4.1.5 to R-4.1.7, R-4.1.12, R-4.5.2, R-4.5.3, AC-7.1; old app `incentive/incentive.js`, `incentive/curve.js`, `incentive_app.js` (incRenderTile). Decisions D-017, D-019, D-020, D-022, D-025, D-029, D-032, D-036. Settings: CFG-005.

---

### RNT-INC-001 Pay plans
Status: draft · built · Source: SRS R-4.1.1, R-4.5.3 · Decisions: D-025, D-036 · Settings: CFG-005

One plan per pay seat, saved as team settings and versioned by month (PLT-012). With nothing saved, the defaults apply.

| Setting key | Seat | Holds | Default |
|---|---|---|---|
| `rentals.multiples` | Manager (and the team target line, D-025) | Threshold, Target, Excellent multiples | 5×, 7×, 10× |
| `rentals.plan.manager` | Manager | r1, r2, r3, bonus | 5%, 10%, 15%, ₹5,000 |
| `rentals.plan.executive` | Sales Executive | multiples, r1, r2, r3, bonus | 5×, 7×, 10×; 5%, 10%, 15%, ₹5,000 |
| `rentals.coordinator_plan` | Coordinator | t, excl, r1, bonus, r2, r3, points per deal type, agent types, depth gate | 0.7, 1.5, ₹500, ₹5,000, ₹1,000, ₹1,500; points as RNT-FUN-002; Release; 5 |

- There is no screen to change the plans yet; they are changed as settings by an admin. The plan screens come with the rest of this spec.

### RNT-INC-002 Revenue slab (Manager, Sales Executive)
Status: draft · built · Source: SRS R-4.1.5 to R-4.1.7 · Decisions: D-022, D-029, D-032

- **F** = the Sales Executive's own fixed pay for the days on the roster, or **Pod Pay** for a manager (RNT-TGT-002).
- **Levels:** Threshold = Threshold multiple × F, Target = Target multiple × F, Excellent = Excellent multiple × F.
- **Measure A:** a Sales Executive's own closings (Σ net of the month's deals where they are the closer); a manager's is the pod's brokerage (the team's deal-done brokerage, or the typed history before deal logging).
- **Incentive** = r1 × (min(A, Target) − Threshold, if above Threshold) + bonus once A ≥ Target + r2 × (min(A, Excellent) − Target, if above Target) + r3 × (A − Excellent, if above). No cap.
- **Zones** (D-032): Poor below Threshold, Needs improvement up to Target, Good from Target, Excellent from Excellent. Reaching Target is the milestone that adds the bonus.
- **More than one manager in Pod Pay** in a month: the pod incentive is split equally between them (D-036 default). The other D-036 choices are not built yet.
- A closer who is **not in Pod Pay** has no revenue incentive; their deals still count toward the pod (D-022).
- Before deal logging started, a Sales Executive's own closings are not known, so there is no figure for those months.

**Acceptance** (SRS worked examples)
- Given F = ₹25,000, then A ₹1.25L → ₹0; ₹1.75L → ₹7,500; ₹2.5L → ₹15,000; ₹3.5L → ₹30,000.
- Given Pod Pay ₹35,000, then A ₹1.75L → ₹0; ₹2.45L → ₹8,500; ₹3.5L → ₹19,000; ₹4.5L → ₹34,000.
- Given two managers and A ₹2.45L on Pod Pay ₹35,000, then each gets ₹4,250.

### RNT-INC-003 Count slab (Coordinator)
Status: draft · built · Source: SRS R-4.5.2, R-4.5.3 · Decisions: D-016, D-017, D-032

- **Points** = the deals credited to the coordinator (RNT-FUN-002), each weighted by its type's points.
- **Monthly target x:** typed per coordinator by an admin from a month on; it **carries forward** to later months until changed. It is **prorated** by the share of the month on the roster (D-017).
- **Levels:** lo = floor(t × x), hi = floor(excl × x).
- **Incentive** = r1 × (min(n, x) − lo, if above lo) + bonus once n ≥ x + r2 × (min(n, hi) − x, if above x) + r3 × (n − hi, if above). No cap. With no x set, nil.
- **Zones:** Poor up to lo, Needs improvement below x, Good from x to hi, Excellent above hi.
- Only admins set x; admins and managers see every coordinator's x; a coordinator sees their own. A locked month's x cannot change.

**Acceptance**
- Given x = 12, then lo 8, hi 18, and 8 → ₹0; 9 → ₹500; 12 → ₹7,000; 16 → ₹11,000; 18 → ₹13,000; 20 → ₹16,000.
- Given x = 15, then 6 direct deals (2 points each) + 3 Release (1 point each) = 15 points = ₹7,500.
- Given a joiner on the 15th of a 31-day month, then x = 12 becomes 6.58.
- Given x = 12 set from Nov-2026 and nothing set later, then December uses 12.

### RNT-INC-004 Depth is a warning only
Status: draft · built · Source: SRS R-4.5.4 note · Decisions: D-020

- Depth (S&T ÷ visited) below the gate shows "depth below 5 — warning only, incentive paid". The incentive is never held or cut in Rentals.
- A manager's depth is the team's (the coordinators' sum); a coordinator's is their own; a Sales Executive's is their own counts (RNT-HOME-001).

### RNT-INC-005 Who sees whose incentive
Status: draft · built · Source: SRS R-4.1.12 · Decisions: D-019, D-023

| Viewer | Sees |
|---|---|
| Admin | everyone in a pay seat (manager, Sales Executive, coordinator) |
| Manager | themselves and the Sales Executives, with the Sales Executives' fixed pay (D-019) |
| Sales Executive, Coordinator | themselves |

- A manager sees the Pod Pay figure only while "Show team total salary" is on (R-4.1.12). With it off, the card leaves out the figure; the levels are still drawn, as the target line is.
- Enforced in the database (`rentals_incentive_month`), not only on screen.

### RNT-INC-006 "My incentive" card on Home
Status: draft · built · Source: old app incRenderTile, `incentive/curve.js` · Decisions: D-032

At the top of Home for anyone who sees at least one person (RNT-INC-005); a picker when there is more than one. For the month chosen at the top of the app:

- **Heading:** "My incentive · Dec-26 · name".
- **Headline**, worked out from the levels, for example "Pod is ₹3.75L from your incentive starting and ₹5.25L from Target (₹12,500)", "₹50k more to Excellent (₹15,000)", "You are 6 points from your first ₹ and 9 points from Target (₹7,000)".
- **Chips:** the zone, and the depth line (RNT-INC-004).
- **Line under the headline:** seat · measure so far · earned so far.
- **Graph:** the incentive at each level of the measure, with the four zones behind it, the payout at Target and Excellent, "includes +₹5,000 bonus at Target", the "You are here" marker, and an arrow with what the next step takes. Every ₹50k (or every point) can be hovered for its amount.
- **Footer:** the plan in words, for example "Based on ₹75,000 pod fixed pay: 5% of brokerage from 5× to 7× · +₹5,000 at 7× · 10% from 7× to 10× · 15% above 10× · no cap".
- **No graph** when: the person has no plan (not in Pod Pay), no x is set (admins get a "Set target x" button), no fixed pay is set, or deals were not yet logged one by one that month.
- **Differences from the old card** (App Consistency): the zones carry the app's four zone names (Poor, Needs improvement, Good, Excellent) instead of "Nothing yet, Building, Target zone"; the month is the app's month picker.

**Acceptance**
- Given a manager on Pod Pay ₹75,000 with nothing closed, then the headline reads "Pod is ₹3.75L from your incentive starting and ₹5.25L from Target (₹12,500)" and the zone chip reads Poor.
- Given depth 4.2 against a gate of 5, then the chip reads "depth below 5 — warning only, incentive paid" and the earned amount is unchanged.
- Given a Sales Executive, then the picker lists only themselves.

### RNT-INC-007 The Incentives tab
Status: draft · built · Source: SRS §3.9 · Decisions: D-019, D-022 · see RNT-INC-005

For the month chosen at the top of the app, one row per person the viewer may see (RNT-INC-005):

- Name, plan (Pod slab, shown "÷ 2" when two managers share it; Revenue slab; Count slab; No incentive), levels (Threshold / Target / Excellent in ₹, or lo / x / hi points), the measure so far, the zone, the incentive and the depth line (RNT-INC-004).
- When there is no figure, the row says why: not in Pod Pay (D-022), deals not logged that month, no target x, no fixed pay.
- A total line when more than one person is shown.
- The amount is worked out once (`personIncentive` in @keystone/rules) and read by Home, this tab and Payroll (SRS B-08).
- Still to come with the register (RNT-INC-009): the status column, the targets panel (x for coordinators is set from Home today) and a manager's override of one person's levels.

**Acceptance**
- Given a Sales Executive on ₹25,000 fixed with ₹1,75,000 closed, then the row shows Revenue slab, ₹1.25L / ₹1.75L / ₹2.5L, Good and ₹7,500.
- Given a coordinator with no x set, then the row says "No target x set" and no amount.

### RNT-INC-008 The Payroll tab
Status: draft · built · Source: SRS §3.10, R-4.1.12 · Decisions: D-013, D-019 · Old bug: B-08

The team's monthly salary sheet, for admins and managers (RNT-OV-006):

- One row per roster seat on the roster that month: name, seat, fixed for the days on the roster (RNT-TGT-002), incentive (RNT-INC-007's figure), total.
- **Team Salary** = the fixed total + every incentive, with its share of the month's brokerage. It shows only when the viewer may see the team's salary totals and every person's incentive; otherwise the parts they may see, and a line saying why.
- Who sees each person's fixed: admins; a manager the Sales Executives' (D-019), and everyone's while "Show individual salary details" is on. The fixed total: admins, and managers while "Show team total salary" is on. Enforced in the database (`rentals_payroll_month`).
- **Copy for Accounts** copies the sheet as tab-separated text (name, seat, fixed, incentive, total, and the Team Salary line).
- **Lock month** (admins) locks the month (PLT-015). The words "Signed by the 5th, paid on the 15th" are shown.
- Not built: the snapshot kept at locking, the 3-month true-up (SRS §3.10), both waiting for Q-16-1 and Q-16-2.

**Acceptance**
- Given fixed ₹35,000 + ₹25,000 + ₹27,000 and incentives ₹10,000 + ₹7,500 + ₹7,500 on ₹3.5L brokerage, then Team Salary = ₹1,12,000, 32% of brokerage.
- Given a manager with "Show individual salary details" off, then they see the Sales Executives' fixed only, and no Team Salary while a coordinator's incentive is hidden from them.

### RNT-INC-009 The incentive register (Booked → Payable → Paid)
Status: draft · **not built** · Source: SRS R-4.9.1 to R-4.9.6, §3.9 Payable tab, §5.7, AC-11

- **Book.** A month is live while it runs; on the 1st of the next month each person's incentive is frozen as **Booked** (AC-11.1).
- **Payable** when every deal counted in the figure is collected; the row keeps how many are still waiting (AC-11.2).
- **Recompute after booking.** Not yet paid: the amount changes. Paid and now lower: a **Recovery** row holds the difference (AC-11.3). Paid and now higher: a catch-up row. A Paid row never changes.
- **Lapse.** When a leaving date is set, that person's Booked and Payable rows become **Lapsed** (AC-11.6).
- **Mark Paid** (admins, Payable tab): the rows of one person (AC-11.4), date and mode (Bank transfer, UPI, Cheque, With salary); a reference or UTR unless With salary (AC-11.5), never a bank account number; the amount equals Payable − Recovery. Only through one database function; a guard refuses any other change to Paid. An admin may undo Paid with a reason.
- **Totals** per status for the financial year; Recovery shown as a deduction. CSV export with ticket numbers, no renter or landlord names (RNT-OV-008).

### RNT-INC-010 Senior Manager
Status: draft · **not built** · Source: LHS rules Dec-107 + Dec-120 (12-Dec-2026) · Decisions: D-042, D-043, D-044 · Waits on Q-16-4

- A new pay seat, **Senior Manager**, over one or more pods. Not in any pod's Pod Pay.
- **A** = the combined brokerage of every pod under the SM, plus the SM's own closings (which count to no single pod).
- **X** = Σ of each pod's X (its Managers' and Sales Executives' fixed); the SM's own fixed is not included.
- Levels and slab as RNT-INC-002 with the SM plan: 3% from 5X to 7X, +₹5,000 once A ≥ 7X, 5% from 7X to 10X, 7% above 10X; no cap. New setting `rentals.plan.senior_manager`; the multiples are shared with the pod plan.
- A pod deal counts for its Sales Executive, its Manager(s) and the SM at the same time.
- The SM sees every pod's Home, deals and funnel under them, and may enter data there (as a manager with "can enter data").
- Team cost (RNT-TGT-008) includes the SM's fixed and incentive; team-cost % is for admins only (D-044).

**Acceptance** (LHS test cases; fixed: Manager ₹30,000, Sales Executive ₹25,000, coordinator ₹25,000, SM ₹45,000)
- One pod (pod X = SM X = ₹55,000): pod brokerage ₹2,75,000 → Manager ₹0, Sales Executive (₹1,25,000) ₹0, SM ₹0; ₹3,85,000 → ₹10,500, (₹1,75,000) ₹7,500, SM ₹8,300; ₹5,50,000 → ₹27,000, (₹2,50,000) ₹15,000, SM ₹16,550.
- Two identical pods (SM X = ₹1,10,000): combined ₹5,50,000 → each Manager ₹0, SM ₹0; ₹7,70,000 → each Manager ₹10,500, SM ₹11,600; ₹11,00,000 → each Manager ₹27,000, SM ₹28,100; ₹13,00,000 → SM ₹42,100.
- Team-cost %: one pod at Target = 41.1%, two pods at Target = 34.6% (these include the coordinators' incentive at Target, to be checked when built).

## Open points (for the owner)

- **Q-16-1 Where the booked figure is worked out.** The incentive is computed in the app today (@keystone/rules), from figures the database gives. The register holds money, so the booked figure must be trustworthy. Options: (a) the database works it out too: the slabs are written a second time in SQL and both copies are tested against the same SRS examples; (b) booking is done by an admin's app, which writes the figures, and the database accepts them only from admins; (c) a server function runs the same TypeScript rules (needs the Supabase access token to deploy, like the login function). Recommended: (c), else (a).
- **Q-16-2 True-up and averaging.** SRS §3.10 mentions a 3-month average re-run where a positive difference is added and nothing is clawed back. The spec does not yet say when averaging applies to Rentals. Needed before the true-up is built.
- ~~Q-16-3 Senior Manager.~~ Answered by LHS, 12-Dec-2026 (D-042 to D-044); written as RNT-INC-010, not built.
- **Q-16-4 How pods are grouped under a Senior Manager.** In Keystone one Rentals team is one pod (one target line, Pod Pay, funnel and pace). An SM over several pods needs the pods grouped. Waiting on the owner's choice.

