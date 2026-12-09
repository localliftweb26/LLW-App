// team: owner/admin tools that need the admin API. Changing perms, towns and categories goes
// straight through the database (RLS + guard triggers); this function only adds, locks and resets accounts.
// Temporary passwords are typed by the owner in the app; they pass through here once and are never stored.
import { createClient } from 'npm:@supabase/supabase-js@2';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } });
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info', 'access-control-allow-methods': 'POST, OPTIONS' };
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'content-type': 'application/json' } });
const fail = (msg: string, s = 400) => json({ error: msg }, s);
const PERMS = ['work', 'outreach', 'book', 'clock'];
const PAY = ['pct_on', 'pct', 'flat_on', 'flat', 'book_on', 'book', 'hour_on', 'hour'];
// deno-lint-ignore no-explicit-any
const pick = (o: any, keys: string[]) => Object.fromEntries(keys.filter(k => o && k in o).map(k => [k, o[k]]));
const strs = (a: unknown) => Array.isArray(a) ? a.map(String).slice(0, 50) : undefined;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return fail('POST only', 405);
  const b = await req.json().catch(() => ({}));

  // First run only: creates the owner account with the one-time setup code
  if (b.action === 'bootstrap') {
    const { data: ok } = await db.rpc('owner_setup_ok', { c: String(b.code || '') });
    if (!ok) return fail('That setup code isn’t right, or the owner account already exists', 403);
    const email = String(b.email || '').trim().toLowerCase(), password = String(b.password || ''), name = String(b.name || '').trim().slice(0, 80);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !name) return fail('Enter your name and a valid email');
    if (password.length < 10) return fail('Use a password with at least 10 characters');
    const { error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { name } });
    if (error) return fail(/already/i.test(error.message) ? 'That email already has an account' : 'Couldn’t create the account');
    await db.from('system_secrets').delete().eq('name', 'owner_setup');
    return json({ ok: true });
  }

  const jwt = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const { data: u } = jwt ? await db.auth.getUser(jwt) : { data: null };
  if (!u?.user) return fail('Sign in first', 401);
  const { data: me } = await db.from('profiles').select('id,role,status,name').eq('id', u.user.id).maybeSingle();
  if (!me || me.status !== 'active' || (me.role !== 'owner' && me.role !== 'admin')) return fail('Only the owner or an admin can manage the team', 403);
  const log = (text: string) => db.from('activities').insert({ actor: me.id, kind: 'system', text });

  if (b.action === 'create') {
    const email = String(b.email || '').trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail('Enter a valid email');
    const role = b.role === 'admin' ? 'admin' : 'member';
    if (role === 'admin' && me.role !== 'owner') return fail('Only the owner can add admins', 403);
    const password = String(b.password || '');
    if (password.length < 10) return fail('The temporary password needs at least 10 characters');
    const name = String(b.name || '').slice(0, 80), title = String(b.title || '').slice(0, 80);
    const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, app_metadata: { llw_invited: 'true', llw_role: role }, user_metadata: { name, title } });
    if (error || !data?.user) return fail(/already/i.test(error?.message || '') ? 'Someone already uses that email' : 'Couldn’t create the account');
    const id = data.user.id;
    // deno-lint-ignore no-explicit-any
    const patch: any = {};
    if (b.perms) patch.perms = Object.fromEntries(PERMS.map(k => [k, !!b.perms[k]]));
    if (strs(b.towns)) patch.towns = strs(b.towns);
    if (strs(b.cats)) patch.cats = strs(b.cats);
    if (Object.keys(patch).length) await db.from('profiles').update(patch).eq('id', id);
    if (b.pay) await db.from('pay_rates').update(pick(b.pay, PAY)).eq('profile_id', id);
    await log('added ' + (name || email) + ' to the team');
    return json({ id });
  }

  const id = String(b.id || '');
  const { data: t } = id ? await db.from('profiles').select('id,role,status,name,email').eq('id', id).maybeSingle() : { data: null };
  if (!t) return fail('Team member not found', 404);
  if (t.role === 'owner') return fail('The owner account can’t be changed here', 403);
  if (t.role === 'admin' && me.role !== 'owner') return fail('Only the owner can change an admin', 403);
  if (t.id === me.id) return fail('You can’t do that to your own account');

  if (b.action === 'reset_password') {
    const password = String(b.password || '');
    if (password.length < 10) return fail('The temporary password needs at least 10 characters');
    const { error } = await db.auth.admin.updateUserById(id, { password });
    if (error) return fail('Couldn’t reset the password');
    await log('reset the password for ' + (t.name || t.email));
    return json({ ok: true });
  }
  if (b.action === 'remove') {
    const { error } = await db.auth.admin.updateUserById(id, { ban_duration: '876000h' });
    if (error) return fail('Couldn’t lock the account');
    await db.from('profiles').update({ status: 'removed' }).eq('id', id);
    await db.from('businesses').update({ assignee: null }).eq('assignee', id);
    await log('removed ' + (t.name || t.email) + ' from the team');
    return json({ ok: true });
  }
  if (b.action === 'restore') {
    const { error } = await db.auth.admin.updateUserById(id, { ban_duration: 'none' });
    if (error) return fail('Couldn’t unlock the account');
    await db.from('profiles').update({ status: 'active' }).eq('id', id);
    await log('brought back ' + (t.name || t.email));
    return json({ ok: true });
  }
  return fail('Unknown action');
});
