# 17 Rentals Home

Status of this file: **draft** (12-Dec-2026). RNT-HOME-001 and RNT-HOME-002 are built (the owner asked to build them before the spec was agreed). RNT-HOME-003 to RNT-HOME-007 were written and built on 12-Dec-2026, to be agreed. Still open: whether an executive keeps the team view below their own figures.

The Home screen for each role. The team view (till-date card, tiles, charts, month table, deal mix) is spec 11, and the coordinator cards are spec 12. This file covers "Where X stands" for Sales Executives and managers, with its "Do next" line, Money block and own-brokerage graph, the Sales Executive's Business tab, and the Help tab.

Source: `docs/source/Rentals_Requirements_10Dec26_v2.md` ("the SRS") §3.4, R-4.2.4, R-4.7.3, AC-7.2; old app `closer_stand.js`, `closer_stand_app.js`. Decisions D-020. Settings: CFG-006, CFG-009.

---

### RNT-HOME-001 "Where X stands"
Status: draft · built · Source: SRS §3.4 part 2, R-4.2.4, R-4.7.3, AC-7.2 · Decisions: D-020

On Home, below "My incentive", for the managers and Sales Executives the viewer may see (RNT-INC-005); a picker when there is more than one.

- **Heading:** "Where name stands"; under it the month, their Target level, and in the running month "working day 8 of 26 (Tuesday off)".
- **Their plan** is worked back from their own Target level (Target multiple × own fixed pay, or × Pod Pay for a manager) through the benchmarks, as the team plan is (RNT-FUN-004): for ₹5.25L at ₹20,000 a deal, 36 visits, 36 offers, 27 deals.
- **Six tiles:**

| Tile | Shows | Colour |
|---|---|---|
| Visits done, Offers sent | done − expected by today (running month) or − month target (past month); "12 done vs 11 expected by today", "month target 36" | green when level or ahead, red when behind |
| Display depth | S&T ÷ visited, against the gate | green at or above, amber below (warning only, D-020) |
| Active offers, Hot prospects (now) | the day-end count, against the minimum (2 and 10, CFG-009) | green at or above, amber below |
| Deals closed | own deals done − expected; a manager's also says "the pod closed N" | green / red |

- Expected by today = round(month target × working days gone ÷ working days in the month), counted from the person's own joining date in a part month.
- A tile with no target is grey ("target not set"); with nothing typed it says "Enter your day-end counts to see where you stand".
- With no Target level (not in Pod Pay, or no fixed pay), the card says there is no plan to compare with yet.

**Acceptance**
- Given visits target 15, when 14 are expected and 20 are done, then the tile shows +6 in green; 7 offers against 14 expected shows −7 in red (AC-7.2).
- Given a manager on Pod Pay ₹75,000 on 10-Dec-2026 with nothing closed, then the deals tile shows −8, "0 closed vs 8 expected by today", "month target 27", "the pod closed 0".

### RNT-HOME-002 Entering my day-end counts
Status: draft · built · Source: SRS §3.4 "Enter my counts", RNT-FUN-010

- The button reads "Enter my day-end counts" on one's own card, and "Enter counts for name" for an admin on someone else's. Only the person and admins may save (enforced in the database).
- Fields: visits done, offers sent and show & tells (month so far); active offers and hot prospects (right now). Whole numbers, 0 or more; blank = not entered.
- Show & tells with no visits are refused: "Show & tells need at least one visit."
- A locked month's counts cannot change (PLT-015).

### RNT-HOME-003 "Do next"
Status: draft · built · Source: SRS §3.4 part 1; old app se_home/doNext.js

At the top of "Where X stands", in the running month only:

