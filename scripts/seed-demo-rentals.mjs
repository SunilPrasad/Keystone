// Fills a company's Rentals team with sample data for demos and testing, on the TEST project only.
//
//   node scripts/seed-demo-rentals.mjs --company lhs [--reset]
//
// Creates: the team's Rentals settings (LHS defaults), a sample roster with fixed pay, typed
// history for Apr–Oct 2026, a finance budget, sample deals for Nov-2026 up to today, funnel counts,
// coordinators' targets x and closers' own counts. Names are made up.
// --reset first removes the team's existing Rentals data (deals, roster, months, settings).
// Refuses to run against any project other than the test project (D-026, D-027).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import pg from 'pg';

const TEST_PROJECT_REF = 'gcfmtcezozlgqqywtfuy';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const env = Object.fromEntries(
  readFileSync(join(root, '.env.local'), 'utf8')
    .split(/\r?\n/)
    .filter((l) => /^[A-Z_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]),
);
const args = process.argv.slice(2);
const company = args[args.indexOf('--company') + 1];
const reset = args.includes('--reset');
const ref = new URL(env.SUPABASE_URL).hostname.split('.')[0];
if (ref !== TEST_PROJECT_REF) {
  console.error(
    `Refused: sample data goes only into the test project (${TEST_PROJECT_REF}), not ${ref}.`,
  );
  process.exit(1);
}
if (!company || args.indexOf('--company') < 0) {
  console.error('Usage: node scripts/seed-demo-rentals.mjs --company <code> [--reset]');
  process.exit(1);
}

// ---------------------------------------------------------------------------------------------
// The sample data
// ---------------------------------------------------------------------------------------------
const settings = {
  'rentals.deal_types': [
    { name: 'Direct-Portfolio', share: 1 },
    { name: 'Direct-Open Market', share: 1 },
    { name: 'Intake', share: 0.5 },
    { name: 'Release', share: 0.5 },
    { name: 'Service', share: 0, no_brokerage: true },
  ],
  'rentals.deal_logging_start': { month: '2026-11-01' },
  'rentals.multiples': { threshold: 5, target: 7, excellent: 10 },
  'rentals.weekly_off': [2],
  'rentals.planning_net_per_deal': { amount: 20000 },
  'rentals.movein_ready_days': { days: 3 },
  'rentals.manager_sees_all_deals': { on: true },
  'rentals.manager_sees_salary_totals': { on: true },
  'rentals.manager_sees_individual_pay': { on: false },
  'rentals.benchmarks': {
    postings_leads: 8,
    lead_prospect: 0.4,
    prospect_visited: 0.4,
    snt_offer: 0.2,
    offer_deal: 0.75,
    band_low: 4,
    band_high: 6,
  },
  'rentals.plan.manager': { r1: 0.05, r2: 0.1, r3: 0.15, bonus: 5000 },
  'rentals.plan.executive': {
    multiples: { threshold: 5, target: 7, excellent: 10 },
    r1: 0.05,
    r2: 0.1,
    r3: 0.15,
    bonus: 5000,
  },
  'rentals.coordinator_plan': {
    t: 0.7,
    excl: 1.5,
    r1: 500,
    bonus: 5000,
    r2: 1000,
    r3: 1500,
    depth_gate: 5,
    agent_types: ['Release'],
    points: { 'Direct-Portfolio': 2, 'Direct-Open Market': 2, Intake: 1, Release: 1, Service: 1 },
  },
  'rentals.se_minimums': { active_offers: 2, hot_prospects: 10 },
};

// Funnel counts (spec 12). Team: month, postings, leads, prospects, visits scheduled.
const teamCounts = [
  ['2026-04-01', 26, 205, 78, 52],
  ['2026-05-01', 27, 214, 84, 55],
  ['2026-06-01', 25, 196, 72, 49],
  ['2026-07-01', 28, 221, 88, 58],
  ['2026-08-01', 29, 230, 91, 60],
  ['2026-09-01', 28, 226, 93, 61],
  ['2026-10-01', 27, 212, 80, 54],
  ['2026-11-01', 30, 236, 95, 63],
  ['2026-12-01', 12, 96, 37, 24],
];
// Coordinators (roster index): month, visited, S&T, offers, AGR visited, AGR S&T, AGR offers.
const coordinatorCounts = [
  [3, '2026-04-01', 31, 158, 25, 3, 7, 2],
  [3, '2026-05-01', 33, 170, 27, 4, 8, 2],
  [3, '2026-06-01', 29, 141, 23, 2, 5, 1],
  [3, '2026-07-01', 35, 182, 29, 4, 9, 3],
  [3, '2026-08-01', 36, 186, 30, 5, 10, 3],
  [3, '2026-09-01', 37, 192, 31, 4, 9, 2],
  [3, '2026-10-01', 32, 150, 26, 3, 6, 2],
  [3, '2026-11-01', 30, 156, 26, 3, 7, 2],
  [4, '2026-11-01', 9, 41, 6, 1, 2, 0],
  [3, '2026-12-01', 12, 64, 11, 2, 4, 1],
  [4, '2026-12-01', 7, 31, 5, 1, 1, 0],
];

