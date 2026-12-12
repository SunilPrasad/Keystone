// The login server function (PLT-011, PLT-008, ARC-006, SEC-012). NOT DEPLOYED YET: it needs a
// Supabase access token to deploy (`supabase functions deploy manage-login`).
//
// An admin of a team creates, resets, deactivates and reactivates username logins for that
// team. The caller's rights are checked again here; the secret key stays on the server. A new
// or reset login gets a temporary password shown once and never stored readable or logged.
//
// POST { action: 'create', teamId, username, name, role, canWrite }
// POST { action: 'reset' | 'deactivate' | 'reactivate', teamId, userId }
// → { ok: true, tempPassword? } or { error }
import { createClient } from 'npm:@supabase/supabase-js@2';

const USERNAME = /^[a-z0-9.]{3,30}$/;
const ROLES = ['admin', 'manager', 'coordinator', 'executive'];
// 14 characters without look-alikes (no 0/O, 1/l/I), as the setup script.
const ALPHABET = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info',
};

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });

function tempPassword(): string {
  const bytes = crypto.getRandomValues(new Uint32Array(14));
  return Array.from(bytes, (n) => ALPHABET[n % ALPHABET.length]).join('');
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { headers: CORS });
  if (request.method !== 'POST') return reply({ error: 'POST only.' }, 405);

  const url = Deno.env.get('SUPABASE_URL')!;
  const caller = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: request.headers.get('Authorization') ?? '' } },
  });
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

  const { data: me } = await caller.auth.getUser();
  if (!me.user) return reply({ error: 'Sign in first.' }, 401);
  const body = await request.json().catch(() => null);
  const teamId = body?.teamId;
  if (typeof teamId !== 'string') return reply({ error: 'Which team?' }, 400);

  // The caller must be an active admin of this team, with an active login (PLT-011).
  const { data: seat } = await admin
    .from('members')
    .select('tenant_id')
    .eq('team_id', teamId)
    .eq('user_id', me.user.id)
    .eq('role', 'admin')
    .eq('active', true)
    .maybeSingle();
  const { data: myLogin } = await admin
    .from('logins')
    .select('active')
    .eq('user_id', me.user.id)
    .maybeSingle();
  if (!seat || myLogin?.active === false)
    return reply({ error: 'Only an admin of this team.' }, 403);
  const tenantId = seat.tenant_id as string;

  const log = (action: string, targetUser: string, targetLabel: string) =>
    admin.from('login_log').insert({
      tenant_id: tenantId,
      team_id: teamId,
      by_user: me.user!.id,
      action,
      target_user: targetUser,
      target_label: targetLabel,
    });

  if (body.action === 'create') {
    const username = String(body.username ?? '')
      .trim()
      .toLowerCase();
    const name = String(body.name ?? '').trim();
    const role = String(body.role ?? '');
    const canWrite = body.canWrite === true && role !== 'executive';
    if (!USERNAME.test(username)) {
      return reply({ error: 'Usernames are 3–30 lower-case letters, digits and dots.' }, 400);
    }
    if (!name || name.length > 80) return reply({ error: 'A name, up to 80 characters.' }, 400);
    if (!ROLES.includes(role)) return reply({ error: 'Pick a role.' }, 400);
    const email = `${username}@users.keystone.internal`; // ARC-006
    const password = tempPassword();
    const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    if (created.error) {
      return reply(
        {
          error: /already/i.test(created.error.message)
            ? 'That username is taken.'
            : created.error.message,
        },
        400,
      );
    }
    const userId = created.data.user.id;
    const login = await admin
      .from('logins')
      .insert({
        user_id: userId,
        auth_method: 'password',
        username,
        must_change_password: true,
        created_by: me.user.id,
      });
    const member = login.error
      ? login
      : await admin.from('members').insert({
          tenant_id: tenantId,
          team_id: teamId,
          user_id: userId,
          email,
          name,
          role,
          can_write: canWrite,
        });
    if (member.error) {
      await admin.auth.admin.deleteUser(userId); // nothing half-made is left behind
      return reply({ error: member.error.message }, 400);
    }
    await log('create', userId, `${name} (${username})`);
    return reply({ ok: true, tempPassword: password });
  }

  // The other actions are on a login that belongs to someone in this team.
  const userId = String(body.userId ?? '');
  const { data: target } = await admin
    .from('members')
    .select('name, role, active')
    .eq('team_id', teamId)
    .eq('user_id', userId);
  if (!target?.length) return reply({ error: 'That person is not in this team.' }, 404);
  const label = target[0].name as string;

  switch (body.action) {
    case 'reset': {
      const password = tempPassword();
      const { error } = await admin.auth.admin.updateUserById(userId, { password });
      if (error) return reply({ error: error.message }, 400);
      await admin.from('logins').update({ must_change_password: true }).eq('user_id', userId);
      await log('reset', userId, label);
      return reply({ ok: true, tempPassword: password });
    }
    case 'deactivate': {
      // A team keeps at least one active admin (PLT-011).
      if (target.some((m) => m.role === 'admin' && m.active)) {
        const { count } = await admin
          .from('members')
          .select('id', { count: 'exact', head: true })
          .eq('team_id', teamId)
          .eq('role', 'admin')
          .eq('active', true);
        if ((count ?? 0) <= 1)
          return reply({ error: 'A team must keep at least one active admin.' }, 400);
      }
      await admin.auth.admin.updateUserById(userId, { ban_duration: '876000h' });
      await admin.from('logins').update({ active: false }).eq('user_id', userId);
      await log('deactivate', userId, label);
      return reply({ ok: true });
    }
    case 'reactivate': {
      await admin.auth.admin.updateUserById(userId, { ban_duration: 'none' });
      await admin.from('logins').update({ active: true }).eq('user_id', userId);
      await log('reactivate', userId, label);
      return reply({ ok: true });
    }
    default:
      return reply({ error: 'Unknown action.' }, 400);
  }
});