- One instruction, chosen by the largest shortfall: visits, offers and deals behind pace ((expected − done) ÷ expected), hot prospects and active offers below the minimum ((minimum − now) ÷ minimum), depth below the gate, and a brokerage step when the next level is within 25% of it. A tie goes in the order offers, visits, hot prospects, active offers, deals, depth, brokerage.
- Up to two more follow as "Also: …". With nothing behind: "On pace."
- Wording as in the old app, for example "Send 2 offers to get back on pace: you have 8 hot prospects to offer to"; "Deals are 8 behind pace: push your 3 active offers to token"; "₹25k more brokerage this month takes you to Target (₹7,500)".

**Acceptance**
- Given a manager on ₹5.25L target on 10-Dec-2026 with 9 offers (11 expected), 8 hot prospects and no deals, then the line reads "Deals are 8 behind pace: push your 3 active offers to token", then "Also: add 2 hot prospects · send 2 more offers".
- Given a past month, then there is no Do next line.

### RNT-HOME-004 Money
Status: draft · built · Source: SRS §3.4 part 3; old app se_home/pace.js

Under the tiles of "Where X stands":

- **Target to date** = the person's Target level × the share of working days gone (the whole target in a past month).
- **Booked** = own net brokerage (a manager: the pod's), with its % of pace.
- **Vs pace** = booked − target to date; when behind, "≈ N deals" at the person's average deal, or the planning net per deal when they have none.
- **Collected** and still to collect on the deals counted, shown only when the viewer can read every one of them.
- **Needed per month** (running month only) = (the year's target − booked so far this year) ÷ the months left after this one, over the months the person is on the roster (old app `neededPerMonth`). Not shown in the year's last month.

**Acceptance**
- Given ₹2.02L target to date and ₹1.8L booked, then 89% of pace (SRS worked example).
- Given a manager on ₹5.25L target on working day 8 of 26 with nothing booked, then Target to date ₹1,61,538, Vs pace −₹1,61,538, ≈ 9 deals at ₹20,000.
- Given an executive who joined in November on ₹2.1L a month with ₹1.8L booked by the end of November, then the year target is ₹10.5L and they need ₹2.18L a month for the 4 months left (old app example).

### RNT-HOME-005 Help
Status: draft · built · Source: SRS §3.14 · Decisions: D-018, D-020, D-022, D-032

The Help tab, for admins (RNT-OV-006; it stays removed for managers and coordinators, D-018): pay terms for each seat in words from the plans in force (never a rate written into the page), the target line and pace with the team's weekly off, planning net per deal and envelope, the four zones and the Target bonus (D-032), depth as a warning only (D-020), the coordinator view and own counts, and "What to enter, and when".

### RNT-HOME-006 Own brokerage graph
Status: draft · built · Source: SRS §3.4 part 3 ("Graphs")

- Under "Where X stands": the person's own brokerage by month (a manager's: the pod's) as bars, against their Target level as a dashed line, from the month they joined to the year's end. Months not started have no bar.
- Drawn like the team's month-by-month chart (same colours and legend), so the two read alike.
- Not shown when the person has no Target level.

**Acceptance**
- Given a manager with a Target level, then the graph shows under the card; given no Target level, then it does not.

### RNT-HOME-007 The Sales Executive's Business tab
Status: draft · built · Source: SRS §3.4 "Business tab", RNT-FUN-011, RNT-OV-006

- An executive's tab bar has **Business**; it shows only their own figures (never the team's or anyone else's): one row per month from joining to the year's end with fixed (when they may see it), target, booked, collected, variance, % of target and deals, and a "Year so far" total over the months started. A month not started shows only its fixed and target.
- Above the table, "needed per month" (RNT-HOME-004); below it, the graph (RNT-HOME-006).
- Deals are read only for months that have started.

**Acceptance**
- Given an executive on ₹25,000 fixed (Target ₹1.75L) who joined in November and closed one ₹30,000 deal there, collected, on 10-Dec-2026: then five rows Nov–Mar; Nov reads ₹1.75L target, ₹30k booked, ₹30k collected, −₹1.45L, 17%, 1 deal; Jan shows only fixed and target; the year so far is ₹3.5L target, ₹30k booked, 9%; and they need ₹2.82L a month for the 3 months left.