// Postings balance (RNT-FUN-009, D-040): month, opening (start month only), added.
// Used comes from the team's postings above: Sep 70 − 28 = 42, Oct + 30 − 27 = 45, Nov + 25 − 30 = 40, Dec − 12 = 28.
const postingsBalance = [
  ['2026-09-01', 70, 0],
  ['2026-10-01', null, 30],
  ['2026-11-01', null, 25],
];

// Incentives (spec 16): each coordinator's monthly target x (roster index, from month, x).
const coordinatorTargets = [
  [3, '2026-04-01', 12],
  [4, '2026-11-01', 10],
];
// Closers' own day-end counts (spec 17): roster index, month, visited, S&T, offers, active offers, hot prospects.
const closerCounts = [
  [0, '2026-11-01', 18, 92, 9, 2, 11],
  [1, '2026-11-01', 24, 118, 13, 3, 12],
  [2, '2026-11-01', 20, 88, 10, 2, 9],
  [0, '2026-12-01', 7, 38, 4, 3, 10],
  [1, '2026-12-01', 10, 47, 6, 2, 8],
];

// name, designation, seat, joined, left, in Pod Pay, pay [from, fixed]...
const roster = [
  ['Asha Kulkarni', 'ASM', 'manager', '2026-04-01', null, true, [['2026-04-01', 35000]]],
  [
    'Ravi Deshmukh',
    'Sales Executive',
    'executive',
    '2026-04-01',
    null,
    true,
    [
      ['2026-04-01', 22000],
      ['2026-10-01', 25000],
    ],
  ],
  [
    'Kiran Patil',
    'Sales Executive',
    'executive',
    '2026-09-15',
    null,
    true,
    [['2026-09-01', 15000]],
  ],
  [
    'Meera Joshi',
    'Sales Coordinator',
    'coordinator',
    '2026-04-01',
    null,
    false,
    [['2026-04-01', 27000]],
  ],
  [
    'Nikhil More',
    'Sales Coordinator',
    'coordinator',
    '2026-11-16',
    null,
    false,
    [['2026-11-01', 24000]],
  ],
  [
    'Sameer Shaikh',
    'Sales Executive',
    'executive',
    '2026-04-01',
    '2026-08-31',
    true,
    [['2026-04-01', 20000]],
  ],
];

// month, brokerage, rented (before deal logging started)
const history = [
  ['2026-04-01', 285000, 12],
  ['2026-05-01', 312000, 14],
  ['2026-06-01', 268000, 11],
  ['2026-07-01', 341000, 15],
  ['2026-08-01', 365000, 16],
  ['2026-09-01', 402000, 17],
  ['2026-10-01', 310000, 14],
];

