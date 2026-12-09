/* Live data layer: sign-in, loading, real-time updates and saving through Supabase.
   It fills the same D object the screens were designed around. */
var SB_URL = 'https://hyxqxmdmwcqbaojjwldd.supabase.co', SB_KEY = 'sb_publishable_ZXbSQEr2ijiAVJyW4D_cSg_LvSgvYDc';
var sb = supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
var KIND_IN = { photoshoot: 'Photoshoot', sales_call: 'Sales call', site_visit: 'Site visit' }, KIND_OUT = { 'Photoshoot': 'photoshoot', 'Sales call': 'sales_call', 'Site visit': 'site_visit' };
var CSTATE = { building: 'Building', active: 'Active', paused: 'Paused' };
var FOOTER = ['Local Lift Web', '(985) 400-7595 · localliftweb@gmail.com', 'localliftwebmarketing.com · Instagram @localliftweb', '586 Jessica Way, Covington, LA 70435', '', 'Marketing email from Local Lift Web. If you don’t want to hear from us again, just reply stop and you won’t hear from us again.'];
var LIGHT = 'id,name,category,town,address,zip,phone,lat,lon,website_status,website,quality,email,email_source,instagram,facebook,owner_name,owner_source,pipeline,outreach_step,last_contact_at,assignee,lead_type,lead_note,website_checked_at,delete_flag,delete_flagged_by,contacted_by';

var D = {
  biz: [], idx: {}, TEAM: [], BOOK: [], CLIENTS: [], FEED: [], ALERTS: [], TIME: [], PAYOUTS: [], REV: [], SERIES: [], CATS: [],
  TOWNS: [['Covington', 30.475, -90.100], ['Mandeville', 30.372, -90.066], ['Slidell', 30.288, -89.781], ['Madisonville', 30.408, -90.157], ['Abita Springs', 30.478, -90.038],
    ['Lacombe', 30.322, -89.943], ['Pearl River', 30.376, -89.748], ['Folsom', 30.628, -90.190], ['Bush', 30.598, -89.900]],
  camp: null, guestOn: true, notif: { push: false, email: true }, READ: {},
  OUT: [], INBOX: {}, TPL: []
};
var NOBIZ = { id: '', name: '', cat: '', town: '', address: '', phone: '', ws: 'wait', lat: 30.4, lon: -90, step: 0 };
var NOONE = { id: '', name: 'LLW', title: '', role: 'viewer', email: '', perms: {}, towns: [], cats: [], pay: {} };

