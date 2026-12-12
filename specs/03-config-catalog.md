# 03 Config catalog

Status of this file: agreed (owner, 10-Dec-2026)

Every value that was hard-coded for LHS in the old app, and every value an admin could change there, becomes a setting. LHS's values are the defaults every new company starts with (D-012). How settings are stored and versioned is in PLT-012.

---

### CFG-001 How settings work
Status: agreed · Decisions: D-012, D-014, D-023

- **Three levels:** company (applies to all its teams), team, and pay plan (per pay seat of a team). Each value lives at exactly one level, in exactly one place; nothing is stored twice.
- **Versioned by month:** every value except the company-level ones below is stored as "from month M, value V" and past months use the value in force then (PLT-012).
- **Who changes them:** admins only, unless a row below says otherwise. Every change is audited.
- **Defaults:** a new company and a new team start from the default template (LHS values). Changing a default later never changes a company that already exists.
- **Checked on save:** each value has a type and allowed range; an out-of-range value is refused with the rule shown.

**Acceptance**
- Given a new company, then every setting below holds the LHS default.
- Given an admin types a slab rate of 150%, then the save is refused ("must be between 0% and 100%").
- Given an admin changes the default template, then existing companies keep their own values.

### CFG-002 Company settings
Status: agreed · PLT-017, PLT-018, PLT-019

Set once per company (not versioned by month).

| Setting | LHS default | Allowed |
|---|---|---|
| Time zone | Asia/Kolkata | any IANA time zone |
| Currency | ₹ (INR) | INR in the first release |
| Number format | Indian: ₹5,25,000; short ₹5.25L / ₹25k; input 25,000 · 25k · 1L · 1.2Cr | Indian in the first release |
| Financial year starts | April | any month |
| Role names on screen | Admin · Sales Manager · Sales Coordinator · Sales Executive | text, 3–30 characters |

**Acceptance**
- Given the financial year start is April, then FY 2026-27 runs Apr-2026 to Mar-2027 and the header says so.

### CFG-003 Team calendar and history
Status: agreed · Old bugs: B-06, B-23

| Setting | LHS Rentals default | Allowed |
|---|---|---|
| Weekly off days (pace) | Tuesday | none to 3 days |
| Deal logging starts | Nov-2026 (earlier months use typed history) | one month per team |

**Acceptance**
- Given weekly off Tuesday, then December 2026 has 26 working days.

### CFG-004 Rentals targets and team pay
Status: agreed · see 11 Rentals targets

| Setting | LHS default | Allowed |
|---|---|---|
| Team Salary envelope | 40% of brokerage | 0–100% |
| Planning net per deal | ₹20,000 | ₹1 or more |
| Manager sees all deals (and Coordinator) | on | on / off |
| Show team total salary to the Manager | on | on / off |
| Show individual salary details to the Manager | off | on / off |

- The **target line multiple** is not a separate setting: it is the Target multiple of the ASM's pay plan (CFG-005), so the target line and the ASM's levels can never disagree (D-025; the requirements use one set of multiples for both, R-4.1.4 and R-4.1.5).

**Acceptance**
- Given the envelope is changed to 35% from Jan-2027, then December 2026 still compares against 40%.

### CFG-005 Rentals pay plans
Status: agreed · see 16 Rentals incentives

One plan per pay seat, versioned by month. The first release has three seats: Manager (ASM or Sales Manager, D-029), SE and Coordinator.

**Revenue plans (ASM, SE)**

| Setting | ASM default | SE default | Allowed |
|---|---|---|---|
| Multiples Threshold / Target / Excellent | 5× / 7× / 10× | 5× / 7× / 10× | Threshold < Target < Excellent |
| Rates r1 / r2 / r3 | 5% / 10% / 15% | 5% / 10% / 15% | 0–100% |
| Bonus at Target | ₹5,000 | ₹5,000 | ₹0 or more |
| Months averaged | 1 | 1 | 1–12 |
| New-seller ramp (threshold multiple by month) | none | none | list, e.g. 3×, 5× |
| Depth gate | 5, warning only | 5, warning only | 0–20; Rentals has no hold (owner, 10-Dec-2026) |

**Managers' pod incentive (D-036)**

| Setting | Default | Allowed |
|---|---|---|
| Incentive rule, per manager | Pod slab: the revenue plan above, on the pod's brokerage against Pod Pay | Pod slab · Share above a part of the team target (a %, e.g. 10%, of brokerage above 70% of the target, as the ISD manager has) |
| When a team has more than one manager | Split equally | Each gets the full amount · Split equally · Split by set shares (shares add up to 100%) |

