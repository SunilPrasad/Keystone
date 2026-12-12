# 14 Rentals inventory

Status of this file: **draft** (written 12-Dec-2026 while the owner was away; to be agreed).

A vacancy is a property that is vacant, or under notice, that the team must rent out. Each one runs on a clock from the renter's notice to escalation, and the team logs its landlord contact, postings, visits and offers against it. This file covers what a vacancy holds, the clock and bands, contact discipline, the activity log, who may see and change what, and the Inventory tab.

Source: `docs/source/Rentals_Requirements_10Dec26_v2.md` ("the SRS") §3.7, §4.4, §4.11, §5.5, AC-9, with decisions D-031, D-033. Settings: CFG-008. Old engine: `deploy/rent_inventory_engine.js` (rules only; code citations stay in the SRS).

---

### RNT-INV-001 What a vacancy holds
Status: draft · Source: SRS §3.7 vacancy form, §5.5 · Decisions: D-031

| Field | Rule |
|---|---|
| IV number | required text (the Zoho Desk ticket); unique in the team among vacancies that are not deleted |
| Property | required text |
| Landlord | the landlord's name; optional (D-031) |
| Source | MV (an outgoing renter gave notice) or IV (a new property to rent) |
| Notice from renter | date; MV only |
| Vacant from | required date: the move-out, or the date the property is available |
| Presentable on | date |
| Rented on | date; a rented vacancy leaves the Open list |
| Expected rent ₹ | whole rupees a month, 0 or more; Indian formats (25,000 · 25k · 1L) |
| Released to outside agents | yes / no |
| Emp | the roster person working it: a link to a roster row of the team, not a typed name (fixes the old name matching) |
| Plan to rent out | text up to 300 characters, plan owner (text), next action date |

- Names follow RNT-OV-008: shown only to people who may see the vacancy, never in exports, and the audit log records only that the landlord's name changed.
- No other personal detail is stored (no phone numbers, emails or addresses of people).

**Acceptance**
- Given a vacancy with no IV number, no property or no vacant-from date, then it is refused with the field named.
- Given an open vacancy IV-1001, when another vacancy IV-1001 is added in the same team, then it is refused: "IV-1001 is already on the list."
- Given an Emp from another team's roster, then the database refuses it.

### RNT-INV-002 Days vacant and band
Status: draft · Source: SRS R-4.4.1, §3.7 tiles · Settings: CFG-008

- **Days vacant** = days from the vacant-from date to the rented date, or to today when not rented; never below 0.
- **Band** of an open vacancy: Green up to 15 days, Yellow up to 30, Red up to 45, Black above (CFG-008). A vacancy whose vacant-from date is still ahead is counted from that date, so it is Green at 0 days.
- A rented vacancy has no band; it shows "Rented".

**Acceptance**
- Given vacant from 01-Dec-2026 and today 10-Dec-2026, then days vacant = 9 and the band is Green.
- Given vacant from 01-Oct-2026, not rented, and today 10-Dec-2026, then days vacant = 70 and the band is Black.
- Given vacant from 01-Oct-2026 and rented on 20-Oct-2026, then days vacant = 19 and it shows "Rented".

### RNT-INV-003 The rent-or-cancel clock
Status: draft · Source: SRS R-4.4.2, AC-9.1, AC-9.2 · Decisions: D-033 · Settings: CFG-008

- **Day 0** = the renter's notice date; for a vacancy with no notice (IV), the vacant-from date.
- **Presentable by** = Day 0 + 33. It is **late** when that day has passed, the vacancy is not presentable and not rented.
- **Escalate by** = Day 0 + 48. An **escalation is due** on or after that day while the vacancy is not rented.
- **Releasing to outside agents** is allowed at any age (D-033). From the Red band the screen says "release to agents allowed" as a hint; nothing is refused.

**Acceptance**
- Given an MV vacancy with renter notice 17-Oct-2026, then presentable by 19-Nov-2026 and escalate by 04-Dec-2026.
- Given an IV vacancy available from 01-Oct-2026, then presentable by 03-Nov-2026 and escalate by 18-Nov-2026.
- Given a Green vacancy marked "released to outside agents", then it is saved.

### RNT-INV-004 Landlord contact discipline
Status: draft · Source: SRS R-4.4.3, AC-9.3 · Settings: CFG-008

- **Last contact** = the latest landlord call or email logged against the vacancy.
- Contact is **overdue** when the time since the last contact is more than the gap for the vacancy's band: Black 48 h, Red 72 h, Yellow 120 h, Green 168 h (CFG-008).
- A vacancy never contacted is overdue once it has been vacant longer than its gap.
- A rented vacancy is never overdue.

