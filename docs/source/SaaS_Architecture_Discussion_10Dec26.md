# Rentals Tracker as a Multi-Tenant SaaS: Architecture Discussion

| | |
|---|---|
| Date | 10-Dec-2026 |
| Starting point | `Rentals_Requirements_10Dec26_v2.md` (the as-is SRS of the LHS Rentals tracker) |
| Goal | Rebuild as a subscription product, multi-tenant from day one, with every requirement tracked through an AI-assisted build |

Cost figures are approximate list prices researched on 10-Dec-2026, in US dollars, excluding tax. Check the providers' calculators before committing.

---

## 1. Decisions so far

| Topic | Decision |
|---|---|
| Tenancy model | Shared tables. Every table has `tenant_id`; RLS checks the tenant first |
| Database | PostgreSQL (Supabase). Not MySQL, which has no row-level security |
| Sign-in | Supabase Auth. Tenant and role are added to the token by the Custom Access Token Hook, read from a `memberships` table |
| API | The generated Supabase API for simple reads; a backend (or database functions to start with) for writes, pay and billing |
| Hosting | Supabase Cloud for the pilot. Self-hosted Supabase or AWS later, without a rewrite |
| Requirement tracking | Markdown specs in the repository with requirement IDs; one GitHub issue per requirement; pull requests close their issues |
| First tenant | LHS, as a pilot |

---

## 2. Making the SRS work for AI-tracked building

The current SRS is a good description of how the LHS app behaves today. To drive an AI-assisted build it needs to become a spec of what to build, for many companies.

**Changes needed**

- **Give every requirement an ID.** §4 and §10 already have them (R-4.1.5, AC-3.1). Screens (§3), the data model and permissions do not.
- **Put acceptance criteria next to their requirement**, not in a separate section. One requirement plus its tests is a unit the AI can build and you can verify.
- **Move code citations out** (for example `deploy/index.html:725`). They point to the old code. Keep them in a "legacy evidence" appendix.
- **Split into one file per module.** AI agents work better on small, focused files.
- **Add a status to each requirement** (planned / in progress / built / tested). Each commit names the requirement IDs it covers.

**Suggested layout**

```
/specs
  00-vision-and-tenancy.md
  01-platform.md            (auth, billing, plans, roles)
  02-config-catalog.md
  03-security.md
  10-inventory.md
  11-deals.md
  12-funnel.md
  13-incentives.md
  ...
  traceability.md           (REQ → code → test → status)
CLAUDE.md                   (rule: every change cites REQ IDs and updates status)
```

§8 of the SRS (known bugs) stays as a "do not repeat" checklist.

---

## 3. Multi-tenancy

### 3.1 What changes

LHS-specific values in the SRS become per-tenant settings:

- the Tuesday weekly off, IST time zone, ₹ and Indian number formats, April–March financial year
- the 5×/7×/10× multiples, slab rates, five deal types, 15/30/45 band days
- role names (ASM/SE/SC) and pay formulas, which become configurable templates

New pieces needed:

- **Platform spec:** tenants, sign-up and onboarding, subscription plans and limits, billing, tenant admin, platform super-admin.
- **`tenant_id` on every table** and in every unique key. Today's `vertical` column only separates teams inside one company; teams become a level inside a tenant.
- **Configuration catalog:** every formerly hard-coded value, its default and who can change it. LHS's values become the starting template.

### 3.2 Tenancy options compared

| Model | How it works | Verdict |
|---|---|---|
| **Pool** (shared tables) | One database; every row has `tenant_id`; RLS isolates tenants | **Chosen.** Cheapest, one migration path, works with Supabase |
| **Bridge** (database per tenant on one server) | `CREATE DATABASE` per tenant on one Postgres instance | Not on Supabase: its Auth, API and Realtime are tied to one database. Migrations run N times; connection limits hurt at about 50–100 tenants; whole-server backups; single point of failure |
| **Silo** (separate instance per tenant) | Each tenant gets its own database server | Strongest isolation, but cost per tenant, N migrations, provisioning and cross-tenant reporting are hard. Keep as a future premium tier |

**How large SaaS companies do it** (from public engineering write-ups): Salesforce keeps customers in shared tables keyed by org ID, with customisation stored as metadata. Shopify groups shops into "pods" (database clusters holding many shops, keyed by shop ID). Slack shards by workspace. The common path: shared tables with a tenant ID → a routing layer → sharding into pods or cells as they grow → dedicated databases only as a paid enterprise tier.

**Keep the door open:** put the database connection behind a tenant lookup, keep `tenant_id` even if a tenant later moves to its own database, and test cross-tenant isolation automatically.

---

## 4. Security

### 4.1 Principle

Security never lives in the UI. Anyone can open the browser's developer tools, take their token and call the API directly. The UI may hide buttons for convenience only.

### 4.2 Layers

