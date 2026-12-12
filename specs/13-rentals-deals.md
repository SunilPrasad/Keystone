# 13 Rentals deals

Status of this file: **agreed** (owner, 12-Dec-2026).

A deal is one renting done by the team: the one per-record list in Rentals. This file covers what a deal holds, how type, share and net work, the closer and coordinator, collection and move-in, who may see and change deals, and the Deals tab.

Source: `docs/source/Rentals_Requirements_10Dec26_v2.md` ("the SRS") §3.6, §4.6, §5.4, AC-8, with decisions D-013, D-016, D-022, D-031, D-033. Settings: CFG-004, CFG-007. Old bugs not to repeat: B-03, B-10, B-17, B-21.

---

### RNT-DEAL-001 What a deal holds
Status: agreed · Source: SRS §3.6 deal form, §5.4 · Decisions: D-031 · Old bugs: B-10, B-17

| Field | Rule |
|---|---|
| Property | required text |
| Renter | the renter's name; optional |
| Type | one of the team's deal types in force on the deal-done date (CFG-007) |
| Closer | required; see RNT-DEAL-003 |
| Coordinator | see RNT-DEAL-003 |
| Gross ₹ | whole rupees, 0 or more; typed in Indian formats (25,000 · 25k · 1L) |
| Share % | 0–100 |
| Net ₹ | gross × share, rounded to the rupee (RNT-DEAL-002) |
| Deal done | required date; decides the month the deal is **booked** in |
| Status, Collected on | RNT-DEAL-004 |
| Move-in, Maintenance done, Paperwork done | dates; RNT-DEAL-005 |
| Zoho ID / ticket number | optional text, for matching with Zoho (D-031) |
| Vacancy | optional link to one of the team's Inventory rows; the database checks the vacancy exists and belongs to the team |

- No other personal detail is stored on a deal (RNT-OV-008). The old ISD field "Assisted by …?" is not carried over.

**Acceptance**
- Given a deal with no property, or no deal-done date, then it is refused with the field named.
- Given a deal linked to a vacancy of another team, then the database refuses it.
- Given the deal form, then it has no "Assisted by" field.

### RNT-DEAL-002 Type, share and net
Status: agreed · Source: SRS R-4.6.5, AC-8.1 · Settings: CFG-007

- Choosing a type fills its **default share** (LHS: Direct-Portfolio and Direct-Open Market 100%, Intake and Release 50%, Service 0%). The share can then be changed, 0–100%.
- **Service** always has gross ₹0 and share 0%.
- **Net = round(gross × share)**, always: net is never typed on its own, so the two can never disagree. To change net, change the share.
- A **Release** deal is accepted whatever the vacancy's age (D-033).

**Acceptance**
- Given type Service, then gross ₹0 and share 0% are set and cannot be changed.
- Given type Intake and gross ₹40,000, then share 50% and net ₹20,000; changing the share to 60% makes net ₹24,000.
- Given a Release deal linked to a vacancy 10 days vacant, then it is accepted.

### RNT-DEAL-003 Closer and coordinator
Status: agreed · Source: SRS §3.6, R-4.5.1, R-4.6.6 · Decisions: D-016, D-022

- The **closer** is picked from the team's roster rows that are **on the roster on the deal-done date** and are a Manager, Sales Executive or Coordinator seat, or are marked "can close". The database checks the closer is on this team's roster.
- The closer's net counts to their own revenue measure (Sales Executive) and always to the pod's brokerage. A "can close" closer outside Pod Pay earns no revenue incentive from it (D-022).
- The **coordinator** box appears only when two or more coordinators are active in the deal's month; the deal then counts to the one chosen, or is "unassigned" (RNT-FUN-002).

**Acceptance**
- Given an SE who left on 30-Nov-2026, when a deal dated 5-Dec-2026 names them as closer, then it is refused.
- Given one active coordinator in December, then the deal form shows no coordinator box.

### RNT-DEAL-004 Status and collection
Status: agreed · Source: SRS R-4.6.1, AC-8.4

- Status is **Open** or **Brokerage collected**, and it always agrees with the collected date:
  - choosing *Brokerage collected* with no date fills today (company time zone);
  - choosing *Open* clears the date;
  - entering a collected date sets *Brokerage collected*; clearing it sets *Open*.
- The database keeps this rule, whichever screen or call saves the deal.

