# 17 Rentals Home

Status of this file: **draft** (12-Dec-2026). RNT-HOME-001 and RNT-HOME-002 are built (the owner asked to build them before the spec was agreed); the rest of this spec is still to be written.

The Home screen for each role. The team view (till-date card, tiles, charts, month table, deal mix) is spec 11, and the coordinator cards are spec 12. This first part covers "Where X stands" for Sales Executives and managers. Still to come: the Sales Executive's "Do next" line, the Money block and graphs (SRS §3.4 parts 1 and 3), the Sales Executive's Business tab, and whether an executive keeps the team view below their own figures.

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