1. **Sign-in.** Supabase Auth with short-lived tokens; two-factor sign-in for owners and admins. The token carries tenant and role, added by the server.
2. **Database (main line).** RLS on every table, tenant first and then role. Deny by default. Treat null/unknown as "refuse" (bug B-27). Protect sensitive columns (fixed pay) with views or column grants. Validation in constraints and triggers.
3. **Server-side functions** for sensitive actions: marking paid, creating logins, billing, setting up tenants. They re-check permissions; the service key stays on the server. Check "admin of *this* tenant", not "admin anywhere" (bug B-22).
4. **Infrastructure.** HTTPS, encrypted backups, rate limiting, a firewall such as Cloudflare. If self-hosting, never expose the database port.
5. **Audit and monitoring.** Audit log and login log per tenant; alerts on unusual activity.
6. **Testing.** Automated tests that sign in as each role and tenant and try to read or change other people's data. Every attempt must fail. Penetration test before selling to larger customers.

### 4.3 Backend plus RLS

A backend makes business rules easier to write, test and keep in one place (it also fixes the "incentive worked out twice" problem, B-08). It also gives a versioned API and a home for billing webhooks, emails and tenant setup.

RLS still stays underneath as the safety net, because one forgotten `WHERE tenant_id = …` in a backend leaks data. **The backend must not connect as a superuser.** It sets the user's tenant and role on the connection for each request, so every query still passes through RLS.

```
Browser (UI only, no rules)
   ↓
Backend API: auth check, permissions, business rules, validation
   ↓  (connects per request with tenant and role set)
PostgreSQL: RLS on tenant_id, constraints, audit triggers
```

### 4.4 Stopping a signed-in user from touching other tenants' data (IDOR)

The attack: a genuine user edits the request (`/deals/123` → `/deals/456`, or `"tenant_id": "other-company"` in the body).

1. **The token can't be forged.** It is signed; changing a claim breaks the signature.
2. **Ignore the tenant in the request.** Take it only from the token. If a user picks a tenant, check it against their memberships on every request.
3. **Scope every lookup:** `WHERE id = :id AND tenant_id = :tokenTenant`. Return 404, not 403.
4. **Check ownership inside the tenant** (an SE may edit only deals they closed).
5. **Accept only allowed fields.** Drop `role`, `fixed`, `status`, `tenant_id` from bodies; tenant and owner fields never change after creation.
6. **RLS as the backstop** for any endpoint that forgets step 3.
7. **Revoke quickly.** Short token lifetimes (15–60 minutes) and an "is this login active" check on each request.
8. **Test it** for every endpoint.

### 4.5 Who generates the token

The **auth server** (Supabase Auth here; alternatives include Keycloak, Auth0, Amazon Cognito, Microsoft Entra) issues the token after checking credentials, signed with a key only it holds. The browser only stores and sends it. The backend can verify the signature but cannot create one.

```
1. User signs in (Google, or username + password)
2. Auth server checks the credentials
3. Auth server looks up tenant + role  (memberships table)
4. Auth server creates and signs the token
5. Browser sends the token with every request
6. Backend verifies the signature, then trusts the contents
```

Two tokens: a short-lived **access token** for every call, and a longer-lived **refresh token** to get a new one. Role or tenant changes take effect at the next refresh.

### 4.6 Supabase Custom Access Token Hook

Supabase runs this hook before issuing each token, and it can add custom claims. Available on the Free and Pro plans.

```sql
create function public.custom_access_token_hook(event jsonb)
returns jsonb language plpgsql stable as $$
declare
  claims jsonb := event->'claims';
  m record;
begin
  select tenant_id, role into m
  from public.memberships
  where user_id = (event->>'user_id')::uuid
    and is_active
  limit 1;

  claims := jsonb_set(claims, '{tenant_id}', to_jsonb(m.tenant_id));
  claims := jsonb_set(claims, '{app_role}',  to_jsonb(m.role));
  return jsonb_set(event, '{claims}', claims);
end $$;

grant execute on function public.custom_access_token_hook to supabase_auth_admin;
revoke execute on function public.custom_access_token_hook from authenticated, anon, public;
```

- In RLS: `tenant_id = (auth.jwt()->>'tenant_id')::uuid`.
- **Never take the tenant from `user_metadata`**: users can edit it from the browser. Use the hook or `app_metadata`.
- Users in several companies: store the chosen tenant in a table, update it when they switch, and refresh the session. The hook must always confirm a membership exists.

### 4.7 What RLS is

Row-Level Security is a PostgreSQL feature that decides, row by row, which rows each user may see or change. The database adds the policy's condition to every query on the table, so no app code or API call can bypass it.

```sql
alter table deals enable row level security;

create policy tenant_only on deals
  using (tenant_id = (auth.jwt()->>'tenant_id')::uuid);

create policy se_own on deals
  using (auth.jwt()->>'app_role' <> 'se' or closer_id = my_team_id());
```

Watch for: a policy per action (select, insert, update, delete); null treated as refuse; the service key and superuser connections skip RLS; test each role and tenant.

---

## 5. Supabase

### 5.1 What it is

A hosted backend platform built on PostgreSQL: database with RLS, Auth, an automatically generated API for every table (PostgREST), Realtime, file storage and edge functions. It is open source, so the same stack can be self-hosted.