const places = [
  'Wakad',
  'Hinjewadi',
  'Pimple Saudagar',
  'Baner',
  'Aundh',
  'Balewadi',
  'Ravet',
  'Tathawade',
];
const flats = ['1BHK', '2BHK', '2BHK', '3BHK', '2BHK', '1BHK'];
const renters = [
  'A. Sharma',
  'P. Iyer',
  'S. Gupta',
  'R. Nair',
  'K. Reddy',
  'M. Verma',
  'T. Bose',
  'N. Rao',
  'V. Menon',
  'D. Kapoor',
  'J. Pillai',
  'H. Shah',
  'L. Das',
  'G. Mehta',
  'Y. Jain',
  'F. Khan',
  'B. Singh',
  'C. Pawar',
  'E. Naik',
  'U. Sethi',
];
// day, type, closer (roster index), gross, collected (days after deal, or null), paperwork done
const nov = [
  [2, 'Direct-Portfolio', 1, 30000, 6],
  [3, 'Direct-Open Market', 0, 28000, 5],
  [5, 'Intake', 2, 36000, 8],
  [6, 'Direct-Portfolio', 1, 25000, 4],
  [8, 'Release', 0, 40000, 9],
  [10, 'Direct-Portfolio', 2, 22000, 7],
  [12, 'Direct-Open Market', 1, 32000, 6],
  [13, 'Service', 0, 0, null],
  [15, 'Direct-Portfolio', 0, 35000, 5],
  [17, 'Intake', 1, 30000, 10],
  [19, 'Direct-Portfolio', 2, 24000, 6],
  [20, 'Direct-Open Market', 1, 27000, 4],
  [23, 'Direct-Portfolio', 0, 38000, 7],
  [24, 'Release', 2, 34000, null],
  [26, 'Direct-Portfolio', 1, 26000, 3],
  [27, 'Direct-Open Market', 0, 30000, null],
  [28, 'Direct-Portfolio', 2, 23000, null],
  [30, 'Intake', 1, 28000, null],
];
const dec = [
  [1, 'Direct-Portfolio', 1, 31000, 5],
  [2, 'Direct-Open Market', 0, 29000, 6],
  [4, 'Intake', 2, 38000, null],
  [5, 'Direct-Portfolio', 1, 27000, null],
  [7, 'Direct-Portfolio', 0, 33000, null],
  [8, 'Release', 2, 36000, null],
  [9, 'Direct-Open Market', 1, 25000, null],
  [10, 'Service', 0, 0, null],
  [11, 'Direct-Portfolio', 2, 30000, null],
];