function igHandle(u){ var m = String(u || '').match(/instagram\.com\/([^/?#]+)/i); return m ? '@' + m[1] : String(u || ''); }
function ts(x){ return x ? Date.parse(x) : null; }
function mapBiz(r, b){
  b = b || {};
  b.id = r.id; b.name = r.name || 'Unnamed business'; b.cat = r.category || 'Other'; b.town = r.town || ''; b.lat = r.lat; b.lon = r.lon;
  b.address = r.address || ''; b.phone = r.phone || ''; b.zip = r.zip || '';
  b.ws = r.website_status === 'unknown' || !r.website_status ? 'wait' : r.website_status;
  b.site = r.website || null; b.q = r.quality && r.quality.score != null ? r.quality : null; b.checkedAt = ts(r.website_checked_at);
  if (r.website_evidence) b.ev = r.website_evidence.map(function(e){ return [e.k, e.t, e.d]; });
  b.email = r.email ? { addr: r.email, src: r.email_source || 'Business listing' } : null;
  b.owner = r.owner_name ? { name: r.owner_name, src: r.owner_source || '' } : null;
  b.ig = r.instagram ? { handle: igHandle(r.instagram), url: r.instagram } : null; b.fb = r.facebook || null;
  b.pipe = r.pipeline || 'new';
  b.status = r.pipeline === 'queued' ? 'queued' : r.pipeline === 'outreach' || r.pipeline === 'replied' ? 'outreach' : r.pipeline === 'client' ? 'client' : r.pipeline === 'followup' ? 'followup' : r.pipeline === 'contacted' ? 'contacted' : null;
  b.flag = !!r.delete_flag; b.flagBy = r.delete_flagged_by || null; b.touchedBy = r.contacted_by || null;
  b.replied = r.pipeline === 'replied' ? 'Replied' : null; b.step = r.outreach_step || 0; b.sentAt = ts(r.last_contact_at);
  b.assignee = r.assignee || null; b.lead = r.lead_type || 'local'; b.leadNote = r.lead_note || '';
  return b;
}
function upsertBiz(r){ var b = D.idx[r.id]; if (b) mapBiz(r, b); else { b = mapBiz(r); D.biz.push(b); D.idx[b.id] = b; } return b; }
function mapPerson(p, rate, old){
  var x = old || {}; rate = rate || {};
  var pr = p.perms || {}, any = pr.work || pr.outreach || pr.book || pr.clock;
  x.id = p.id; x.name = p.name || p.email; x.email = p.email; x.dbRole = p.role; x.status = p.status;
  x.title = p.title || (p.role === 'owner' ? 'Owner' : p.role === 'admin' ? 'Admin' : 'Team member');
  x.role = p.role === 'owner' ? 'owner' : p.role === 'admin' ? 'admin' : any ? 'staff' : 'viewer';
  x.last = ts(p.last_seen) || ts(p.created_at); x.perms = { work: pr.work ? 1 : 0, outreach: pr.outreach ? 1 : 0, book: pr.book ? 1 : 0, clock: pr.clock ? 1 : 0, autosend: pr.autosend ? 1 : 0 };
  x.towns = p.towns || []; x.cats = p.cats || [];
  if (rate.profile_id) x.pay = { pct: { on: rate.pct_on ? 1 : 0, v: +rate.pct }, flat: { on: rate.flat_on ? 1 : 0, v: +rate.flat }, book: { on: rate.book_on ? 1 : 0, v: +rate.book }, hour: { on: rate.hour_on ? 1 : 0, v: +rate.hour } };
  else if (!x.pay) x.pay = {};
  return x;
}
function mapAct(a){ return { id: a.id, at: ts(a.at), who: a.actor, kind: a.kind, text: a.text || '', biz: a.business_id, amt: a.amount ? Number(a.amount) : 0 }; }
function mapBook(k){ return { id: k.id, at: ts(k.starts_at), kind: KIND_IN[k.kind] || k.kind, biz: k.business_id, who: k.assignee, mins: k.minutes || 30, notes: k.notes || '' }; }
function mapClient(c){ return { id: c.id, biz: c.business_id, name: c.name || '', plan: c.plan || '', setup: +c.setup_fee || 0, monthly: +c.monthly || 0, by: c.closed_by, offer: c.offer || '', since: c.since ? new Date(c.since + 'T12:00:00').getTime() : Date.now(), state: CSTATE[c.status] || 'Building' }; }
function mapNote(n){ return { id: n.id, biz: n.business_id, kind: n.kind, status: n.title || 'Update', text: n.body || '', at: ts(n.created_at), seen: !!D.READ[n.id] }; }
function clockOf(pid){ var e = D.TIME.filter(function(t){ return t.profile_id === pid && !t.clock_out; })[0]; return e ? ts(e.clock_in) : null; }
function refreshClocks(){ D.TEAM.forEach(function(p){ p.clockIn = clockOf(p.id); }); }
function hoursIn(pid, a, b){ var now = Date.now(); return D.TIME.filter(function(t){ return t.profile_id === pid; }).reduce(function(s, t){ var i = Math.max(a, ts(t.clock_in)), o = Math.min(b, t.clock_out ? ts(t.clock_out) : now); return s + Math.max(0, o - i) / 3600e3; }, 0); }
function ymd(t){ var d = new Date(t); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
function buildRev(){
  var out = [], now = new Date();
  for (var m = 11; m >= 0; m--) {
    var s = new Date(now.getFullYear(), now.getMonth() - m, 1).getTime(), e = new Date(now.getFullYear(), now.getMonth() - m + 1, 1).getTime();
    var v = D.CLIENTS.reduce(function(t, c){ return t + (c.since >= s && c.since < e ? c.setup : 0) + (c.since < e && c.state !== 'Paused' ? c.monthly : 0); }, 0);
    out.push({ label: new Date(s).toLocaleDateString('en-US', { month: 'short' }), v: Math.round(v) });
  }
  D.REV = out;
}
function buildCats(){ var c = {}; D.biz.forEach(function(b){ if (b.lead === 'local') c[b.cat] = (c[b.cat] || 0) + 1; }); D.CATS = Object.keys(c).sort(function(a, b){ return c[b] - c[a]; }).slice(0, 80).sort(); }
function checker(){ var t = 0, d = 0; D.biz.forEach(function(b){ if (b.lead === 'local') { t++; if (b.ws !== 'wait') d++; } }); return { done: d, total: t }; }
function setting(k, v){ if (k === 'guest_on') D.guestOn = v !== false; else if (k === 'notify') D.notif = Object.assign({ push: false, email: true }, v || {}); else if (k === 'campaign') D.camp = v; else if (k === 'vapid_public') D.vapid = v; }

async function loadBiz(say){
  var size = 1000, first = await sb.from('businesses').select(LIGHT, { count: 'exact' }).order('id').range(0, size - 1);
  if (first.error) throw first.error;
  var total = first.count || first.data.length, jobs = [], rows = first.data, got = rows.length;
  say('Loading ' + fmtN(total) + ' businesses');
  for (var s = size; s < total; s += size) jobs.push(sb.from('businesses').select(LIGHT).order('id').range(s, s + size - 1).then(function(r){ if (r.error) throw r.error; got += r.data.length; say('Loading businesses · ' + Math.min(99, Math.round(got / total * 100)) + '%'); return r.data; }));
  (await Promise.all(jobs)).forEach(function(d){ rows = rows.concat(d); });
  D.biz = []; D.idx = {}; rows.forEach(upsertBiz); buildCats();
}
async function loadRest(meId){
  var since = new Date(Date.now() - 70 * 864e5).toISOString();
  var r = await Promise.all([
    sb.from('profiles').select('*').neq('status', 'removed'), sb.from('pay_rates').select('*'), sb.from('time_entries').select('*').gte('clock_in', since),
    sb.from('activities').select('*').order('at', { ascending: false }).limit(400), sb.from('bookings').select('*').gte('starts_at', since).order('starts_at'),
    sb.from('clients').select('*').order('since', { ascending: false }), sb.from('notifications').select('*').order('created_at', { ascending: false }).limit(150),
    sb.from('notification_reads').select('notification_id').eq('profile_id', meId), sb.from('settings').select('*'), sb.from('payouts').select('*')]);
  r.forEach(function(x){ if (x.error) console.warn(x.error.message); });
  var rates = {}; (r[1].data || []).forEach(function(x){ rates[x.profile_id] = x; });
  D.TEAM = (r[0].data || []).map(function(p){ return mapPerson(p, rates[p.id]); }).sort(function(a, b){ return (a.dbRole === 'owner' ? -1 : 0) - (b.dbRole === 'owner' ? -1 : 0) || a.name.localeCompare(b.name); });
  D.TIME = r[2].data || []; refreshClocks();
  D.FEED = (r[3].data || []).map(mapAct);
  D.BOOK = (r[4].data || []).filter(function(k){ return k.status !== 'cancelled'; }).map(mapBook);
  D.CLIENTS = (r[5].data || []).map(mapClient); buildRev();
  D.READ = {}; (r[7].data || []).forEach(function(x){ D.READ[x.notification_id] = 1; });
  D.ALERTS = (r[6].data || []).map(mapNote);
  (r[8].data || []).forEach(function(s){ setting(s.key, s.value); });
  D.PAYOUTS = r[9].data || [];
  // outbox, sending inboxes, text templates
  var r2 = await Promise.all([sb.from('inboxes').select('*'), sb.from('outbox').select('*').in('status', ['review', 'approved', 'sending']).order('created_at', { ascending: false }).limit(600),
    sb.from('outbox').select('*').gte('created_at', new Date(Date.now() - 14 * 864e5).toISOString()).order('created_at', { ascending: false }).limit(600), sb.from('text_templates').select('*').order('sort')]);
  r2.forEach(function(x){ if (x.error) console.warn(x.error.message); });
  D.INBOX = {}; (r2[0].data || []).forEach(function(x){ D.INBOX[x.profile_id] = mapInbox(x); });
  var seenOut = {}; D.OUT = (r2[1].data || []).concat(r2[2].data || []).filter(function(x){ if (seenOut[x.id]) return false; seenOut[x.id] = 1; return true; }).map(function(x){ return mapOut(x); });
  D.TPL = r2[3].data || [];
}
function mapInbox(x, o){ o = o || {}; o.pid = x.profile_id; o.email = x.email; o.status = x.status; o.auto = !!x.auto; o.warm = x.warm_start ? Date.parse(x.warm_start + 'T12:00:00') : null; o.seen = ts(x.last_seen); return o; }
function mapOut(r, o){ o = o || {}; o.id = r.id; o.biz = r.business_id; o.sender = r.sender; o.to = r.to_email; o.subject = r.subject; o.body = r.body; o.step = r.step; o.status = r.status;
  o.edited = !!r.edited; o.error = r.error || ''; o.at = ts(r.created_at); o.sentAt = ts(r.sent_at); return o; }

/* ---------- real time ---------- */
var SOON = null, DIRTY = false;
function typing(){ var a = document.activeElement; return a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && a.closest('#main'); }
function soon(ms){
  clearTimeout(SOON);
  SOON = setTimeout(function(){
    if (screen !== 'app') return;
    if (document.querySelector('.sheet.on') || typing() || document.hidden) { DIRTY = true; return soon(4000); }
    DIRTY = false; buildNav();
    if (view === 'finder') refreshList(); else rerender();
  }, ms || 1200);
}
function flash(){ var ld = $('liveDot'); if (ld) { ld.classList.remove('flash'); void ld.offsetWidth; ld.classList.add('flash'); } }
function live(){
  var ch = sb.channel('llw-live');
  ch.on('postgres_changes', { event: '*', schema: 'public', table: 'businesses' }, function(p){
    if (p.eventType === 'DELETE') { var o = D.idx[p.old.id]; if (o) { D.biz.splice(D.biz.indexOf(o), 1); delete D.idx[o.id]; } }
    else upsertBiz(p.new);
    soon(view === 'finder' ? 3000 : 1500);
  });
  ch.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'activities' }, function(p){
    var f = mapAct(p.new); if (D.FEED.some(function(x){ return x.id === f.id; })) return; addFeed(f);
  });
  ch.on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, function(p){
    D.BOOK = D.BOOK.filter(function(k){ return k.id !== (p.new && p.new.id || p.old.id); });
    if (p.eventType !== 'DELETE' && p.new.status !== 'cancelled') D.BOOK.push(mapBook(p.new));
    D.BOOK.sort(function(a, b){ return a.at - b.at; }); soon();
  });
  ch.on('postgres_changes', { event: '*', schema: 'public', table: 'clients' }, function(p){
    D.CLIENTS = D.CLIENTS.filter(function(c){ return c.id !== (p.new && p.new.id || p.old.id); });
    if (p.eventType !== 'DELETE') D.CLIENTS.unshift(mapClient(p.new)); buildRev(); soon();
  });
  ch.on('postgres_changes', { event: '*', schema: 'public', table: 'outbox' }, function(p){
    if (p.eventType === 'DELETE') D.OUT = D.OUT.filter(function(o){ return o.id !== p.old.id; });
    else { var o = byId(D.OUT, p.new.id); if (o) mapOut(p.new, o); else D.OUT.unshift(mapOut(p.new)); }
    soon();
  });
  ch.on('postgres_changes', { event: '*', schema: 'public', table: 'inboxes' }, function(p){ if (p.new && p.new.profile_id) { D.INBOX[p.new.profile_id] = mapInbox(p.new, D.INBOX[p.new.profile_id]); soon(); } });
  ch.on('postgres_changes', { event: '*', schema: 'public', table: 'text_templates' }, function(p){
    if (p.eventType === 'DELETE') D.TPL = D.TPL.filter(function(x){ return x.id !== p.old.id; });
    else D.TPL = D.TPL.filter(function(x){ return x.id !== p.new.id; }).concat([p.new]).sort(function(x, y){ return x.sort - y.sort; });
  });
  ch.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications' }, function(p){
    var a = mapNote(p.new); if (D.ALERTS.some(function(x){ return x.id === a.id; })) return;
    D.ALERTS.unshift(a); buildNav(); toast(a.status + (B(a.biz).name ? ': ' + B(a.biz).name : '')); if (view === 'alerts') soon(300);
  });
  ch.on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, function(p){
    if (p.eventType === 'DELETE' || p.new.status === 'removed') { D.TEAM = D.TEAM.filter(function(x){ return x.id !== (p.new && p.new.id || p.old.id); }); }
    else { var x = byId(D.TEAM, p.new.id); if (x) mapPerson(p.new, null, x); else { D.TEAM.push(mapPerson(p.new)); refreshClocks(); } if (x && x.id === ME.id) applyMe(); }
    soon();
  });
  ch.on('postgres_changes', { event: '*', schema: 'public', table: 'pay_rates' }, function(p){ if (p.new && p.new.profile_id) { var x = byId(D.TEAM, p.new.profile_id); if (x) mapPerson({ id: x.id, name: x.name, email: x.email, role: x.dbRole, status: x.status, title: x.title, perms: x.perms, towns: x.towns, cats: x.cats, last_seen: x.last && new Date(x.last).toISOString() }, p.new, x); } });
  ch.on('postgres_changes', { event: '*', schema: 'public', table: 'time_entries' }, function(p){
    D.TIME = D.TIME.filter(function(t){ return t.id !== (p.new && p.new.id || p.old.id); }); if (p.eventType !== 'DELETE') D.TIME.push(p.new); refreshClocks(); soon();
  });
  ch.on('postgres_changes', { event: '*', schema: 'public', table: 'settings' }, function(p){ if (p.new && p.new.key) { setting(p.new.key, p.new.value); soon(); } });
  ch.subscribe(function(st){ var ld = $('liveDot'); if (ld) ld.classList.toggle('off', st !== 'SUBSCRIBED'); });
}
function addFeed(f){
  D.FEED.unshift(f); if (D.FEED.length > 500) D.FEED.length = 500;
  var el = $('feed');
  if (el && (!el.closest('#v-home') || isOwner() || ROLE === 'viewer' || f.who === ME.id)) { var tmp = document.createElement('div'); tmp.innerHTML = feedRow(f, true); el.insertBefore(tmp.firstChild, el.firstChild); while (el.children.length > FEEDN) el.removeChild(el.lastChild); }
  flash();
}
function pushFeed(f){ /* saves the activity; the live feed shows it as soon as the database confirms */
  var row = { actor: ME.id, kind: f.kind, business_id: f.biz || null, text: f.text, amount: f.amt || null, meta: f.meta || {} };
  return sb.from('activities').insert(row).select().single().then(function(r){ if (r.error) { console.warn(r.error.message); return; } var a = mapAct(r.data); if (!D.FEED.some(function(x){ return x.id === a.id; })) addFeed(a); });
}
async function saveBiz(b, patch, okMsg){
  var r = await sb.from('businesses').update(patch).eq('id', b.id).select(LIGHT).single();
  if (r.error) { toast(niceErr(r.error), true); return false; }
  mapBiz(r.data, b); if (okMsg) toast(okMsg); return true;
}
function niceErr(e){ var m = (e && (e.message || e.error || e)) + ''; if (/row-level|permission|not allowed|Only an admin/i.test(m)) return /Only an admin/.test(m) ? m : 'Your account isn’t allowed to do that. Ask Robert.'; if (/fetch|network/i.test(m)) return 'No connection. Try again.'; return m.slice(0, 120); }
async function fn(name, body){
  var s = (await sb.auth.getSession()).data.session;
  var r = await fetch(SB_URL + '/functions/v1/' + name, { method: 'POST', headers: { 'content-type': 'application/json', apikey: SB_KEY, authorization: 'Bearer ' + (s ? s.access_token : SB_KEY) }, body: JSON.stringify(body || {}) });
  var j = {}; try { j = await r.json(); } catch (e) { }
  if (!r.ok) throw new Error(j.error || 'Something went wrong (' + r.status + ')');
  return j;
}
function gmailCompose(b){
  var to = b.email ? b.email.addr : '', biz = b.name, me = first(ME.name);
  var body = 'Hi ' + biz + ' team,\n\n' +
    'I’m ' + me + ' with Local Lift Web here on the Northshore, and ' + (b.ws === 'none' ? 'I noticed ' + biz + ' doesn’t have a website yet.' : 'I had a few ideas to help your website bring in more customers.') + '\n' +
    'I’d like to make you a free homepage mockup with no cost or obligation, want me to send one over?\n\n' + ME.name + '\n' + FOOTER.join('\n');
  return 'https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(to) + '&su=' + encodeURIComponent('Quick idea for ' + biz) + '&body=' + encodeURIComponent(body);
}