**Data as an API.** Each table becomes an endpoint with no backend code:

```
GET    /rest/v1/deals?deal_date=gte.2026-11-01
POST   /rest/v1/deals
PATCH  /rest/v1/deals?id=eq.123
DELETE /rest/v1/deals?id=eq.123
POST   /rest/v1/rpc/incentive_mark_paid
```

Because the browser talks almost straight to the database, RLS is the only guard in that mode. Hence the mixed approach: the generated API for simple reads, your backend for writes and money.

### 5.2 Adoption and trust

- Founded 2020. June 2026: $500M Series F at a $10.5B valuation (Stripe's second investment; Salesforce Ventures joined); total funding over $1B.
- Over 250,000 customers and 9M+ developers (June 2026); over 13M developers by October 2026. Named customers include Superhuman, CTO.new, Sauna.ai and Mastra.
- SOC 2 Type 2 (audited annually), HIPAA, ISO 27001. Data encrypted at rest (AES-256) and in transit (TLS).
- The SOC 2 report and ISO certificate are available on Team and Enterprise plans only (Team reportedly from $599/month before compute). Needed only when enterprise customers ask for vendor security documents.
- Shared responsibility: Supabase secures the platform; RLS, keys and access rules are ours.

---

## 6. Hosting cost (starter setup, per month)

| Option | Approx. cost | Notes |
|---|---|---|
| **Supabase Cloud** | ~$25 | Auth, API, Realtime and operations included. **Chosen for the pilot** |
| AWS Lightsail | ~$20–27 | $5–12 app server + $15 managed PostgreSQL (1 GB RAM, 40 GB SSD) |
| AWS RDS | ~$35–55 | db.t4g.micro (~$15 in Mumbai, estimate) + storage + EC2/Fargate app. T4g charges extra if CPU stays above baseline |
| Azure | ~$30–35 | App Service B1 (~$13) + PostgreSQL Flexible B1ms (~$15–20, from memory). Azure DevOps is free for 5 users, then $6/user |
| Self-hosted VPS | ~$15–30 + your time | Self-hosted Supabase needs 4 GB RAM minimum, 8 GB recommended. Hetzner CX33 (4 cores, 8 GB) is €8.49 but in Europe and often unavailable; Indian/Singapore VPS ~$10–20 |
| Physical server in office | ₹60,000–1,50,000 one-off + UPS, static IP, power | Not recommended for a subscription product: outages take every customer offline |

**Notes**

- Moving off Supabase to plain Azure/AWS means building your own backend API and sign-in (for example Entra External ID or Cognito). That costs development time, not hosting money.
- Self-hosted Supabase is community-supported: patching, backups, restore tests, monitoring and outages become your job.
- Production with paying tenants (General Purpose database plus high availability) is roughly $150–300/month on any cloud.
- All options are PostgreSQL, so schema and RLS move across unchanged.

---

## 7. Tracking requirements in GitHub

| Feature | Use |
|---|---|
| Issue types | Epic, Requirement, Bug |
| Sub-issues | Module (Inventory) → Requirement (REQ-INV-012) → Task |
| Issue fields | Status, Module, Priority |
| Dependencies | Incentives blocked by Platform |
| Projects | Board, table or roadmap across all issues |
| "Closes #42" in a pull request | Closes the issue on merge; gives requirement → code traceability |

**Workflow:** the spec stays as markdown in the repo (source of truth, read by AI agents). Each requirement gets one issue titled with its ID, linking to the spec and listing acceptance criteria. The AI works issue by issue and each pull request closes its issue. Issues can be generated from the spec with a script.

---

## 8. Next steps

1. Restructure the SRS into module files with requirement IDs, acceptance criteria and status.
2. Write the Platform spec: tenants, memberships, roles, plans and limits, billing (Razorpay or Stripe), super-admin.
3. Build the configuration catalog of LHS-specific values that become tenant settings.
4. Write the Security spec: token hook, RLS rules, backend rules, tenant-isolation tests (checklist: B-22, B-27, B-28).
5. Set up the repo, CLAUDE.md and GitHub issues.
6. Lay the database foundation: `tenant_id` everywhere, RLS tenant-first, isolation tests.
7. Build in order: Platform and auth → config → Inventory and Deals → Home and Business → Incentives and pay.
8. Migrate LHS as the first tenant and run the pilot; then onboard the second customer.

---

## Sources

- Supabase: Custom Access Token Hook and Auth Hooks docs; Self-Hosting with Docker; SOC 2, HIPAA and Security pages
- Supabase Series F coverage (PR Newswire, IT Brief, Verdict, June–October 2026)
- GitHub: Issues features page; "Evolving GitHub Issues and Projects" changelog; Issue fields docs
- Azure: Azure DevOps pricing; Microsoft Q&A on App Service B1 pricing
- AWS: Lightsail billing FAQ; RDS for PostgreSQL pricing; Bytebase RDS price tables
- Hetzner: price adjustment page and 2026 price coverage (Northflank, Bitdoze)
