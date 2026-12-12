// Creates a company, its first team and its first admin (a username login). PLT-011.
//
//   node scripts/create-company.mjs --code lhs --name "LHS" --team "Rentals" \
//        --admin-username sunil --admin-name "Sunil Prasad"
//
// Connects with SUPABASE_DB_PASSWORD from .env.local. Everything runs in one transaction: either
// all of it is created or none of it. The temporary password is printed once and never stored
// in readable form; the admin must change it at first sign-in.
import { randomInt, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import pg from 'pg';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const env = Object.fromEntries(
  readFileSync(join(root, '.env.local'), 'utf8')
    .split(/\r?\n/)
    .filter((l) => /^[A-Z_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]),
);

const args = {};
for (let i = 2; i < process.argv.length; i += 2)
  args[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
const need = ['code', 'name', 'team', 'admin-username', 'admin-name'];
const missing = need.filter((k) => !args[k]);
if (missing.length) {
  console.error(`Missing: ${missing.map((k) => '--' + k).join(', ')}`);
  process.exit(1);
}
if (!env.SUPABASE_DB_PASSWORD) {
  console.error('SUPABASE_DB_PASSWORD is not set in .env.local');
  process.exit(1);
}

const username = args['admin-username'];
const email = `${username}@users.keystone.internal`; // ARC-006: a username signs in as this address
const ref = new URL(env.SUPABASE_URL).hostname.split('.')[0];

// 14 characters from a set without look-alikes (no 0/O, 1/l/I).
const alphabet = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const tempPassword = Array.from({ length: 14 }, () => alphabet[randomInt(alphabet.length)]).join(
  '',
);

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
  const tenant = (
    await db.query(`insert into public.tenants (code, name) values ($1, $2) returning id`, [
      args.code,
      args.name,
    ])
  ).rows[0].id;
  const team = (
    await db.query(
      `insert into public.teams (tenant_id, name, team_type) values ($1, $2, 'rentals') returning id`,
      [tenant, args.team],
    )
  ).rows[0].id;

  const userId = randomUUID();
  await db.query(
    `insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                             raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                             confirmation_token, recovery_token, email_change_token_new, email_change)
     values ('00000000-0000-0000-0000-000000000000', $1, 'authenticated', 'authenticated', $2,
             extensions.crypt($3, extensions.gen_salt('bf', 10)), now(),
             '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '')`,
    [userId, email, tempPassword],
  );
  await db.query(
    `insert into auth.identities (id, user_id, provider_id, provider, identity_data, created_at, updated_at)
     values (gen_random_uuid(), $1::uuid, $3::text, 'email',
             jsonb_build_object('sub', $3::text, 'email', $2::text, 'email_verified', true), now(), now())`,
    [userId, email, userId],
  );
  await db.query(
    `insert into public.logins (user_id, auth_method, username, must_change_password) values ($1, 'password', $2, true)`,
    [userId, username],
  );
  await db.query(
    `insert into public.members (tenant_id, team_id, user_id, email, name, role, can_write)
     values ($1, $2, $3, $4, $5, 'admin', true)`,
    [tenant, team, userId, email, args['admin-name']],
  );
  await db.query('commit');

  console.log(
    `Created company "${args.name}" (${args.code}), team "${args.team}", admin "${args['admin-name']}".`,
  );
  console.log(`Username: ${username}`);
  console.log(`Temporary password (shown once): ${tempPassword}`);
} catch (e) {
  await db.query('rollback');
  console.error('Nothing was created:', e.message);
  process.exitCode = 1;
} finally {
  await db.end();
}
