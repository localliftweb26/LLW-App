// check-sites: decides whether each business has a website.
// Cron mode (x-cron-secret): claims a batch from the queue and checks it in the background.
// Re-check mode (signed-in team member): checks one business now and returns the verdict.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { checkBusiness } from './check.js';
declare const EdgeRuntime: { waitUntil(p: Promise<unknown>): void };

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info', 'access-control-allow-methods': 'POST, OPTIONS' };
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'content-type': 'application/json' } });
const COLS = 'id,name,category,town,address,zip,phone,source_websites,socials,source_emails,sources,email,facebook,instagram';
const withTimeout = <T>(p: Promise<T>, ms: number) => Promise.race([p, new Promise<null>(r => setTimeout(() => r(null), ms))]);
const SLOW = { website_status: 'check', website: null, quality: null, website_evidence: [{ k: 'q', t: 'Check timed out', d: 'Their sites were too slow to answer; try a re-check' }] };

// deno-lint-ignore no-explicit-any
async function save(b: any, r: any) {
  // deno-lint-ignore no-explicit-any
  const row: any = { website_status: r.website_status, website: r.website, website_evidence: r.website_evidence, quality: r.quality, website_checked_at: new Date().toISOString() };
  if (r.email && !b.email) { row.email = r.email; row.email_source = r.email_source; }
  if (r.facebook && !b.facebook) row.facebook = r.facebook;
  if (r.instagram && !b.instagram) row.instagram = r.instagram;
  const { error } = await db.from('businesses').update(row).eq('id', b.id);
  if (error) console.error('save', b.id, error.message);
}

async function batch(n: number, conc: number) {
  const t0 = Date.now();
  const { data, error } = await db.rpc('claim_site_checks', { n });
  if (error) { console.error('claim', error.message); return; }
  // deno-lint-ignore no-explicit-any
  const rows: any[] = data || []; let i = 0; const tally: Record<string, number> = {};
  await Promise.all(Array.from({ length: Math.min(conc, rows.length) }, async () => {
    while (i < rows.length) {
      const b = rows[i++];
      try { const r = (await withTimeout(checkBusiness(b), 75000)) || SLOW; tally[r.website_status] = (tally[r.website_status] || 0) + 1; await save(b, r); }
      catch (e) { console.error('check', b.id, String(e)); }
    }
  }));
  console.log(JSON.stringify({ checked: rows.length, tally, ms: Date.now() - t0 }));
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  const body = await req.json().catch(() => ({}));

  const secret = req.headers.get('x-cron-secret');
  if (secret) {
    const { data: ok } = await db.rpc('check_sites_secret_ok', { s: secret });
    if (!ok) return json({ error: 'forbidden' }, 403);
    const n = Math.max(1, Math.min(Number(body.n) || 10, 30));
    EdgeRuntime.waitUntil(batch(n, 8));
    return json({ started: n }, 202);
  }

  const jwt = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const { data: u } = jwt ? await db.auth.getUser(jwt) : { data: null };
  if (!u?.user) return json({ error: 'Sign in first' }, 401);
  const { data: me } = await db.from('profiles').select('status').eq('id', u.user.id).maybeSingle();
  if (!me || me.status !== 'active') return json({ error: 'Not allowed' }, 403);
  if (!body.id) return json({ error: 'Missing business id' }, 400);
  const { data: b } = await db.from('businesses').select(COLS).eq('id', body.id).maybeSingle();
  if (!b) return json({ error: 'Business not found' }, 404);
  // deno-lint-ignore no-explicit-any
  const biz: any = b;
  biz.related_websites = [];
  if (biz.phone) {
    const { data: rel } = await db.from('businesses').select('source_websites').eq('phone', biz.phone).neq('id', biz.id);
    // deno-lint-ignore no-explicit-any
    biz.related_websites = [...new Set((rel || []).flatMap((x: any) => x.source_websites || []))];
  }
  const r = (await withTimeout(checkBusiness(biz), 110000)) || SLOW;
  await save(biz, r);
  return json(r);
});