/* ---------- sign in, setup, start ---------- */
var BOOTED = false;
function say(t){ var e = $('loadMsg'); if (e) e.textContent = t; }
async function guestData(){ var r = await sb.rpc('guest_stats'); if (r.error) throw r.error; return r.data; }
async function showLogin(msg){
  showScreen('v-login'); buildRadar();
  try { var st = await sb.rpc('app_state'); var has = !st.error && st.data && st.data.has_owner; $('setupBox').hidden = !!has; $('loginForm').hidden = !has; $('loginTitle').textContent = has ? 'Sign in.' : 'Set up.';
    $('loginSub').textContent = has ? 'Use the email and password Robert gave you.' : 'Create the owner account. You need the setup code.'; } catch (e) { }
  if (msg) $('loginErr').textContent = msg;
}
function applyMe(){
  ROLE = ME.dbRole === 'owner' || ME.dbRole === 'admin' ? 'owner' : ME.role;
  $('meBtn').textContent = initials(ME.name); $('meName').textContent = ME.name;
  $('meRole').textContent = ME.dbRole === 'owner' ? 'owner' : ME.dbRole === 'admin' ? 'admin' : ROLE === 'staff' ? 'employee' : 'view-only'; $('meRole').className = 'role ' + (ROLE === 'owner' ? 'owner' : '');
  $('meHow').textContent = ME.email; $('barSub').textContent = ME.dbRole === 'owner' ? 'Owner' : ME.title;
}
async function enter(user){
  showScreen('v-load'); say('Signing in');
  var me = await sb.from('profiles').select('*').eq('id', user.id).maybeSingle();
  if (!me.data || me.data.status !== 'active') { await sb.auth.signOut(); return showLogin('This account doesn’t have access. Ask Robert.'); }
  try { await Promise.all([loadBiz(say), loadRest(user.id)]); } catch (e) { return showLogin('Couldn’t load the data: ' + niceErr(e)); }
  ME = byId(D.TEAM, user.id) || mapPerson(me.data); applyMe();
  showScreen('app'); buildNav();
  var v = (location.hash || '').slice(1); go(VIEWS[v] && allowedView(v) ? v : 'home', true);
  if (!BOOTED) { BOOTED = true; live(); sb.rpc('touch_me'); setInterval(function(){ if (!document.hidden) sb.rpc('touch_me'); }, 5 * 60e3); }
  setTimeout(markNav, 60);
}
async function boot(){
  buildRadar();
  if ((location.hash || '').slice(1) === 'guest') return openGuest();
  var s = (await sb.auth.getSession()).data.session;
  if (s) enter(s.user); else showLogin();
}
async function openGuest(){
  showScreen('v-guest'); $('gBody').innerHTML = '<div class="empty">Loading live stats…</div>';
  try { renderGuest(await guestData()); } catch (e) { $('gBody').innerHTML = '<div class="empty">Couldn’t load the stats right now.</div>'; }
}