// ---------------------------------------------------------------------------------------------
const db = new pg.Client({
  host: `db.${ref}.supabase.co`,
  port: 5432,
  user: 'postgres',
  password: env.SUPABASE_DB_PASSWORD,
  database: 'postgres',
  ssl: { rejectUnauthorized: false },
});
await db.connect();
try {
  await db.query('begin');
  const team = (
    await db.query(
      `select t.id, t.tenant_id from public.teams t join public.tenants c on c.id = t.tenant_id
      where c.code = $1 and t.team_type = 'rentals' order by t.created_at limit 1`,
      [company],
    )
  ).rows[0];
  if (!team) throw new Error(`No Rentals team for company "${company}".`);
  const T = [team.tenant_id, team.id];

  const has = (
    await db.query(`select count(*)::int n from public.rentals_roster where team_id = $1`, [
      team.id,
    ])
  ).rows[0].n;
  if (has && !reset)
    throw new Error('This team already has Rentals data. Run with --reset to replace it.');
  if (reset) {
    await db.query(`delete from public.month_locks where team_id = $1`, [team.id]);
    for (const t of [
      'rentals_deals',
      'rentals_team_counts',
      'rentals_postings_balance',
      'rentals_coordinator_counts',
      'rentals_closer_counts',
      'rentals_coordinator_targets',
      'rentals_coordinator_shares',
      'rentals_roster_pay',
      'rentals_months',
      'rentals_budgets',
      'rentals_roster',
    ]) {
      await db.query(`delete from public.${t} where team_id = $1`, [team.id]);
    }
    await db.query(`delete from public.settings where team_id = $1 and key like 'rentals.%'`, [
      team.id,
    ]);
  }

  for (const [key, value] of Object.entries(settings)) {
    await db.query(
      `insert into public.settings (tenant_id, team_id, key, from_month, value) values ($1,$2,$3,'2026-04-01',$4)`,
      [...T, key, JSON.stringify(value)],
    );
  }

  const ids = [];
  for (const [name, designation, seat, joined, left, pod, pay] of roster) {
    const id = (
      await db.query(
        `insert into public.rentals_roster (tenant_id, team_id, name, designation, seat, joined_on, left_on, in_pod_pay)
       values ($1,$2,$3,$4,$5,$6,$7,$8) returning id`,
        [...T, name, designation, seat, joined, left, pod],
      )
    ).rows[0].id;
    ids.push(id);
    for (const [from, fixed] of pay) {
      await db.query(
        `insert into public.rentals_roster_pay (tenant_id, team_id, roster_id, from_month, fixed) values ($1,$2,$3,$4,$5)`,
        [...T, id, from, fixed],
      );
    }
  }

  for (const [month, amount, rented] of history) {
    await db.query(
      `insert into public.rentals_months (tenant_id, team_id, month, history_brokerage, history_rented) values ($1,$2,$3,$4,$5)`,
      [...T, month, amount, rented],
    );
  }

  // Finance budget for the year (admins only): ₹5,00,000 a month to Sep, ₹5,50,000 from Oct.
  for (let i = 0; i < 12; i++) {
    const y = 2026 + Math.floor((3 + i) / 12),
      m = ((3 + i) % 12) + 1;
    await db.query(
      `insert into public.rentals_budgets (tenant_id, team_id, month, amount) values ($1,$2,$3,$4)`,
      [...T, `${y}-${String(m).padStart(2, '0')}-01`, m >= 10 || m <= 3 ? 550000 : 500000],
    );
  }

  for (const [month, postings, leads, prospects, scheduled] of teamCounts) {
    // Not marked verified: only a signed-in admin can do that (RNT-FUN-001).
    await db.query(
      `insert into public.rentals_team_counts (tenant_id, team_id, month, postings, leads, prospects, scheduled)
                    values ($1,$2,$3,$4,$5,$6,$7)`,
      [...T, month, postings, leads, prospects, scheduled],
    );
  }
  for (const [
    ix,
    month,
    visited,
    snt,
    offers,
    agrVisited,
    agrSnt,
    agrOffers,
  ] of coordinatorCounts) {
    await db.query(
      `insert into public.rentals_coordinator_counts (tenant_id, team_id, roster_id, month, visited, snt, offers, agr_visited, agr_snt, agr_offers)
                    values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [...T, ids[ix], month, visited, snt, offers, agrVisited, agrSnt, agrOffers],
    );
  }

  for (const [month, opening, added] of postingsBalance) {
    await db.query(
      `insert into public.rentals_postings_balance (tenant_id, team_id, month, opening, added) values ($1,$2,$3,$4,$5)`,
      [...T, month, opening, added],
    );
  }
  for (const [ix, from, x] of coordinatorTargets) {
    await db.query(
      `insert into public.rentals_coordinator_targets (tenant_id, team_id, roster_id, from_month, x) values ($1,$2,$3,$4,$5)`,
      [...T, ids[ix], from, x],
    );
  }
  for (const [ix, month, visited, snt, offers, active, hot] of closerCounts) {
    await db.query(
      `insert into public.rentals_closer_counts (tenant_id, team_id, roster_id, month, visited, snt, offers, active_offers, hot_prospects)
                    values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [...T, ids[ix], month, visited, snt, offers, active, hot],
    );
  }

  const shareOf = (type) => settings['rentals.deal_types'].find((t) => t.name === type).share;
  const today = new Date().toISOString().slice(0, 10);
  let n = 0;
  for (const [month, list] of [
    ['2026-11', nov],
    ['2026-12', dec],
  ]) {
    for (const [day, type, closerIx, gross, collectedAfter] of list) {
      const date = `${month}-${String(day).padStart(2, '0')}`;
      if (date > today) continue;
      const add = (d, k) => new Date(Date.parse(d) + k * 86400000).toISOString().slice(0, 10);
      const collected = collectedAfter == null ? null : add(date, collectedAfter);
      const moveIn = add(date, 3 + (n % 9));
      // One December deal names no coordinator, so the "unassigned" flag shows (RNT-FUN-002).
      const coordinator =
        date === '2026-12-09' ? null : date >= '2026-11-16' ? ids[3 + (n % 2)] : ids[3];
      await db.query(
        `insert into public.rentals_deals (tenant_id, team_id, property, renter, deal_type, closer_id, coordinator_id,
           gross, share, deal_date, collected_on, move_in, maintenance_done, paperwork_done, zoho_ref)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
        [
          ...T,
          `${flats[n % flats.length]} ${places[n % places.length]} – Flat ${101 + n * 7}`,
          renters[n % renters.length],
          type,
          ids[closerIx],
          coordinator,
          gross,
          shareOf(type),
          date,
          collected && collected <= today ? collected : null,
          moveIn,
          n % 3 === 0 ? null : date,
          n % 4 === 0 ? null : date,
          `IV-${41200 + n}`,
        ],
      );
      n++;
    }
  }
  await db.query('commit');
  console.log(
    `Sample data added to "${company}" Rentals: ${roster.length} roster rows, ${history.length} history months, ${n} deals, ` +
      `${teamCounts.length} months of team counts, ${coordinatorCounts.length} coordinator months, ` +
      `${coordinatorTargets.length} coordinator targets, ${closerCounts.length} closer months.`,
  );
} catch (e) {
  await db.query('rollback');
  console.error('Nothing was changed:', e.message);
  process.exitCode = 1;
} finally {
  await db.end();
}