**Acceptance**
- Given a Black-band vacancy and a landlord call 47 h ago, then contact is not overdue; given 49 h ago, then it is overdue.
- Given a rented vacancy with no contact for a month, then it is not overdue.

### RNT-INV-005 Posting staleness
Status: draft · Source: SRS R-4.4.4, AC-9.4 · Settings: CFG-008

- A vacancy's posting is **stale** when its last posting is more than 7 days old (CFG-008), or when it was never posted and has been vacant longer than that.
- A rented vacancy is never stale.

**Acceptance**
- Given an open vacancy last posted 8 days ago, then it is counted in "Posting stale".

### RNT-INV-006 The activity log
Status: draft · Source: SRS §3.7 activity rules, R-4.4.5, §5.5

Each vacancy has a log of what the team did:

| Kind | Extra fields |
|---|---|
| Call to landlord, Email to landlord | — |
| Posting | one or more portals from the team's list (CFG-008) |
| Visit | renter's name, optional (D-031) |
| Offer | renter's name, optional; offered rent ₹ a month, 0 or more |
| Note | — |

- Every entry has when it happened (default now, not in the future) and a one-line summary of the work, up to 200 characters. A posting's summary may be blank: it reads "Posted on 99acres, NoBroker".
- The database stamps who wrote the entry and when.
- A change of Emp writes "Emp: A → B" to the log by itself.
- Deleting an entry is soft. Who may add, change and delete entries: RNT-INV-008.

**Acceptance**
- Given a posting with no portal ticked, then it is refused: "Tick the portal(s) it was posted on."
- Given an offer of −5,000, then it is refused.
- Given the Emp changes from Asha to Ravi, then the log shows "Emp: Asha → Ravi".

### RNT-INV-007 Work done
Status: draft · Source: SRS §3.7 work done column

For each vacancy the list shows: last landlord contact ("today", "3d" or "never", red when overdue), last posting (red when stale) and the number of postings, visits and offers logged.

### RNT-INV-008 Who may see and change what
Status: draft · Source: SRS §2.4, R-4.4.5, AC-9.5 · see RNT-OV-007

| Action | Who |
|---|---|
| See vacancies and their log | every member of the team, executives included (Inventory is on every role's tabs, RNT-OV-006) |
| Add, change, delete a vacancy; update its plan | those who may enter data (admin; manager and coordinator with "can enter data") |
| Add a log entry | every member of the team, executives included |
| Change or delete a log entry | its writer, when they may enter data; an admin, any entry. An executive only adds. |
| Restore a deleted vacancy | admin, within 30 days, from the Log tab's Deleted list (PLT-014) |

- Inventory rows have no month, so the month lock does not apply to them.

**Acceptance**
- Given an executive, when they open Inventory, then the My tab is selected; they can add log entries and cannot change or delete a vacancy, on screen and in the database.
- Given a coordinator with "can enter data", when they delete another person's log entry, then it is refused.
- Given a vacancy is deleted, then its IV number can be used again, and an admin can restore it from the Deleted list; if the number has been used again meanwhile, the restore is refused: "IV-1001 is on the list again: change one of them first."

### RNT-INV-009 The Inventory tab
Status: draft · Source: SRS §3.7, R-4.11.2

- **My / Team**: My shows the vacancies whose Emp is the viewer's roster row; Team shows all. An executive opens on My; everyone else on Team.
- **Tiles** over open vacancies: Open (with how many are not yet vacant), Green, Yellow, Red ("release to agents allowed"), Black ("signup at risk"), Escalations due, Landlord contact overdue, Posting stale.
- **Open list**: IV, Property, Source, Days vacant, Band, Work done, Emp; most days vacant first. Empty: "No open vacancies entered."
- **Rented list**: the same, with Rented on in place of Band; newest first. Empty: "None yet."
- **A vacancy's panel**: the clock (notice, vacant from, presentable by, escalate by), the plan, the log, and buttons Log call, Log email, Log posting, Log visit, Log offer, Add note; Change and Delete for those who may.

---

## Open points (for the owner)

- **Q-14-1 Activity summary and P10.** The SRS requires a one-line summary on every log entry. Keystone keeps no notes about people (RNT-OV-008). The draft keeps the summary as a short note about the work done ("Called, landlord agrees to repaint"), with that hint on the form. Agree, or drop the summary?
- **Q-14-2 Settings by month.** The CFG-008 settings are saved by month like every other setting (PLT-012). A vacancy spans months, so the draft uses the settings in force today for every vacancy. Agree?
