# 15 Rentals sourcing

Status of this file: **draft** (written 12-Dec-2026 while the owner was away; to be agreed).

How the team sources stock and clients, as month-till-date counts per person: meetings, properties sourced and visited, client visits, deals and hours by source (Agent, Direct, Others), and clients sourced, visited and closed. Counts only: no property, agent or client names (P10).

Source: `docs/source/Rentals_Requirements_10Dec26_v2.md` ("the SRS") §3.8, §4.12, §5.6, AC-12. Old engine: `deploy/sourcing_engine.js` (rules only).

---

### RNT-SRC-001 What a sourcing row holds
Status: draft · Source: SRS R-4.12.1, §5.6

One row per person (roster row) × month × kind:

| Kind | Fields |
|---|---|
| Agent, Direct, Others (properties) | meetings, properties sourced, properties visited, client visits, deals, hours |
| Clients | clients sourced, clients visited, visits on portfolio, visits direct, deals closed, hours |

- Counts are whole numbers, 0 or more; hours are 0 to 9,999.9 with one decimal (1.5, or 1,5 typed).
- A row of a properties kind has no client fields, and the other way round; the database checks it.
- A blank box is 0.
- The month lock applies (PLT-015).

**Acceptance**
- Given hours typed "2,5", then 2.5 is saved; given "2.55", then it is refused.
- Given an Agent row with clients sourced filled in, then the database refuses it.

### RNT-SRC-002 Cards and rates
Status: draft · Source: SRS R-4.12.2, AC-12.1

Over the chosen months and person (or everyone):

- **Properties sourced** = the sum over Agent, Direct and Others, with each source's part.
- **Visit rate** = Σ visited ÷ Σ sourced, from the sums, never an average of row rates. "—" when nothing was sourced.
- **Deals** = deals on sourced properties (Clients' "deals closed" is not added).
- **Hours**: properties, clients, and both.
- **Productivity**: hours per property sourced, hours per deal, deals per 10 properties sourced, hours per client sourced.
- Each table also shows, per person and for the team: visit rate and average client visits per visited property (properties), visit rate and closed rate (clients).

**Acceptance**
- Given Agent 10 sourced / 4 visited and Direct 2 sourced / 2 visited, then the visit rate is 6 ÷ 12 = 50%, not the average of 40% and 100%.

### RNT-SRC-003 Who may see and enter what
Status: draft · Source: SRS §3.8 filters, R-4.12.3, AC-12.2 · see RNT-OV-007

| Action | Who |
|---|---|
| See everyone's rows | admin, manager, and a coordinator with "can enter data" |
| See own rows | everyone on the roster linked to a login |
| Enter any person's row, any month up to the running month | admin; manager with "can enter data" |
| Enter any person's row, the running month only | coordinator with "can enter data" |
| Enter own row, the running month only | everyone, executives included |

- No month after the running month can be entered.

**Acceptance**
- Given a Sales Executive, when they enter last month, then it is refused: only the running month is open to them.
- Given a manager who enters data, when they correct last month, then it is saved.

### RNT-SRC-004 The Sourcing tab
Status: draft · Source: SRS §3.8

- **Filters:** the app's month, a span of 1 or 3 months ending there, and a person (everyone, or one person, as far as the viewer may see).
- **Cards** (RNT-SRC-002), then the four tables: Agent, Direct, Others, Clients, one row per person and a team row.
- **Trend:** one line per month of the span: properties sourced by source, visit rate, hours per deal, clients sourced → visited → closed.
- **Enter** opens the person's month: the four kinds in one form, filled with what is saved.