**Acceptance**
- Given an Open deal, when a collected date is entered, then the status becomes Brokerage collected; clearing the date returns it to Open.
- Given a call that saves status Open with a collected date, then the database stores Brokerage collected.

### RNT-DEAL-005 Move-in and delayed deals
Status: agreed · Source: SRS R-4.6.2, R-4.6.3, AC-8.2, AC-8.3 · Old bug: B-21

- **Move-in date is required** on a new deal.
- Move-in may be any date on or after the deal-done date, **including a past date**, so a deal logged late, after the renter moved in, can be saved (the old app refused it).
- An Open deal is **delayed** when its move-in date has passed, or is no more than the "move-in ready" days away (LHS 3; CFG-008, "move-in ready window") with maintenance or paperwork not done.
- Delayed rows are marked red, and counted on the Deals tab.

**Acceptance**
- Given a new deal with no move-in date, then it is refused: "The move-in date is required."
- Given a deal logged on 10-Dec with deal done 1-Dec and move-in 5-Dec, then it is saved.
- Given an Open deal with move-in in 2 days and paperwork not done, then it is delayed.

### RNT-DEAL-006 Open deals carried forward
Status: agreed · Source: SRS R-4.6.4, AC-8.5

- The running month's Deals tab also lists deals from earlier months that are still Open (brokerage not collected), oldest first, each with its own month.
- They count in the "Open — not yet collected" figure; they never change the running month's brokerage, which counts only deals booked in it.

**Acceptance**
- Given an October deal still Open, when December is viewed, then it is listed under "from earlier months" and included in the Open figure, and December's brokerage does not include it.

### RNT-DEAL-007 Who may see and change deals
Status: agreed · Source: SRS §2.4, AC-1.3, AC-1.4, AC-8.6 · Decisions: D-013 · Old bugs: B-03, B-07

- **See:** as RNT-OV-007: admins all; managers and coordinators all while "Manager sees all deals" is on (default), otherwise the deals where they are closer or coordinator; executives only the deals they closed. Everyone only within their visible months (PLT-006).
- **Add and edit:** admins, and managers and coordinators with "can enter data". Executives never.
- **Delete:** a soft delete with confirmation; the deal leaves every screen and total and goes to the Deleted list, restorable for 30 days (PLT-014). The old app hard-deleted deals.
- A deal in a **locked month** cannot be added, changed or deleted (PLT-015).
- A deal dated before the team's deal-logging start is refused; those months use typed history (RNT-TGT-001).
- Every change is in the audit log; renter and property names appear there as "changed" only (RNT-OV-008).

**Acceptance**
- Given an executive, when they read deals, then they receive only deals they closed.
- Given a coordinator without "can enter data", when they save a deal, then the database refuses it.
- Given a deal is deleted, then it leaves the Deals tab and every total and appears in the Deleted list; restoring it brings both back.
- Given November is locked, when a manager edits a November deal, then the database refuses it.

### RNT-DEAL-008 The Deals tab
Status: agreed · Source: SRS §3.6

For the chosen month:

| Figure | Rule |
|---|---|
| Deal-done brokerage | A (RNT-TGT-001); before deal logging, the history amount, with the note "from Plan › History" |
| Rented | the number of deals booked in the month, Service included |
| Open — not yet collected | count and net of Open deals of the month plus those carried from earlier months |
| Delayed | count of delayed deals (RNT-DEAL-005) |
| Average net per deal | Σ net ÷ number of deals, against the planning net per deal (LHS ₹20,000) |

- **Table:** deal done, status, move-in (red when delayed), property, renter, type, gross, share, net, closer, coordinator (only when two or more are active), and Edit for those who may. Most recent first; carried Open deals listed with their month.
- Before deal logging started, a note says the month's totals come from Plan › History and listed deals do not change them.

**Acceptance**
- Given 4 deals with net ₹20,000, ₹25,000, ₹0 (Service) and ₹15,000, then Rented = 4 and average net = ₹15,000.
- Given a manager without "can enter data", then the table has no Edit or Add.

---

## Questions

None open. Points to confirm in review:
1. **Net is always gross × share** (RNT-DEAL-002); the old form let net be typed separately, so net and share could disagree.
2. **Move-in may be in the past** (RNT-DEAL-005), as long as it is not before the deal-done date. This fixes the old refusal of late-logged deals (B-21).
3. **A closer must be on the roster on the deal-done date** (RNT-DEAL-003); the old app only checked the team.
