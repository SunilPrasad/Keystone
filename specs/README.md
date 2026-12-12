# Specs: how they are written

## Files

| File | Covers | State |
|---|---|---|
| `00-vision.md` | What Keystone is, who uses it, the company → team → person → role model | agreed |
| `decisions.md` | Every owner decision, with date and reason | live |
| `01-platform.md` | Companies (tenants), sign-in, memberships, roles, settings, audit, soft delete | agreed |
| `02-security.md` | RLS rules, isolation tests, secrets | agreed |
| `03-config-catalog.md` | Every value a company can set, its default and who may change it | agreed |
| `10-rentals-overview.md` | Rentals glossary, roles, pay seats and roster, tabs | agreed |
| `11-rentals-targets.md` | Pod Pay, target line, zones, pace | agreed |
| `12-rentals-funnel.md` | Business tab, back-solve, depth, benchmarks, postings balance | agreed |
| `13-rentals-deals.md` | Deals, status, move-in | agreed |
| `14-rentals-inventory.md` | Vacancies, clock, landlord contact, activity log | planned |
| `15-rentals-sourcing.md` | Sourcing counts | planned |
| `16-rentals-incentives.md` | Slabs, coordinator ladder, register, Payable, Payroll | draft (first part built) |
| `17-rentals-home.md` | Home screens for each role | draft (first part built) |
| `90-do-not-repeat.md` | Bugs from the old app that must not come back | planned |
| `traceability.md` | Requirement → issue → code → test → status | planned |

## Requirement IDs

`<AREA>-<NNN>`, numbered in order and never reused. A removed requirement keeps its ID with the status `dropped`.

| Area | Prefix |
|---|---|
| Vision | VIS |
| Platform | PLT |
| Security | SEC |
| Config catalog | CFG |
| Rentals: overview, targets, funnel, deals, inventory, sourcing, incentives, home | RNT-OV, RNT-TGT, RNT-FUN, RNT-DEAL, RNT-INV, RNT-SRC, RNT-INC, RNT-HOME |

Open questions are `Q-<AREA>-<NN>`. Owner decisions are `D-<NNN>` in `decisions.md`.

## Status

`draft` → `agreed` (owner approved the text) → `building` → `done` (built and its tests pass). Also `dropped` and `blocked` (waiting on a question).

## Template

```markdown
### RNT-INV-004 Landlord contact overdue
Status: draft · Source: SRS R-4.4.3 · Depends on: CFG-012

A vacancy is overdue when now − last landlord contact exceeds the gap for its band.

**Acceptance**
- Given a Black-band vacancy and a call 47 h ago, then it is not overdue.
- Given a call 49 h ago, then it is overdue.

**Permissions:** read by everyone with Inventory (enforced by RLS on `vacancies`).
```

"Source" points to the section of `docs/source/Rentals_Requirements_10Dec26_v2.md` the requirement came from. Code citations from the old app stay in that document; they are not copied into the specs.