**Count plan (Coordinator)**

| Setting | Default | Allowed |
|---|---|---|
| Threshold share t / Excellent share | 0.7 / 1.5 | 0 < t < 1 < Excellent |
| r1 / bonus / r2 / r3 (per point) | ₹500 / ₹5,000 / ₹1,000 / ₹1,500 | ₹0 or more |
| Points per deal type | Direct-Portfolio 2 · Direct-Open Market 2 · Intake 1 · Release 1 · Service 1 | 0–10; a type not listed counts 1 |
| Agent deal types (counted as AGR) | Release | any deal types |
| Depth gate | 5, warning only | as above |
| Monthly target x | typed per coordinator per month by an admin; carries forward; prorated (D-017) | 0 or more |

**Acceptance**
- Given an admin sets the SE Target multiple to 8× from Feb-2027, then January 2027 SE pay still uses 7×.
- Given an admin tries to set a Rentals plan's depth gate to hold, then it is refused.
- Given a team has an ASM and a Sales Manager for the whole month and the split is "Split equally", then each gets half of the pod incentive.

### CFG-006 Rentals funnel benchmarks
Status: agreed · see 12 Rentals funnel

| Step | Default | Allowed |
|---|---|---|
| Postings → Leads | ×8 (a starting guess, D-035) | more than 0 |
| Lead → Prospect | 40% | 1–100% |
| Prospect → Visited | 40% | 1–100% |
| S&T → Offer | 20% (shown as Visited → Offered = 20% × depth) | 1–100% |
| Offer → Deal | 75% | 1–100% |
| Depth operating band | 4–6 (gate 5 from the pay plan) | low < high |
| Funnel stages | Postings, Leads, Prospects, Visits scheduled, Visited, S&T, Offers | fixed for Rentals in the first release |

**Acceptance**
- Given Visited → Offered typed as 90% with depth 5, then S&T → Offer is stored as 18%.

### CFG-007 Rentals deal types
Status: agreed · see 13 Rentals deals

| Type | Default LHS share | Gross |
|---|---|---|
| Direct-Portfolio | 100% | as typed |
| Direct-Open Market | 100% | as typed |
| Intake | 50% | as typed |
| Release | 50% | as typed |
| Service | 0% | always ₹0 |

- An admin may rename a type, change its default share, or retire it from a month on. A retired type stays on old deals.

**Acceptance**
- Given Service is chosen on a deal, then share 0% and gross ₹0 are set.

### CFG-008 Rentals inventory
Status: agreed · see 14 Rentals inventory

| Setting | Default | Allowed |
|---|---|---|
| Band limits Green / Yellow / Red (Black above) | 15 / 30 / 45 days | increasing |
| Presentable by | Day 33 | 1–90 |
| Escalate at | Day 48 | after Presentable |
| "Release to agents allowed" hint from | Red band | a band; a hint only, nothing is refused (D-033) |
| Landlord contact gap Black / Red / Yellow / Green | 48 / 72 / 120 / 168 hours | 1–720 h |
| Posting is stale after | 7 days | 1–60 |
| Move-in ready window (delayed deals) | 3 days | 0–30 |
| Portals | 99acres, MagicBricks, NoBroker, Housing.com, Google, Facebook/Instagram, Other | list |

**Acceptance**
- Given the Black gap is changed to 24 h, then a Black vacancy last called 30 h ago shows contact overdue.

### CFG-009 Sales Executive Home
Status: agreed · Old bug: B-18

| Setting | Default | Allowed |
|---|---|---|
| Active offers minimum | 2 | 0 or more |
| Hot prospects minimum | 10 | 0 or more |

### CFG-010 Roster quick-add
Status: agreed

| Setting | Default |
|---|---|
| Fixed pay offered when adding an ASM / SE / Coordinator | ₹0 / ₹25,000 / ₹27,000 (always editable on the form) |

### CFG-011 Not carried over
Status: agreed

- **The old coordinator ladder** (unlock 17 offers, per-count rates on offers, visited and rented) and its targets (visited 56, offers 22, rented 12): not carried. The coordinator count plan has applied to every LHS month since Apr-2026, so the ladder is never used.
- **The "lock edits" switch:** removed; paid months are always locked (D-013).
- **The "hold" depth-gate mode for Rentals:** removed (owner, 10-Dec-2026).

---

## Open questions

None at present.
