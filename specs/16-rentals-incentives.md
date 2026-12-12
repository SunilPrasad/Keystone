# 16 Rentals incentives

Status of this file: **draft** (12-Dec-2026). RNT-INC-001 to RNT-INC-006 are built (the owner asked to build them before the spec was agreed); the rest of this spec is still to be written.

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
