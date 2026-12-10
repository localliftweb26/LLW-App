/* Live data layer: sign-in, loading, real-time updates and saving through Supabase.
   It fills the same D object the screens were designed around. */
var SB_URL = 'https://hyxqxmdmwcqbaojjwldd.supabase.co', SB_KEY = 'sb_publishable_ZXbSQEr2ijiAVJyW4D_cSg_LvSgvYDc';
var sb = supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
var KIND_IN = { photoshoot: 'Photoshoot', sales_call: 'Sales call', site_visit: 'Site visit' }, KIND_OUT = { 'Photoshoot': 'photoshoot', 'Sales call': 'sales_call', 'Site visit': 'site_visit' };
var CSTATE = { building: 'Building', active: 'Active', paused: 'Paused' };
var FOOTER = ['Local Lift Web · (985) 400 7595', '586 Jessica Way, Covington, LA 70435', '', 'P.S. I’m a local web designer reaching out to offer my services. If you don’t want to hear from me again just reply stop and you won’t hear from me again.'];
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
    D.ALERTS.unshift(a); buildNav(); toast(a.status + (B(a.biz).name ? ': ' + B(a.biz).name : '')); if (view === 'alerts' || view === 'inbox' || view === 'home') soon(300);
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
  var to = b.email ? b.email.addr : '', site = String(b.site || '');
  var words = b.ws === 'none' || !site ? 'Saw you don\'t have a website yet so I went ahead and built you one.\nIf you wanna check it out just hit me back.'
    : /facebook\.com/i.test(site) ? 'Saw you\'re only on Facebook right now so I built you a real website.\nIf you wanna check it out hit me back up.'
    : 'Saw you could use some work on your website, so I built you a new one.\nIf you wanna check it out hit me back up.';
  var body = 'Hey,\n\n' + words + '\n\n' + String(ME.name || 'Robert').split(' ')[0] + '\n' + FOOTER.join('\n').replace(/(\d{3}) ?-(\d{4})/g, '$1 $2');
  return 'https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(to) + '&su=' + encodeURIComponent(b.ws === 'none' || !site ? 'made you a website' : 'built you a new site') + '&body=' + encodeURIComponent(body);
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

{
'use strict';
/* ============================== core ============================== */
var $ = function(id){ return document.getElementById(id); };
var RM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function each(l, f){ Array.prototype.forEach.call(l, f); }
function fmtN(n){ return Math.round(n).toLocaleString('en-US'); }
function money(n, cents){ return '$' + (cents ? Number(n).toFixed(2) : Math.round(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
function ago(t){ var s = (Date.now() - t) / 1000; if (s < 60) return 'just now'; if (s < 3600) return Math.floor(s / 60) + 'm ago'; if (s < 86400) return Math.floor(s / 3600) + 'h ago'; if (s < 172800) return 'yesterday'; return Math.floor(s / 86400) + 'd ago'; }
function hm(t){ return new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); }
function day(t){ return new Date(t).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }); }
function initials(n){ var w = String(n || '?').replace(/[^A-Za-z0-9 ]/g, ' ').trim().split(/\s+/); return ((w[0] || '?')[0] + (w[1] ? w[1][0] : '')).toUpperCase(); }
function byId(list, id){ for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }
function B(id){ return (id && D.idx[id]) || NOBIZ; }
function P(id){ return byId(D.TEAM, id) || NOONE; }
function first(n){ return String(n).split(' ')[0]; }
function countTo(el, to, fmt){
  if (!el) return; fmt = fmt || fmtN; to = Number(to) || 0;
  var from = Number(el.getAttribute('data-v')); el.setAttribute('data-v', to); if (isNaN(from)) from = 0;
  if (RM || from === to) { el.textContent = fmt(to); return; }
  var t0 = 0, dur = Math.min(1400, 650 + Math.abs(to - from) * 3);
  function st(t){ if (!t0) t0 = t; var p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 5); el.textContent = fmt(from + (to - from) * e); if (p < 1) requestAnimationFrame(st); }
  requestAnimationFrame(st);
}
function counts(root){ each((root || document).querySelectorAll('[data-count]'), function(el){ var v = Number(el.getAttribute('data-count')); var f = el.getAttribute('data-fmt') === '$' ? money : el.getAttribute('data-fmt') === '%' ? function(x){ return Math.round(x) + '%'; } : fmtN; el.removeAttribute('data-v'); countTo(el, v, f); }); }
var playT = null;
function play(el){ if (!el) return; el.classList.remove('play'); void el.offsetWidth; el.classList.add('play'); clearTimeout(playT); playT = setTimeout(function(){ el.classList.remove('play'); }, 2400); }
function toast(msg, bad){ var t = $('toast'); $('toastText').textContent = msg; t.className = bad ? 'on bad' : 'on'; clearTimeout(toast.t); toast.t = setTimeout(function(){ t.className = bad ? 'bad' : ''; }, 3200); }
function copyText(text){
  function fb(){ var ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (e) { } document.body.removeChild(ta); return ok; }
  try { if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text).then(function(){ return true; }, function(){ return fb(); }); } catch (e) { }
  return Promise.resolve(fb());
}
function store(k, v){ try { if (v === undefined) return JSON.parse(localStorage.getItem('llwp_' + k)); localStorage.setItem('llwp_' + k, JSON.stringify(v)); } catch (e) { return null; } }

var IC = {
  pulse: '<path d="M3 12h4l3-8 4 16 3-8h4"/>', pin: '<path d="M12 21s-7-6.1-7-11.5a7 7 0 0 1 14 0C19 14.9 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18.5 14.8c1.6.7 2.6 2.4 3 5.2"/>',
  work: '<rect x="3" y="7" width="18" height="13" rx="1"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/>',
  bell: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/>', grid: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
  sliders: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="1"/><path d="M3 10h18M8 3v4M16 3v4"/>', money: '<path d="M12 3v18M16.5 7.5c-.8-1.3-2.4-2-4.5-2-2.6 0-4.5 1.3-4.5 3.2 0 4.4 9.5 2.4 9.5 6.8 0 1.9-2 3.3-4.8 3.3-2.3 0-4-.8-4.9-2.3"/>',
  team: '<circle cx="12" cy="7.5" r="3.5"/><path d="M5 21c.9-4 3.6-6 7-6s6.1 2 7 6"/><circle cx="4.5" cy="10" r="2"/><circle cx="19.5" cy="10" r="2"/>',
  wallet: '<rect x="3" y="6" width="18" height="14" rx="1"/><path d="M3 10h18M16 15h2M7 6V4h11v2"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>', locate: '<circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/><circle cx="12" cy="12" r="8"/>',
  check: '<path d="m5 12 5 5 9-10"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', q: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17h0"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9S14.5 18.4 12 21c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/>',
  noglobe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9M4 4l16 16"/>', phone: '<path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="1"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>', copy: '<rect x="8" y="8" width="13" height="13" rx="1"/><path d="M16 8V4H3v13h5"/>', send: '<path d="M21 3 10 14M21 3l-7 18-4-7-7-4z"/>',
  dl: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>', eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', out: '<path d="M15 4h4v16h-4"/><path d="M10 8l-4 4 4 4M6 12h11"/>'
};
function ic(n, w){ return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (w || 1.8) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IC[n] + '</svg>'; }

/* ============================== roles ============================== */
var ROLE = 'viewer', ME = NOONE, view = 'home', screen = '';
function can(p){ if (ROLE === 'guest') return false; if (ROLE === 'owner' && p !== 'clock' && p !== 'book') return true; return !!(ME.perms && ME.perms[p]); }
function isOwner(){ return ROLE === 'owner'; }
function realOwner(){ return ROLE === 'owner' && (!ME.dbRole || ME.dbRole === 'owner'); }
function seesMoney(){ return realOwner(); }
var NAV = [
  { v: 'home', label: 'Home', ic: 'pulse' }, { v: 'finder', label: 'Finder', ic: 'pin' },
  { v: 'leads', label: function(){ return ROLE === 'staff' ? 'My work' : 'Leads'; }, ic: function(){ return ROLE === 'staff' ? 'work' : 'users'; } },
  { v: 'alerts', label: 'Alerts', ic: 'bell', count: true }, { v: 'more', label: 'More', ic: 'grid', phone: true },
  { grp: 'Work' }, { v: 'outbox', label: 'Outbox', ic: 'send', desk: true, mail: true, count: function(){ return outCount(); } }, { v: 'campaign', label: 'Campaign', ic: 'sliders', desk: true }, { v: 'calendar', label: 'Calendar', ic: 'cal', desk: true },
  { grp: 'Owner', owner: true }, { v: 'clients', label: 'Clients', ic: 'money', desk: true, owner: true, money: true }, { v: 'team', label: 'Team', ic: 'team', desk: true, owner: true },
  { v: 'payouts', label: 'Payouts', ic: 'wallet', desk: true, owner: true, money: true }, { v: 'controls', label: 'Settings', ic: 'gear', desk: true }
];
function val(x){ return typeof x === 'function' ? x() : x; }
function unread(){ return D.ALERTS.filter(function(a){ return !a.seen; }).length; }
function buildNav(){
  var h = '<div class="railbrand"><i class="logo"></i></div><i class="ind" aria-hidden="true" id="ind"></i>';
  NAV.forEach(function(n){
    if (n.owner && !isOwner()) return;
    if (n.money && !seesMoney()) return;
    if (n.mail && !hasOutbox()) return;
    if (n.grp) { h += '<div class="grp">' + n.grp + '</div>'; return; }
    var cls = n.phone ? 'phone' : n.desk ? 'desk' : '';
    var cn = typeof n.count === 'function' ? n.count() : n.count ? unread() : 0, c = cn ? '<span class="count">' + cn + '</span>' : '';
    h += '<button type="button" class="' + cls + '" data-v="' + n.v + '">' + ic(val(n.ic)) + esc(val(n.label)) + c + '</button>';
  });
  $('tabs').innerHTML = h;
  markNav();
}
function markNav(){
  var more = ['outbox', 'campaign', 'calendar', 'clients', 'team', 'payouts', 'controls'].indexOf(view) >= 0;
  var desk = window.innerWidth >= 1024, onBtn = null;
  each($('tabs').querySelectorAll('button[data-v]'), function(b){
    var v = b.getAttribute('data-v'), on = v === view || (!desk && more && v === 'more');
    b.classList.toggle('on', on); if (on) { b.setAttribute('aria-current', 'page'); if (getComputedStyle(b).display !== 'none') onBtn = b; } else b.removeAttribute('aria-current');
  });
  var ind = $('ind'); if (!ind) return;
  ind.style.opacity = onBtn ? 1 : 0;
  if (onBtn) ind.style.transform = desk ? 'translateY(' + onBtn.offsetTop + 'px)' : 'translateX(' + onBtn.offsetLeft + 'px)';
}

/* ============================== screens ============================== */
function showScreen(id){
  screen = id;
  ['v-login', 'v-load', 'v-guest', 'app'].forEach(function(x){ $(x).classList.toggle('on', x === id); });
  document.body.classList.toggle('app', id === 'app'); document.body.classList.toggle('out', id !== 'app');
  window.scrollTo(0, 0);
}
function setRole(r){ if (r === 'guest') { try { history.replaceState(null, '', '#guest'); } catch (e) { } openGuest(); } }
function allowedView(v){ if (['clients', 'payouts'].indexOf(v) >= 0) return seesMoney(); if (v === 'team') return isOwner(); if (v === 'outbox') return hasOutbox(); return true; }
function segKnob(seg){ var on = seg.querySelector('button.on'), k = seg.querySelector('.knob'); if (!on || !k) return; k.style.width = on.offsetWidth + 'px'; k.style.transform = 'translateX(' + (on.offsetLeft - 3) + 'px)'; }

var VIEWS = {};
function go(v, quiet){
  if (v === 'more') { openMore(); return; }
  if (!allowedView(v)) v = 'home';
  view = v;
  var m = $('main');
  m.innerHTML = '<section class="view on" id="v-' + v + '">' + VIEWS[v]() + '</section>';
  markNav(); window.scrollTo(0, 0);
  if (AFTER[v]) AFTER[v]();
  counts(m); play(m.firstChild);
  try { if (location.hash.slice(1) !== v) history.replaceState(null, '', '#' + v); } catch (e) { }
}
function rerender(){ var y = window.scrollY; var m = $('main'); m.firstChild.innerHTML = VIEWS[view](); if (AFTER[view]) AFTER[view](); each(m.querySelectorAll('[data-count]'), function(el){ var f = el.getAttribute('data-fmt'); el.textContent = f === '$' ? money(el.getAttribute('data-count')) : f === '%' ? el.getAttribute('data-count') + '%' : fmtN(el.getAttribute('data-count')); }); window.scrollTo(0, y); }
var AFTER = {};
var ACT = {};
document.addEventListener('click', function(e){
  var a = e.target.closest('[data-act]');
  if (a && !a.disabled) { var f = ACT[a.getAttribute('data-act')]; if (f) { f(a, e); return; } }
  var nv = e.target.closest('nav.tabs button[data-v]'); if (nv) { go(nv.getAttribute('data-v')); return; }
  var g = e.target.closest('[data-go]'); if (g) { closeAll(); $('meMenu').classList.remove('on'); go(g.getAttribute('data-go')); return; }
  if (!e.target.closest('#meMenu') && !e.target.closest('#meBtn')) $('meMenu').classList.remove('on');
});

/* ============================== sheets ============================== */
function openSheet(html, id){ id = id || 'sheet'; var p = $(id === 'bizSheet' ? 'bizPanel' : 'sheetPanel'); p.innerHTML = '<div class="grab"></div>' + html; $(id).classList.add('on'); document.body.style.overflow = 'hidden'; p.scrollTop = 0; counts(p); return p; }
function closeSheet(id){ $(id).classList.remove('on'); if (!document.querySelector('.sheet.on')) document.body.style.overflow = ''; }
function closeAll(){ each(document.querySelectorAll('.sheet.on'), function(s){ closeSheet(s.id); }); }
each(document.querySelectorAll('.sheet'), function(sh){ sh.addEventListener('click', function(e){ if (e.target === sh && sh.id !== 'confirm') closeSheet(sh.id); }); });
document.addEventListener('keydown', function(e){ if (e.key === 'Escape') { var o = document.querySelectorAll('.sheet.on'); if (o.length) closeSheet(o[o.length - 1].id); $('meMenu').classList.remove('on'); } });
ACT.close = function(a){ closeSheet(a.closest('.sheet').id); };
var cfY = null;
function confirmBox(t, x, yes, f){ $('cfTitle').textContent = t; $('cfText').textContent = x; $('cfYes').textContent = yes; cfY = f; $('confirm').classList.add('on'); }
$('cfYes').addEventListener('click', function(){ closeSheet('confirm'); var f = cfY; cfY = null; if (f) f(); });
$('cfNo').addEventListener('click', function(){ closeSheet('confirm'); cfY = null; });
function lockMsg(what){ return '<div class="lockmsg rv">' + ic('lock') + '<span>' + esc(what) + ' Ask Robert to turn this on for you.</span></div>'; }

/* ============================== sign in + guest ============================== */
$('loginForm').addEventListener('submit', async function(e){
  e.preventDefault();
  var u = $('loginUser').value.trim(), p = $('loginPass').value, err = $('loginErr'), btn = this.querySelector('button[type=submit]');
  function bad(m){ err.textContent = m; err.classList.remove('shake'); void err.offsetWidth; err.classList.add('shake'); }
  if (!u || !p) return bad(!u ? 'Enter your email.' : 'Enter your password.');
  err.textContent = ''; btn.disabled = true;
  var r = await sb.auth.signInWithPassword({ email: u, password: p }); btn.disabled = false;
  if (r.error) return bad(/invalid/i.test(r.error.message) ? 'That email and password don’t match.' : niceErr(r.error));
  $('loginPass').value = ''; enter(r.data.user);
});
$('setupBox').addEventListener('submit', async function(e){
  e.preventDefault();
  var err = $('setupErr'), c = $('suCode').value.trim(), n = $('suName').value.trim(), m = $('suEmail').value.trim(), p = $('suPass').value, btn = this.querySelector('button[type=submit]');
  if (!c || !n || !/.+@.+\..+/.test(m)) { err.textContent = 'Fill in the setup code, your name and a valid email.'; return; }
  if (p.length < 10) { err.textContent = 'Use a password with at least 10 characters.'; return; }
  err.textContent = ''; btn.disabled = true;
  try { await fn('team', { action: 'bootstrap', code: c, name: n, email: m, password: p }); var r = await sb.auth.signInWithPassword({ email: m, password: p }); if (r.error) throw r.error; $('suPass').value = ''; enter(r.data.user); }
  catch (x) { err.textContent = niceErr(x); }
  btn.disabled = false;
});
each(document.querySelectorAll('.pwShow'), function(b){ b.addEventListener('click', function(){ var i = b.parentNode.querySelector('input'), s = i.type === 'password'; i.type = s ? 'text' : 'password'; b.textContent = s ? 'Hide' : 'Show'; b.setAttribute('aria-pressed', s ? 'true' : 'false'); }); });
$('guestBtn').addEventListener('click', function(){ setRole('guest'); });
$('gSignin').addEventListener('click', function(){ try { history.replaceState(null, '', location.pathname); } catch (e) { } boot(); });
$('mOut').addEventListener('click', signOut);
async function signOut(){ $('meMenu').classList.remove('on'); closeAll(); await sb.auth.signOut(); location.replace(location.pathname); }
$('mGuest').addEventListener('click', function(){ $('meMenu').classList.remove('on'); setRole('guest'); });
$('mInstall').addEventListener('click', function(){ $('meMenu').classList.remove('on'); openInstall(); });
$('meBtn').addEventListener('click', function(e){ e.stopPropagation(); var m = $('meMenu'), on = !m.classList.contains('on'); m.classList.toggle('on', on); this.setAttribute('aria-expanded', on ? 'true' : 'false'); });
$('bellBtn').addEventListener('click', function(){ go('alerts'); });
function buildRadar(){
  var r = $('radar'); if (!r || r._b) return; r._b = 1;
  [[30, 26], [68, 22], [78, 48], [62, 70], [36, 72], [22, 52], [50, 36], [58, 56], [42, 58], [72, 34], [28, 38], [64, 80]].forEach(function(p, i){
    var ang = (Math.atan2(p[1] - 50, p[0] - 50) * 180 / Math.PI + 450) % 360, b = document.createElement('i');
    b.className = 'blip' + (i % 4 === 0 ? ' hot' : ''); b.style.left = p[0] + '%'; b.style.top = p[1] + '%'; b.style.setProperty('--d', (ang / 360 * 5 - 5).toFixed(2) + 's'); r.appendChild(b);
  });
}
function bars(data, key, hot){
  var max = Math.max.apply(null, data.map(function(d){ return d[key]; }).concat([1]));
  return '<div class="hbars" role="img" aria-label="Bar chart">' + data.map(function(d, i){
    return '<div class="hb' + (i === data.length - 1 && hot ? ' hot' : '') + '" title="' + esc(d.label + ': ' + d[key]) + '"><i style="--h:' + Math.max(d[key] ? 4 : 0, Math.round(d[key] / max * 100)) + ';--i:' + i + '"></i><span>' + esc(i % 2 === (data.length - 1) % 2 ? d.label.replace(/^\w+ /, '') : '') + '</span></div>';
  }).join('') + '</div>';
}
function renderGuest(G){
  if (!G || G.off) { $('gBody').innerHTML = '<div class="ghero"><div class="eyebrow">Local Lift Web</div><h1 class="display">Stats are private right now.</h1><p>Check back soon.</p></div>'; play($('v-guest')); return; }
  var found = G.found || 0, contacted = G.contacted || 0, rep = G.replied || 0;
  var series = (G.series || []).map(function(s){ return { label: new Date(s.day + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), sent: s.sent || 0 }; });
  $('gBody').innerHTML = '<div class="ghero"><div class="eyebrow">Live · Northshore outreach</div><h1 class="display" id="gHead">&nbsp;</h1>' +
    '<p>Our engine maps every local business in St. Tammany Parish, checks whether each one has a working website, and writes a short personal note. A person reads and sends every email. Here is how it is going.</p></div>' +
    '<div class="gstats">' + [[found, 'Local businesses found'], [G.towns || 0, 'Towns covered'], [contacted, 'Businesses emailed'], [contacted ? Math.round(rep / contacted * 100) : 0, 'Reply rate', '%']].map(function(s, i){
      return '<div class="card gstat lift rv" style="--i:' + (i + 1) + '"><div class="sheen"></div><div class="v"><span data-count="' + s[0] + '">0</span>' + (s[2] ? '<sup>%</sup>' : '') + '</div><div class="lab">' + s[1] + '</div></div>';
    }).join('') + '</div>' +
    '<div class="g2" style="margin-top:12px"><div class="card rv" style="--i:5"><div class="card-h"><div class="eyebrow">14 days</div><span class="faint small">Emails sent per day</span></div>' + bars(series, 'sent', true) + '</div>' +
    '<div class="card rv" style="--i:6"><div class="card-h"><div class="eyebrow">What we are finding</div></div><div class="cats">' + catRows(G.categories) + '</div></div></div>' +
    '<div class="gcta rv" style="--i:7;margin-top:14px"><a class="btn flame" href="https://localliftwebmarketing.com/booking.html" target="_blank" rel="noopener">Book a free call <i>→</i></a></div>' +
    '<div class="gfoot">Totals only. No business names, emails or messages are shown here.</div>';
  counts($('gBody')); play($('v-guest'));
  var head = 'We have found ' + fmtN(found) + ' local businesses.', el = $('gHead');
  if (RM) { el.textContent = head; return; }
  el.innerHTML = '<span></span><i class="caret"></i>'; var sp = el.firstChild, i = 0;
  (function tick(){ sp.textContent = head.slice(0, ++i); if (i < head.length) setTimeout(tick, 32); })();
}
function catRows(list){
  var a;
  if (list) a = list.map(function(x){ return [x.name, x.n]; });
  else { var c = {}; D.biz.forEach(function(b){ if (b.lead === 'local') c[b.cat] = (c[b.cat] || 0) + 1; }); a = Object.keys(c).map(function(k){ return [k, c[k]]; }).sort(function(x, y){ return y[1] - x[1]; }).slice(0, 6); }
  if (!a.length) return '<div class="empty-sm">Nothing yet.</div>';
  var max = a[0][1];
  return a.map(function(x, i){ return '<div class="c"><span>' + esc(x[0]) + '</span><span class="n">' + fmtN(x[1]) + '</span><div class="bar"><i style="--w:' + Math.round(x[1] / max * 100) + ';--i:' + i + '"></i></div></div>'; }).join('');
}
function revDelta(){ var n = D.REV.length, a = n ? D.REV[n - 1].v : 0, b = n > 1 ? D.REV[n - 2].v : 0; if (!b) return a ? 'first month with revenue' : 'no revenue yet'; var p = Math.round((a - b) / b * 100); return '<b>' + (p >= 0 ? '+' : '') + p + '%</b> vs last month'; }
function locals(){ return D.biz.filter(function(b){ return b.lead === 'local'; }); }

/* ============================== home ============================== */
function hello(){ var h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; }
function mtd(){ var m = new Date(); m.setDate(1); m.setHours(0, 0, 0, 0); return D.CLIENTS.filter(function(c){ return c.since >= m.getTime(); }).reduce(function(s, c){ return s + c.setup + c.monthly; }, 0) + D.CLIENTS.filter(function(c){ return c.state === 'Active'; }).reduce(function(s, c){ return s + c.monthly; }, 0); }
function mrr(){ return D.CLIENTS.filter(function(c){ return c.state !== 'Paused'; }).reduce(function(s, c){ return s + c.monthly; }, 0); }
function todays(who){ var s = new Date(); s.setHours(0, 0, 0, 0); var e = s.getTime() + 864e5; return D.BOOK.filter(function(k){ return k.at >= s.getTime() && k.at < e && (!who || k.who === who); }); }
function agenda(list){
  if (!list.length) return '<div class="empty-sm">Nothing booked.</div>';
  return '<div class="agenda">' + list.map(function(k){ var b = B(k.biz), p = P(k.who), t = hm(k.at).split(' ');
    return '<div><div class="hr">' + t[0] + '<small>' + t[1] + '</small></div><div><span class="tag kind' + (k.kind === 'Photoshoot' ? ' fl' : '') + '">' + k.kind + '</span><b>' + esc(b.name) + '</b><div class="faint small">' + esc(b.town) + ' · ' + k.mins + ' min · ' + esc(first(p.name)) + '</div></div></div>'; }).join('') + '</div>';
}
var FEEDN = 9;
function feedRow(f, isNew){ var p = P(f.who), b = B(f.biz);
  return '<div class="' + (isNew ? 'new' : '') + '"><div class="av sm">' + initials(p.name) + '</div><div><b>' + esc(first(p.name)) + '</b> ' + esc(f.text) + ' <b>' + esc(b.name) + '</b>' + (f.amt && seesMoney() ? ' · <span class="up">' + money(f.amt) + '</span>' : '') + '</div><time>' + esc(ago(f.at)) + '</time></div>'; }
function feedHtml(who){ return D.FEED.filter(function(f){ return !who || f.who === who; }).slice(0, FEEDN).map(function(f, i){ return feedRow(f, false); }).join(''); }
function mini(label, n, fmt, d, i){ return '<div class="card mini lift rv" style="--i:' + i + '"><div class="sheen"></div><div><div class="lab">' + label + '</div><div class="v" data-count="' + n + '"' + (fmt ? ' data-fmt="' + fmt + '"' : '') + '>0</div></div><div class="d">' + d + '</div></div>'; }
function funnelHtml(){
  var L = locals(), st = [['Found', L.length], ['No website', L.filter(function(b){ return b.ws === 'none'; }).length], ['Contacted', D.biz.filter(function(b){ return b.status; }).length],
    ['Replied', D.biz.filter(function(b){ return b.pipe === 'replied' || b.pipe === 'client'; }).length], ['Clients', D.CLIENTS.length]];
  var max = Math.max(1, st[0][1]);
  return st.map(function(s, i){ return '<div class="f"><span>' + s[0] + '</span><div class="bar"><i class="' + (i >= 3 ? 'hot' : '') + '" style="--w:' + Math.max(3, Math.round(s[1] / max * 100)) + ';--i:' + i + '"></i></div><span class="n">' + s[1] + '</span></div>'; }).join('');
}
function installBanner(){ if (store('noinstall')) return ''; return '<div class="banner rv" style="--i:2" id="instBanner"><div class="phoneart" aria-hidden="true"></div><div class="grow"><b>Put LLW on your home screen</b><div class="muted small">Opens full screen and sends you notifications.</div></div><button class="btn sm flame" data-act="install" type="button">How</button><button class="iconbtn" data-act="noinstall" aria-label="Dismiss" type="button">' + ic('x') + '</button></div>'; }
ACT.install = function(){ openInstall(); };
ACT.noinstall = function(){ store('noinstall', 1); var b = $('instBanner'); if (b) b.remove(); };
function periodEarn(p){ var r = earnings(p.id, 0); return r.total; }
VIEWS.home = function(){
  var d = new Date(), h = '<div class="hello"><div class="eyebrow rv">' + d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }) + '</div><h1 class="display rv" style="--i:1">' + hello() + ', ' + esc(first(ME.name)) + '.</h1></div>';
  h += installBanner();
  if (isOwner()) {
    var unr = unread(), noweb = D.biz.filter(function(b){ return b.lead === 'local' && b.ws === 'none' && !b.status; }).length, ck = checker();
    h += '<div class="g3" style="margin-bottom:12px">' + (seesMoney() ? mini('Revenue this month', mtd(), '$', revDelta(), 3) + mini('Monthly recurring', mrr(), '$', '<b>' + D.CLIENTS.filter(function(c){ return c.monthly && c.state !== 'Paused'; }).length + '</b> paying monthly', 4)
      : mini('Follow-ups', D.biz.filter(function(b){ return b.status === 'followup'; }).length, '', '<a href="#leads" data-act="lfgo" data-f="followup">Open follow-ups →</a>', 3) + mini('Flagged', D.biz.filter(function(b){ return b.flag; }).length, '', 'for deletion', 4)) +
      mini('Emails to review', outCount(), '', '<a href="#outbox" data-act="goout">Open Outbox →</a>', 5) + mini('New replies', unr, '', '<b>' + D.ALERTS.filter(function(a){ return a.status === 'Replied'; }).length + '</b> interested', 6) + '</div>';
    h += '<div class="g2 w"><div class="card rv" style="--i:7"><div class="card-h"><div class="eyebrow">Team, live</div><span class="live"><i></i>Live</span></div><div class="feed" id="feed">' + feedHtml() + '</div></div>' +
      '<div><div class="card rv" style="--i:8"><div class="card-h"><div class="eyebrow">Today</div><button class="btn sm ghost" data-go="calendar" type="button">Calendar</button></div>' + agenda(todays()) + '</div>' +
      '<div class="card rv" style="--i:9;margin-top:12px"><div class="card-h"><div class="eyebrow">On the clock</div></div>' + clockList() + '</div></div></div>';
    h += '<div class="g2" style="margin-top:12px"><div class="card funnel rv" style="--i:10"><div class="card-h"><div class="eyebrow">Pipeline</div></div>' + funnelHtml() + '</div>' +
      '<div class="card rv" style="--i:11"><div class="card-h"><div class="eyebrow">Finder</div><span class="faint small">Chains and franchises filtered out</span></div><div class="stat3"><div><b data-count="' + noweb + '">0</b>no website, not contacted</div><div><b data-count="' + D.biz.filter(function(b){ return b.lead === 'local' && b.ws === 'check'; }).length + '">0</b>need a check</div><div><b data-count="' + ck.total + '">0</b>genuine local leads</div></div>' +
      '<div class="meter" style="margin-top:1rem"><i style="--w:' + Math.round(ck.done / Math.max(1, ck.total) * 100) + '"></i></div><div class="note" style="margin-top:.4rem">Website checker: ' + fmtN(ck.done) + ' of ' + fmtN(ck.total) + ' checked. ' + (ck.done < ck.total ? 'It keeps going on its own.' : 'All done; new businesses get checked as they arrive.') + '</div>' +
      '<button class="btn sm flame" data-go="finder" style="margin-top:1rem" type="button">Open finder <i>→</i></button></div></div>';
    return h;
  }
  if (ROLE === 'viewer') {
    h += lockMsg('You can view everything, but changes are off for your account.');
    h += '<div class="g3" style="margin-bottom:12px">' + mini('Local leads', locals().length, '', 'St. Tammany, chains filtered out', 3) + mini('Contacted', D.biz.filter(function(b){ return b.status; }).length, '', 'all time', 4) + mini('Replies', D.ALERTS.length, '', 'this month', 5) + mini('Clients', D.CLIENTS.length, '', 'active and building', 6) + '</div>';
    h += '<div class="g2 w"><div class="card rv" style="--i:7"><div class="card-h"><div class="eyebrow">Team, live</div><span class="live"><i></i>Live</span></div><div class="feed" id="feed">' + feedHtml() + '</div></div><div class="card rv" style="--i:8"><div class="card-h"><div class="eyebrow">Today</div></div>' + agenda(todays()) + '</div></div>';
    return h;
  }
  var mine = D.biz.filter(function(b){ return b.assignee === ME.id; });
  h += '<div class="g2 w">';
  h += '<div>' + (can('clock') ? '<div class="card rv" style="--i:2"><div class="card-h"><div class="eyebrow">Time clock</div><span class="faint small">' + (ME.clockIn ? 'Since ' + hm(ME.clockIn) : 'Off the clock') + '</span></div><div class="clock"><div class="t" id="clockT">' + dur(ME.clockIn) + '</div><span class="grow"></span><button class="btn ' + (ME.clockIn ? '' : 'flame') + '" data-act="clock" type="button">' + (ME.clockIn ? 'Clock out' : 'Clock in') + '</button></div></div>' : '') +
    '<div class="card rv" style="--i:3;margin-top:12px"><div class="card-h"><div class="eyebrow">Your day</div><button class="btn sm ghost" data-go="calendar" type="button">Calendar</button></div>' + agenda(todays(ME.id)) + '</div>' +
    '<div class="card rv" style="--i:4;margin-top:12px"><div class="card-h"><div class="eyebrow">Assigned to you</div><button class="btn sm ghost" data-go="leads" type="button">All ' + mine.length + '</button></div><div class="list">' + mine.slice(0, 4).map(function(b){ return '<div class="li" data-act="biz" data-id="' + b.id + '" style="cursor:pointer">' + wsIcon(b) + '<div class="t"><b>' + esc(b.name) + '</b><small>' + esc(b.cat + ' · ' + b.town) + '</small></div><span class="tag">' + nextStep(b) + '</span></div>'; }).join('') + '</div></div></div>';
  var e = earnings(ME.id, 0);
  h += '<div><div class="card rv" style="--i:5"><div class="card-h"><div class="eyebrow">Your pay this period</div><span class="faint small">' + esc(periodLabel(0)) + '</span></div><div class="mini" style="padding:0;min-height:0"><div class="v" data-count="' + Math.round(e.total) + '" data-fmt="$">0</div></div>' +
    '<div class="qrows">' + e.lines.map(function(l){ return '<div><span class="muted">' + esc(l[0]) + '</span><span>' + money(l[1]) + '</span></div>'; }).join('') + '</div></div>' +
    '<div class="card rv" style="--i:6;margin-top:12px"><div class="card-h"><div class="eyebrow">Your activity</div><span class="live"><i></i>Live</span></div><div class="feed" id="feed">' + feedHtml(ME.id) + '</div></div></div></div>';
  return h;
};
function dur(t){ if (!t) return '0:00'; var m = Math.floor((Date.now() - t) / 60000); return Math.floor(m / 60) + ':' + ('0' + (m % 60)).slice(-2); }
function clockList(){ var on = D.TEAM.filter(function(p){ return p.clockIn; }); if (!on.length) return '<div class="empty-sm">Nobody is clocked in.</div>';
  return '<div class="list">' + on.map(function(p){ return '<div class="li"><div class="av on">' + initials(p.name) + '</div><div class="t"><b>' + esc(p.name) + '</b><small>Since ' + hm(p.clockIn) + '</small></div><span class="amt">' + dur(p.clockIn) + '</span></div>'; }).join('') + '</div>'; }
ACT.clock = async function(a){
  a.disabled = true;
  if (ME.clockIn) {
    var open = D.TIME.filter(function(t){ return t.profile_id === ME.id && !t.clock_out; })[0];
    var r = await sb.from('time_entries').update({ clock_out: new Date().toISOString() }).eq('id', open.id).select().single();
    if (r.error) { a.disabled = false; return toast(niceErr(r.error), true); }
    Object.assign(open, r.data); toast('Clocked out');
  } else {
    var r2 = await sb.from('time_entries').insert({ profile_id: ME.id }).select().single();
    if (r2.error) { a.disabled = false; return toast(niceErr(r2.error), true); }
    D.TIME.push(r2.data); toast('Clocked in at ' + hm(Date.now()));
  }
  refreshClocks(); rerender();
};
ACT.gmail = function(a, e){ e.preventDefault(); window.open('https://mail.google.com/mail/?authuser=localliftwebsm@gmail.com#drafts', '_blank', 'noopener'); };
function nextStep(b){ if (b.status === 'followup') return 'Follow up'; if (b.status === 'contacted') return 'Contacted'; return b.status === 'outreach' ? (b.replied ? 'Reply waiting' : 'Follow up') : b.ws === 'none' ? 'Call: no website' : 'Visit'; }

/* ============================== finder ============================== */
var LON0 = -90.30, LON1 = -89.65, LAT0 = 30.15, LAT1 = 30.68, MW = 1000, MH = 944, UPM = 25.8; // units per mile
function proj(lat, lon){ return [(lon - LON0) / (LON1 - LON0) * MW, (LAT1 - lat) / (LAT1 - LAT0) * MH]; }
function unproj(x, y){ return [LAT1 - y / MH * (LAT1 - LAT0), LON0 + x / MW * (LON1 - LON0)]; }
function miles(a, b, c, d){ var R = 3958.8, t = Math.PI / 180, dl = (c - a) * t, dn = (d - b) * t, x = Math.sin(dl / 2) * Math.sin(dl / 2) + Math.cos(a * t) * Math.cos(c * t) * Math.sin(dn / 2) * Math.sin(dn / 2); return 2 * R * Math.asin(Math.sqrt(x)); }
function path(pts){ return pts.map(function(p, i){ var q = proj(p[0], p[1]); return (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join(' '); }
var SHORE = [[30.335, -90.30], [30.352, -90.24], [30.362, -90.19], [30.368, -90.162], [30.366, -90.15], [30.362, -90.12], [30.358, -90.09], [30.352, -90.06], [30.345, -90.03], [30.33, -89.995], [30.305, -89.96],
  [30.285, -89.93], [30.262, -89.89], [30.24, -89.85], [30.225, -89.82], [30.215, -89.79], [30.2, -89.76], [30.18, -89.72], [30.165, -89.69], [30.155, -89.65]];
var PEARL = [[30.68, -89.73], [30.6, -89.712], [30.52, -89.695], [30.44, -89.705], [30.36, -89.69], [30.28, -89.678], [30.2, -89.668], [30.15, -89.662]];
var RIVERS = [[[30.68, -90.2], [30.6, -90.19], [30.52, -90.168], [30.46, -90.156], [30.42, -90.162], [30.385, -90.156], [30.366, -90.153]],
  [[30.62, -90.12], [30.54, -90.108], [30.49, -90.096], [30.46, -90.116], [30.43, -90.14], [30.412, -90.155]], [[30.56, -90.03], [30.5, -90.036], [30.46, -90.07], [30.435, -90.105]],
  [[30.43, -89.94], [30.37, -89.946], [30.3, -89.938]], [[30.5, -89.84], [30.4, -89.85], [30.32, -89.84], [30.25, -89.86]]];
var ROADS_BIG = [[[30.475, -90.3], [30.455, -90.2], [30.44, -90.12], [30.43, -90.08], [30.4, -90.02], [30.37, -89.96], [30.34, -89.89], [30.31, -89.82], [30.295, -89.78], [30.3, -89.72], [30.31, -89.65]],
  [[30.68, -89.722], [30.5, -89.732], [30.38, -89.745], [30.31, -89.77], [30.295, -89.785]], [[30.295, -89.78], [30.29, -89.7], [30.28, -89.65]]];
var ROADS = [[[30.48, -90.1], [30.44, -90.095], [30.4, -90.08], [30.37, -90.07], [30.36, -90.03], [30.33, -89.97], [30.31, -89.9], [30.29, -89.83], [30.28, -89.78]],
  [[30.68, -90.17], [30.6, -90.15], [30.52, -90.12], [30.48, -90.1], [30.44, -90.13], [30.41, -90.155]], [[30.49, -90.035], [30.43, -90.042], [30.38, -90.05]],
  [[30.6, -89.9], [30.52, -89.93], [30.45, -89.95], [30.4, -89.96], [30.34, -89.95]], [[30.63, -90.19], [30.55, -90.14], [30.49, -90.105]], [[30.408, -90.157], [30.4, -90.25], [30.39, -90.3]]];
var BRIDGES = [[[30.355, -90.085], [30.15, -90.133]], [[30.295, -89.785], [30.26, -89.8], [30.22, -89.83], [30.18, -89.86], [30.15, -89.88]]];
var F = { q: '', ws: 'all', cat: '', rating: 0, hideOut: false, mine: false, chains: false, loc: 'Covington', lat: 30.475, lon: -90.100, r: 10, sort: 'dist', sel: null };
var MV = null, mapMoved = false;
(function(){ var s = store('finder'); if (s && s.loc) { F.loc = s.loc; F.lat = s.lat; F.lon = s.lon; F.r = s.r || 10; } })();
function wsIcon(b){ return '<div class="wsicon ws-' + b.ws + '" title="' + esc(WSL[b.ws]) + '">' + ic(b.ws === 'none' ? 'noglobe' : b.ws === 'has' ? 'globe' : 'q') + '</div>'; }
var WSL = { none: 'No website', has: 'Has website', check: 'Needs check', wait: 'Not checked yet' };
function qring(s, big){ var c = s >= 70 ? '#ffffff' : s >= 45 ? '#ff8a3d' : '#ff6600'; return '<div class="qs" title="Website score ' + s + ' of 100"' + (big ? ' style="width:64px;height:64px"' : '') + '>' + '<svg viewBox="0 0 40 40"' + (big ? ' style="width:64px;height:64px"' : '') + '><circle class="bgc" cx="20" cy="20" r="16" pathLength="100"/><circle class="fg" cx="20" cy="20" r="16" pathLength="100" stroke="' + c + '" stroke-dasharray="100" stroke-dashoffset="' + (100 - s) + '"/></svg><b' + (big ? ' style="font-size:1.5rem"' : '') + '>' + s + '</b></div>'; }
function stars(b){ if (!b.rating) return ''; var f = Math.round(b.rating); return '<span class="stars" aria-label="' + b.rating + ' stars">' + '★★★★★'.slice(0, f) + '<span style="color:rgba(255,255,255,.2);margin:0">' + '★★★★★'.slice(f) + '</span><span>' + b.rating + ' (' + b.reviews + ')</span></span>'; }
function statusTag(b){
  var t = '';
  if (b.status === 'client') t += '<span class="tag fl">Client</span>';
  else if (b.status === 'outreach') t += '<span class="tag wh">' + (b.replied ? b.replied : 'Email ' + b.step + ' sent') + '</span>';
  else if (b.status === 'queued') t += '<span class="tag wh">Queued for outreach</span>';
  else if (b.status === 'followup') t += '<span class="tag fl">Follow up</span>';
  else if (b.status === 'contacted') t += '<span class="tag wh">Contacted' + (b.sentAt ? ' ' + esc(ago(b.sentAt)) : '') + '</span>';
  else if (b.pipe === 'skipped') t += '<span class="tag dash">Ignored</span>';
  if (b.flag) t += '<span class="tag dash">Flagged for deletion</span>';
  if (b.assignee) t += '<span class="tag">' + esc(first(P(b.assignee).name)) + '</span>';
  if (b.lead && b.lead !== 'local') t += '<span class="tag dash">' + (b.lead === 'chain' ? 'Chain or franchise' : 'Not a lead') + '</span>';
  return t;
}
function filtered(){
  var q = F.q.trim().toLowerCase(), terr = ROLE === 'staff' && F.mine ? ME : null;
  var r = D.biz.map(function(b){ b.dist = miles(F.lat, F.lon, b.lat, b.lon); return b; }).filter(function(b){
    if (b.dist > F.r) return false;
    if (F.chains ? b.lead === 'local' : b.lead !== 'local') return false;
    if (b.pipe === 'skipped' && !F.chains) return false;
    if (q && (b.name + ' ' + b.cat + ' ' + b.town).toLowerCase().indexOf(q) < 0) return false;
    if (F.ws === 'weak') { if (!(b.ws === 'has' && b.q && b.q.score < 60)) return false; } else if (F.ws !== 'all' && b.ws !== F.ws) return false;
    if (F.cat && b.cat !== F.cat) return false;
    if (F.rating && b.rating < F.rating) return false;
    if (F.hideOut && b.status) return false;
    if (terr && !(terr.towns.indexOf(b.town) >= 0 && (!terr.cats.length || terr.cats.indexOf(b.cat) >= 0))) return false;
    return true;
  });
  r.sort(function(a, b){ return F.sort === 'rating' ? b.rating - a.rating : F.sort === 'reviews' ? b.reviews - a.reviews : F.sort === 'score' ? (a.ws === 'has' && a.q ? a.q.score : -1) - (b.ws === 'has' && b.q ? b.q.score : -1) : a.dist - b.dist; });
  return r;
}
var FWS = [['all', 'All'], ['none', 'No website'], ['check', 'Needs check'], ['weak', 'Weak website'], ['has', 'Has website']];
VIEWS.finder = function(){
  var list = filtered(), n = { none: 0, check: 0, has: 0, wait: 0 }, ck = checker(); list.forEach(function(b){ n[b.ws]++; });
  var h = '<div class="pane-h rv"><div><div class="eyebrow">Business finder</div><h1 class="display">Finder</h1><p><span data-count="' + list.length + '">0</span> businesses within ' + F.r + ' miles · <b class="up">' + n.none + ' with no website</b></p></div>' +
    '<div class="note fmeter" style="text-align:right">Websites checked: ' + fmtN(ck.done) + ' of ' + fmtN(ck.total) + '<div class="meter" style="width:180px;margin-left:auto"><i style="--w:' + Math.round(ck.done / Math.max(1, ck.total) * 100) + '"></i></div></div></div>';
  if (!can('work') && !isOwner()) h += lockMsg('You can look around, but adding businesses to outreach or assigning them is off for your account.');
  h += '<div class="fbar rv" style="--i:1"><form class="search" id="fSearch">' + ic('search', 2) + '<input class="txt" id="fq" type="search" placeholder="Search, e.g. bakery or roofer" autocomplete="off" aria-label="Search businesses" value="' + esc(F.q) + '"></form>' +
    '<button class="locbtn" type="button" data-act="loc">' + ic('locate', 2) + '<span>' + esc(F.loc) + '<span class="rad"> · ' + F.r + ' mi</span></span></button></div>';
  h += '<div class="chips rv" style="--i:2">' + FWS.map(function(w){ return '<button class="chip' + (F.ws === w[0] ? ' on' : '') + '" data-act="fws" data-w="' + w[0] + '" type="button">' + w[1] + '</button>'; }).join('') +
    (ROLE === 'staff' ? '<button class="chip' + (F.mine ? ' on' : '') + '" data-act="fmine" type="button">My territory</button>' : '') +
    '<button class="chip' + (F.hideOut ? ' on' : '') + '" data-act="fhide" type="button">Not contacted yet</button>' + (isOwner() ? '<button class="chip' + (F.chains ? ' on' : '') + '" data-act="fchains" type="button">Chains &amp; franchises</button>' : '') + '</div>';
  h += '<div class="fwrap"><div class="card mapcard rv" style="--i:3"><div class="map" id="map"><svg id="msvg" aria-label="Map of businesses"></svg><div class="mapui"><button data-act="zin" type="button" aria-label="Zoom in">' + ic('plus', 2) + '</button><button data-act="zout" type="button" aria-label="Zoom out">' + ic('minus', 2) + '</button><button data-act="recenter" type="button" aria-label="Back to my area">' + ic('locate', 2) + '</button></div>' +
    '<button class="btn sm solid" id="searchArea" data-act="area" type="button" style="position:absolute;left:50%;top:12px;transform:translateX(-50%);z-index:3;display:none">Search this area</button>' +
    '<div class="legend"><span><i class="lg-none"></i>No website</span><span><i class="lg-check"></i>Needs check</span><span><i class="lg-has"></i>Has website</span><span><i class="lg-wait"></i>Not checked yet</span></div><div class="maptip" id="maptip"></div><div class="scan" id="scan"><div class="sweep"></div></div></div></div>';
  h += '<div class="card rv" style="--i:4"><div class="fhead"><div class="lab">' + list.length + ' results</div><select class="sel" id="fsort" aria-label="Sort"><option value="dist">Closest</option><option value="score">Weakest website first</option></select></div>' +
    '<div class="toolbar"><select class="sel" id="fcat" aria-label="Business type" style="flex:1"><option value="">All business types</option>' + D.CATS.map(function(c){ return '<option' + (F.cat === c ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select>' +
    '</div>' +
    '<div id="flist">' + (list.length ? list.slice(0, 60).map(bizRow).join('') : '<div class="empty-sm">No businesses match. Try a wider radius or fewer filters.</div>') + '</div></div></div>';
  return h;
};
function bizRow(b){ return '<div class="biz' + (F.sel === b.id ? ' sel' : '') + '" data-act="biz" data-id="' + b.id + '" tabindex="0" role="button">' + wsIcon(b) + '<div class="t"><b>' + esc(b.name) + '</b><small>' + esc(b.cat) + ' · ' + esc(b.town) + ' · ' + b.dist.toFixed(1) + ' mi</small>' + stars(b) + '<div class="row" style="margin-top:.35rem;gap:.3rem">' + statusTag(b) + '</div></div><div class="r">' + (b.ws === 'has' && b.q ? qring(b.q.score) : '<span class="tag ' + (b.ws === 'none' ? 'fl' : 'dash') + '">' + WSL[b.ws] + '</span>') + '</div></div>'; }
AFTER.finder = function(){
  $('fsort').value = F.sort;
  $('fsort').addEventListener('change', function(){ F.sort = this.value; refreshList(); });
  $('fcat').addEventListener('change', function(){ F.cat = this.value; refreshFinder(); });
  var t = null; $('fq').addEventListener('input', function(){ clearTimeout(t); var v = this.value; t = setTimeout(function(){ F.q = v; refreshList(); drawPins(); }, 200); });
  $('fSearch').addEventListener('submit', function(e){ e.preventDefault(); F.q = $('fq').value; refreshList(); });
  drawMap(); wireMap();
};
function refreshFinder(){ rerender(); }
function refreshList(){ var l = filtered(); $('flist').innerHTML = l.length ? l.slice(0, 60).map(bizRow).join('') : '<div class="empty-sm">No businesses match.</div>'; drawPins(); }
function googleSearch(){ refreshList(); toast(filtered().length + ' businesses in this area'); }
ACT.fws = function(a){ F.ws = a.getAttribute('data-w'); refreshFinder(); };
ACT.fhide = function(){ F.hideOut = !F.hideOut; refreshFinder(); };
ACT.fmine = function(){ F.mine = !F.mine; refreshFinder(); };
ACT.fchains = function(){ F.chains = !F.chains; refreshFinder(); };
function drawMap(){
  var svg = $('msvg'); if (!svg) return;
  var me = proj(F.lat, F.lon), water = path(SHORE) + ' L' + MW + ' ' + MH + ' L0 ' + MH + ' Z', ms = path(PEARL) + ' L' + MW + ' ' + MH + ' L' + MW + ' 0 Z';
  var g = '<rect class="land" x="-2000" y="-2000" width="5000" height="5000"/><path class="ms" d="' + ms + '"/><g class="grid">';
  for (var i = 0; i <= 10; i++) g += '<line x1="' + i * 100 + '" y1="-500" x2="' + i * 100 + '" y2="1500"/><line x1="-500" y1="' + i * 100 + '" x2="1500" y2="' + i * 100 + '"/>';
  g += '</g><path class="water" d="' + water + '"/><path class="shore" d="' + path(SHORE) + '"/>';
  RIVERS.forEach(function(r){ g += '<path class="river" d="' + path(r) + '"/>'; });
  ROADS.forEach(function(r){ g += '<path class="road" d="' + path(r) + '"/>'; });
  ROADS_BIG.forEach(function(r){ g += '<path class="road big" d="' + path(r) + '"/>'; });
  BRIDGES.forEach(function(r){ g += '<path class="bridge" d="' + path(r) + '"/>'; });
  var lk = proj(30.2, -90.0);
  g += '<text class="lakel" x="' + lk[0] + '" y="' + lk[1] + '" text-anchor="middle">LAKE PONTCHARTRAIN</text>';
  g += '<circle class="radius" id="mRad" cx="' + me[0] + '" cy="' + me[1] + '" r="' + F.r * UPM + '"/><g id="mPins"></g><g id="mLabels"></g>';
  g += '<g class="me" id="mMe" data-x="' + me[0] + '" data-y="' + me[1] + '"><circle class="h" r="12"/><circle class="p" r="6"/></g>';
  svg.innerHTML = g;
  if (!MV) fitMap();
  drawPins(); applyMap();
}
function fitMap(){
  var el = $('map'), a = el ? el.clientHeight / Math.max(1, el.clientWidth) : .7, me = proj(F.lat, F.lon), r = F.r * UPM * 1.15;
  var w = Math.max(2 * r, 2 * r / a); MV = { x: me[0] - w / 2, y: me[1] - w * a / 2, w: w, h: w * a }; mapMoved = false;
  var sa = $('searchArea'); if (sa) sa.style.display = 'none';
}
function drawPins(){
  var gp = $('mPins'); if (!gp) return;
  var list = filtered(), on = {}; list.slice(0, 1500).forEach(function(b){ on[b.id] = 1; });
  var h = '';
  D.biz.forEach(function(b, i){
    if (!on[b.id]) return;
    var p = proj(b.lat, b.lon), cls = b.ws;
    h += '<g class="pin' + (F.sel === b.id ? ' sel' : '') + '" data-act="biz" data-id="' + b.id + '" data-x="' + p[0].toFixed(1) + '" data-y="' + p[1].toFixed(1) + '" style="--i:' + (i % 40) + '" tabindex="0" role="button" aria-label="' + esc(b.name + ', ' + WSL[b.ws]) + '">' +
      (F.sel === b.id ? '<circle class="ring" cy="-14" r="13"/>' : '') + '<g class="b"><path class="' + cls + '" d="M0 0 C-5 -7 -9 -11 -9 -16 A9 9 0 1 1 9 -16 C9 -11 5 -7 0 0Z"/><circle cy="-16" r="3.2" fill="' + (cls === 'none' ? '#0d0d0d' : cls === 'has' ? '#0d0d0d' : '#fff') + '"/></g></g>';
  });
  gp.innerHTML = h;
  var lb = '';
  D.TOWNS.forEach(function(t){ var p = proj(t[1], t[2]); lb += '<g data-x="' + p[0] + '" data-y="' + (p[1] - 30) + '"><text class="town" text-anchor="middle">' + esc(t[0].toUpperCase()) + '</text></g>'; });
  $('mLabels').innerHTML = lb;
  applyMap();
}
function applyMap(){
  var svg = $('msvg'), el = $('map'); if (!svg || !MV) return;
  var cw = el.clientWidth || 600, ch = el.clientHeight || 400, cy = MV.y + (MV.h || 0) / 2; MV.h = MV.w * ch / cw; MV.y = cy - MV.h / 2;
  svg.setAttribute('viewBox', MV.x.toFixed(2) + ' ' + MV.y.toFixed(2) + ' ' + MV.w.toFixed(2) + ' ' + MV.h.toFixed(2));
  var k = MV.w / cw;
  each(svg.querySelectorAll('[data-x]'), function(g){ g.setAttribute('transform', 'translate(' + g.getAttribute('data-x') + ' ' + g.getAttribute('data-y') + ') scale(' + k.toFixed(4) + ')'); });
}
function zoomAt(f, px, py){
  var el = $('map'), cw = el.clientWidth, ch = el.clientHeight; if (px == null) { px = cw / 2; py = ch / 2; }
  var nw = Math.min(1600, Math.max(40, MV.w * f)); if (nw === MV.w) return;
  var wx = MV.x + px / cw * MV.w, wy = MV.y + py / ch * MV.h;
  MV.x = wx - px / cw * nw; MV.h = nw * ch / cw; MV.y = wy - py / ch * MV.h; MV.w = nw; applyMap(); moved();
}
function moved(){ mapMoved = true; var sa = $('searchArea'); if (sa) sa.style.display = ''; }
ACT.zin = function(){ zoomAt(.7); }; ACT.zout = function(){ zoomAt(1.4); };
ACT.recenter = function(){ fitMap(); applyMap(); };
ACT.area = function(){
  var el = $('map'), c = unproj(MV.x + MV.w / 2, MV.y + MV.h / 2); F.lat = c[0]; F.lon = c[1]; F.loc = 'Map area';
  F.r = Math.max(2, Math.min(25, Math.round(Math.min(MV.w, MV.h) / 2 / UPM))); store('finder', { loc: F.loc, lat: F.lat, lon: F.lon, r: F.r });
  var keep = { x: MV.x, y: MV.y, w: MV.w }; rerender(); MV.x = keep.x; MV.y = keep.y; MV.w = keep.w; applyMap(); googleSearch();
};
function wireMap(){
  var el = $('map'), pts = {}, start = null, dragged = false, pinch = null;
  el.addEventListener('pointerdown', function(e){ pts[e.pointerId] = [e.clientX, e.clientY]; dragged = false; start = { x: e.clientX, y: e.clientY, mx: MV.x, my: MV.y };
    var ids = Object.keys(pts); if (ids.length === 2) { var a = pts[ids[0]], b = pts[ids[1]]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), w: MV.w }; } });
  el.addEventListener('pointermove', function(e){
    var tip = $('maptip'), pin = e.target.closest && e.target.closest('.pin');
    if (pin && !start) { var b = B(pin.getAttribute('data-id')), r = el.getBoundingClientRect(); tip.textContent = b.name + ' · ' + WSL[b.ws]; tip.style.left = (e.clientX - r.left) + 'px'; tip.style.top = (e.clientY - r.top) + 'px'; tip.classList.add('on'); } else tip.classList.remove('on');
    if (!start || !pts[e.pointerId]) return;
    pts[e.pointerId] = [e.clientX, e.clientY];
    var ids = Object.keys(pts);
    if (ids.length === 2 && pinch) { var a = pts[ids[0]], c = pts[ids[1]], d = Math.hypot(a[0] - c[0], a[1] - c[1]); var r2 = el.getBoundingClientRect(); zoomAt((pinch.w * pinch.d / d) / MV.w, (a[0] + c[0]) / 2 - r2.left, (a[1] + c[1]) / 2 - r2.top); dragged = true; return; }
    var dx = e.clientX - start.x, dy = e.clientY - start.y;
    if (!dragged && Math.hypot(dx, dy) < 5) return;
    if (!dragged) { dragged = true; try { el.setPointerCapture(e.pointerId); } catch (x) { } }
    var k = MV.w / el.clientWidth; MV.x = start.mx - dx * k; MV.y = start.my - dy * k; applyMap(); moved();
  });
  function up(e){ delete pts[e.pointerId]; if (Object.keys(pts).length < 2) pinch = null; if (!Object.keys(pts).length) start = null; }
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('pointerleave', function(){ $('maptip').classList.remove('on'); });
  el.addEventListener('click', function(e){ if (dragged) { e.stopPropagation(); e.preventDefault(); dragged = false; } }, true);
  el.addEventListener('wheel', function(e){ e.preventDefault(); var r = el.getBoundingClientRect(); zoomAt(e.deltaY > 0 ? 1.15 : .87, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
}
window.addEventListener('resize', function(){ if (view === 'finder') applyMap(); markNav(); });
ACT.loc = function(){
  var p = openSheet('<h2>Search around</h2><p class="muted small">The installed app starts where you are. You can always pick another spot.</p>' +
    '<button class="btn flame block" data-act="nearme" type="button" style="margin-top:1rem">' + ic('locate', 2) + ' Use my location</button>' +
    '<label class="lb">Or pick a town</label><div class="chipset">' + D.TOWNS.map(function(t){ return '<button class="chip' + (F.loc === t[0] ? ' on' : '') + '" data-act="town" data-t="' + esc(t[0]) + '" type="button">' + esc(t[0]) + '</button>'; }).join('') + '</div>' +
    '<label class="lb">Radius</label><div class="chipset">' + [2, 5, 10, 15, 25].map(function(r){ return '<button class="chip' + (F.r === r ? ' on' : '') + '" data-act="rad" data-r="' + r + '" type="button">' + r + ' mi</button>'; }).join('') + '</div>' +
    '<button class="btn ghost block" data-act="close" type="button" style="margin-top:1.4rem">Done</button>');
};
function setLoc(name, lat, lon){ F.loc = name; F.lat = lat; F.lon = lon; MV = null; store('finder', { loc: F.loc, lat: F.lat, lon: F.lon, r: F.r }); }
ACT.town = function(a){ var t = D.TOWNS.filter(function(x){ return x[0] === a.getAttribute('data-t'); })[0]; setLoc(t[0], t[1], t[2]); closeSheet('sheet'); rerender(); };
ACT.rad = function(a){ F.r = Number(a.getAttribute('data-r')); MV = null; store('finder', { loc: F.loc, lat: F.lat, lon: F.lon, r: F.r }); closeSheet('sheet'); rerender(); };
ACT.nearme = function(){
  function fallback(){ closeSheet('sheet'); setLoc('Covington', 30.475, -90.100); rerender(); toast('Couldn’t get your location, so it’s showing Covington.'); }
  if (!navigator.geolocation) return fallback();
  try { navigator.geolocation.getCurrentPosition(function(pos){ var la = pos.coords.latitude, lo = pos.coords.longitude;
    if (la < LAT0 || la > LAT1 || lo < LON0 || lo > LON1) { closeSheet('sheet'); setLoc('Covington', 30.475, -90.100); rerender(); toast('You’re outside St. Tammany, so it’s showing Covington.'); return; }
    closeSheet('sheet'); setLoc('Near me', la, lo); rerender(); }, fallback, { timeout: 4000 }); } catch (e) { fallback(); }
};

/* ---------- business drawer ---------- */
var EVI = { ok: 'check', no: 'x', q: 'q' };
function evRows(b){ if (!(b.ev || []).length) return '<div><span class="q">' + ic('q', 2.4) + '</span><span>' + (b.ws === 'wait' ? 'The website checker hasn’t reached this business yet. Tap Re-check to run it now.' : 'Loading the evidence…') + '</span></div>'; return b.ev.map(function(e){ return '<div>' + '<span class="' + e[0] + '">' + ic(EVI[e[0]], 2.4) + '</span><span><b>' + esc(e[1]) + '.</b> ' + esc(e[2]) + '</span></div>'; }).join(''); }
function pitch(b){ if (b.ws === 'none') return 'Lead with the free homepage mockup. They have nothing online but their Google listing.';
  if (b.ws === 'check') return 'Confirm the website first. Don’t pitch until the check is settled.';
  if (b.ws === 'wait') return 'Run the website check first. Tap Re-check above.';
  if (!b.q) return 'They have a website that blocks automated checks. Open it and judge it yourself before pitching.';
  if (!b.q.mobile) return 'Lead with phones: their site is hard to use on a phone, where most local searches happen.';
  if (b.q.year < 2020) return 'Lead with a refresh: the site says ©' + b.q.year + ', which makes it look unmaintained.';
  if (!b.q.https) return 'Lead with trust: browsers label their site Not secure.';
  if (b.q.score >= 80) return 'Solid site. Pitch photos or Instagram instead of a new website.';
  return 'Lead with speed: the site takes ' + b.q.speed + 's to open.'; }
function bizHtml(b){
  var h = '<div class="row" style="flex-wrap:nowrap;gap:.9rem;align-items:flex-start">' + wsIcon(b) + '<div class="grow"><h2 id="bizName">' + esc(b.name) + '</h2><div class="muted small">' + esc(b.cat + ' · ' + b.address) + (b.dist != null ? ' · ' + b.dist.toFixed(1) + ' mi' : '') + '</div>' +
    '<div class="row" style="margin-top:.5rem;gap:.5rem"><a class="small" style="color:var(--ember)" href="https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(b.name + ' ' + b.address) + '" target="_blank" rel="noopener">See Google reviews ↗</a></div><div class="row" style="margin-top:.5rem;gap:.35rem">' + statusTag(b) + '</div></div>' +
    '<button class="iconbtn" data-act="close" aria-label="Close" type="button">' + ic('x') + '</button></div>';
  if (b.lead && b.lead !== 'local') h += '<div class="lockmsg" style="margin-top:1rem">' + ic('lock') + '<span><b>' + (b.lead === 'chain' ? 'Chain or franchise.' : 'Not a business we pitch.') + '</b> ' + esc(b.leadNote || '') + (isOwner() ? ' Wrong? Tap “Make it a local lead” below.' : '') + '</span></div>';
  h += '<div class="verdict ' + b.ws + '"><div class="vh"><div class="grow"><div class="lab">Website</div><div class="state">' + WSL[b.ws] + '</div>' + (b.site ? '<div class="small muted" style="margin-top:.2rem">' + (b.ws === 'has' ? '<a href="https://' + esc(b.site) + '" target="_blank" rel="noopener" style="color:inherit">' + esc(b.site) + ' ↗</a>' : esc(b.site)) + '</div>' : '') + '</div>' +
    '<button class="btn sm ghost" data-act="recheck" data-id="' + b.id + '" type="button">Re-check</button></div><div class="lab" style="margin-top:1rem">How we know</div><div class="ev" id="evList">' + evRows(b) + '</div>' +
    '<div class="src" style="margin-top:.7rem" id="evWhen">' + (b.ws !== 'wait' && b.checkedAt ? 'Checked ' + esc(ago(b.checkedAt)) + '.' : 'Not checked yet.') + ' We only say “No website” when every check agrees.</div></div>';
  if (b.ws === 'has' && b.q) {
    var q = b.q;
    h += '<div class="dsec"><span class="lab">Website quality</span><div class="row" style="flex-wrap:nowrap;gap:1rem;align-items:center">' + qring(q.score, true) +
      '<div class="grow qrows" style="margin:0">' + [['Works on phones', q.mobile], ['Secure (https)', q.https], ['Opens fast', q.speed <= 2.5, q.speed + 's'], ['Recently updated', q.year >= 2022, q.year ? '©' + q.year : 'no date']].map(function(r){
        return '<div><span>' + r[0] + '</span><span class="' + (r[1] ? 'pass' : 'fail') + '">' + (r[2] ? r[2] + ' ' : '') + (r[1] ? '✓' : '✕') + '</span></div>'; }).join('') + '</div></div></div>';
  }
  h += '<div class="dsec"><span class="lab">How to pitch</span><div class="small" style="color:#fff">' + esc(pitch(b)) + '</div></div>';
  h += '<div class="dsec"><span class="lab">Contact</span><dl class="kv2"><dt>Phone</dt><dd>' + (b.phone ? '<a href="tel:' + esc(b.phone.replace(/[^0-9+]/g, '')) + '" style="color:inherit">' + esc(b.phone) + '</a> <span class="src">· business listing</span>' : '<span class="faint">None listed</span>') + '</dd>' +
    '<dt>Email</dt><dd>' + (b.email ? esc(b.email.addr) + ' <span class="src">· ' + esc(b.email.src) + '</span>' : '<span class="faint">Not found on their site or social pages</span>') + '</dd>' +
    '<dt>Owner</dt><dd>' + (b.owner ? esc(b.owner.name) + ' <span class="src">· ' + esc(b.owner.src) + '</span>' : '<span class="faint">Not listed publicly.</span> <a href="https://coraweb.sos.la.gov/commercialsearch/commercialsearch.aspx" target="_blank" rel="noopener" style="color:var(--ember)">Look up on LA Secretary of State ↗</a>') + '</dd></dl></div>';
  h += '<div class="dsec"><span class="lab">Social</span><dl class="kv2"><dt>Instagram</dt><dd>' + (b.ig ? '<a href="' + esc(b.ig.url) + '" target="_blank" rel="noopener" style="color:inherit">' + esc(b.ig.handle) + ' ↗</a>' : '<span class="faint">None found</span>') + '</dd>' +
    '<dt>Facebook</dt><dd>' + (b.fb ? '<a href="' + esc(b.fb) + '" target="_blank" rel="noopener" style="color:inherit">Page ↗</a>' : '<span class="faint">None found</span>') + '</dd></dl></div>';
  var acts = '';
  if (canClassify(b)) acts += '<button class="btn sm flame" data-act="classify" data-id="' + b.id + '" type="button">Classify lead</button>';
  if (b.phone && ROLE !== 'viewer' && ROLE !== 'guest') acts += '<button class="btn sm ghost" data-act="texts" data-id="' + b.id + '" type="button">Text</button>';
  if (can('outreach') && !b.status) acts += '<button class="btn sm flame" data-act="addout" data-id="' + b.id + '" type="button">Add to outreach</button>';
  if (isOwner()) acts += '<button class="btn sm ghost" data-act="assign" data-id="' + b.id + '" type="button">' + (b.assignee ? 'Reassign' : 'Assign') + '</button>';
  if (can('work')) acts += '<button class="btn sm ghost" data-act="logcall" data-id="' + b.id + '" type="button">Log a call or visit</button>';
  if (can('book')) acts += '<button class="btn sm ghost" data-act="book" data-id="' + b.id + '" type="button">Book</button>';
  if (can('outreach') && b.email) acts += '<a class="btn sm ghost" data-act="mailed" data-id="' + b.id + '" href="' + esc(gmailCompose(b)) + '" target="_blank" rel="noopener">Email in Gmail ↗</a>';
  if (isOwner()) acts += '<button class="btn sm ghost" data-act="leadtype" data-id="' + b.id + '" type="button">' + (b.lead === 'local' ? 'Not a lead (chain)' : 'Make it a local lead') + '</button>';
  acts += '<button class="btn sm ghost" data-act="copybiz" data-id="' + b.id + '" type="button">Copy details</button>';
  acts += '<a class="btn sm ghost" href="https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(b.name + ' ' + b.town + ' LA') + '" target="_blank" rel="noopener">Google Maps ↗</a>';
  h += '<div class="dsec"><span class="lab">Actions</span><div class="row">' + acts + '</div>' + (!can('outreach') && !can('work') && !isOwner() ? '<p class="note" style="margin-top:.6rem">More actions appear when Robert turns them on for you.</p>' : '') + '</div>';
  return h;
}
ACT.biz = function(a){
  var id = a.getAttribute('data-id'), b = B(id); F.sel = id;
  if (b.dist == null) b.dist = miles(F.lat, F.lon, b.lat, b.lon);
  each(document.querySelectorAll('.biz.sel'), function(x){ x.classList.remove('sel'); }); each(document.querySelectorAll('.biz[data-id="' + id + '"]'), function(x){ x.classList.add('sel'); });
  if (view === 'finder') drawPins();
  openSheet(bizHtml(b), 'bizSheet');
  if (!b.evAt) loadDetail(b);
};
async function loadDetail(b){
  var r = await sb.from('businesses').select('website_evidence').eq('id', b.id).single(); if (r.error) return;
  b.ev = (r.data.website_evidence || []).map(function(e){ return [e.k, e.t, e.d]; }); b.evAt = Date.now();
  var box = $('evList'); if (box && F.sel === b.id && $('bizSheet').classList.contains('on')) box.innerHTML = evRows(b);
}
ACT.recheck = async function(a){
  var b = B(a.getAttribute('data-id')), box = $('evList'); a.disabled = true; a.innerHTML = '<span class="spin"></span>Checking';
  box.innerHTML = '<div><span class="q"><span class="spin" style="display:inline-block;width:14px;height:14px;border:2px solid currentColor;border-right-color:transparent;border-radius:50%"></span></span><span><b>Checking.</b> <span class="faint">Opening their listed sites and likely addresses. This can take up to a minute.</span></span></div>';
  try {
    var r = await fn('check-sites', { id: b.id });
    b.ws = r.website_status; b.site = r.website; b.q = r.quality && r.quality.score != null ? r.quality : null; b.checkedAt = Date.now(); b.evAt = Date.now();
    b.ev = (r.website_evidence || []).map(function(e){ return [e.k, e.t, e.d]; });
    if (F.sel === b.id && $('bizSheet').classList.contains('on')) openSheet(bizHtml(b), 'bizSheet');
    toast('Website check finished: ' + WSL[b.ws]); if (view === 'finder') refreshList();
  } catch (e) { toast(e.message, true); a.disabled = false; a.textContent = 'Re-check'; }
};
ACT.addout = async function(a){ var b = B(a.getAttribute('data-id')); a.disabled = true;
  if (!(await saveBiz(b, { pipeline: 'queued' }, b.name + ' is queued for outreach'))) { a.disabled = false; return; }
  pushFeed({ kind: 'email', text: 'added to outreach', biz: b.id }); openSheet(bizHtml(b), 'bizSheet'); if (view === 'finder') refreshList(); };
ACT.mailed = function(a){ var b = B(a.getAttribute('data-id')); pushFeed({ kind: 'email', text: 'emailed', biz: b.id }); if (!b.status) saveBiz(b, { pipeline: 'outreach', outreach_step: 1, last_contact_at: new Date().toISOString() }); };
ACT.leadtype = function(a){ var b = B(a.getAttribute('data-id')), to = b.lead === 'local' ? 'chain' : 'local';
  confirmBox(to === 'local' ? 'Make ' + b.name + ' a local lead?' : 'Take ' + b.name + ' off the lead list?', to === 'local' ? 'It shows up in the Finder and the website checker looks at it.' : 'It moves to Chains & franchises. You can bring it back any time.', to === 'local' ? 'Make it a lead' : 'Take it off',
    async function(){ if (await saveBiz(b, { lead_type: to, lead_note: to === 'local' ? 'Marked local by ' + first(ME.name) : 'Marked as a chain by ' + first(ME.name) }, to === 'local' ? b.name + ' is a local lead' : b.name + ' moved to chains')) { openSheet(bizHtml(b), 'bizSheet'); if (view === 'finder') refreshList(); } }); };
ACT.copybiz = function(a){ var b = B(a.getAttribute('data-id')); copyText([b.name, b.cat, b.address, b.phone, b.email ? b.email.addr : '', b.site ? b.site : 'No website'].filter(Boolean).join('\n')).then(function(ok){ toast(ok ? 'Details copied' : 'Could not copy', !ok); }); };
ACT.assign = function(a){
  var b = B(a.getAttribute('data-id'));
  openSheet('<h2>Assign ' + esc(b.name) + '</h2><p class="muted small">They get a notification and it shows in their work list.</p><div class="list" style="margin-top:.6rem">' +
    D.TEAM.filter(function(p){ return p.role !== 'owner'; }).map(function(p){ var ok = p.perms.work, terr = p.towns.indexOf(b.town) >= 0;
      return '<div class="li"><div class="av">' + initials(p.name) + '</div><div class="t"><b>' + esc(p.name) + '</b><small>' + (ok ? (terr ? 'Their territory' : 'Outside their territory') : 'Can’t work leads yet') + '</small></div><button class="btn sm ' + (b.assignee === p.id ? 'solid flame' : 'ghost') + '" data-act="doassign" data-id="' + b.id + '" data-p="' + p.id + '" type="button"' + (ok ? '' : ' disabled') + '>' + (b.assignee === p.id ? 'Assigned' : 'Assign') + '</button></div>'; }).join('') +
    '</div><button class="btn ghost block" data-act="close" type="button" style="margin-top:1rem">Cancel</button>');
};
ACT.doassign = async function(a){ var b = B(a.getAttribute('data-id')), p = P(a.getAttribute('data-p')); closeSheet('sheet'); if (!(await saveBiz(b, { assignee: p.id }, b.name + ' assigned to ' + first(p.name)))) return; if ($('bizSheet').classList.contains('on')) openSheet(bizHtml(b), 'bizSheet'); if (view === 'finder') refreshList(); else if (view === 'leads') rerender(); };
ACT.logcall = function(a){
  var b = B(a.getAttribute('data-id'));
  openSheet('<h2>Log for ' + esc(b.name) + '</h2><div class="seg" id="logSeg" style="margin-top:.8rem"><i class="knob"></i><button class="on" data-s="called" type="button">Call</button><button data-s="visited" type="button">Visit</button><button data-s="emailed" type="button">Email</button></div>' +
    '<label class="lb" for="logRes">What happened</label><select class="sel" id="logRes" style="width:100%"><option>Talked to the owner</option><option>Left a message</option><option>Not interested</option><option>Wants a mockup</option><option>Call back later</option></select>' +
    '<label class="lb" for="logNote">Notes</label><textarea class="txt" id="logNote" placeholder="Anything worth remembering"></textarea>' +
    '<div class="row" style="margin-top:1rem;flex-wrap:nowrap"><button class="btn ghost" data-act="close" style="flex:1" type="button">Cancel</button><button class="btn flame" data-act="savelog" data-id="' + b.id + '" style="flex:2" type="button">Save</button></div>');
  var sg = $('logSeg'); setTimeout(function(){ segKnob(sg); }, 30);
  sg.addEventListener('click', function(e){ var x = e.target.closest('button[data-s]'); if (!x) return; each(sg.querySelectorAll('button'), function(y){ y.classList.toggle('on', y === x); }); segKnob(sg); });
};
ACT.savelog = function(a){ var b = B(a.getAttribute('data-id')), k = $('logSeg').querySelector('button.on').getAttribute('data-s'); pushFeed({ kind: { called: 'call', visited: 'visit', emailed: 'email' }[k], text: k + ' (' + $('logRes').value.toLowerCase() + ')', biz: b.id, meta: { result: $('logRes').value, note: $('logNote').value.trim() } }); closeSheet('sheet'); toast('Logged'); };

/* ============================== leads / my work ============================== */
var LF = { f: 'all', q: '' };
VIEWS.leads = function(){
  var own = isOwner(), chips = own ? [['all', 'All'], ['followup', 'Follow-ups'], ['assigned', 'Assigned'], ['unassigned', 'Unassigned'], ['outreach', 'In outreach'], ['replied', 'Replied'], ['contacted', 'Contacted'], ['client', 'Clients'], ['flag', 'Flagged'], ['ignored', 'Ignored']]
    : [['all', ROLE === 'staff' ? 'Mine' : 'All'], ['followup', 'Follow-ups'], ['replied', 'Replied'], ['outreach', 'In outreach'], ['contacted', 'Contacted']];
  var base = D.biz.filter(function(b){
    if (LF.f === 'ignored') return b.pipe === 'skipped';
    if (LF.f === 'flag') return b.flag;
    if (b.pipe === 'skipped') return false;
    return ROLE === 'staff' ? (b.assignee === ME.id || b.touchedBy === ME.id) : (b.status || b.assignee || b.flag);
  });
  var list = base.filter(function(b){
    if (LF.q && (b.name + ' ' + b.town + ' ' + b.cat).toLowerCase().indexOf(LF.q.toLowerCase()) < 0) return false;
    return LF.f === 'all' || (LF.f === 'assigned' ? b.assignee : LF.f === 'unassigned' ? !b.assignee && b.status !== 'client' : LF.f === 'replied' ? b.replied : LF.f === 'flag' || LF.f === 'ignored' ? true : b.status === LF.f);
  });
  var h = '<div class="pane-h rv"><div><div class="eyebrow">' + (own ? 'Everything in motion' : ROLE === 'staff' ? 'Assigned to you' : 'Pipeline') + '</div><h1 class="display">' + (own ? 'Leads' : ROLE === 'staff' ? 'My work' : 'Leads') + '</h1><p>' + list.length + ' of ' + base.length + '</p></div>' +
    (own ? '<button class="btn sm flame" data-go="finder" type="button">Find more <i>→</i></button>' : '') + '</div>';
  if (ROLE === 'viewer') h += lockMsg('Read-only.');
  h += '<form class="search rv" style="--i:1" id="lSearch">' + ic('search', 2) + '<input class="txt" id="lq" type="search" placeholder="Search business, town or type" value="' + esc(LF.q) + '" aria-label="Search leads"></form>';
  h += '<div class="chips rv" style="--i:2">' + chips.map(function(c){ return '<button class="chip' + (LF.f === c[0] ? ' on' : '') + '" data-act="lf" data-f="' + c[0] + '" type="button">' + c[1] + '</button>'; }).join('') + '</div>';
  h += '<div class="card rv" style="--i:3">' + (list.length ? list.map(function(b, i){
    b.dist = miles(F.lat, F.lon, b.lat, b.lon);
    return '<div class="biz" data-act="biz" data-id="' + b.id + '" tabindex="0" role="button">' + wsIcon(b) + '<div class="t"><b>' + esc(b.name) + '</b><small>' + esc(b.cat + ' · ' + b.town) + (b.sentAt ? ' · last email ' + ago(b.sentAt) : '') + '</small><div class="row" style="margin-top:.35rem;gap:.3rem">' + statusTag(b) + '</div></div>' +
      '<div class="r"><span class="tag">' + esc(nextStep(b)) + '</span>' + (b.assignee ? '<div class="av sm" title="' + esc(P(b.assignee).name) + '">' + initials(P(b.assignee).name) + '</div>' : '') + '</div></div>';
  }).join('') : '<div class="empty">' + (ROLE === 'staff' ? 'Nothing assigned yet. Robert assigns businesses from the finder.' : 'Nothing here.') + '</div>') + '</div>';
  return h;
};
AFTER.leads = function(){ var t; $('lq').addEventListener('input', function(){ clearTimeout(t); var v = this.value; t = setTimeout(function(){ LF.q = v; rerender(); var i = $('lq'); i.focus(); i.setSelectionRange(v.length, v.length); }, 250); }); $('lSearch').addEventListener('submit', function(e){ e.preventDefault(); }); };
ACT.lf = function(a){ LF.f = a.getAttribute('data-f'); rerender(); };

/* ============================== alerts ============================== */
VIEWS.alerts = function(){
  var h = '<div class="pane-h rv"><div><div class="eyebrow">Replies and team news</div><h1 class="display">Alerts</h1><p>' + (unread() ? unread() + ' unread' : 'All caught up') + '</p></div>' + (unread() ? '<button class="btn sm ghost" data-act="readall" type="button">Mark all read</button>' : '') + '</div>';
  h += '<div class="g2 w"><div>' + (D.ALERTS.length ? '' : '<div class="card empty rv">No alerts yet. Replies, assignments and bookings show up here.</div>') + D.ALERTS.map(function(a, i){ var b = B(a.biz), hot = a.status === 'Replied';
    return '<div class="card note rv' + (a.seen ? '' : ' unread') + '" style="--i:' + (i + 1) + '"><div class="nhead"><div class="mono' + (hot ? ' hot' : '') + '">' + initials(b.name || a.status) + '</div><div class="t"><b>' + esc(b.name || a.status) + '</b><span class="faint small">' + esc([b.town, a.kind === 'reply' && b.step ? 'after email ' + b.step : ''].filter(Boolean).join(' · ')) + '</span></div><span class="ago">' + ago(a.at) + '</span></div>' +
      '<div class="meta"><span class="badge ' + (hot ? 'Replied' : a.status.replace(/\s/g, '')) + '">' + esc(a.status) + '</span></div><div class="quote">' + esc(a.text) + '</div>' +
      '<div class="row">' + (can('outreach') && a.kind === 'reply' ? '<button class="btn sm flame" data-act="openmail" data-id="' + b.id + '" type="button">Reply in Gmail <i>↗</i></button>' : '') + (b.id ? '<button class="btn sm ghost" data-act="biz" data-id="' + b.id + '" type="button">Business details</button>' : '') + (a.seen ? '' : '<button class="btn sm ghost" data-act="seen" data-id="' + a.id + '" type="button">Mark read</button>') + '</div></div>';
  }).join('') + '</div><div class="card rv" style="--i:7"><div class="card-h"><div class="eyebrow">Team activity</div><span class="live"><i></i>Live</span></div><div class="feed" id="feed">' + feedHtml() + '</div></div></div>';
  return h;
};
function markRead(list){ var rows = list.map(function(x){ x.seen = true; D.READ[x.id] = 1; return { notification_id: x.id, profile_id: ME.id }; }); if (rows.length) sb.from('notification_reads').upsert(rows).then(function(r){ if (r.error) console.warn(r.error.message); }); buildNav(); rerender(); }
ACT.seen = function(a){ var x = byId(D.ALERTS, Number(a.getAttribute('data-id'))); if (x) markRead([x]); };
ACT.readall = function(){ markRead(D.ALERTS.filter(function(x){ return !x.seen; })); toast('All read'); };
ACT.openmail = function(a){ window.open('https://mail.google.com/mail/?authuser=localliftwebsm@gmail.com#search/' + encodeURIComponent('"' + B(a.getAttribute('data-id')).name + '"'), '_blank', 'noopener'); };

/* ============================== campaign ============================== */
VIEWS.campaign = function(){
  var h = '<div class="pane-h rv"><div><div class="eyebrow">Cold email</div><h1 class="display">Campaign</h1></div></div>';
  if (!D.camp) return h + '<div class="card rv" style="--i:1"><div class="card-h"><div class="eyebrow">Gmail engine</div><span class="tag dash">Not linked yet</span></div><p class="muted">Your Gmail engine keeps writing drafts in Gmail as it does today. Its numbers (drafts, replies, which email versions win) show up here once it’s linked to the app.</p>' +
    (can('outreach') ? '<div class="steps"><div>Open any business that has an email.</div><div>Tap <b>Email in Gmail</b>. A ready email opens in your own Gmail.</div><div>Read it, change anything, press Send. The app logs it.</div></div>' : '') + '</div>';
  if (ROLE === 'viewer') h += lockMsg('Read-only.');
  if (ROLE === 'staff' && can('outreach')) h += '<div class="card rv" style="--i:1;margin-bottom:12px"><div class="card-h"><div class="eyebrow">Your outreach</div></div><p class="muted small">Open any business with an email and tap <b>Email in Gmail</b>. A ready email opens in your own Gmail; you read it and press Send.</p></div>';
  var own = isOwner();
  h += '<div class="card runcard rv" style="--i:2"><div class="eq' + (D.camp.on ? '' : ' off') + '"><i></i><i></i><i></i><i></i></div><div class="grow"><div class="state">' + (D.camp.on ? 'Running' : 'Paused') + '</div><div class="muted small">' + (D.camp.on ? 'New drafts every weekday at 7am · replies tracked live' : 'No new drafts. Replies are still tracked.') + '</div></div>' +
    (own ? '<label class="switch"><input type="checkbox" data-act="camp"' + (D.camp.on ? ' checked' : '') + ' aria-label="Campaign running"><span></span></label>' : '') + '</div>';
  h += '<div class="g2" style="margin-top:12px"><div class="card rv" style="--i:3"><div class="card-h"><div class="eyebrow">AI writer</div><span class="pill"><b></b><span>' + (D.camp.ai && D.camp.ai.on ? 'On' : 'Off') + '</span></span></div><div class="row" style="flex-wrap:nowrap;gap:1rem"><div class="orb"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/></svg></div>' +
    '<div class="grow"><div class="state" style="font-size:1.25rem">' + (D.camp.ai && D.camp.ai.on ? 'Writing emails' : 'Needs your free key') + '</div><div class="muted small">' + D.camp.ai.used + ' of ' + D.camp.ai.cap + ' written today · reads each business website first</div><div class="meter"><i style="--w:' + Math.round(D.camp.ai.used / D.camp.ai.cap * 100) + '"></i></div></div></div></div>' +
    '<div class="card rv" style="--i:4"><div class="card-h"><div class="eyebrow">Limits</div>' + (own ? '<button class="btn sm ghost" data-act="limits" type="button">Edit</button>' : '') + '</div><div class="qrows" style="margin:0">' +
    [['New emails per day', D.camp.limits.newPerDay], ['Total drafts per day', D.camp.limits.maxPerDay], ['Follow-up 1 after', D.camp.limits.f1 + ' days'], ['Follow-up 2 after', D.camp.limits.f2 + ' days'], ['AI emails per day', D.camp.limits.ai]].map(function(r){ return '<div><span class="muted">' + r[0] + '</span><span class="amt" style="font-size:1.1rem">' + r[1] + '</span></div>'; }).join('') + '</div></div></div>';
  [1, 2, 3].forEach(function(s){
    var vs = D.camp.variants.filter(function(v){ return v.step === s; }), rate = function(v){ return v.sent ? v.positive / v.sent : 0; }, best = Math.max.apply(null, vs.map(rate).concat([.0001])), lead = vs.slice().sort(function(a, b){ return rate(b) - rate(a); })[0];
    h += '<div class="stephead rv" style="--i:5"><div><div class="eyebrow">' + ['First touch', 'Follow-up', 'Final note'][s - 1] + '</div><div class="h2" style="margin-top:.5rem">Email ' + s + '</div></div>' + (own ? '<button class="btn sm ghost" data-act="soon" type="button">+ Add version</button>' : '') + '</div><div class="g2">' +
      vs.map(function(v, i){ var learn = v.sent < 50, w = learn ? Math.round(v.sent / 50 * 100) : Math.round(rate(v) / best * 100);
        return '<div class="card ver lift rv" style="--i:' + (6 + i) + '"><div class="sheen"></div><div class="top"><span class="vid">' + v.id + '</span>' + (lead === v && v.positive ? '<span class="leader">Leading</span>' : '') + '<span class="grow"></span></div>' +
          '<div class="offer"><b>Offer</b>' + esc(v.offer) + '</div>' + (v.subject ? '<div class="subj">' + esc(v.subject) + '</div>' : '') +
          '<div class="vstats"><div><b>' + v.sent + '</b>sent</div><div><b>' + v.replies + '</b>replies</div><div><b>' + (v.sent ? Math.round(v.positive / v.sent * 100) + '%' : '–') + '</b>positive</div><div><b>' + (v.pending || 0) + '</b>in drafts</div></div>' +
          '<div class="perf' + (learn ? ' learn' : '') + '"><i style="--w:' + Math.max(2, w) + ';--i:' + i + '"></i></div><div class="perfcap">' + (learn ? 'Learning · ' + v.sent + ' of 50 sends before it can win' : lead === v ? 'Best positive rate in this step' : w + '% of the leader') + '</div></div>'; }).join('') + '</div>';
  });
  return h;
};
ACT.camp = async function(a){ var r = await sb.from('settings').upsert({ key: 'campaign_cmd', value: { paused: !a.checked, at: new Date().toISOString() } }); if (r.error) { a.checked = !a.checked; return toast(niceErr(r.error), true); } D.camp.on = a.checked; toast((a.checked ? 'Campaign resumes' : 'Campaign pauses') + ' within 15 minutes'); rerender(); };
ACT.limits = ACT.soon = function(){ toast('Edit limits and versions in your Gmail engine dashboard for now.'); };
ACT.gmailsetup = function(){ toast('In the real app this opens the 2-minute Gmail setup'); };

/* ============================== calendar ============================== */
var CAL = { day: null };
function dayStart(t){ var d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }
VIEWS.calendar = function(){
  if (!CAL.day) CAL.day = dayStart(Date.now());
  var mon = new Date(CAL.day); mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7)); var ws = dayStart(mon.getTime()), today = dayStart(Date.now());
  var who = ROLE === 'owner' || ROLE === 'viewer' ? null : ME.id;
  var h = '<div class="pane-h rv"><div><div class="eyebrow">Shoots, calls and visits</div><h1 class="display">Calendar</h1><p>' + new Date(ws).toLocaleDateString('en-US', { month: 'long', day: 'numeric' }) + ' – ' + new Date(ws + 6 * 864e5).toLocaleDateString('en-US', { month: 'long', day: 'numeric' }) + '</p></div>' +
    '<div class="row"><button class="iconbtn" data-act="wk" data-d="-7" aria-label="Previous week" type="button">‹</button><button class="iconbtn" data-act="wk" data-d="7" aria-label="Next week" type="button">›</button>' + (can('book') ? '<button class="btn sm flame" data-act="book" type="button">+ Book</button>' : '') + '</div></div>';
  if (!can('book') && !isOwner()) h += lockMsg('You can see the calendar, but booking is off for your account.');
  h += '<div class="week rv" style="--i:1">';
  for (var i = 0; i < 7; i++) { var d = ws + i * 864e5, has = D.BOOK.some(function(k){ return dayStart(k.at) === d && (!who || k.who === who); });
    h += '<button type="button" data-act="pickday" data-d="' + d + '" class="' + (d === CAL.day ? 'on ' : '') + (d === today ? 'today ' : '') + (has ? 'has' : '') + '"><small>' + new Date(d).toLocaleDateString('en-US', { weekday: 'short' }) + '</small><b>' + new Date(d).getDate() + '</b><i></i></button>'; }
  h += '</div>';
  var list = D.BOOK.filter(function(k){ return dayStart(k.at) === CAL.day && (!who || k.who === who); });
  h += '<div class="g2 w"><div class="card rv" style="--i:2"><div class="card-h"><div class="eyebrow">' + esc(day(CAL.day)) + '</div><span class="faint small">' + list.length + ' booked</span></div>' + agenda(list) + '</div>' +
    '<div class="card rv" style="--i:3"><div class="card-h"><div class="eyebrow">Coming up</div></div>' + agenda(D.BOOK.filter(function(k){ return k.at > Date.now() && (!who || k.who === who); }).slice(0, 5)) + '</div></div>';
  return h;
};
ACT.wk = function(a){ CAL.day += Number(a.getAttribute('data-d')) * 864e5; rerender(); };
ACT.pickday = function(a){ CAL.day = Number(a.getAttribute('data-d')); rerender(); };
ACT.book = function(a){
  var pre = a.getAttribute('data-id'), opts = D.biz.filter(function(x){ return x.status || x.assignee || x.id === pre; }).sort(function(x, y){ return x.name < y.name ? -1 : 1; });
  if (!opts.length) { toast('Open a business in the Finder, then tap Book.'); return; }
  var dflt = new Date(Date.now() + 864e5), dv = dflt.getFullYear() + '-' + ('0' + (dflt.getMonth() + 1)).slice(-2) + '-' + ('0' + dflt.getDate()).slice(-2);
  openSheet('<h2>Book</h2><div class="seg" id="bkSeg" style="margin-top:.8rem"><i class="knob"></i><button class="on" data-s="Photoshoot" type="button">Photoshoot</button><button data-s="Sales call" type="button">Sales call</button><button data-s="Site visit" type="button">Site visit</button></div>' +
    '<label class="lb" for="bkBiz">Business</label><select class="sel" id="bkBiz" style="width:100%">' + opts.map(function(b){ return '<option value="' + b.id + '"' + (b.id === pre ? ' selected' : '') + '>' + esc(b.name + ' · ' + b.town) + '</option>'; }).join('') + '</select>' +
    '<div class="row" style="flex-wrap:nowrap"><div class="grow"><label class="lb" for="bkDate">Date</label><input class="txt" id="bkDate" type="date" value="' + dv + '"></div><div class="grow"><label class="lb" for="bkTime">Time</label><select class="sel" id="bkTime" style="width:100%">' +
    ['8:00 AM', '9:00 AM', '10:00 AM', '11:00 AM', '12:00 PM', '1:00 PM', '2:00 PM', '3:00 PM', '4:00 PM', '5:00 PM'].map(function(t){ return '<option' + (t === '10:00 AM' ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select></div></div>' +
    (isOwner() ? '<label class="lb" for="bkWho">Who goes</label><select class="sel" id="bkWho" style="width:100%">' + D.TEAM.filter(function(p){ return p.role === 'owner' || p.perms.book; }).map(function(p){ return '<option value="' + p.id + '">' + esc(p.name) + '</option>'; }).join('') + '</select>' : '') +
    '<label class="lb" for="bkNote">Notes</label><textarea class="txt" id="bkNote" style="min-height:80px" placeholder="Parking, who to ask for, shot list"></textarea>' +
    '<div class="row" style="margin-top:1rem;flex-wrap:nowrap"><button class="btn ghost" data-act="close" style="flex:1" type="button">Cancel</button><button class="btn flame" data-act="savebook" style="flex:2" type="button">Book it</button></div>');
  var sg = $('bkSeg'); setTimeout(function(){ segKnob(sg); }, 30);
  sg.addEventListener('click', function(e){ var x = e.target.closest('button[data-s]'); if (!x) return; each(sg.querySelectorAll('button'), function(y){ y.classList.toggle('on', y === x); }); segKnob(sg); });
};
ACT.savebook = async function(a){
  var kind = $('bkSeg').querySelector('button.on').getAttribute('data-s'), dt = $('bkDate').value.split('-'), tm = $('bkTime').value.match(/(\d+):(\d+) (AM|PM)/);
  if (dt.length < 3) return toast('Pick a date', true);
  var hr = Number(tm[1]) % 12 + (tm[3] === 'PM' ? 12 : 0), at = new Date(Number(dt[0]), Number(dt[1]) - 1, Number(dt[2]), hr, Number(tm[2])).getTime();
  var who = $('bkWho') ? $('bkWho').value : ME.id, b = B($('bkBiz').value); a.disabled = true;
  var r = await sb.from('bookings').insert({ business_id: b.id, kind: KIND_OUT[kind], starts_at: new Date(at).toISOString(), minutes: kind === 'Photoshoot' ? 120 : kind === 'Site visit' ? 45 : 30, assignee: who, notes: $('bkNote').value.trim() || null, created_by: ME.id }).select().single();
  if (r.error) { a.disabled = false; return toast(niceErr(r.error), true); }
  if (!D.BOOK.some(function(k){ return k.id === r.data.id; })) { D.BOOK.push(mapBook(r.data)); D.BOOK.sort(function(x, y){ return x.at - y.at; }); }
  pushFeed({ kind: 'booking', text: 'booked a ' + kind.toLowerCase() + ' with', biz: b.id });
  closeAll(); toast(kind + ' booked for ' + day(at) + ', ' + hm(at)); CAL.day = dayStart(at); if (view === 'calendar' || view === 'home') rerender();
};

/* ============================== clients ============================== */
VIEWS.clients = function(){
  var act = D.CLIENTS.filter(function(c){ return c.state !== 'Paused'; }), avg = D.CLIENTS.reduce(function(s, c){ return s + c.setup + c.monthly; }, 0) / Math.max(1, D.CLIENTS.length);
  var off = {}; D.CLIENTS.forEach(function(c){ off[c.offer] = (off[c.offer] || 0) + 1; }); var offs = Object.keys(off).map(function(k){ return [k, off[k]]; }).sort(function(a, b){ return b[1] - a[1]; });
  var h = '<div class="pane-h rv"><div><div class="eyebrow">Money in</div><h1 class="display">Clients</h1></div><button class="btn sm flame" data-act="addclient" type="button">+ Add client</button></div>';
  h += '<div class="g3" style="margin-bottom:12px">' + mini('Revenue this month', mtd(), '$', revDelta(), 1) + mini('Monthly recurring', mrr(), '$', 'from ' + act.filter(function(c){ return c.monthly; }).length + ' clients', 2) + mini('Active clients', act.length, '', D.CLIENTS.filter(function(c){ return c.state === 'Building'; }).length + ' being built', 3) + mini('Average first month', avg, '$', 'setup + first month', 4) + '</div>';
  h += '<div class="g2 w"><div class="card rv" style="--i:5"><div class="card-h"><div class="eyebrow">Revenue by month</div><span class="faint small">Last 12 months</span></div>' + bars(D.REV, 'v', true) + '</div>' +
    '<div class="card rv" style="--i:6"><div class="card-h"><div class="eyebrow">What closed them</div></div><div class="cats">' + offs.map(function(o, i){ return '<div class="c"><span>' + esc(o[0]) + '</span><span class="n">' + o[1] + '</span><div class="bar"><i style="--w:' + Math.round(o[1] / offs[0][1] * 100) + ';--i:' + i + '"></i></div></div>'; }).join('') + '</div></div></div>';
  h += '<div class="card rv" style="--i:7;margin-top:12px"><div class="card-h"><div class="eyebrow">All clients</div></div><div class="scroll"><table class="t stack"><thead><tr><th>Client</th><th>Plan</th><th class="n">Setup</th><th class="n">Monthly</th><th>Closed by</th><th>Offer</th><th>Since</th><th>Status</th></tr></thead><tbody>' +
    (D.CLIENTS.length ? '' : '<tr><td colspan="8" class="faint">No clients yet. Tap + Add client when you close one.</td></tr>') + D.CLIENTS.map(function(c){ var b = B(c.biz); return '<tr><td data-l="Client"><b>' + esc(b.name || c.name) + '</b></td><td data-l="Plan">' + esc(c.plan) + '</td><td class="n" data-l="Setup">' + money(c.setup) + '</td><td class="n" data-l="Monthly">' + (c.monthly ? money(c.monthly) : '–') + '</td><td data-l="Closed by">' + esc(first(P(c.by).name)) + '</td><td data-l="Offer">' + esc(c.offer) + '</td><td data-l="Since">' + new Date(c.since).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) + '</td><td data-l="Status"><span class="tag' + (c.state === 'Active' ? ' wh' : c.state === 'Building' ? ' fl' : '') + '">' + c.state + '</span></td></tr>'; }).join('') + '</tbody></table></div></div>';
  return h;
};
ACT.addclient = function(){
  var pipe = D.biz.filter(function(b){ return (b.status || b.assignee) && b.status !== 'client'; });
  if (!pipe.length) { toast('Add the business to outreach or assign it first, then add it here.'); return; }
  openSheet('<h2>Add client</h2><label class="lb" for="clB">Business</label><select class="sel" id="clB" style="width:100%">' + pipe.map(function(b){ return '<option value="' + b.id + '">' + esc(b.name) + '</option>'; }).join('') + '</select>' +
    '<label class="lb" for="clP">Plan</label><select class="sel" id="clP" style="width:100%"><option>Website + photoshoot</option><option>Website build</option><option>Website management</option><option>Photoshoot</option><option>Instagram management</option></select>' +
    '<div class="row" style="flex-wrap:nowrap"><div class="grow"><label class="lb" for="clS">Setup $</label><input class="txt" id="clS" inputmode="numeric" value="1200"></div><div class="grow"><label class="lb" for="clM">Monthly $</label><input class="txt" id="clM" inputmode="numeric" value="79"></div></div>' +
    '<label class="lb" for="clBy">Closed by</label><select class="sel" id="clBy" style="width:100%">' + D.TEAM.filter(function(p){ return p.status === 'active'; }).map(function(p){ return '<option value="' + p.id + '">' + esc(p.name) + '</option>'; }).join('') + '</select>' +
    '<label class="lb" for="clO">What closed it</label><select class="sel" id="clO" style="width:100%"><option>Free homepage mockup</option><option>Photoshoot included</option><option>Free 3-point review</option><option>Referral</option><option>Walk-in</option></select>' +
    '<div class="row" style="margin-top:1rem;flex-wrap:nowrap"><button class="btn ghost" data-act="close" style="flex:1" type="button">Cancel</button><button class="btn flame" data-act="saveclient" style="flex:2" type="button">Add client</button></div>');
};
ACT.saveclient = async function(a){ var b = B($('clB').value); a.disabled = true;
  var row = { business_id: b.id, name: b.name, plan: $('clP').value, setup_fee: Number($('clS').value) || 0, monthly: Number($('clM').value) || 0, closed_by: $('clBy').value, offer: $('clO').value, since: ymd(Date.now()), status: 'building' };
  var r = await sb.from('clients').insert(row).select().single();
  if (r.error) { a.disabled = false; return toast(niceErr(r.error), true); }
  if (!D.CLIENTS.some(function(c){ return c.id === r.data.id; })) D.CLIENTS.unshift(mapClient(r.data)); buildRev();
  await saveBiz(b, { pipeline: 'client' });
  pushFeed({ kind: 'deal', text: 'closed a deal with', biz: b.id, amt: row.setup_fee + row.monthly }); closeAll(); toast(b.name + ' added as a client'); rerender(); };

/* ============================== pay ============================== */
function paidRow(pid, off){ var s = ymd(periodBounds(off)[0]); return D.PAYOUTS.filter(function(x){ return x.profile_id === pid && x.period_start === s; })[0] || null; }
function periodBounds(off){ var d = new Date(), idx = d.getFullYear() * 24 + d.getMonth() * 2 + (d.getDate() <= 15 ? 0 : 1) - off, y = Math.floor(idx / 24), m = Math.floor((idx % 24) / 2), half = idx % 2;
  return [new Date(y, m, half ? 16 : 1).getTime(), new Date(y, half ? m + 1 : m, half ? 1 : 16).getTime()]; }
function periodLabel(off){ var b = periodBounds(off), f = function(t){ return new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); }; return f(b[0]) + ' – ' + f(b[1] - 1); }
function activity(pid, off){ var b = periodBounds(off);
  var deals = D.CLIENTS.filter(function(c){ return c.by === pid && c.since >= b[0] && c.since < b[1]; });
  return { deals: deals.length, dealVal: deals.reduce(function(s, c){ return s + c.setup + c.monthly; }, 0), books: D.BOOK.filter(function(k){ return k.who === pid && k.at >= b[0] && k.at < Math.min(b[1], Date.now()); }).length,
    hours: hoursIn(pid, b[0], b[1]) }; }
function earnings(pid, off, pay){
  var p = P(pid); pay = pay || p.pay; var a = activity(pid, off), lines = [];
  if (pay.pct && pay.pct.on) lines.push([seesMoney() ? pay.pct.v + '% of ' + money(a.dealVal) + ' in deals' : pay.pct.v + '% commission on ' + a.deals + ' deal' + (a.deals === 1 ? '' : 's'), a.dealVal * pay.pct.v / 100]);
  if (pay.flat && pay.flat.on) lines.push([money(pay.flat.v) + ' × ' + a.deals + ' deals', a.deals * pay.flat.v]);
  if (pay.book && pay.book.on) lines.push([money(pay.book.v) + ' × ' + a.books + ' bookings', a.books * pay.book.v]);
  if (pay.hour && pay.hour.on && p.perms.clock) lines.push([a.hours.toFixed(1) + ' hrs × ' + money(pay.hour.v), a.hours * pay.hour.v]);
  if (!lines.length) lines.push(['No pay set up yet', 0]);
  return { a: a, lines: lines, total: lines.reduce(function(s, l){ return s + l[1]; }, 0) };
}
var PO = { off: 0, who: null };
VIEWS.payouts = function(){
  var staff = D.TEAM.filter(function(p){ return p.role !== 'owner'; }), tot = staff.reduce(function(s, p){ return s + earnings(p.id, PO.off).total; }, 0);
  if (!staff.length) return '<div class="pane-h rv"><div><div class="eyebrow">Pay periods: 1st–15th and 16th–end</div><h1 class="display">Payouts</h1><p>No team members yet. Add someone from Team first.</p></div></div>';
  if (!byId(staff, PO.who)) PO.who = staff[0].id;
  var h = '<div class="pane-h rv"><div><div class="eyebrow">Pay periods: 1st–15th and 16th–end</div><h1 class="display">Payouts</h1><p><span class="amt" data-count="' + Math.round(tot) + '" data-fmt="$">0</span> owed for ' + esc(periodLabel(PO.off)) + '</p></div>' +
    '<div class="seg" id="poSeg"><i class="knob"></i><button data-act="poff" data-o="0" class="' + (PO.off === 0 ? 'on' : '') + '" type="button">This period</button><button data-act="poff" data-o="1" class="' + (PO.off === 1 ? 'on' : '') + '" type="button">Last period</button></div></div>';
  h += '<div class="card rv" style="--i:1"><div class="scroll"><table class="t stack"><thead><tr><th>Person</th><th class="n">Hours</th><th class="n">Bookings</th><th class="n">Deals</th><th class="n">Owed</th><th></th></tr></thead><tbody>' +
    staff.map(function(p){ var e = earnings(p.id, PO.off), paid = paidRow(p.id, PO.off);
      return '<tr><td data-l="Person"><div class="row" style="flex-wrap:nowrap"><div class="av sm">' + initials(p.name) + '</div><b>' + esc(p.name) + '</b></div></td><td class="n" data-l="Hours">' + (p.perms.clock ? e.a.hours.toFixed(1) : '–') + '</td><td class="n" data-l="Bookings">' + e.a.books + '</td><td class="n" data-l="Deals">' + e.a.deals + '</td><td class="n" data-l="Owed"><span class="amt">' + money(e.total, true) + '</span></td>' +
        '<td data-l=""><div class="row" style="justify-content:flex-end"><button class="btn sm ghost" data-act="pobreak" data-p="' + p.id + '" type="button">Details</button>' + (e.total ? '<button class="btn sm ' + (paid ? 'solid' : 'flame') + '" data-act="paid" data-p="' + p.id + '" type="button">' + (paid ? '✓ Paid' : 'Mark paid') + '</button>' : '') + '</div></td></tr>'; }).join('') + '</tbody></table></div></div>';
  var p = P(PO.who), cp = JSON.parse(JSON.stringify(p.pay));
  h += '<div class="g2" style="margin-top:12px"><div class="card rv" style="--i:2"><div class="card-h"><div class="eyebrow">What should they earn?</div><select class="sel" id="calcWho" aria-label="Person">' + staff.map(function(x){ return '<option value="' + x.id + '"' + (x.id === PO.who ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('') + '</select></div>' +
    '<p class="muted small">Turn methods on and set rates. The total uses their real activity for ' + esc(periodLabel(PO.off)) + '.</p><div id="calcRates">' + rateRows(cp, p) + '</div></div>' +
    '<div class="card rv" style="--i:3"><div class="card-h"><div class="eyebrow">Compare methods</div></div><div id="calcOut"></div><button class="btn flame block" data-act="savepay" type="button" style="margin-top:1rem">Save as ' + esc(first(p.name)) + '’s pay</button></div></div>';
  return h;
};
function rateRows(pay, p){
  return [['pct', 'Commission', '% of each deal they close', '%'], ['flat', 'Per deal', 'Flat amount per signed client', '$'], ['book', 'Per booking', 'Each shoot or meeting they run', '$'], ['hour', 'Hourly', p.perms.clock ? 'Uses their time clock' : 'Turn on their time clock in Team first', '$/hr']].map(function(r){
    var c = pay[r[0]] || { on: 0, v: 0 }, dis = r[0] === 'hour' && !p.perms.clock;
    return '<div class="rate"><label class="switch sm"><input type="checkbox" data-k="' + r[0] + '"' + (c.on && !dis ? ' checked' : '') + (dis ? ' disabled' : '') + ' aria-label="' + r[1] + '"><span></span></label><div class="t"><b>' + r[1] + '</b><small>' + r[2] + '</small></div><div class="in"><span>' + r[3] + '</span><input inputmode="decimal" data-v="' + r[0] + '" value="' + c.v + '" aria-label="' + r[1] + ' rate"' + (dis ? ' disabled' : '') + '></div></div>';
  }).join('');
}
function readPay(){ var pay = {}; each($('calcRates').querySelectorAll('.rate'), function(r){ var k = r.querySelector('[data-k]').getAttribute('data-k'); pay[k] = { on: r.querySelector('[data-k]').checked ? 1 : 0, v: Number(r.querySelector('[data-v]').value) || 0 }; }); return pay; }
function calcOut(){
  var p = P(PO.who), pay = readPay(), e = earnings(p.id, PO.off, pay), single = [['pct', 'Commission only'], ['flat', 'Per deal only'], ['book', 'Per booking only'], ['hour', 'Hourly only']].map(function(m){
    var o = {}; o[m[0]] = { on: 1, v: pay[m[0]].v }; return [m[1], earnings(p.id, PO.off, o).total, m[0] === 'hour' && !p.perms.clock]; });
  var max = Math.max.apply(null, single.map(function(s){ return s[1]; }).concat([1])), smax = max;
  $('calcOut').innerHTML = '<div class="mini" style="padding:0;min-height:0"><div class="lab">Their total with your setup</div><div class="v">' + money(e.total, true) + '</div></div><div class="qrows">' + e.lines.map(function(l){ return '<div><span class="muted">' + esc(l[0]) + '</span><span>' + money(l[1], true) + '</span></div>'; }).join('') + '</div>' +
    '<div class="lab" style="margin:1.1rem 0 .3rem">Each method on its own</div>' + single.map(function(s){ return '<div class="paybar' + (s[1] === smax && s[1] > 0 ? ' best' : '') + '"><span class="muted">' + s[0] + '</span><div class="bar"><i style="--w:' + Math.round(s[1] / max * 100) + '"></i></div><span class="amt">' + (s[2] ? '–' : money(s[1])) + '</span></div>'; }).join('') +
    '<div class="note" style="margin-top:.6rem">Their activity: ' + e.a.deals + (e.a.deals === 1 ? ' deal (' : ' deals (') + money(e.a.dealVal) + '), ' + e.a.books + (e.a.books === 1 ? ' booking, ' : ' bookings, ') + (p.perms.clock ? e.a.hours.toFixed(1) + ' hours' : 'no time clock') + '.</div>';
}
AFTER.payouts = function(){ if (!$('calcRates')) return; segKnob($('poSeg')); calcOut(); $('calcRates').addEventListener('input', calcOut); $('calcRates').addEventListener('change', calcOut); $('calcWho').addEventListener('change', function(){ PO.who = this.value; rerender(); }); };
ACT.poff = function(a){ PO.off = Number(a.getAttribute('data-o')); rerender(); };
ACT.paid = async function(a){ var pid = a.getAttribute('data-p'), row = paidRow(pid, PO.off), pb = periodBounds(PO.off); a.disabled = true;
  if (row) { var r = await sb.from('payouts').delete().eq('id', row.id); if (r.error) { a.disabled = false; return toast(niceErr(r.error), true); } D.PAYOUTS = D.PAYOUTS.filter(function(x){ return x.id !== row.id; }); toast('Marked unpaid'); }
  else { var e = earnings(pid, PO.off), r2 = await sb.from('payouts').insert({ profile_id: pid, period_start: ymd(pb[0]), period_end: ymd(pb[1] - 1), amount: Math.round(e.total * 100) / 100, lines: e.lines, marked_by: ME.id }).select().single();
    if (r2.error) { a.disabled = false; return toast(niceErr(r2.error), true); } D.PAYOUTS.push(r2.data); toast('Marked paid'); }
  rerender(); };
ACT.savepay = async function(){ var p = P(PO.who), pay = readPay();
  var r = await sb.from('pay_rates').upsert({ profile_id: p.id, pct_on: !!pay.pct.on, pct: pay.pct.v, flat_on: !!pay.flat.on, flat: pay.flat.v, book_on: !!pay.book.on, book: pay.book.v, hour_on: !!pay.hour.on, hour: pay.hour.v, updated_at: new Date().toISOString() });
  if (r.error) return toast(niceErr(r.error), true); p.pay = pay; toast(first(p.name) + '’s pay setup saved'); rerender(); };
ACT.pobreak = function(a){ var p = P(a.getAttribute('data-p')), e = earnings(p.id, PO.off);
  openSheet('<h2>' + esc(p.name) + '</h2><p class="muted small">' + esc(periodLabel(PO.off)) + '</p><div class="qrows">' + e.lines.map(function(l){ return '<div><span>' + esc(l[0]) + '</span><span class="amt" style="font-size:1.1rem">' + money(l[1], true) + '</span></div>'; }).join('') +
    '<div><b>Total</b><span class="amt">' + money(e.total, true) + '</span></div></div><button class="btn ghost block" data-act="close" type="button" style="margin-top:1.2rem">Close</button>'); };

/* ============================== team ============================== */
var PERMS = [['work', 'Work assigned leads', 'Call, visit and log notes on businesses you assign'], ['outreach', 'Send outreach from their own Gmail', 'Runs the email campaign from their inbox'], ['book', 'Book shoots and meetings', 'Adds to the shared calendar'], ['clock', 'Hourly time clock', 'Clock in and out; hours feed their pay'], ['autosend', 'Automatic sending', 'Their emails go out without review']];
function stats30(pid){ var since = Date.now() - 30 * 864e5, f = D.FEED.filter(function(x){ return x.who === pid && x.at >= since; });
  return { calls: f.filter(function(x){ return /call|visit|email/.test(x.kind); }).length, books: D.BOOK.filter(function(k){ return k.who === pid && k.at >= since && k.at < Date.now(); }).length,
    deals: D.CLIENTS.filter(function(c){ return c.by === pid && c.since >= since; }).length, rev: D.CLIENTS.filter(function(c){ return c.by === pid && c.since >= since; }).reduce(function(s, c){ return s + c.setup + c.monthly; }, 0) }; }
VIEWS.team = function(){
  var h = '<div class="pane-h rv"><div><div class="eyebrow">People and permissions</div><h1 class="display">Team</h1><p>New people start view-only. You turn on the rest.</p></div><button class="btn sm flame" data-act="invite" type="button">+ Add person</button></div>';
  h += '<div class="card rv" style="--i:1"><div class="card-h"><div class="eyebrow">Last 30 days</div></div><div class="scroll"><table class="t stack"><thead><tr><th>Person</th><th class="n">Calls, visits, emails</th><th class="n">Bookings</th><th class="n">Deals</th>' + (seesMoney() ? '<th class="n">Revenue</th>' : '') + '</tr></thead><tbody>' +
    D.TEAM.filter(function(p){ return p.status === 'active'; }).map(function(p){ var s = stats30(p.id); return '<tr><td data-l="Person"><div class="row" style="flex-wrap:nowrap"><div class="av sm' + (p.clockIn ? ' on' : '') + '">' + initials(p.name) + '</div><b>' + esc(p.name) + '</b></div></td><td class="n" data-l="Calls, visits">' + s.calls + '</td><td class="n" data-l="Bookings">' + s.books + '</td><td class="n" data-l="Deals">' + s.deals + '</td>' + (seesMoney() ? '<td class="n" data-l="Revenue"><span class="amt">' + money(s.rev) + '</span></td>' : '') + '</tr>'; }).join('') + '</tbody></table></div></div>';
  h += '<div class="g2" style="margin-top:12px">' + D.TEAM.filter(function(p){ return p.role !== 'owner'; }).map(function(p, i){
    var tags = '<span class="tag">View</span>' + PERMS.filter(function(x){ return p.perms[x[0]]; }).map(function(x){ return '<span class="tag wh">' + ({ work: 'Leads', outreach: 'Outreach', book: 'Booking', clock: 'Hourly', autosend: 'Auto email' })[x[0]] + '</span>'; }).join('') + inboxTag(p);
    var st = p.status === 'invited' ? 'Invite sent ' + ago(p.last) : p.clockIn ? '<span class="up">On the clock · ' + dur(p.clockIn) + '</span>' : 'Active ' + ago(p.last);
    return '<div class="card lift rv" style="--i:' + (2 + i) + '"><div class="sheen"></div><div class="row" style="flex-wrap:nowrap;gap:.9rem"><div class="av' + (p.clockIn ? ' on' : '') + '" style="width:48px;height:48px;font-size:1.2rem">' + initials(p.name) + '</div><div class="grow"><b class="h3">' + esc(p.name) + '</b><div class="faint small">' + esc(p.title) + ' · ' + st + '</div></div><button class="btn sm ghost" data-act="emp" data-p="' + p.id + '" type="button">Manage</button></div>' +
      '<div class="row" style="margin-top:.9rem;gap:.35rem">' + tags + '</div><div class="note" style="margin-top:.7rem">' + (p.towns.length ? 'Territory: ' + esc(p.towns.join(', ')) + (p.cats.length ? ' · ' + esc(p.cats.join(', ')) : '') : 'No territory set') + '</div></div>';
  }).join('') + '</div>';
  if (D.TEAM.length < 2) h += '<div class="card empty rv" style="margin-top:12px">No one else on the team yet. Tap + Add person to give someone a login.</div>';
  return h;
};
var EMP = { tab: 'access' };
function empHtml(p){
  var h = '<div class="row" style="flex-wrap:nowrap;gap:.9rem"><div class="av" style="width:52px;height:52px;font-size:1.3rem">' + initials(p.name) + '</div><div class="grow"><h2 style="margin:0">' + esc(p.name) + '</h2><div class="faint small">' + esc(p.title + ' · ' + p.email) + '</div></div><button class="iconbtn" data-act="close" aria-label="Close" type="button">' + ic('x') + '</button></div>';
  h += '<div class="tabsx">' + [['access', 'Access'], ['terr', 'Territory'], ['pay', 'Pay'], ['act', 'Activity']].map(function(t){ return '<button type="button" data-act="etab" data-t="' + t[0] + '" data-p="' + p.id + '" class="' + (EMP.tab === t[0] ? 'on' : '') + '">' + t[1] + '</button>'; }).join('') + '</div>';
  if (EMP.tab === 'access') {
    h += '<div class="perm lock"><div class="t"><b>View the app</b><small>Everyone can see stats, leads and the calendar</small></div><span class="tag">Always on</span></div>' +
      PERMS.map(function(x){ return '<div class="perm"><div class="t"><b>' + x[1] + '</b><small>' + x[2] + '</small></div><label class="switch"><input type="checkbox" data-act="perm" data-p="' + p.id + '" data-k="' + x[0] + '"' + (p.perms[x[0]] ? ' checked' : '') + ' aria-label="' + x[1] + '"><span></span></label></div>'; }).join('') +
      '<div class="row" style="margin-top:1.2rem"><button class="btn sm ghost" data-act="resetpw" data-p="' + p.id + '" type="button">Reset password</button><button class="btn sm danger" data-act="remove" data-p="' + p.id + '" type="button">Remove from team</button></div>';
  } else if (EMP.tab === 'terr') {
    h += '<p class="muted small">Leads in these towns and types go to ' + esc(first(p.name)) + ' first, and their finder can filter to it.</p><label class="lb">Towns</label><div class="chipset">' + D.TOWNS.map(function(t){ return '<button class="chip' + (p.towns.indexOf(t[0]) >= 0 ? ' on' : '') + '" data-act="terr" data-p="' + p.id + '" data-k="towns" data-v="' + esc(t[0]) + '" type="button">' + esc(t[0]) + '</button>'; }).join('') + '</div>' +
      '<label class="lb">Business types <span class="faint">(none = all types)</span></label><div class="chipset">' + D.CATS.map(function(c){ return '<button class="chip' + (p.cats.indexOf(c) >= 0 ? ' on' : '') + '" data-act="terr" data-p="' + p.id + '" data-k="cats" data-v="' + esc(c) + '" type="button">' + esc(c) + '</button>'; }).join('') + '</div>';
  } else if (EMP.tab === 'pay') {
    var e = earnings(p.id, 0);
    h += '<div class="qrows">' + e.lines.map(function(l){ return '<div><span>' + esc(l[0]) + '</span><span>' + money(l[1], true) + '</span></div>'; }).join('') + '<div><b>This period so far</b><span class="amt">' + money(e.total, true) + '</span></div></div>' +
      '<button class="btn flame" data-act="topay" data-p="' + p.id + '" type="button" style="margin-top:1.1rem">Change pay in the calculator <i>→</i></button>';
  } else {
    var f = D.FEED.filter(function(x){ return x.who === p.id; }).slice(0, 12);
    h += f.length ? '<div class="feed">' + f.map(function(x){ return feedRow(x, false); }).join('') + '</div>' : '<div class="empty-sm">No activity yet.</div>';
  }
  return h;
}
ACT.emp = function(a){ EMP.tab = 'access'; openSheet(empHtml(P(a.getAttribute('data-p')))); };
ACT.etab = function(a){ EMP.tab = a.getAttribute('data-t'); openSheet(empHtml(P(a.getAttribute('data-p')))); };
ACT.perm = async function(a){ var p = P(a.getAttribute('data-p')), k = a.getAttribute('data-k'), out = {};
  ['work', 'outreach', 'book', 'clock', 'autosend'].forEach(function(x){ out[x] = x === k ? a.checked : !!p.perms[x]; });
  var r = await sb.from('profiles').update({ perms: out }).eq('id', p.id).select().single();
  if (r.error) { a.checked = !a.checked; return toast(niceErr(r.error), true); }
  mapPerson(r.data, null, p);
  if (k === 'clock' && p.pay.hour) { p.pay.hour.on = a.checked ? 1 : 0; sb.from('pay_rates').update({ hour_on: a.checked }).eq('profile_id', p.id).then(function(){ }); }
  toast(first(p.name) + ': ' + PERMS.filter(function(x){ return x[0] === k; })[0][1].toLowerCase() + (a.checked ? ' on' : ' off')); if (view === 'team') rerender(); };
ACT.terr = async function(a){ var p = P(a.getAttribute('data-p')), k = a.getAttribute('data-k'), v = a.getAttribute('data-v'), list = p[k].slice(), i = list.indexOf(v); if (i >= 0) list.splice(i, 1); else list.push(v);
  var patch = {}; patch[k] = list; var r = await sb.from('profiles').update(patch).eq('id', p.id).select().single();
  if (r.error) return toast(niceErr(r.error), true); mapPerson(r.data, null, p); a.classList.toggle('on', i < 0); if (view === 'team') rerender(); };
ACT.topay = function(a){ PO.who = a.getAttribute('data-p'); closeAll(); go('payouts'); };
ACT.remove = function(a){ var p = P(a.getAttribute('data-p')); confirmBox('Remove ' + p.name + '?', 'Their login stops working right away. Their history and pay records stay, and their assigned businesses go back to unassigned.', 'Remove', async function(){ try { await fn('team', { action: 'remove', id: p.id }); D.TEAM = D.TEAM.filter(function(x){ return x.id !== p.id; }); closeAll(); toast(p.name + ' removed'); rerender(); } catch (e) { toast(e.message, true); } }); };
function tempPw(){ var c = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789', a = new Uint32Array(12), s = ''; crypto.getRandomValues(a); for (var i = 0; i < 12; i++) s += c[a[i] % c.length]; return s; }
ACT.invite = function(){
  openSheet('<h2>Add a person</h2><p class="muted small">They sign in with this email and the temporary password. They start view-only; you turn on the rest.</p>' +
    '<label class="lb" for="ivN">Name</label><input class="txt" id="ivN" placeholder="Jordan Price" autocomplete="off"><label class="lb" for="ivE">Email</label><input class="txt" id="ivE" type="email" placeholder="jordan@email.com" autocomplete="off" autocapitalize="none"><label class="lb" for="ivT">Job title</label><input class="txt" id="ivT" placeholder="Sales">' +
    (ME.dbRole === 'owner' ? '<label class="lb" for="ivR">Access</label><select class="sel" id="ivR" style="width:100%"><option value="member">Team member (you choose what they can do)</option><option value="admin">Admin (can manage the team, like you)</option></select>' : '') +
    '<label class="lb" for="ivP">Temporary password</label><div class="row" style="flex-wrap:nowrap"><input class="txt" id="ivP" autocomplete="new-password" style="flex:1" value="' + tempPw() + '"><button class="btn sm ghost" type="button" onclick="document.getElementById(\'ivP\').value=tempPw()">New</button></div>' +
    '<div class="err" id="ivErr"></div><div class="row" style="margin-top:.6rem;flex-wrap:nowrap"><button class="btn ghost" data-act="close" style="flex:1" type="button">Cancel</button><button class="btn flame" data-act="sendinvite" style="flex:2" type="button">Add person</button></div>');
};
ACT.sendinvite = async function(a){ var n = $('ivN').value.trim(), e = $('ivE').value.trim(), pw = $('ivP').value.trim();
  if (!n || !/.+@.+\..+/.test(e)) { $('ivErr').textContent = !n ? 'Add their name.' : 'Add a valid email.'; return; }
  if (pw.length < 10) { $('ivErr').textContent = 'The temporary password needs at least 10 characters.'; return; }
  a.disabled = true;
  try { await fn('team', { action: 'create', name: n, email: e, title: $('ivT').value.trim() || 'Team member', role: $('ivR') ? $('ivR').value : 'member', password: pw }); }
  catch (x) { a.disabled = false; $('ivErr').textContent = x.message; return; }
  shareLogin(n, e, pw);
};
function shareLogin(n, e, pw){
  var msg = 'Hi ' + first(n) + ', here is your login for the Local Lift Web app:\n' + location.origin + location.pathname + '\nEmail: ' + e + '\nTemporary password: ' + pw + '\nInstall it on your phone from the menu once you sign in.';
  openSheet('<h2>Send ' + esc(first(n)) + ' their login</h2><p class="muted small">Text or email this to them. Only you can see this password now.</p><textarea class="txt" id="shareTxt" style="min-height:150px">' + esc(msg) + '</textarea>' +
    '<div class="row" style="margin-top:1rem;flex-wrap:nowrap"><button class="btn ghost" data-act="close" style="flex:1" type="button">Done</button><button class="btn flame" data-act="copyshare" style="flex:2" type="button">Copy message</button></div>');
}
ACT.copyshare = function(){ copyText($('shareTxt').value).then(function(ok){ toast(ok ? 'Copied' : 'Could not copy', !ok); }); };
ACT.resetpw = function(a){ var p = P(a.getAttribute('data-p'));
  openSheet('<h2>Reset ' + esc(first(p.name)) + '’s password</h2><p class="muted small">Their old password stops working. Give them this one.</p><label class="lb" for="rpP">New temporary password</label><div class="row" style="flex-wrap:nowrap"><input class="txt" id="rpP" style="flex:1" value="' + tempPw() + '"><button class="btn sm ghost" type="button" onclick="document.getElementById(\'rpP\').value=tempPw()">New</button></div><div class="err" id="rpErr"></div>' +
    '<div class="row" style="margin-top:1rem;flex-wrap:nowrap"><button class="btn ghost" data-act="close" style="flex:1" type="button">Cancel</button><button class="btn flame" data-act="dorpw" data-p="' + p.id + '" style="flex:2" type="button">Reset</button></div>'); };
ACT.dorpw = async function(a){ var p = P(a.getAttribute('data-p')), pw = $('rpP').value.trim(); if (pw.length < 10) { $('rpErr').textContent = 'Use at least 10 characters.'; return; }
  a.disabled = true; try { await fn('team', { action: 'reset_password', id: p.id, password: pw }); shareLogin(p.name, p.email, pw); } catch (x) { a.disabled = false; $('rpErr').textContent = x.message; } };

/* ============================== settings ============================== */
VIEWS.controls = function(){
  var h = '<div class="pane-h rv"><div><div class="eyebrow">' + esc(ME.name) + '</div><h1 class="display">Settings</h1></div></div><div class="g2">';
  h += '<div><div class="card rv" style="--i:1"><div class="card-h"><div class="eyebrow">Notifications</div></div>' +
    '<div class="perm"><div class="t"><b>Phone notifications</b><small>Replies, assignments and bookings on this device</small></div><label class="switch"><input type="checkbox" data-act="push" id="pushSw"' + (PUSH.on ? ' checked' : '') + ' aria-label="Phone notifications"><span></span></label></div>' +
    '<div class="perm"><div class="t"><b>Daily email summary</b><small>' + (D.camp ? 'One short email each morning at 7:15' : 'One short email each morning, once the Gmail engine is linked') + '</small></div><label class="switch"><input type="checkbox" data-act="emsum"' + (D.notif.email ? ' checked' : '') + ' aria-label="Daily email summary"><span></span></label></div></div>' +
    '<div class="card rv" style="--i:2"><div class="card-h"><div class="eyebrow">App</div></div><div class="perm"><div class="t"><b>Install on this device</b><small>Home screen icon, full screen, notifications</small></div><button class="btn sm flame" data-act="install" type="button">How</button></div>' +
    '<div class="perm"><div class="t"><b>Password</b><small>Signed in as ' + esc(ME.email) + '</small></div><button class="btn sm ghost" data-act="soonpw" type="button">Change</button></div></div>';
  h += inboxCard();
  if (isOwner()) h += '<div class="card rv" style="--i:3"><div class="card-h"><div class="eyebrow">Guest view</div><label class="switch"><input type="checkbox" data-act="guest"' + (D.guestOn ? ' checked' : '') + ' aria-label="Guest view on"><span></span></label></div><p class="muted small">Anyone with the link sees totals and trends only.</p>' +
    '<div class="linkbox" style="margin-top:.8rem"><code>' + esc(location.host + location.pathname.replace(/index\.html$/, '')) + '#guest</code><button class="btn sm ghost" data-act="copyg" type="button">Copy</button></div></div>';
  h += '</div>';
  if (isOwner()) {
    h += '<div><div class="card rv" style="--i:4"><div class="card-h"><div class="eyebrow">Connections</div></div>' +
      (function(){ var c = checker(); return [['Database (Supabase)', 'Live updates and logins', '<span class="tag wh">Connected</span>'],
       ['Website checker', fmtN(c.done) + ' of ' + fmtN(c.total) + ' local businesses checked. Runs on its own.', '<span class="tag wh">' + (c.done < c.total ? 'Running' : 'Up to date') + '</span>'],
       ['Gmail engine', 'Writes every email; sends yours from localliftwebsm@gmail.com', D.camp ? '<span class="tag wh">Linked</span>' : '<span class="tag dash">Not linked yet</span>'],
       ['AI writer (Gemini)', 'Writes each first email', D.camp && D.camp.ai && D.camp.ai.on ? '<span class="tag wh">On</span>' : '<span class="tag dash">Needs your free key</span>'],
       ['Phone notifications', 'Turn on per device in Notifications', D.vapid ? '<span class="tag wh">Ready</span>' : '<span class="tag dash">Setting up</span>']]; })().map(function(r){ return '<div class="perm"><div class="t"><b>' + r[0] + '</b><small>' + r[1] + '</small></div>' + r[2] + '</div>'; }).join('') + '</div>' +
      '<div class="card rv" style="--i:5"><div class="card-h"><div class="eyebrow">Business info in emails</div></div><dl class="kv2"><dt>Name</dt><dd>Robert Wallace</dd><dt>Business</dt><dd>Local Lift Web</dd><dt>Phone</dt><dd>(985) 400-7595</dd><dt>Email</dt><dd>localliftweb@gmail.com</dd><dt>Website</dt><dd>localliftwebmarketing.com</dd><dt>Instagram</dt><dd>@localliftweb</dd><dt>Address</dt><dd>586 Jessica Way, Covington, LA 70435 (in every email, as the law requires)</dd></dl></div>' +
      textsCard() + '<div class="card rv" style="--i:6"><div class="card-h"><div class="eyebrow">Data</div></div><div class="perm"><div class="t"><b>Copy all businesses</b><small>As CSV, ready for a spreadsheet</small></div><button class="btn sm ghost" data-act="csv" type="button">Copy CSV</button></div></div></div>';
  }
  return h + '</div>';
};
var PUSH = { on: false };
function standalone(){ return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; }
function b64u(s){ var p = '='.repeat((4 - s.length % 4) % 4), b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, function(c){ return c.charCodeAt(0); }); }
async function pushState(){ try { var r = await navigator.serviceWorker.ready, s = await r.pushManager.getSubscription(); PUSH.on = !!s; } catch (e) { PUSH.on = false; } var sw = $('pushSw'); if (sw) sw.checked = PUSH.on; }
AFTER.controls = function(){ if ('serviceWorker' in navigator && 'PushManager' in window) pushState(); };
ACT.push = async function(a){
  if (!a.checked) { try { var r0 = await navigator.serviceWorker.ready, s0 = await r0.pushManager.getSubscription(); if (s0) { await sb.from('push_subscriptions').delete().eq('endpoint', s0.endpoint); await s0.unsubscribe(); } } catch (e) { } PUSH.on = false; toast('Notifications off on this device'); return; }
  a.checked = false;
  if (/iPhone|iPad|iPod/.test(navigator.userAgent) && !standalone()) {
    openSheet('<h2>Turn on phone notifications</h2><p class="muted">On iPhone, notifications only work from the app on your home screen.</p><div class="steps"><div>In Safari, tap Share, then Add to Home Screen.</div><div>Open LLW from the new home screen icon and sign in.</div><div>Come back to Settings and turn this on, then tap Allow.</div></div><button class="btn ghost block" data-act="close" type="button" style="margin-top:1.2rem">Got it</button>'); return; }
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !window.Notification) return toast('This browser can’t show notifications', true);
  if (!D.vapid) return toast('Notifications are still being set up. Try again in a minute.', true);
  var perm = await Notification.requestPermission();
  if (perm !== 'granted') return toast('Notifications are blocked for this site. Allow them in your browser settings.', true);
  try {
    var reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(D.vapid) }), j = sub.toJSON();
    var r2 = await sb.from('push_subscriptions').upsert({ endpoint: j.endpoint, profile_id: ME.id, keys: j.keys });
    if (r2.error) throw r2.error;
    PUSH.on = true; a.checked = true; toast('Notifications on. Sending a test…');
    fn('push', { action: 'test' }).catch(function(){ });
  } catch (e) { toast(niceErr(e), true); }
};
ACT.emsum = async function(a){ D.notif.email = a.checked; var r = await sb.from('settings').upsert({ key: 'notify', value: D.notif }); if (r.error) { a.checked = !a.checked; return toast(niceErr(r.error), true); } toast(a.checked ? 'Daily summary on' : 'Daily summary off'); };
ACT.guest = async function(a){ var r = await sb.from('settings').upsert({ key: 'guest_on', value: a.checked }); if (r.error) { a.checked = !a.checked; return toast(niceErr(r.error), true); } D.guestOn = a.checked; toast(a.checked ? 'Guest view on' : 'Guest view off'); };
ACT.copyg = function(){ copyText(location.origin + location.pathname.replace(/index\.html$/, '') + '#guest').then(function(ok){ toast(ok ? 'Guest link copied' : 'Could not copy', !ok); }); };
ACT.soonpw = function(){ openSheet('<h2>Change your password</h2><label class="lb" for="npA">New password (10+ characters)</label><input class="txt" id="npA" type="password" autocomplete="new-password"><label class="lb" for="npB">Type it again</label><input class="txt" id="npB" type="password" autocomplete="new-password"><div class="err" id="npErr"></div>' +
  '<div class="row" style="margin-top:1rem;flex-wrap:nowrap"><button class="btn ghost" data-act="close" style="flex:1" type="button">Cancel</button><button class="btn flame" data-act="savepw" style="flex:2" type="button">Save</button></div>'); };
ACT.savepw = async function(a){ var x = $('npA').value, y = $('npB').value; if (x.length < 10) { $('npErr').textContent = 'Use at least 10 characters.'; return; } if (x !== y) { $('npErr').textContent = 'The two don’t match.'; return; }
  a.disabled = true; var r = await sb.auth.updateUser({ password: x }); a.disabled = false; if (r.error) { $('npErr').textContent = niceErr(r.error); return; } closeAll(); toast('Password changed'); };
ACT.csv = function(){ var rows = [['Business', 'Type', 'Town', 'Address', 'Phone', 'Email', 'Website status', 'Website', 'Lead']].concat(D.biz.map(function(b){ return [b.name, b.cat, b.town, b.address, b.phone, b.email ? b.email.addr : '', WSL[b.ws], b.site || '', b.lead === 'local' ? 'Local lead' : 'Chain or not a lead']; }));
  copyText(rows.map(function(r){ return r.map(function(c){ c = String(c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(','); }).join('\n')).then(function(ok){ toast(ok ? D.biz.length + ' businesses copied as CSV' : 'Could not copy', !ok); }); };
function openInstall(){
  openSheet('<h2>Install LLW</h2><p class="muted small">Free. No app store. Updates on its own.</p><div class="tabsx" id="instTabs"><button class="on" type="button" data-i="ios">iPhone</button><button type="button" data-i="and">Android</button><button type="button" data-i="pc">Computer</button></div><div id="instBody"></div><button class="btn ghost block" data-act="close" type="button" style="margin-top:1.2rem">Done</button>');
  var S = { ios: ['Open ' + location.host + ' in Safari.', 'Tap the Share button.', 'Tap Add to Home Screen, then Add.'], and: ['Open the app link in Chrome.', 'Tap Install app when it pops up, or the ⋮ menu › Install app.', 'Open LLW from your home screen.'], pc: ['Open the app link in Chrome or Edge.', 'Click the install icon at the right end of the address bar.', 'LLW opens in its own window, with a dock or taskbar icon.'] };
  function show(k){ $('instBody').innerHTML = '<div class="steps">' + S[k].map(function(s){ return '<div>' + esc(s) + '</div>'; }).join('') + '</div>'; each($('instTabs').querySelectorAll('button'), function(b){ b.classList.toggle('on', b.getAttribute('data-i') === k); }); }
  $('instTabs').addEventListener('click', function(e){ var b = e.target.closest('button[data-i]'); if (b) show(b.getAttribute('data-i')); }); show(/Android/i.test(navigator.userAgent) ? 'and' : /iPhone|iPad/i.test(navigator.userAgent) ? 'ios' : 'pc');
}
function openMore(){
  var items = (hasOutbox() ? [['outbox', 'Outbox' + (outCount() ? ' · ' + outCount() : ''), 'send']] : []).concat([['campaign', 'Campaign', 'sliders'], ['calendar', 'Calendar', 'cal']]).concat(isOwner() ? (seesMoney() ? [['clients', 'Clients', 'money'], ['team', 'Team', 'team'], ['payouts', 'Payouts', 'wallet']] : [['team', 'Team', 'team']]) : []).concat([['controls', 'Settings', 'gear']]);
  openSheet('<h2>More</h2><div class="moregrid">' + items.map(function(i){ return '<button type="button" data-go="' + i[0] + '" class="' + (view === i[0] ? 'on' : '') + '">' + ic(i[2]) + i[1] + '</button>'; }).join('') +
    '<button type="button" data-act="install">' + ic('dl') + 'Install</button><button type="button" data-act="moreguest">' + ic('eye') + 'Guest view</button><button type="button" data-act="moreout">' + ic('out') + 'Sign out</button></div>');
}
ACT.moreguest = function(){ closeAll(); setRole('guest'); };
ACT.moreout = function(){ signOut(); };


/* ============================== 2026 phone redesign ==============================
   Five tabs (Today, Leads, Inbox, Calendar, Me), task-first home, shorter lead lists,
   one lead screen with big actions and a pinned "Mark contacted". Loaded last, so the
   function declarations below replace the older ones of the same name. */
IC.sun = '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>';
IC.inbox = '<path d="M3 13h5l1.5 3h5L16 13h5M5 5h14l2 8v6H3v-6z"/>';
IC.user = '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>';
IC.map = '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>';
IC.filter = '<path d="M4 6h16M7 12h10M10 18h4"/>';
IC.text = '<path d="M4 5h16v11H9l-5 4z"/>';
IC.mail = '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>';
IC.go = '<path d="M3 11 21 3l-8 18-2-8z"/>';
IC.dots = '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>';
IC.back = '<path d="M15 5l-7 7 7 7"/>';
IC.chev = '<path d="m9 6 6 6-6 6"/>';
IC.reply = '<path d="M10 8 4 13l6 5"/><path d="M4 13h10a6 6 0 0 1 6 6"/>';
IC.eyeoff = '<path d="M3 3l18 18"/><path d="M10.6 6.1A10 10 0 0 1 12 6c6 0 9.5 6 9.5 6a17 17 0 0 1-2.7 3.4M6.6 6.6C4 8.3 2.5 12 2.5 12s3.5 6 9.5 6c1.6 0 3-.4 4.3-1"/><path d="M9.9 10a3 3 0 0 0 4.1 4.1"/>';
IC.photo = '<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="10.5" r="1.8"/><path d="m21 16-5-5-9 8"/>';
IC.card = '<rect x="2.5" y="5" width="19" height="14" rx="3"/><path d="M2.5 10h19M6.5 15h4"/>';
IC.refresh = '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>';
IC.flag = '<path d="M5 21V4h11l-2 4 2 4H5"/>';

var ILL = {
  sun: '<svg class="ill-sun" viewBox="0 0 320 88" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><linearGradient id="uSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a160a"/><stop offset="1" stop-color="#161311"/></linearGradient></defs>' +
    '<rect width="320" height="88" fill="url(#uSky)"/><g class="sunup"><circle cx="232" cy="62" r="22" fill="#FF6600"/><circle cx="232" cy="62" r="34" fill="#FF6600" opacity=".14"/></g>' +
    '<rect y="58" width="320" height="30" fill="#0B0A09"/><path class="draw" d="M0 52h320" stroke="#FFFFFF" stroke-width="2" opacity=".85"/>' +
    '<path class="draw d2" d="M14 52v12M46 52v12M78 52v12M110 52v12M142 52v12M174 52v12M206 52v12M238 52v12M270 52v12M302 52v12" stroke="#FFFFFF" stroke-width="1.6" opacity=".45"/>' +
    '<path d="M150 72h40M196 78h56M60 76h48M262 70h30" stroke="#FF8A3D" stroke-width="1.6" stroke-linecap="round" opacity=".5"/>' +
    '<path class="bird" d="M54 22q5-5 10 0q5-5 10 0" fill="none" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round" opacity=".7"/><path class="bird b2" d="M92 32q4-4 8 0q4-4 8 0" fill="none" stroke="#FFFFFF" stroke-width="1.4" stroke-linecap="round" opacity=".5"/></svg>',
  plane: '<svg class="ill-plane" width="72" height="56" viewBox="0 0 72 56" aria-hidden="true"><path class="trail" d="M4 50C20 46 26 36 38 32" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="2" stroke-dasharray="4 5"/>' +
    '<g class="fly"><path d="M34 24 68 6 56 40 48 28z" fill="rgba(255,102,0,.18)" stroke="#FF6600" stroke-width="2.2" stroke-linejoin="round"/><path d="M48 28 68 6" stroke="#FF6600" stroke-width="2.2"/></g></svg>',
  mail: '<svg class="ill-bob" width="44" height="44" viewBox="0 0 44 44" aria-hidden="true"><rect x="3" y="9" width="38" height="27" rx="5" fill="rgba(255,102,0,.16)" stroke="#FF6600" stroke-width="2"/><path d="m4 12 18 13 18-13" fill="none" stroke="#FF6600" stroke-width="2" stroke-linejoin="round"/><circle cx="37" cy="9" r="5" fill="#FFFFFF"/></svg>',
  site: function(ws){
    var mark = ws === 'none' ? '<path d="M24 24l16 16M40 24 24 40" stroke="#FF6600" stroke-width="3" stroke-linecap="round"/>'
      : ws === 'has' ? '<path d="m23 32 6 6 12-13" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'
      : '<path d="M28 28a4 4 0 1 1 5.6 3.7c-1 .4-1.6 1.2-1.6 2.3M32 40h0" fill="none" stroke="#FF8A3D" stroke-width="3" stroke-linecap="round"/>';
    return '<svg width="64" height="52" viewBox="0 0 64 52" aria-hidden="true" style="flex:none"><rect x="2" y="2" width="60" height="48" rx="7" fill="none" stroke="rgba(255,255,255,.5)" stroke-width="2"/><path d="M2 13h60" stroke="rgba(255,255,255,.5)" stroke-width="2"/><circle cx="9" cy="7.5" r="1.6" fill="#FFFFFF"/><circle cx="15" cy="7.5" r="1.6" fill="#FFFFFF"/>' + mark + '</svg>';
  },
  done: '<svg class="ill-done" width="96" height="96" viewBox="0 0 96 96" aria-hidden="true"><circle cx="48" cy="48" r="30" fill="rgba(255,102,0,.14)"/><circle class="ring" cx="48" cy="48" r="30" fill="none" stroke="#FF6600" stroke-width="3" pathLength="100" stroke-dasharray="100"/>' +
    '<path class="tick" d="m35 49 9 9 17-19" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" pathLength="100" stroke-dasharray="100"/>' +
    '<path d="M48 6v8M48 82v8M6 48h8M82 48h8M18 18l6 6M72 72l6 6M18 78l6-6M72 24l6-6" stroke="#FF8A3D" stroke-width="2.4" stroke-linecap="round" class="burst"/></svg>',
  search: '<svg width="88" height="88" viewBox="0 0 88 88" aria-hidden="true"><circle cx="38" cy="38" r="22" fill="rgba(255,102,0,.12)" stroke="#FF6600" stroke-width="3"/><path d="m55 55 18 18" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round"/><path d="M30 34h16M30 42h10" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" opacity=".6"/></svg>'
};
function avHtml(big){ return realOwner() ? '<span class="uav logoav' + (big ? ' big' : '') + '"><img src="icons/icon-192.png" alt=""></span>' : '<span class="uav' + (big ? ' big' : '') + '">' + esc(initials(ME.name)) + '</span>'; }
/* website at a glance: a little browser window with a badge */
function wsIcon(b, cls){
  var lab = b.ws === 'none' ? 'No website' : b.ws === 'has' ? 'Has a website' : 'Website not checked yet';
  return '<span class="wsi ws-' + b.ws + (cls ? ' ' + cls : '') + '" role="img" aria-label="' + lab + '" title="' + lab + '"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 9.5h18"/><circle cx="6" cy="7.2" r=".6" fill="currentColor" stroke="none"/><circle cx="8.2" cy="7.2" r=".6" fill="currentColor" stroke="none"/></svg><i>' +
    (b.ws === 'none' ? '<svg viewBox="0 0 12 12"><path d="m3.5 3.5 5 5m0-5-5 5"/></svg>' : b.ws === 'has' ? '<svg viewBox="0 0 12 12"><path d="m3 6.2 2 2 4-4.4"/></svg>' : '<b>?</b>') + '</i></span>';
}
/* four moods for the top of Today: morning, afternoon, evening, night */
function dayPart(){ var h = new Date().getHours(); return h >= 5 && h < 12 ? 'morning' : h >= 12 && h < 17 ? 'afternoon' : h >= 17 && h < 21 ? 'evening' : 'night'; }
function hello(){ return 'Good ' + dayPart(); }
var BRIDGE = '<rect y="58" width="320" height="30" fill="#0B0A09"/><path class="draw" d="M0 52h320" stroke="#FFFFFF" stroke-width="2" opacity=".85"/><path class="draw d2" d="M14 52v12M46 52v12M78 52v12M110 52v12M142 52v12M174 52v12M206 52v12M238 52v12M270 52v12M302 52v12" stroke="#FFFFFF" stroke-width="1.6" opacity=".45"/>';
function scene(part){
  var o = '<svg class="ill-sc sc-' + part + '" viewBox="0 0 320 88" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><linearGradient id="sky-' + part + '" x1="0" y1="0" x2="0" y2="1">';
  if (part === 'morning') return ILL.sun;
  if (part === 'afternoon') return o + '<stop offset="0" stop-color="#3B200C"/><stop offset="1" stop-color="#1A1410"/></linearGradient></defs><rect width="320" height="88" fill="url(#sky-afternoon)"/>' +
    '<g class="rays"><path d="M250 4v6M250 42v6M228 26h6M266 26h6M234.4 10.4l4.3 4.3M261.3 37.3l4.3 4.3M234.4 41.6l4.3-4.3M261.3 14.7l4.3-4.3" stroke="#FFB27A" stroke-width="2" stroke-linecap="round"/></g>' +
    '<circle cx="250" cy="26" r="20" fill="#FF8A3D" opacity=".18"/><circle class="pulse" cx="250" cy="26" r="11" fill="#FFB27A"/>' + BRIDGE +
    '<g class="shim" stroke="#FFB27A" stroke-width="1.6" stroke-linecap="round" opacity=".55"><path d="M196 70h70"/><path d="M220 77h60"/><path d="M40 74h80"/><path d="M130 82h90"/></g>' +
    '<g class="boat"><path d="M20 74h18l-3 4H23z" fill="#FFFFFF" opacity=".85"/><path d="M29 73V60l8 13z" fill="#FFFFFF" opacity=".9"/><path d="M28 73V63l-6 10z" fill="#FF8A3D"/></g></svg>';
  if (part === 'evening') return o + '<stop offset="0" stop-color="#3A120A"/><stop offset=".7" stop-color="#C2410C"/><stop offset="1" stop-color="#FF7A1A"/></linearGradient></defs><rect width="320" height="88" fill="url(#sky-evening)"/>' +
    '<g class="sunset"><circle cx="160" cy="58" r="40" fill="#FFB27A" opacity=".16"/><circle cx="160" cy="58" r="24" fill="#FFD3A8"/></g>' + BRIDGE +
    '<g class="refl" stroke="#FF8A3D" stroke-width="2" stroke-linecap="round"><path d="M138 66h44"/><path d="M146 72h28" opacity=".7"/><path d="M152 78h16" opacity=".45"/></g>' +
    '<g class="flock" fill="none" stroke="#1A0B05" stroke-width="1.6" stroke-linecap="round"><path d="M250 22q4-4 8 0q4-4 8 0"/><path d="M270 14q3-3 6 0q3-3 6 0"/><path d="M236 30q3-3 6 0q3-3 6 0"/></g></svg>';
  var stars = [[22,12],[48,30],[70,8],[96,22],[124,10],[150,34],[178,14],[204,26],[232,8],[262,20],[290,10],[306,32],[110,40],[276,38]];
  return o + '<stop offset="0" stop-color="#05070F"/><stop offset="1" stop-color="#121018"/></linearGradient></defs><rect width="320" height="88" fill="url(#sky-night)"/>' +
    stars.map(function(p, i){ return '<circle class="tw" cx="' + p[0] + '" cy="' + p[1] + '" r="' + (i % 3 ? .9 : 1.4) + '" fill="#FFFFFF" style="animation-delay:' + (i * 0.37 % 3).toFixed(2) + 's"/>'; }).join('') +
    '<path class="shoot" d="M120 6 L170 26" stroke="#FFFFFF" stroke-width="1.4" stroke-linecap="round"/>' +
    '<g class="moon"><circle cx="262" cy="24" r="22" fill="#FFE7C2" opacity=".1"/><path d="M270 12a13 13 0 1 0 0 24a10 10 0 1 1 0-24z" fill="#FFE7C2"/></g>' + BRIDGE +
    [14, 78, 142, 206, 270].map(function(x, i){ return '<circle class="lamp" cx="' + x + '" cy="50" r="1.8" fill="#FF8A3D" style="animation-delay:' + (i * .5) + 's"/>'; }).join('') +
    '<g stroke="#FFE7C2" stroke-width="1.6" stroke-linecap="round" class="mrefl"><path d="M250 68h22" opacity=".5"/><path d="M254 75h14" opacity=".3"/></g></svg>';
}
function emptyBox(ill, title, sub, btn){ return '<div class="uempty">' + ill + '<b>' + title + '</b>' + (sub ? '<p>' + sub + '</p>' : '') + (btn || '') + '</div>'; }

/* ---------- navigation ---------- */
NAV = [
  { v: 'home', label: 'Today', ic: 'sun' }, { v: 'leads', label: 'Leads', ic: 'pin' },
  { v: 'inbox', label: 'Inbox', ic: 'inbox', count: function(){ return (hasOutbox() ? outCount() : 0) + unread(); } },
  { v: 'calendar', label: 'Calendar', ic: 'cal' }, { v: 'me', label: 'Me', ic: 'user' },
  { grp: 'More' }, { v: 'finder', label: 'Map', ic: 'map', desk: true }, { v: 'campaign', label: 'Campaign', ic: 'sliders', desk: true },
  { grp: 'Owner', owner: true }, { v: 'clients', label: 'Clients', ic: 'money', desk: true, owner: true, money: true }, { v: 'team', label: 'Team', ic: 'team', desk: true, owner: true },
  { v: 'payouts', label: 'Payouts', ic: 'wallet', desk: true, owner: true, money: true }, { v: 'stripe', label: 'Stripe', ic: 'card', desk: true, owner: true, money: true }, { v: 'controls', label: 'Settings', ic: 'gear', desk: true }
];
var TABOF = { stripe: 'me', finder: 'leads', outbox: 'inbox', alerts: 'inbox', campaign: 'me', clients: 'me', team: 'me', payouts: 'me', controls: 'me', texts: 'me' };
function markNav(){
  var desk = window.innerWidth >= 1024, tabs = $('tabs'); if (!tabs) return;
  var tv = desk && tabs.querySelector('button[data-v="' + view + '"]') ? view : (TABOF[view] || view), onBtn = null;
  each(tabs.querySelectorAll('button[data-v]'), function(b){
    var on = b.getAttribute('data-v') === tv; b.classList.toggle('on', on);
    if (on) { b.setAttribute('aria-current', 'page'); if (getComputedStyle(b).display !== 'none') onBtn = b; } else b.removeAttribute('aria-current');
  });
  var mb = $('meBtn'); if (mb && realOwner() && !mb.querySelector('img')) { mb.innerHTML = '<img src="icons/icon-192.png" alt="">'; mb.classList.add('logoav'); }
  var ind = $('ind'); if (!ind) return;
  ind.style.opacity = desk && onBtn ? 1 : 0;
  if (desk && onBtn) ind.style.transform = 'translateY(' + onBtn.offsetTop + 'px)';
}
function allowedView(v){
  if (['clients', 'payouts'].indexOf(v) >= 0) return seesMoney();
  if (v === 'team') return isOwner(); if (v === 'texts' || v === 'stripe') return realOwner();
  return true;
}
function openMore(){ go('me'); }
var REDIR = { outbox: ['inbox', 'send'], alerts: ['inbox', 'replies'], more: ['me'] };
function go(v, quiet){
  if (REDIR[v]) { if (REDIR[v][1]) IV.tab = REDIR[v][1]; v = REDIR[v][0]; }
  if (!VIEWS[v] || !allowedView(v)) v = 'home';
  view = v; closeAll();
  var m = $('main');
  m.innerHTML = '<section class="view on" id="v-' + v + '">' + VIEWS[v]() + '</section>';
  markNav(); window.scrollTo(0, 0);
  if (AFTER[v]) AFTER[v]();
  counts(m); play(m.firstChild);
  try { if (location.hash.slice(1) !== v) history.replaceState(null, '', '#' + v); } catch (e) { }
}

/* sub-screens get a back link on phones */
(function(){
  var back = { finder: ['leads', 'Leads'], campaign: ['me', 'Me'], clients: ['me', 'Me'], team: ['me', 'Me'], payouts: ['me', 'Me'], controls: ['me', 'Me'] };
  Object.keys(back).forEach(function(v){ var f = VIEWS[v]; if (!f) return;
    VIEWS[v] = function(){ return '<button class="backlink" type="button" data-go="' + back[v][0] + '">' + ic('back', 2.2) + back[v][1] + '</button>' + f(); }; });
})();

/* ---------- undo toast ---------- */
var UT = { t: null, f: null };
function undoToast(msg, undo){
  var el = $('utoast');
  if (!el) { el = document.createElement('div'); el.id = 'utoast'; el.setAttribute('role', 'status'); el.innerHTML = '<span></span><button type="button">Undo</button>'; document.body.appendChild(el);
    el.querySelector('button').addEventListener('click', function(){ var f = UT.f; UT.f = null; el.classList.remove('on'); clearTimeout(UT.t); if (f) f(); }); }
  el.querySelector('span').textContent = msg; UT.f = undo; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
  clearTimeout(UT.t); UT.t = setTimeout(function(){ el.classList.remove('on'); UT.f = null; }, 6000);
}

/* ---------- shared lead helpers ---------- */
function mineToo(b){ return b.assignee === ME.id || b.touchedBy === ME.id; }
function inTerr(b){ return ME.towns && ME.towns.indexOf(b.town) >= 0 && (!ME.cats || !ME.cats.length || ME.cats.indexOf(b.cat) >= 0); }
function distOf(b){ if (b.lat == null) return null; b.dist = miles(F.lat, F.lon, b.lat, b.lon); return b.dist; }
function telOf(b){ return 'tel:' + String(b.phone || '').replace(/[^0-9+]/g, ''); }
function dirOf(b){ return 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent((b.name + ' ' + (b.address || b.town + ' LA')).trim()); }
function wsShort(b){ return b.ws === 'none' ? 'No website' : b.ws === 'check' ? 'Needs check' : b.ws === 'wait' ? 'Not checked' : b.q && b.q.score < 60 ? 'Weak website' : 'Has website'; }
function followDue(b){ return !b.sentAt || Date.now() - b.sentAt >= 2 * 864e5; }
async function markContacted(b, move){
  var prev = { pipeline: b.pipe, last_contact_at: b.sentAt ? new Date(b.sentAt).toISOString() : null };
  var ok = await saveBiz(b, { pipeline: move ? 'followup' : 'contacted', last_contact_at: new Date().toISOString() });
  if (!ok) return null;
  var undone = false;
  setTimeout(function(){ if (!undone) pushFeed({ who: ME.id, kind: 'call', text: 'contacted', biz: b.id }); }, 6500);
  return function(){ undone = true; return saveBiz(b, prev, 'Undone'); };
}

/* ============================== Today ============================== */
function ring(n){ return '<span class="uring"><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17" pathLength="100" class="bg"/><circle cx="20" cy="20" r="17" pathLength="100" class="fg" stroke-dasharray="100"/></svg><b>' + (n || ic('check', 3)) + '</b></span>'; }
function task(icn, title, sub, btns, extra){ return '<div class="task">' + '<span class="tic">' + ic(icn, 2) + '</span><div class="tb"><b>' + title + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + (extra || '') + (btns ? '<div class="tbtns">' + btns + '</div>' : '') + '</div></div>'; }
function myFollowups(){ return D.biz.filter(function(b){ return b.status === 'followup' && (ROLE === 'staff' ? mineToo(b) : isOwner() ? (mineToo(b) || (!b.touchedBy && !b.assignee)) : true); }).sort(function(a, b){ return (a.sentAt || 0) - (b.sentAt || 0); }); }
VIEWS.home = function(){
  var d = new Date(), work = ROLE !== 'viewer' && ROLE !== 'guest';
  var h = '<div class="uhead"><div class="udate"><i></i>' + d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }) + '</div><button class="uavbtn" type="button" data-go="me" aria-label="Me and settings">' + avHtml() + '</button></div>';
  h += '<h1 class="display uh1 hi">' + (hello() + ', ' + first(ME.name)).split(' ').map(function(w, i){ return '<span class="w" style="--i:' + i + '">' + esc(w) + '</span>'; }).join(' ') + '</h1>';
  h += '<div class="sunrise">' + scene(dayPart()) + '</div>';
  var T = [];
  if (can('clock')) T.push(task('clock', ME.clockIn ? 'On the clock' : 'Off the clock', ME.clockIn ? 'Since ' + hm(ME.clockIn) + ' · <span id="clockT">' + dur(ME.clockIn) + '</span>' : 'Clock in when you start work.',
    '<button class="btn sm ' + (ME.clockIn ? 'ghost' : 'flame') + '" data-act="clock" type="button">' + (ME.clockIn ? 'Clock out' : 'Clock in') + '</button>'));
  D.ALERTS.filter(function(a){ return a.kind === 'reply' && !a.seen && (isOwner() || ROLE === 'viewer' || mineToo(B(a.biz))); }).slice(0, 3).forEach(function(a){ var b = B(a.biz);
    T.push(task('reply', 'Reply from ' + esc(b.name || 'a business'), esc(ago(a.at)), (can('outreach') ? '<button class="btn sm flame" data-act="ureply" data-id="' + a.id + '" type="button">Reply</button>' : '') +
      (b.phone && work ? '<a class="btn sm ghost" href="' + esc(telOf(b)) + '" data-act="call">Call</a>' : '') + (b.id ? '<button class="btn sm ghost" data-act="biz" data-id="' + b.id + '" type="button">Open</button>' : ''),
      a.text ? '<q>' + esc(String(a.text).slice(0, 140)) + '</q>' : '')); });
  var fu = work ? myFollowups() : [], due = fu.filter(followDue);
  due.slice(0, 3).forEach(function(b){ T.push(task('phone', 'Follow up: ' + esc(b.name), esc(b.cat + (b.town ? ' · ' + b.town : '')) + (b.sentAt ? ' · contacted ' + esc(ago(b.sentAt)) : ''),
    (b.phone ? '<a class="btn sm flame" href="' + esc(telOf(b)) + '" data-act="call">Call</a><button class="btn sm ghost" data-act="texts" data-id="' + b.id + '" type="button">Text</button>' : '') + '<button class="btn sm ghost" data-act="biz" data-id="' + b.id + '" type="button">Open</button>')); });
  if (due.length > 3) T.push(task('users', (due.length - 3) + ' more follow-ups due', 'Oldest first.', '<button class="btn sm ghost" data-act="lfgo" data-f="followup" type="button">See all</button>'));
  if (hasOutbox() && outCount()) T.push(task('send', outCount() + ' email' + (outCount() === 1 ? '' : 's') + ' ready', 'Check them, then they send on their own.', '<button class="btn sm flame" data-act="goout" type="button">Review</button>'));
  todays(isOwner() || ROLE === 'viewer' ? null : ME.id).forEach(function(k){ var b = B(k.biz), p = P(k.who);
    T.push(task('cal', hm(k.at) + ' · ' + esc(k.kind) + ' at ' + esc(b.name), esc((b.town || '') + ' · ' + k.mins + ' min' + (isOwner() && p.id !== ME.id ? ' · ' + first(p.name) : '')),
      '<a class="btn sm ghost" href="' + esc(dirOf(b)) + '" target="_blank" rel="noopener">Directions</a>')); });
  var fl = isOwner() ? D.biz.filter(function(b){ return b.flag; }).length : 0;
  if (fl) T.push(task('flag', fl + ' lead' + (fl === 1 ? '' : 's') + ' flagged for deletion', 'Keep or delete each one.', '<button class="btn sm ghost" data-act="lfgo" data-f="flag" type="button">Review</button>'));
  var n = T.length - (can('clock') ? 1 : 0);
  h += '<div class="uprog">' + ring(n) + '<div><b>' + (n ? n + ' thing' + (n === 1 ? '' : 's') + ' to do' : 'All caught up') + '</b><small>' + (n ? 'Start at the top.' : fu.length ? fu.length + ' follow-up' + (fu.length === 1 ? '' : 's') + ' coming up later.' : 'Nice work.') + '</small></div></div>';
  h += '<div class="tasks">' + (T.length ? T.join('') : '') + '</div>';
  if (!n) h += emptyBox(ILL.done, 'Nothing waiting on you', 'New replies, follow-ups and bookings show up here.', work ? '<button class="btn flame" data-go="leads" type="button">Find new leads</button>' : '');
  if (seesMoney()) h += '<div class="umoney"><div><small>Revenue this month</small><b data-count="' + mtd() + '" data-fmt="$">0</b></div><div><small>Monthly recurring</small><b data-count="' + mrr() + '" data-fmt="$">0</b></div></div>' + stripeTile();
  else if (ROLE === 'staff') { var e = earnings(ME.id, 0); h += '<div class="umoney one"><div><small>Your pay · ' + esc(periodLabel(0)) + '</small><b data-count="' + Math.round(e.total) + '" data-fmt="$">0</b></div></div>'; }
  if (isOwner() || ROLE === 'viewer') { FEEDN = 6; h += '<div class="card ufeed"><div class="card-h"><div class="eyebrow">Team activity</div><span class="live"><i></i>Live</span></div><div class="feed" id="feed">' + (feedHtml() || '<div class="empty-sm">No activity yet.</div>') + '</div></div>'; }
  h += installBanner();
  return h;
};
ACT.call = function(){ /* the tel: link does the work */ };
ACT.ureply = function(a){ var x = byId(D.ALERTS, Number(a.getAttribute('data-id'))); if (!x) return; window.open('https://mail.google.com/mail/?authuser=localliftwebsm@gmail.com#search/' + encodeURIComponent('"' + B(x.biz).name + '"'), '_blank', 'noopener'); markRead([x]); };

/* ============================== Leads ============================== */
var LV = { tab: 'new', f: 'all', ws: 'all', q: '', n: 40 };
function leadSets(){
  var own = isOwner(), staff = ROLE === 'staff', A = { new: [], followup: [], working: [] };
  D.biz.forEach(function(b){
    if (b.lead !== 'local') return;
    if (b.pipe === 'skipped') { if (own) A.working.push(b); return; }
    if (b.status === 'followup') { if (!staff || mineToo(b)) A.followup.push(b); return; }
    if (!b.status) {
      if (!b.flag && (staff ? (b.assignee === ME.id || (!b.assignee && inTerr(b))) : true)) A.new.push(b);
      if (own && (b.assignee || b.flag)) A.working.push(b);
      return;
    }
    if (!staff || mineToo(b)) A.working.push(b);
  });
  return A;
}
function leadFilter(list, tab){
  tab = tab || LV.tab; var q = LV.q.trim().toLowerCase();
  var r = list.filter(function(b){
    if (q && (b.name + ' ' + b.cat + ' ' + b.town).toLowerCase().indexOf(q) < 0) return false;
    if (tab === 'new' && LV.ws !== 'all') { if (LV.ws === 'weak' ? !(b.ws === 'has' && b.q && b.q.score < 60) : b.ws !== LV.ws) return false; }
    if (tab === 'working') {
      var f = LV.f; if (f !== 'ignored' && b.pipe === 'skipped') return false; if (f === 'all') return true; if (f === 'flag') return b.flag; if (f === 'ignored') return b.pipe === 'skipped';
      if (f === 'replied') return !!b.replied; if (f === 'assigned') return !!b.assignee; if (f === 'unassigned') return !b.assignee && b.status !== 'client';
      return b.status === f;
    }
    return true;
  });
  r.forEach(distOf);
  var wsRank = { none: 0, check: 1, wait: 2, has: 3 };
  if (tab === 'new') r.sort(function(a, b){ return (b.assignee === ME.id) - (a.assignee === ME.id) || wsRank[a.ws] - wsRank[b.ws] || (a.dist || 0) - (b.dist || 0); });
  else if (tab === 'followup') r.sort(function(a, b){ return (a.sentAt || 0) - (b.sentAt || 0); });
  else r.sort(function(a, b){ return !!b.replied - !!a.replied || (b.sentAt || 0) - (a.sentAt || 0); });
  return r;
}
function lrow(b){
  var tag = LV.tab === 'new' ? (b.assignee === ME.id && ROLE === 'staff' ? '<em>Assigned to you</em> · ' : '')
    : LV.tab === 'followup' ? '<em' + (followDue(b) ? ' class="hot"' : '') + '>' + (followDue(b) ? 'Due' : 'Later') + '</em> · '
    : '<em' + (b.replied ? ' class="hot"' : '') + '>' + esc(b.flag ? 'Flagged' : b.pipe === 'skipped' ? 'Ignored' : nextStep(b)) + '</em> · ';
  var sub = esc([b.cat, b.town, b.dist != null ? b.dist.toFixed(1) + ' mi' : ''].filter(Boolean).join(' · '));
  if (LV.tab !== 'new' && b.sentAt) sub = esc([b.town, 'contacted ' + ago(b.sentAt)].filter(Boolean).join(' · '));
  var sl = canQueue(b), sr = canClassify(b) && b.pipe !== 'skipped' && b.status !== 'client';
  return '<div class="lrow" data-id="' + b.id + '"' + (sl ? ' data-sl="1"' : '') + (sr ? ' data-sr="1"' : '') + '>' +
    (sl ? '<div class="lunder ul" aria-hidden="true">Approve' + ic('send', 2.2) + '</div>' : '') + (sr ? '<div class="lunder ur" aria-hidden="true">' + ic('eyeoff', 2.2) + 'Ignore</div>' : '') +
    '<div class="lfront" data-act="biz" data-id="' + b.id + '" role="button" tabindex="0">' + wsIcon(b) +
    '<span class="t"><b>' + esc(b.name) + '</b><small>' + tag + sub + '</small></span>' +
    (b.phone && ROLE !== 'viewer' ? '<a class="lcall" href="' + esc(telOf(b)) + '" data-act="call" aria-label="Call ' + esc(b.name) + '">' + ic('phone', 2) + '</a>' : '') + '</div></div>';
}
function leadsListHtml(list){
  if (!list.length) return LV.q ? emptyBox(ILL.search, 'No matches', 'Try another name, town or business type.') :
    LV.tab === 'new' ? emptyBox(ILL.search, ROLE === 'staff' ? 'No new leads for you yet' : 'No new leads here', ROLE === 'staff' ? 'Robert assigns businesses to you, or sets your territory.' : 'Open the map to look in another area.', '<button class="btn flame" data-go="finder" type="button">Open the map</button>') :
    LV.tab === 'followup' ? emptyBox(ILL.done, 'No follow-ups', 'When you mark a lead contacted, it lands here.') : emptyBox(ILL.done, 'Nothing in this list', '');
  return list.slice(0, LV.n).map(lrow).join('') + (list.length > LV.n ? '<button class="btn ghost block lmore" data-act="lmore" type="button">Show more (' + (list.length - LV.n) + ' left)</button>' : '');
}
VIEWS.leads = function(){
  var S = leadSets(), list = leadFilter(S[LV.tab]), own = isOwner();
  var h = '<div class="uhead"><h1 class="display uh1" style="margin:0">Leads</h1><div class="row" style="gap:8px;flex-wrap:nowrap">' +
    '<button class="ibtn" type="button" data-go="finder" aria-label="Map">' + ic('map', 2) + '</button><button class="ibtn' + (LV.ws !== 'all' || LV.f !== 'all' ? ' dot' : '') + '" type="button" data-act="lfilter" aria-label="Filter">' + ic('filter', 2) + '</button></div></div>';
  if (ROLE === 'viewer') h += lockMsg('Read-only.');
  h += '<form class="usearch" id="lSearch" role="search">' + ic('search', 2) + '<input class="txt" id="lq" type="search" placeholder="Search name, town or type" value="' + esc(LV.q) + '" aria-label="Search leads" autocomplete="off"></form>';
  h += '<div class="useg" role="tablist" aria-label="Lead lists">' + [['new', 'New'], ['followup', 'Follow-ups'], ['working', ROLE === 'staff' ? 'Mine' : 'Working']].map(function(t){
    return '<button type="button" role="tab" aria-selected="' + (LV.tab === t[0]) + '" class="' + (LV.tab === t[0] ? 'on' : '') + '" data-act="ltab" data-t="' + t[0] + '">' + t[1] + ' <span>' + fmtN(leadFilter(S[t[0]], t[0]).length) + '</span></button>'; }).join('') + '</div>';
  var chip = LV.tab === 'new' && LV.ws !== 'all' ? FWS.filter(function(w){ return w[0] === LV.ws; })[0][1] : LV.tab === 'working' && LV.f !== 'all' ? (LFX.filter(function(x){ return x[0] === LV.f; })[0] || ['', ''])[1] : '';
  if (chip) h += '<div class="chips"><button class="chip on" data-act="lclear" type="button">' + esc(chip) + ' ✕</button></div>';
  if (LV.tab === 'new' && list.length && can('outreach') && 'ontouchstart' in window) h += '<p class="uhint">Swipe left to approve for email. Swipe right to ignore.</p>';
  h += '<div class="llist" id="llist">' + leadsListHtml(list) + '</div>';
  return h;
};
var LFX = [['all', 'Everything'], ['replied', 'Replied'], ['outreach', 'In outreach'], ['queued', 'Queued'], ['contacted', 'Contacted'], ['client', 'Clients'], ['assigned', 'Assigned'], ['unassigned', 'Unassigned'], ['flag', 'Flagged'], ['ignored', 'Ignored']];
function refreshLeads(){ var l = $('llist'); if (!l || view !== 'leads') return; l.innerHTML = leadsListHtml(leadFilter(leadSets()[LV.tab])); }
AFTER.leads = function(){
  var t; $('lq').addEventListener('input', function(){ clearTimeout(t); var v = this.value; t = setTimeout(function(){ LV.q = v; LV.n = 40; refreshLeads(); }, 200); });
  $('lSearch').addEventListener('submit', function(e){ e.preventDefault(); $('lq').blur(); });
  wireSwipe($('llist'));
  var more = window.IntersectionObserver && new IntersectionObserver(function(es){ es.forEach(function(e){ if (e.isIntersecting) { LV.n += 40; refreshLeads(); } }); }, { rootMargin: '400px' });
  if (more) { var watch = function(){ more.disconnect(); var b = document.querySelector('.lmore'); if (b) more.observe(b); }; watch(); new MutationObserver(watch).observe($('llist'), { childList: true }); }
};
ACT.ltab = function(a){ LV.tab = a.getAttribute('data-t'); LV.n = 40; rerender(); };
ACT.lmore = function(){ LV.n += 40; refreshLeads(); };
ACT.lclear = function(){ LV.ws = 'all'; LV.f = 'all'; rerender(); };
ACT.lf = function(a){ LV.tab = 'working'; LV.f = a.getAttribute('data-f'); go('leads'); };
ACT.lfilter = function(){
  var own = isOwner(), opt = function(k, v, cur, lab){ return '<button type="button" class="chip' + (cur === v ? ' on' : '') + '" data-act="lfset" data-k="' + k + '" data-v="' + v + '">' + esc(lab) + '</button>'; };
  var h = '<h2>Filter leads</h2><div class="lab" style="margin:1rem 0 .5rem">New leads: website</div><div class="chips wrap">' + FWS.map(function(w){ return opt('ws', w[0], LV.ws, w[1]); }).join('') + '</div>';
  h += '<div class="lab" style="margin:1rem 0 .5rem">' + (ROLE === 'staff' ? 'Mine' : 'Working') + ': show</div><div class="chips wrap">' + LFX.filter(function(x){ return own || ['all', 'replied', 'outreach', 'contacted'].indexOf(x[0]) >= 0; }).map(function(x){ return opt('f', x[0], LV.f, x[1]); }).join('') + '</div>';
  h += '<button class="btn flame block" data-act="close" type="button" style="margin-top:1.2rem">Done</button>';
  openSheet(h, 'sheet');
};
ACT.lfset = function(a){ var k = a.getAttribute('data-k'), v = a.getAttribute('data-v'); LV[k] = v; LV.tab = k === 'ws' ? 'new' : 'working'; LV.n = 40; each(a.parentNode.querySelectorAll('.chip'), function(c){ c.classList.toggle('on', c === a); }); rerender(); };

/* swipe a row: left approves it for email (queues it), right ignores it. Both can be undone. */
function canQueue(b){ return can('outreach') && !b.status && b.pipe !== 'skipped' && !b.flag && b.lead === 'local'; }
function wireSwipe(list){
  if (!list) return;
  var S = null;
  list.addEventListener('touchstart', function(e){ var r = e.target.closest('.lrow'); if (!r || e.target.closest('.lcall') || (!r.hasAttribute('data-sl') && !r.hasAttribute('data-sr'))) return; var t = e.touches[0]; S = { r: r, f: r.querySelector('.lfront'), x: t.clientX, y: t.clientY, dx: 0, on: false }; }, { passive: true });
  list.addEventListener('touchmove', function(e){ if (!S) return; var t = e.touches[0], dx = t.clientX - S.x, dy = t.clientY - S.y;
    if (!S.on) { if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { S = null; return; } if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) { S.on = true; S.r.classList.add('drag'); } else return; }
    var lo = S.r.hasAttribute('data-sl') ? -150 : 0, hi = S.r.hasAttribute('data-sr') ? 150 : 0;
    S.dx = Math.max(lo, Math.min(hi, dx)); S.f.style.transform = 'translateX(' + S.dx + 'px)';
    S.r.classList.toggle('goL', S.dx < 0); S.r.classList.toggle('goR', S.dx > 0); S.r.classList.toggle('arm', Math.abs(S.dx) > 90);
    if (e.cancelable) e.preventDefault(); }, { passive: false });
  list.addEventListener('touchend', function(){ if (!S) return; var s = S; S = null; if (!s.on) return;
    s.r.classList.remove('drag'); s.r.setAttribute('data-noclick', '1'); setTimeout(function(){ s.r.removeAttribute('data-noclick'); }, 400);
    if (s.dx < -90) swipeDone(s.r, 'approve'); else if (s.dx > 90) swipeDone(s.r, 'ignore'); else { s.f.style.transform = ''; s.r.classList.remove('arm', 'goL', 'goR'); } });
}
document.addEventListener('click', function(e){ if (e.target.closest('.lrow[data-noclick]')) { e.stopPropagation(); e.preventDefault(); } }, true);
async function swipeDone(r, what){
  var b = B(r.getAttribute('data-id')), prev = { pipeline: b.pipe || 'new' };
  r.classList.add(what === 'approve' ? 'goneL' : 'goneR');
  var ok = await saveBiz(b, { pipeline: what === 'approve' ? 'queued' : 'skipped' });
  if (!ok) { r.classList.remove('goneL', 'goneR', 'arm', 'goL', 'goR'); r.querySelector('.lfront').style.transform = ''; return; }
  var undone = false;
  setTimeout(function(){ if (!undone) pushFeed({ kind: what === 'approve' ? 'email' : 'call', text: what === 'approve' ? 'added to outreach' : 'ignored', biz: b.id }); }, 6500);
  setTimeout(function(){ refreshLeads(); refreshSegCounts(); buildNav(); }, 280);
  undoToast(what === 'approve' ? b.name + ' approved for email' : b.name + ' ignored', function(){ undone = true; saveBiz(b, prev, 'Undone').then(function(){ refreshLeads(); refreshSegCounts(); }); });
}
function refreshSegCounts(){ if (view !== 'leads') return; var S = leadSets(); each(document.querySelectorAll('.useg button'), function(x){ var s = x.querySelector('span'); if (s) s.textContent = fmtN(leadFilter(S[x.getAttribute('data-t')], x.getAttribute('data-t')).length); }); }

/* ============================== one lead ============================== */
var LD = { id: null, move: true, open: false };
function bizHtml(b){
  if (LD.id !== b.id) { LD = { id: b.id, move: true, open: false }; }
  var d = b.dist != null ? b.dist : distOf(b), work = ROLE !== 'viewer' && ROLE !== 'guest';
  var h = '<div class="ltop"><button class="ibtn" data-act="close" aria-label="Close" type="button">' + ic('back', 2.2) + '</button>' +
    (work ? '<button class="ibtn" data-act="umore" data-id="' + b.id + '" aria-label="More actions" type="button">' + ic('dots', 2.6) + '</button>' : '') + '</div>';
  h += '<div class="lphotos" id="lph">' + phHtml(b) + '</div>';
  h += '<div class="lhead"><small>' + esc(b.cat) + (d != null ? ' · ' + d.toFixed(1) + ' mi away' : '') + '</small><h2 id="bizName">' + esc(b.name) + '</h2>' +
    (b.address ? '<p>' + esc(b.address) + '</p>' : '') + '<div id="lstars">' + starsHtml(b) + '</div><div class="ltags">' + '<span class="tag wstag ' + (b.ws === 'none' ? 'fl' : '') + '">' + wsIcon(b, 'sm') + (b.ws === 'none' ? 'No website' : wsShort(b)) + '</span>' + statusTag(b) + '</div></div>';
  if (b.lead && b.lead !== 'local') h += '<div class="lockmsg">' + ic('lock') + '<span><b>' + (b.lead === 'chain' ? 'Chain or franchise.' : 'Not a business we pitch.') + '</b> ' + esc(b.leadNote || '') + '</span></div>';
  var tile = function(on, cls, inner, attrs){ return on ? '<' + (attrs.indexOf('href=') >= 0 ? 'a' : 'button type="button"') + ' class="atile ' + cls + '" ' + attrs + '>' + inner + '</' + (attrs.indexOf('href=') >= 0 ? 'a' : 'button') + '>' : '<span class="atile off" aria-disabled="true">' + inner + '</span>'; };
  h += '<div class="agrid">' +
    tile(!!b.phone && work, 'pri', ic('phone', 2) + 'Call', 'href="' + esc(telOf(b)) + '" data-act="call"') +
    tile(!!b.phone && work, '', ic('text', 1.9) + 'Text', 'data-act="texts" data-id="' + b.id + '"') +
    tile(!!b.email && can('outreach'), '', ic('mail', 1.9) + 'Email', 'href="' + esc(b.email ? gmailCompose(b) : '#') + '" target="_blank" rel="noopener" data-act="mailed" data-id="' + b.id + '"') +
    tile(true, '', ic('go', 1.9) + 'Go', 'href="' + esc(dirOf(b)) + '" target="_blank" rel="noopener"') + '</div>';
  var wt = b.ws === 'none' ? 'No website anywhere' : b.ws === 'has' ? (b.q ? 'Website scores ' + b.q.score + ' of 100' : 'Has a website') : b.ws === 'check' ? 'Website needs a check' : 'Not checked yet';
  var ws2 = b.ws === 'none' ? 'Not on Google, Facebook or Bing.' : b.ws === 'has' && b.site ? '<a href="https://' + esc(b.site) + '" target="_blank" rel="noopener">' + esc(b.site) + '</a>' : b.ws === 'check' ? 'Some checks disagree. Open it before you pitch.' : 'The checker hasn’t reached it yet.';
  h += '<div class="ucard lmap" id="lmap">' + mapCard(b) + '</div>';
  h += '<div class="ucard wsc">' + ILL.site(b.ws) + '<div class="grow"><b>' + wt + '</b><small>' + ws2 + (b.checkedAt && b.ws !== 'wait' ? ' Checked ' + esc(ago(b.checkedAt)) + '.' : '') + '</small>' +
    '<details' + (LD.open ? ' open' : '') + ' id="evBox"><summary>How we know</summary><div class="ev" id="evList">' + evRows(b) + '</div><button class="btn sm ghost" data-act="recheck" data-id="' + b.id + '" type="button" style="margin-top:.7rem">Re-check now</button></details></div></div>';
  if (b.ws === 'has' && b.q) { var q = b.q;
    h += '<div class="ucard"><div class="lab">Website quality</div><div class="qrows">' + [['Works on phones', q.mobile], ['Secure (https)', q.https], ['Opens fast', q.speed <= 2.5, q.speed + 's'], ['Recently updated', q.year >= 2022, q.year ? '©' + q.year : 'no date']].map(function(r){
      return '<div><span>' + r[0] + '</span><span class="' + (r[1] ? 'pass' : 'fail') + '">' + (r[2] ? r[2] + ' ' : '') + (r[1] ? '✓' : '✕') + '</span></div>'; }).join('') + '</div></div>'; }
  h += '<div class="ucard"><div class="lab">How to pitch</div><p class="upitch">' + esc(pitch(b)) + '</p></div>';
  var kv = [['Phone', b.phone ? '<a href="' + esc(telOf(b)) + '" data-act="call">' + esc(b.phone) + '</a>' : '<span class="faint">None listed</span>'],
    ['Email', b.email ? esc(b.email.addr) : '<span class="faint">Not found</span>'],
    ['Owner', b.owner ? esc(b.owner.name) : '<a href="https://coraweb.sos.la.gov/commercialsearch/commercialsearch.aspx" target="_blank" rel="noopener">Look up</a>'],
    ['Instagram', b.ig ? '<a href="' + esc(b.ig.url) + '" target="_blank" rel="noopener">' + esc(b.ig.handle) + '</a>' : '<span class="faint">None found</span>'],
    ['Facebook', b.fb ? '<a href="' + esc(b.fb) + '" target="_blank" rel="noopener">Page</a>' : '<span class="faint">None found</span>'],
    ['Reviews', '<a href="https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(b.name + ' ' + b.address) + '" target="_blank" rel="noopener">' + (b.rating ? b.rating + '★ · ' + b.reviews + ' on Google' : 'See on Google') + '</a>']];
  h += '<div class="ucard"><div class="lab">Contact</div><dl class="ukv">' + kv.map(function(r){ return '<dt>' + r[0] + '</dt><dd>' + r[1] + '</dd>'; }).join('') + '</dl></div>';
  var hist = D.FEED.filter(function(f){ return f.biz === b.id; }).slice(0, 6);
  h += '<div class="ucard"><div class="lab">History</div><div class="uhist">' + (hist.length ? hist.map(function(f, i){ var p = P(f.who);
    return '<div><i class="' + (i ? '' : 'on') + '"></i><span>' + esc(p.id === ME.id ? 'You' : first(p.name)) + ' ' + esc(f.text) + '<small>' + esc(day(f.at) + ', ' + hm(f.at)) + '</small></span></div>'; }).join('') : '<p class="faint small">Nothing logged yet.</p>') + '</div></div>';
  if (canClassify(b) && b.status !== 'client') h += '<div class="lfoot" id="lfoot">' + footHtml(b) + '</div>';
  return h;
}
function footHtml(b){
  var fu = b.status === 'followup';
  return '<label class="ucheck"><input type="checkbox" id="ldMove"' + (fu ? '' : ' checked') + '><span>' + (fu ? 'Keep in follow-ups' : 'Move to follow-ups') + '</span></label>' +
    '<button class="btn flame block" data-act="umark" data-id="' + b.id + '" type="button">' + (fu ? 'Mark followed up' : 'Mark contacted') + '</button>';
}
ACT.umark = async function(a){
  var b = B(a.getAttribute('data-id')), mv = $('ldMove'), move = mv ? mv.checked : true; a.disabled = true;
  var undo = await markContacted(b, move);
  if (!undo) { a.disabled = false; return; }
  var f = $('lfoot'); if (f) f.innerHTML = '<div class="udone">' + '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22" fill="#FF6600"/><path d="m14 25 7 7 13-15" fill="none" stroke="#0B0A09" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" pathLength="100" stroke-dasharray="100"/></svg>' +
    '<div class="grow"><b>' + (move ? 'In your follow-ups' : 'Marked contacted') + '</b><small>' + (move ? 'It shows on Today when it’s due.' : 'It stays out of your follow-ups.') + '</small></div><button class="btn sm ghost" data-act="uundo" data-id="' + b.id + '" type="button">Undo</button></div>';
  LD.undo = undo; buildNav(); soon(800);
};
ACT.uundo = async function(a){ var b = B(a.getAttribute('data-id')); if (!LD.undo) return; a.disabled = true; var u = LD.undo; LD.undo = null; await u(); var f = $('lfoot'); if (f) f.innerHTML = footHtml(b); buildNav(); soon(800); };
document.addEventListener('toggle', function(e){ if (e.target.id === 'evBox') LD.open = e.target.open; }, true);
ACT.umore = function(a){
  var b = B(a.getAttribute('data-id')), own = isOwner(), it = [];
  var row = function(act, label, sub, danger){ return '<button type="button" class="mrow' + (danger ? ' danger' : '') + '" data-act="umact" data-a="' + act + '" data-id="' + b.id + '"><span class="t"><b>' + label + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</span>' + ic('chev', 2) + '</button>'; };
  if (can('outreach') && !b.status) it.push(row('addout', 'Add to email outreach', 'The engine writes and queues an email'));
  if (own) it.push(row('assign', b.assignee ? 'Reassign' : 'Assign to someone', b.assignee ? 'Now: ' + esc(first(P(b.assignee).name)) : ''));
  if (can('work')) it.push(row('logcall', 'Log a call or visit', ''));
  if (can('book')) it.push(row('book', 'Book a call, visit or shoot', ''));
  if (canClassify(b)) it.push(row('uignore', 'Ignore this lead', 'Hides it from your lists'));
  if (canClassify(b)) it.push(row('classify', realOwner() ? 'Delete or keep' : b.flag ? 'Remove deletion flag' : 'Flag for deletion', '', true));
  if (own) it.push(row('leadtype', b.lead === 'local' ? 'Not a lead (chain)' : 'Make it a local lead', ''));
  it.push(row('copybiz', 'Copy details', ''));
  openSheet('<h2>' + esc(b.name) + '</h2><div class="mlist">' + it.join('') + '</div><button class="btn ghost block" data-act="close" type="button" style="margin-top:1rem">Cancel</button>', 'sheet');
};
ACT.umact = function(a, e){ var k = a.getAttribute('data-a'); closeSheet('sheet');
  if (k === 'uignore') { CL = { id: a.getAttribute('data-id'), pick: 'ignore', move: true }; openSheet(classifyHtml(), 'sheet'); return; }
  if (k === 'classify') { var b = B(a.getAttribute('data-id')); CL = { id: b.id, pick: realOwner() ? (b.flag ? 'keep' : 'delete') : b.flag ? 'unflag' : 'flag', move: true }; openSheet(classifyHtml(), 'sheet'); return; }
  setTimeout(function(){ if (ACT[k]) ACT[k](a, e); }, 10); };

/* ---------- Google photos, stars and map (free caps enforced by the places function) ---------- */
var PH = {}, MAPS = { nokey: false, warned: false };
function phGet(id){ var x = PH[id]; if (x) return x; try { var c = JSON.parse(localStorage.getItem('llw_ph_' + id) || 'null'); if (c && Date.now() - c.t < 6 * 864e5) return (PH[id] = c.d); } catch (e) { } return null; }
function phSet(id, d){ PH[id] = d; try { localStorage.setItem('llw_ph_' + id, JSON.stringify({ t: Date.now(), d: d })); } catch (e) { } }
function mapsLink(b){ var d = phGet(b.id); return d && d.maps ? d.maps : 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([b.name, b.town || 'Mandeville', 'LA'].join(', ')); }
function mapFrame(b){ setTimeout(fitMaps, 0);
  return '<div class="gmapw"><iframe class="gmap" loading="lazy" referrerpolicy="no-referrer-when-downgrade" title="Google Maps listing for ' + esc(b.name) + '" src="https://maps.google.com/maps?q=' + encodeURIComponent([b.name, b.town || 'Mandeville', 'LA'].join(', ')) + '&z=16&output=embed" onload="this.style.opacity=1"></iframe></div>' +
    '<a class="btn ghost block gopen" href="' + esc(mapsLink(b)) + '" target="_blank" rel="noopener">' + ic('photo', 2) + 'Photos and reviews on Google Maps</a>'; }
function fitMaps(){ each(document.querySelectorAll('.gmapw'), function(w){ var f = w.querySelector('iframe'), s = Math.min(1, w.clientWidth / 440); if (!f || !w.clientWidth) return; f.style.transform = 'scale(' + s + ')'; w.style.height = Math.round(300 * s) + 'px'; }); }
window.addEventListener('resize', fitMaps);
function phHtml(b){
  var d = phGet(b.id);
  if (d === 'loading' || (!d && !MAPS.nokey)) { setTimeout(function(){ loadPlaces(b); }, 0); return '<div class="phskel" aria-label="Loading photos"><i></i></div>'; }
  if (d && d.photos && d.photos.length) return '<div class="phs" role="list" aria-label="Photos from Google">' + d.photos.map(function(p, i){
    return '<figure role="listitem"><img src="' + esc(p.uri) + '" alt="' + esc(b.name) + ' photo ' + (i + 1) + '" loading="' + (i ? 'lazy' : 'eager') + '" onerror="phBroken(\'' + b.id + '\')">' + (p.by ? '<figcaption>' + (p.byUri ? '<a href="' + esc(p.byUri) + '" target="_blank" rel="noopener">' + esc(p.by) + '</a>' : esc(p.by)) + '</figcaption>' : '') + '</figure>'; }).join('') + '</div>' +
    (d.photos.length > 1 ? '<div class="phdots">' + d.photos.map(function(){ return '<i></i>'; }).join('') + '</div>' : '');
  return mapFrame(b);
}
window.phBroken = function(id){ delete PH[id]; try { localStorage.removeItem('llw_ph_' + id); } catch (e) { } };
function stars(v){ var h = ''; for (var i = 1; i <= 5; i++) { var f = v >= i ? 1 : v >= i - .5 ? .5 : 0; h += '<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="sg' + i + '"><stop offset="' + (f * 100) + '%" stop-color="#FF8A3D"/><stop offset="' + (f * 100) + '%" stop-color="rgba(255,255,255,.22)"/></linearGradient></defs><path fill="url(#sg' + i + ')" d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6L12 16.8 6.6 19.6l1.1-6L3.2 9.4l6.1-.8z"/></svg>'; } return h; }
function starsHtml(b){ var d = phGet(b.id); if (!d || typeof d !== 'object' || d.rating == null) return '';
  return '<a class="lstars" href="' + esc(mapsLink(b)) + '" target="_blank" rel="noopener" aria-label="' + d.rating + ' stars from ' + d.count + ' Google reviews"><span class="st">' + stars(d.rating) + '</span><b>' + Number(d.rating).toFixed(1) + '</b><span>' + fmtN(d.count) + ' Google review' + (d.count === 1 ? '' : 's') + '</span></a>'; }
function mapCard(b){ var d = phGet(b.id), hasPh = d && typeof d === 'object' && d.photos && d.photos.length; return hasPh ? mapFrame(b) : ''; }
async function loadPlaces(b, force){
  var c = phGet(b.id); if (!force && (c === 'loading' || (c && typeof c === 'object'))) return;
  PH[b.id] = 'loading';
  var d; try { d = await fn('places', { id: b.id }); } catch (e) { d = { ok: false, reason: 'error' }; }
  if (d.reason === 'no_key') { MAPS.nokey = true; delete PH[b.id]; }
  else if (d.ok) phSet(b.id, d);
  else { PH[b.id] = { ok: false, photos: [] }; if (d.reason === 'google' && realOwner() && !MAPS.warned) { MAPS.warned = true; toast('Google photos: ' + (d.detail || 'key problem')); } }
  if (LD.id === b.id && $('bizSheet').classList.contains('on')) { var x = $('lph'), y = $('lstars'), z = $('lmap'); if (x) x.innerHTML = phHtml(b); if (y) y.innerHTML = starsHtml(b); if (z) z.innerHTML = mapCard(b); wireDots(); }
}
function wireDots(){ var s = document.querySelector('#lph .phs'), dots = document.querySelectorAll('#lph .phdots i'); if (!s || !dots.length) return; var on = function(){ var i = Math.round(s.scrollLeft / Math.max(1, s.clientWidth)); each(dots, function(d, k){ d.classList.toggle('on', k === i); }); }; s.addEventListener('scroll', on, { passive: true }); on(); }
document.addEventListener('transitionend', function(e){ if (e.target && e.target.id === 'bizPanel') wireDots(); });
ACT.mapskey = async function(){
  var st = null; try { var r = await sb.rpc('maps_status'); st = r.error ? null : r.data; } catch (e) { }
  var h = '<h2>Photos inside the app</h2>';
  if (!st) { openSheet(h + '<p class="muted">This needs one more update on our side. Try again in a bit.</p><button class="btn ghost block" data-act="close" type="button" style="margin-top:1rem">Close</button>', 'sheet'); return; }
  h += st.set ? '<div class="ucard"><b>Connected</b><small>This month: ' + st.details + ' of 950 lead lookups, ' + st.photos + ' of 950 photos. It stops at 950 so Google never charges.</small></div>'
    : '<p class="muted" style="margin:.4rem 0 1rem">Every lead already shows Google’s map card with its stars, and a button that opens its photos and reviews in Google Maps. That part is free. This is only if you want the photos right inside the app: it needs a Google Maps key with billing turned on. Google’s free allowance covers about 300 leads a month and the app stops before it would charge.</p>' +
      '<ol class="usteps"><li>Open <a href="https://console.cloud.google.com/google/maps-apis/start" target="_blank" rel="noopener">Google Maps Platform</a> signed in as localliftweb@gmail.com.</li><li>Make a project and add a billing card when asked.</li><li>Turn on <b>Places API (New)</b>.</li><li>Under Keys and credentials, create an API key and limit it to Places API (New).</li><li>Copy the key (it starts with AIza) and paste it below.</li></ol>';
  h += '<label class="field" style="margin-top:1rem"><span>' + (st.set ? 'Replace the key' : 'Google Maps key') + '</span><input class="txt" id="mapsKey" type="password" autocomplete="off" spellcheck="false" placeholder="AIza…"></label>' +
    '<button class="btn flame block" data-act="mapssave" type="button" style="margin-top:.8rem">Save key</button>' + (st.set ? '<button class="btn ghost block" data-act="mapsoff" type="button" style="margin-top:.6rem">Turn off</button>' : '');
  openSheet(h, 'sheet');
};
ACT.mapssave = async function(a){ var k = ($('mapsKey') || {}).value || ''; if (!k.trim()) { toast('Paste the key first'); return; } a.disabled = true;
  var r = await sb.rpc('set_maps_key', { k: k }); a.disabled = false; if (r.error) { toast(niceErr(r.error)); return; }
  MAPS.nokey = false; MAPS.warned = false; PH = {}; closeSheet('sheet'); toast('Google photos are on'); };
ACT.mapsoff = function(){ confirmBox('Turn off Google photos?', 'Leads go back to showing a map.', 'Turn off', async function(){ var r = await sb.rpc('set_maps_key', { k: '' }); if (r.error) { toast(niceErr(r.error)); return; } MAPS.nokey = true; closeSheet('sheet'); toast('Google photos are off'); }); };

/* ============================== Stripe (owner only, read only) ============================== */
var ST = { d: null, at: 0, busy: false, err: '' };
function money$(c){ return '$' + (Number(c || 0) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
async function loadStripe(force){
  if (!realOwner() || ST.busy) return; if (!force && (ST.d || ST.err) && Date.now() - ST.at < 5 * 60e3) return;
  ST.busy = true; try { ST.d = await fn('stripe', { action: 'summary' }); ST.err = ''; } catch (e) { ST.err = e.message || 'Couldn’t reach Stripe'; }
  ST.busy = false; ST.at = Date.now();
  if (view === 'stripe' || view === 'home' || view === 'me') soon(50);
}
function stripeTile(){
  if (!realOwner()) return ''; setTimeout(loadStripe, 0); var d = ST.d;
  if (d && !d.ok && d.reason === 'no_key') return '<button class="ustripe" type="button" data-go="stripe"><span class="mi">' + ic('card', 1.9) + '</span><span class="grow"><b>Connect Stripe</b><small>See your balance and payments here</small></span>' + ic('chev', 2) + '</button>';
  return '<button class="ustripe" type="button" data-go="stripe"><span class="mi">' + ic('card', 1.9) + '</span><span class="grow"><small>Stripe balance</small><b>' + (d && d.ok ? money$(d.available) : ST.err || (d && !d.ok) ? 'Needs a look' : '…') + '</b>' +
    (d && d.ok ? '<small>' + money$(d.pending) + ' on the way · ' + money$(d.month.total) + ' this month</small>' : '') + '</span>' + ic('chev', 2) + '</button>';
}
function stripeSetup(){
  return '<div class="ucard"><b>Connect your Stripe account</b><small>Read only. The app can see your balance, payments and payouts, and can’t move money or change anything.</small>' +
    '<ol class="usteps" style="margin-top:.8rem"><li>Open <a href="https://dashboard.stripe.com/apikeys" target="_blank" rel="noopener">Stripe API keys</a>.</li><li>Tap <b>Create restricted key</b> and name it LLW app.</li><li>Set <b>Read</b> for Balance, Charges and Payouts. Leave the rest as None.</li><li>Create it, copy the key (starts with rk_live_) and paste it below.</li></ol>' +
    '<label class="field" style="margin-top:1rem"><span>Stripe key</span><input class="txt" id="stKey" type="password" autocomplete="off" spellcheck="false" placeholder="rk_live_…"></label>' +
    '<button class="btn flame block" data-act="stsave" type="button" style="margin-top:.8rem">Connect</button></div>';
}
VIEWS.stripe = function(){
  setTimeout(loadStripe, 0); var d = ST.d;
  var h = '<button class="backlink" type="button" data-go="me">' + ic('back', 2.2) + 'Me</button><div class="uhead"><h1 class="display uh1" style="margin:0">Stripe</h1>' +
    (d && d.ok ? '<button class="ibtn" type="button" data-act="strefresh" aria-label="Refresh">' + ic('refresh', 2) + '</button>' : '') + '</div>';
  if (!d && !ST.err) return h + '<div class="phskel" style="margin:0;height:160px"><i></i></div>';
  if (ST.err && !d) return h + '<div class="lockmsg">' + ic('lock') + '<span>' + esc(ST.err) + '</span></div>';
  if (!d.ok) return h + (d.reason !== 'no_key' ? '<div class="lockmsg" style="margin-bottom:12px">' + ic('lock') + '<span>' + (d.reason === 'key_rejected' ? 'Stripe stopped accepting the saved key. Paste a new one.' : d.reason === 'needs_permission' ? 'The saved key needs Read access to Balance. Make a new key below.' : 'Stripe had a problem. Try again in a minute.') + '</span></div>' : '') + stripeSetup();
  h += '<div class="ucard stbal"><small>Available to pay out</small><b>' + money$(d.available) + '</b><small>' + money$(d.pending) + ' on the way' + (d.live ? '' : ' · <span class="tag fl">Test mode</span>') + '</small></div>';
  h += '<div class="umoney"><div><small>Paid this month</small><b>' + money$(d.month.total) + '</b></div><div><small>Payments this month</small><b>' + d.month.count + (d.month.more ? '+' : '') + '</b></div></div>';
  if (d.payouts && d.payouts.length) h += '<div class="mgrp"><div class="lab">Payouts to your bank</div><div class="mlist">' + d.payouts.map(function(p){
    return '<div class="mrow sw"><span class="mi">' + ic('wallet', 1.9) + '</span><span class="t"><b>' + money$(p.amount) + '</b><small>' + esc({ paid: 'Arrived', in_transit: 'On the way', pending: 'Scheduled', failed: 'Failed', canceled: 'Canceled' }[p.status] || p.status) + ' · ' + esc(day(p.at)) + '</small></span></div>'; }).join('') + '</div></div>';
  if (d.charges) h += '<div class="mgrp"><div class="lab">Recent payments</div><div class="mlist">' + (d.charges.length ? d.charges.map(function(c){
    var ok = c.status === 'succeeded';
    return '<div class="mrow sw"><span class="mi">' + ic(ok ? 'check' : 'q', 2) + '</span><span class="t"><b>' + esc(c.who || c.what || 'Payment') + '</b><small>' + esc(day(c.at)) + (c.what && c.who ? ' · ' + esc(c.what) : '') + '</small></span><em class="' + (ok ? 'amt' : 'amt off') + '">' + (c.status === 'refunded' ? 'Refunded' : ok ? money$(c.amount - c.refunded) : esc(c.status)) + '</em></div>'; }).join('') : '<div class="mrow sw"><span class="t"><small>No payments yet.</small></span></div>') + '</div></div>';
  if (d.missing && d.missing.length) h += '<p class="faint small" style="margin-top:10px">To see ' + esc(d.missing.join(' and ').toLowerCase()) + ', give the Stripe key Read access to them.</p>';
  h += '<a class="btn ghost block" href="https://dashboard.stripe.com" target="_blank" rel="noopener" style="margin-top:14px">Open Stripe</a><button class="btn ghost block" data-act="stoff" type="button" style="margin-top:8px">Disconnect</button>';
  return h;
};
ACT.strefresh = function(a){ a.disabled = true; loadStripe(true); };
ACT.stsave = async function(a){ var k = ($('stKey') || {}).value || ''; if (!k.trim()) { toast('Paste the key first'); return; } a.disabled = true;
  try { await fn('stripe', { action: 'save_key', key: k.trim() }); } catch (e) { a.disabled = false; toast(e.message); return; }
  ST.d = null; ST.err = ''; toast('Stripe connected'); rerender(); loadStripe(true); };
ACT.stoff = function(){ confirmBox('Disconnect Stripe?', 'The app stops showing your Stripe balance. Nothing changes in Stripe.', 'Disconnect', async function(){
  try { await fn('stripe', { action: 'remove' }); } catch (e) { toast(e.message); return; } ST.d = { ok: false, reason: 'no_key' }; ST.at = Date.now(); rerender(); }); };

/* ============================== Inbox ============================== */
var IV = { tab: null };
VIEWS.inbox = function(){
  var mail = hasOutbox();
  if (!IV.tab || (IV.tab === 'send' && !mail)) IV.tab = mail && outCount() ? 'send' : 'replies';
  var tabs = (mail ? [['send', 'To send', outCount()]] : []).concat([['replies', 'Replies', unread()], ['activity', 'Activity', 0]]);
  var h = '<div class="uhead"><h1 class="display uh1" style="margin:0">Inbox</h1>' + (IV.tab === 'replies' && unread() ? '<button class="btn sm ghost" data-act="readall" type="button">Mark all read</button>' : '') + '</div>';
  h += '<div class="useg" role="tablist" aria-label="Inbox">' + tabs.map(function(t){ return '<button type="button" role="tab" aria-selected="' + (IV.tab === t[0]) + '" class="' + (IV.tab === t[0] ? 'on' : '') + '" data-act="itab" data-t="' + t[0] + '">' + t[1] + (t[2] ? ' <span class="hot">' + t[2] + '</span>' : '') + '</button>'; }).join('') + '</div>';
  if (IV.tab === 'send') return h + sendHtml();
  if (IV.tab === 'replies') return h + repliesHtml();
  FEEDN = 40; return h + '<div class="card"><div class="card-h"><div class="eyebrow">Everyone, newest first</div><span class="live"><i></i>Live</span></div><div class="feed" id="feed">' + (D.FEED.slice(0, 40).map(function(f){ return feedRow(f, false); }).join('') || '<div class="empty-sm">No activity yet.</div>') + '</div></div>';
};
ACT.itab = function(a){ IV.tab = a.getAttribute('data-t'); rerender(); };
function sendHtml(){
  var pool = obPool(), list = obList(), rv = pool.filter(function(o){ return o.status === 'review'; }).length, ib = myInbox();
  var sub = OB.f === 'review' ? (rv ? 'Check them, then they send on their own' + (ib && ib.status === 'connected' ? '. ' + (limitOf(ib) - sentToday(ME.id) > 0 ? (limitOf(ib) - sentToday(ME.id)) + ' more can go out today.' : 'Today’s limit is reached.') : '.') : 'New emails show up here each weekday morning.')
    : 'Emails go out one at a time, weekdays 8:30–5 Central.';
  var h = '<div class="ucard ibanner">' + ILL.plane + '<div class="grow"><b>' + (OB.f === 'review' ? (rv ? rv + ' email' + (rv === 1 ? '' : 's') + ' ready' : 'Nothing to review') : { scheduled: 'Approved and waiting', sent: 'Sent in the last 2 weeks', stopped: 'Cancelled' }[OB.f]) + '</b><small>' + esc(sub) + '</small></div></div>';
  if (OB.f === 'review' && rv) h += '<button class="btn flame block" data-act="obapprall" type="button" style="margin:-4px 0 14px">Approve all ' + rv + '</button>';
  var who = isOwner() ? [['all', 'Everyone']].concat(D.TEAM.filter(function(p){ return D.INBOX[p.id]; }).map(function(p){ return [p.id, p.id === ME.id ? 'Mine' : first(p.name)]; })) : [];
  h += '<div class="chips">' + [['review', 'To review'], ['scheduled', 'Approved'], ['sent', 'Sent'], ['stopped', 'Cancelled']].map(function(c){ var n = pool.filter(function(o){ return OBG[c[0]].indexOf(o.status) >= 0; }).length;
    return '<button class="chip' + (OB.f === c[0] ? ' on' : '') + '" data-act="obf" data-f="' + c[0] + '" type="button">' + c[1] + (n ? ' · ' + n : '') + '</button>'; }).join('') +
    (who.length > 2 ? who.map(function(c){ return '<button class="chip' + (OB.who === c[0] ? ' on' : '') + '" data-act="obwho" data-w="' + c[0] + '" type="button">' + esc(c[1]) + '</button>'; }).join('') : '') + '</div>';
  if (!list.length) return h + emptyBox(ILL.done, OB.f === 'review' ? 'All reviewed' : 'Nothing here', OB.f === 'review' ? 'Approved emails go out during sending hours.' : '');
  return h + '<div class="olist">' + list.slice(0, 120).map(function(o, i){ var b = B(o.biz), parts = String(o.body).split('\n\n'), on = o.status !== 'review';
    var btn = o.status === 'review' ? '<button class="ock" data-act="obok" data-id="' + o.id + '" type="button" aria-label="Approve email to ' + esc(b.name || o.to) + '">' + ic('check', 2.4) + '</button>'
      : o.status === 'approved' ? '<button class="ock on" data-act="obback" data-id="' + o.id + '" type="button" aria-label="Approved. Move back to review">' + ic('check', 2.4) + '</button>'
      : '<span class="faint small">' + (o.status === 'sent' ? esc(ago(o.sentAt)) : esc(o.status)) + '</span>';
    return '<div class="orow" style="--i:' + Math.min(i, 8) + '"><div class="grow" data-act="uob" data-id="' + o.id + '" role="button" tabindex="0"><div class="otop"><b>' + esc(b.name || o.to) + '</b><span>' + esc(stepLabel(o.step)) + (isOwner() && o.sender !== ME.id ? ' · ' + esc(first(P(o.sender).name)) : '') + '</span></div>' +
      '<div class="osub">' + esc(o.subject) + '</div><div class="obody">' + esc(parts[1] || parts[0] || '') + '</div></div>' + btn + '</div>'; }).join('') + '</div>';
}
ACT.obf = function(a){ OB.f = a.getAttribute('data-f'); rerender(); };
ACT.uob = function(a){
  var o = byId(D.OUT, a.getAttribute('data-id')); if (!o) return; var b = B(o.biz);
  var btns = o.status === 'review' ? '<button class="btn flame" data-act="uobdo" data-a="obok" data-id="' + o.id + '" type="button" style="flex:2">Approve</button><button class="btn ghost" data-act="uobdo" data-a="obedit" data-id="' + o.id + '" type="button" style="flex:1">Edit</button>'
    : o.status === 'approved' ? '<button class="btn ghost" data-act="uobdo" data-a="obback" data-id="' + o.id + '" type="button" style="flex:1">Back to review</button>' : '';
  openSheet('<h2>' + esc(b.name || o.to) + '</h2><p class="muted small">To ' + esc(o.to) + ' · ' + esc(stepLabel(o.step)) + '</p><div class="ucard" style="margin-top:1rem"><b>' + esc(o.subject) + '</b><p class="omail">' + esc(o.body) + '</p></div>' +
    (btns ? '<div class="row" style="flex-wrap:nowrap;margin-top:1rem">' + btns + '</div>' : '') +
    (o.status === 'review' || o.status === 'approved' ? '<button class="btn ghost block" data-act="uobdo" data-a="obno" data-id="' + o.id + '" type="button" style="margin-top:.6rem">Don’t send</button>' : '') +
    (b.id ? '<button class="btn ghost block" data-act="biz" data-id="' + b.id + '" type="button" style="margin-top:.6rem">Open the lead</button>' : ''), 'sheet');
};
ACT.uobdo = function(a, e){ var k = a.getAttribute('data-a'); if (k !== 'obedit') closeSheet('sheet'); ACT[k](a, e); };
function repliesHtml(){
  if (!D.ALERTS.length) return emptyBox(ILL.done, 'No replies yet', 'Replies, assignments and bookings show up here.');
  return '<div class="rlist">' + D.ALERTS.slice(0, 80).map(function(a, i){ var b = B(a.biz), hot = a.status === 'Replied';
    return '<div class="rcard' + (a.seen ? '' : ' unread') + '" style="--i:' + Math.min(i, 8) + '"><div class="rtop"><span class="mono' + (hot ? ' hot' : '') + '">' + esc(initials(b.name || a.status)) + '</span><div class="grow"><b>' + esc(b.name || a.status) + '</b><small>' + esc([a.status, b.town].filter(Boolean).join(' · ')) + '</small></div><time>' + esc(ago(a.at)) + '</time></div>' +
      (a.text ? '<p>' + esc(a.text) + '</p>' : '') + '<div class="tbtns">' + (can('outreach') && a.kind === 'reply' ? '<button class="btn sm flame" data-act="ureply" data-id="' + a.id + '" type="button">Reply</button>' : '') +
      (b.id ? '<button class="btn sm ghost" data-act="biz" data-id="' + b.id + '" type="button">Open lead</button>' : '') + (a.seen ? '' : '<button class="btn sm ghost" data-act="seen" data-id="' + a.id + '" type="button">Mark read</button>') + '</div></div>'; }).join('') + '</div>';
}

/* ============================== Me ============================== */
function merow(go_, ic_, label, note, act){ return '<button type="button" class="mrow" ' + (act ? 'data-act="' + act + '"' : 'data-go="' + go_ + '"') + '><span class="mi">' + ic(ic_, 1.9) + '</span><span class="t"><b>' + label + '</b></span>' + (note ? '<em>' + note + '</em>' : '') + ic('chev', 2) + '</button>'; }
VIEWS.me = function(){
  var own = isOwner(), role = ME.dbRole === 'owner' ? 'Owner' : ME.dbRole === 'admin' ? 'Admin' : ROLE === 'staff' ? (ME.title || 'Team') : 'View only';
  var h = '<div class="meh">' + avHtml(true) + '<div><h1 class="display uh1" style="margin:0;font-size:34px">' + esc(ME.name) + '</h1><small>' + esc(role) + ' · Local Lift Web</small></div></div>';
  if (ROLE !== 'viewer' && ROLE !== 'guest') {
    var ib = myInbox();
    h += '<div class="ucard meib"><div class="row" style="flex-wrap:nowrap;gap:14px">' + ILL.mail + '<div class="grow" style="min-width:0"><b>Your sending inbox</b><small class="ell">' +
      (realOwner() ? esc(ib ? ib.email : 'localliftwebsm@gmail.com') + (ib ? ' · ' + sentToday(ME.id) + ' of ' + limitOf(ib) + ' today' : '') : ib ? esc(ib.email) + ' · ' + (ib.status === 'connected' ? sentToday(ME.id) + ' of ' + limitOf(ib) + ' today' : ib.status === 'pending' ? 'not connected yet' : 'paused') : 'Not set up') + '</small></div>' +
      (!realOwner() && (!ib || ib.status !== 'connected') ? '<button class="btn sm flame" data-act="inboxset" type="button">Connect</button>' : '') + '</div>';
    if (ib && canAuto()) h += '<div class="mesep"></div><div class="perm"><div class="t"><b>Send automatically</b><small>' + (ib.auto ? 'New emails go out without review' : 'Off · you approve each email') + '</small></div><label class="switch"><input type="checkbox" data-act="obauto"' + (ib.auto ? ' checked' : '') + ' aria-label="Send automatically"><span></span></label></div>';
    else if (ib) h += '<div class="mesep"></div><p class="faint small">You approve each email in Inbox before it sends.</p>';
    if (!realOwner() && ib && ib.status === 'connected') h += '<button class="btn sm ghost" data-act="inboxoff" type="button" style="margin-top:.8rem">Disconnect</button>';
    h += '</div>';
  }
  var biz = [];
  if (own) biz.push(merow('team', 'team', 'Team', D.TEAM.filter(function(p){ return p.role !== 'owner'; }).length + ' people'));
  if (seesMoney()) biz.push(merow('stripe', 'card', 'Stripe', ST.d && ST.d.ok ? money$(ST.d.available) : 'connect'), merow('clients', 'money', 'Clients and revenue', 'only you'), merow('payouts', 'wallet', 'Payouts', ''));
  biz.push(merow('campaign', 'sliders', 'Email campaign', D.camp ? 'running' : ''));
  if (realOwner()) biz.push(merow('texts', 'text', 'Text messages', D.TPL.length ? String(D.TPL.length) : ''), merow('', 'photo', 'Photos inside the app', 'optional', 'mapskey'));
  if (ROLE === 'staff') biz.push(merow('leads', 'pin', 'My leads', ''));
  h += '<div class="mgrp"><div class="lab">Your business</div><div class="mlist">' + biz.join('') + '</div></div>';
  h += '<div class="mgrp"><div class="lab">This phone</div><div class="mlist"><div class="mrow sw"><span class="mi">' + ic('bell', 1.9) + '</span><span class="t"><b>Notifications</b><small>Replies, assignments and bookings</small></span><label class="switch"><input type="checkbox" data-act="push" id="pushSw"' + (PUSH.on ? ' checked' : '') + ' aria-label="Phone notifications"><span></span></label></div>' +
    merow('', 'dl', 'Add to home screen', '', 'install') + merow('controls', 'gear', 'Settings', '') + (own ? merow('', 'eye', 'Guest view', '', 'moreguest') : '') +
    '<button type="button" class="mrow out" data-act="moreout"><span class="mi">' + ic('out', 1.9) + '</span><span class="t"><b>Sign out</b></span></button></div></div>';
  return h;
};
AFTER.me = function(){ if ('serviceWorker' in navigator && 'PushManager' in window) pushState(); };
VIEWS.texts = function(){ return '<button class="backlink" type="button" data-go="me">' + ic('back', 2.2) + 'Me</button><h1 class="display uh1">Text messages</h1><p class="muted" style="margin:-6px 0 14px">Ready-to-send texts. Tap Text on any lead to use one.</p>' + textsCard(); };

/* keep the old Today/Inbox in step with live changes */
setInterval(function(){ var c = $('clockT'); if (c && ME.clockIn) c.textContent = dur(ME.clockIn); }, 20000);


/* ============================== start ============================== */
setInterval(function(){ var c = $('clockT'); if (c && ME.clockIn) c.textContent = dur(ME.clockIn); }, 20000);
window.addEventListener('hashchange', function(){ var v = location.hash.slice(1); if (v === 'guest') { openGuest(); return; } if (VIEWS[v] && v !== view && screen === 'app') go(v); });
if (document.fonts && document.fonts.ready) document.fonts.ready.then(function(){ markNav(); });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(function(){ });
boot();
}

/* ============================== classify a lead ============================== */
function canClassify(b){ return ROLE !== 'viewer' && ROLE !== 'guest' && (isOwner() || can('outreach') || (can('work') && b.assignee === ME.id)); }
var CL = { id: null, pick: 'contacted', move: true };
ACT.classify = function(a){ CL = { id: a.getAttribute('data-id'), pick: 'contacted', move: true }; openSheet(classifyHtml(), 'sheet'); };
function classifyHtml(){
  var b = B(CL.id);
  var opt = function(k, t, d, sub){ return '<button type="button" class="clopt' + (CL.pick === k ? ' on' : '') + (k === 'delete' ? ' danger' : '') + '" data-act="clpick" data-k="' + k + '" aria-pressed="' + (CL.pick === k) + '"><span class="dot"></span><span class="t"><b>' + t + '</b><small>' + d + '</small></span></button>' + (sub || ''); };
  var h = '<h2>Classify lead</h2><p class="muted small" style="margin:.25rem 0 1rem">' + esc(b.name) + (b.town ? ' · ' + esc(b.town) : '') + '</p><div class="clopts">';
  h += opt('contacted', 'Contacted', 'You reached them by phone, visit or email.',
    CL.pick === 'contacted' ? '<label class="clsub"><input type="checkbox" id="clMove"' + (CL.move ? ' checked' : '') + '><span>Move to follow-ups?</span></label>' : '');
  h += opt('ignore', 'Ignore', 'Hides it from the finder and your lead lists.');
  if (realOwner()) {
    if (b.flag) h += opt('keep', 'Keep it', 'Flagged for deletion' + (b.flagBy ? ' by ' + esc(first(P(b.flagBy).name)) : '') + '. This clears the flag.');
    h += opt('delete', 'Delete off database', 'Removes it for everyone. This can’t be undone.');
  } else if (b.flag) h += opt('unflag', 'Remove deletion flag', 'Keeps it in the database.');
  else h += opt('flag', 'Flag for deletion', 'Robert reviews it and decides.');
  h += '</div><button class="btn flame block" data-act="cldo" type="button" style="margin-top:1.1rem">Save</button><button class="btn ghost block" data-act="close" type="button" style="margin-top:.5rem">Cancel</button>';
  return h;
}
ACT.clpick = function(a){ var mv = $('clMove'); if (mv) CL.move = mv.checked; CL.pick = a.getAttribute('data-k'); openSheet(classifyHtml(), 'sheet'); };
ACT.lfgo = function(a, e){ if (e) e.preventDefault(); LF.f = a.getAttribute('data-f'); go('leads'); };
function afterClassify(b, gone){
  closeSheet('sheet');
  if ($('bizSheet').classList.contains('on')) { if (gone) closeSheet('bizSheet'); else openSheet(bizHtml(b), 'bizSheet'); }
  if (view === 'finder' && typeof refreshFinder === 'function') refreshFinder(); else rerender();
}
ACT.cldo = async function(a){
  var b = B(CL.id), mv = $('clMove'); if (mv) CL.move = mv.checked;
  if (CL.pick === 'delete') {
    confirmBox('Delete ' + b.name + '?', 'It’s removed from the database for everyone, with its notes and bookings. This can’t be undone.', 'Delete', async function(){
      var r = await sb.from('businesses').delete().eq('id', b.id);
      if (r.error) { toast(niceErr(r.error), true); return; }
      var i = D.biz.indexOf(b); if (i >= 0) D.biz.splice(i, 1); delete D.idx[b.id];
      toast(b.name + ' deleted'); afterClassify(b, true);
    });
    return;
  }
  var patch, msg, feed = null;
  if (CL.pick === 'contacted') { patch = { pipeline: CL.move ? 'followup' : 'contacted', last_contact_at: new Date().toISOString() }; msg = CL.move ? 'Contacted. It’s in your follow-ups.' : 'Marked contacted'; feed = 'contacted'; }
  else if (CL.pick === 'ignore') { patch = { pipeline: 'skipped' }; msg = 'Ignored. It won’t show in your lists.'; feed = 'ignored'; }
  else if (CL.pick === 'flag') { patch = { delete_flag: true }; msg = 'Flagged. Robert will review it.'; feed = 'flagged for deletion'; }
  else { patch = { delete_flag: false }; msg = CL.pick === 'keep' ? 'Kept. Flag cleared.' : 'Flag removed'; }
  a.disabled = true;
  var ok = await saveBiz(b, patch, msg);
  a.disabled = false;
  if (!ok) return;
  if (feed) pushFeed({ who: ME.id, kind: CL.pick === 'contacted' ? 'call' : 'note', text: feed, biz: b.id });
  afterClassify(b, CL.pick === 'ignore');
};

/* ============================== outbox: review, approve, send ============================== */
var SENDER_SHEET = 'https://docs.google.com/spreadsheets/d/1TemCFdC9F0c-2gTtPxPcAt8CS3jIPkZqJrWoDrxjQcA/copy';
function myInbox(){ return D.INBOX[ME.id] || null; }
function hasOutbox(){ return ROLE !== 'guest' && ROLE !== 'viewer' && (isOwner() || !!myInbox()); }
function outCount(){ return D.OUT.filter(function(o){ return o.status === 'review' && (isOwner() || o.sender === ME.id); }).length; }
function limitOf(ib){ if (!ib || !ib.warm) return 20; return Math.min(40, 20 + 5 * Math.floor(Math.max(0, Date.now() - ib.warm) / (7 * 864e5))); }
function sentToday(pid){ var d = new Date(); d.setHours(0, 0, 0, 0); return D.OUT.filter(function(o){ return o.sender === pid && o.step === 1 && o.sentAt && o.sentAt >= d.getTime(); }).length; }
function stepLabel(s){ return s === 1 ? 'First email' : 'Follow-up ' + (s - 1); }
function canAuto(){ return realOwner() || can('autosend'); }

var OB = { f: 'review', who: 'all' };
var OBG = { review: ['review'], scheduled: ['approved', 'sending'], sent: ['sent'], stopped: ['cancelled', 'failed', 'skipped'] };
function obPool(){ var own = isOwner(); return D.OUT.filter(function(o){ return own ? (OB.who === 'all' || o.sender === OB.who) : o.sender === ME.id; }); }
function obList(){ var l = obPool().filter(function(o){ return OBG[OB.f].indexOf(o.status) >= 0; });
  return l.sort(function(a, b){ return OB.f === 'sent' ? (b.sentAt || 0) - (a.sentAt || 0) : (b.step - a.step) || (a.at - b.at); }); }
VIEWS.outbox = function(){
  var list = obList(), pool = obPool();
  var h = '<div class="pane-h rv"><div><div class="eyebrow">Email waiting to go out</div><h1 class="display">Outbox</h1><p>' +
    (OB.f === 'review' ? 'Nothing here sends until it’s approved.' : OB.f === 'scheduled' ? 'Approved emails go out one at a time, weekdays 8:30–5 Central.' : '') + '</p></div>' +
    (OB.f === 'review' && list.length ? '<button class="btn sm flame" data-act="obapprall" type="button">Approve all ' + list.length + '</button>' : '') + '</div>';
  h += modeCard();
  if (isOwner()) {
    var who = [['all', 'Everyone']].concat(D.TEAM.filter(function(p){ return D.INBOX[p.id]; }).map(function(p){ return [p.id, p.id === ME.id ? 'Mine' : first(p.name)]; }));
    if (who.length > 2) h += '<div class="chips rv" style="--i:1">' + who.map(function(c){ return '<button class="chip' + (OB.who === c[0] ? ' on' : '') + '" data-act="obwho" data-w="' + c[0] + '" type="button">' + esc(c[1]) + '</button>'; }).join('') + '</div>';
  }
  h += '<div class="chips rv" style="--i:2">' + [['review', 'To review'], ['scheduled', 'Approved'], ['sent', 'Sent'], ['stopped', 'Cancelled']].map(function(c){
    var n = pool.filter(function(o){ return OBG[c[0]].indexOf(o.status) >= 0; }).length;
    return '<button class="chip' + (OB.f === c[0] ? ' on' : '') + '" data-act="obf" data-f="' + c[0] + '" type="button">' + c[1] + (n ? ' · ' + n : '') + '</button>'; }).join('') + '</div>';
  h += '<div class="card rv" style="--i:3">' + (list.length ? list.slice(0, 200).map(obRow).join('') :
    '<div class="empty">' + ({ review: 'Nothing to review. New emails show up here each weekday morning.', scheduled: 'Nothing approved and waiting.', sent: 'Nothing sent in the last two weeks.', stopped: 'Nothing cancelled.' })[OB.f] + '</div>') + '</div>';
  return h;
};
function modeCard(){
  var ib = myInbox();
  if (!ib) return isOwner() ? '' : '<div class="lockmsg rv" style="margin-bottom:12px">' + ic('lock') + '<span>Connect your LLW Gmail in Settings to send email.</span></div>';
  var st = ib.status === 'connected' ? 'Sends weekdays 8:30–5 Central · ' + sentToday(ME.id) + ' of ' + limitOf(ib) + ' first emails today' : ib.status === 'pending' ? 'Not connected yet. Finish in Settings › Your sending inbox.' : 'Paused. Connect again in Settings.';
  return '<div class="card rv" style="--i:1;margin-bottom:12px"><div class="perm"><div class="t"><b>' + (ib.auto ? 'Automatic sending is on' : 'Review before sending') + '</b><small>' + esc(ib.email) + ' · ' + esc(st) + '</small></div>' +
    (canAuto() ? '<label class="switch"><input type="checkbox" data-act="obauto"' + (ib.auto ? ' checked' : '') + ' aria-label="Automatic sending"><span></span></label>' : '<span class="tag dash">Review mode</span>') + '</div></div>';
}
function obRow(o){
  var b = B(o.biz), parts = String(o.body).split('\n\n'), preview = esc(parts[1] || parts[0] || '');
  var tag = { review: '<span class="tag fl">To review</span>', approved: '<span class="tag wh">Approved</span>', sending: '<span class="tag wh">Sending</span>', sent: '<span class="tag">Sent ' + esc(ago(o.sentAt)) + '</span>',
    cancelled: '<span class="tag dash">Cancelled</span>', skipped: '<span class="tag dash">Skipped' + (o.error ? ': ' + esc(o.error) : '') + '</span>', failed: '<span class="tag dash">Failed' + (o.error ? ': ' + esc(o.error) : '') + '</span>' }[o.status] || '';
  var btns = o.status === 'review' ? '<button class="btn sm flame" data-act="obok" data-id="' + o.id + '" type="button">Approve</button><button class="btn sm ghost" data-act="obedit" data-id="' + o.id + '" type="button">Edit</button><button class="btn sm ghost" data-act="obno" data-id="' + o.id + '" type="button">Cancel</button>'
    : o.status === 'approved' ? '<button class="btn sm ghost" data-act="obback" data-id="' + o.id + '" type="button">Back to review</button><button class="btn sm ghost" data-act="obno" data-id="' + o.id + '" type="button">Cancel</button>' : '';
  return '<div class="obrow"><div class="obtop"><b' + (b.id ? ' data-act="biz" data-id="' + b.id + '" style="cursor:pointer"' : '') + '>' + esc(b.name || o.to) + '</b><span class="faint small">' + esc(stepLabel(o.step)) + ' · ' + esc(o.to) +
    (isOwner() && o.sender !== ME.id ? ' · from ' + esc(first(P(o.sender).name)) : '') + '</span></div>' +
    '<div class="obsub">' + esc(o.subject) + (o.edited ? ' <span class="faint small">(edited)</span>' : '') + '</div><div class="obbody">' + preview + '</div>' +
    '<div class="row" style="gap:.4rem;margin-top:.7rem;align-items:center;flex-wrap:wrap">' + tag + '<span class="grow"></span>' + btns + '</div></div>';
}
async function obUpdate(ids, patch, msg){
  var r = await sb.from('outbox').update(patch).in('id', ids).select();
  if (r.error) { toast(niceErr(r.error), true); return false; }
  (r.data || []).forEach(function(row){ var o = byId(D.OUT, row.id); if (o) mapOut(row, o); });
  if (msg) toast(msg); buildNav(); rerender(); return true;
}
ACT.obf = function(a){ OB.f = a.getAttribute('data-f'); rerender(); };
ACT.obwho = function(a){ OB.who = a.getAttribute('data-w'); rerender(); };
ACT.goout = function(a, e){ if (e) e.preventDefault(); OB.f = 'review'; go('outbox'); };
ACT.obok = function(a){ a.disabled = true; obUpdate([a.getAttribute('data-id')], { status: 'approved' }, 'Approved. It goes out during sending hours.'); };
ACT.obno = function(a){ a.disabled = true; obUpdate([a.getAttribute('data-id')], { status: 'cancelled' }, 'Cancelled. That business won’t get this email.'); };
ACT.obback = function(a){ obUpdate([a.getAttribute('data-id')], { status: 'review' }, 'Back in review'); };
ACT.obapprall = function(){
  var ids = obList().filter(function(o){ return o.status === 'review'; }).map(function(o){ return o.id; });
  if (!ids.length) return;
  confirmBox('Approve ' + ids.length + ' email' + (ids.length === 1 ? '' : 's') + '?', 'They go out one at a time during sending hours (weekdays 8:30–5 Central), within the daily limit.', 'Approve all', function(){ obUpdate(ids, { status: 'approved' }, ids.length + ' approved'); });
};
ACT.obedit = function(a){
  var o = byId(D.OUT, a.getAttribute('data-id'));
  openSheet('<h2>Edit email</h2><p class="muted small" style="margin:.25rem 0 1rem">To ' + esc(o.to) + ' · ' + esc(stepLabel(o.step)) + '</p>' +
    '<label class="field"><span>Subject</span><input class="txt" id="obS" value="' + esc(o.subject) + '" maxlength="200"></label>' +
    '<label class="field"><span>Email</span><textarea class="txt" id="obB" rows="14">' + esc(o.body) + '</textarea></label>' +
    '<p class="faint small">Keep the mailing address and opt-out line at the bottom. The law requires them.</p>' +
    '<button class="btn flame block" data-act="obsave" data-id="' + o.id + '" data-ok="1" type="button" style="margin-top:1rem">Save and approve</button>' +
    '<button class="btn ghost block" data-act="obsave" data-id="' + o.id + '" type="button" style="margin-top:.5rem">Save</button>' +
    '<button class="btn ghost block" data-act="close" type="button" style="margin-top:.5rem">Cancel</button>', 'sheet');
};
ACT.obsave = async function(a){
  var ok = !!a.getAttribute('data-ok'), patch = { subject: $('obS').value.trim(), body: $('obB').value };
  if (ok) patch.status = 'approved';
  a.disabled = true;
  if (await obUpdate([a.getAttribute('data-id')], patch, ok ? 'Saved and approved' : 'Saved')) closeSheet('sheet'); else a.disabled = false;
};
ACT.obauto = function(a){
  var on = a.checked; a.checked = !on;
  var save = async function(){
    var r = await sb.from('inboxes').update({ auto: on }).eq('profile_id', ME.id).select().single();
    if (r.error) return toast(niceErr(r.error), true);
    mapInbox(r.data, D.INBOX[ME.id]); toast(on ? 'Automatic sending is on' : 'Emails wait for review again'); rerender();
  };
  if (on) confirmBox('Turn on automatic sending?', 'New emails will go out on their own, within your daily limit, without review. Emails already waiting still need approval.', 'Turn on', save);
  else save();
};

/* ---------- connect a person's LLW Gmail ---------- */
var IBF = null;
function inboxCard(){
  if (ROLE === 'guest' || ROLE === 'viewer') return '';
  var ib = myInbox(), h = '<div class="card rv" style="--i:3"><div class="card-h"><div class="eyebrow">Your sending inbox</div></div>';
  if (realOwner()) h += '<div class="perm"><div class="t"><b>' + esc(ib ? ib.email : 'localliftwebsm@gmail.com') + '</b><small>The Gmail engine sends your emails from here' + (ib ? ' · ' + sentToday(ME.id) + ' of ' + limitOf(ib) + ' first emails today' : '') + '</small></div><span class="tag wh">Connected</span></div>';
  else if (ib && ib.status === 'connected') h += '<div class="perm"><div class="t"><b>' + esc(ib.email) + '</b><small>Connected · ' + sentToday(ME.id) + ' of ' + limitOf(ib) + ' first emails today</small></div><button class="btn sm ghost" data-act="inboxoff" type="button">Disconnect</button></div>';
  else h += '<div class="perm"><div class="t"><b>' + (ib ? esc(ib.email) + ' · not connected yet' : 'Not set up') + '</b><small>Send your outreach from your own LLW Gmail</small></div><button class="btn sm flame" data-act="inboxset" type="button">Connect</button></div>';
  return h + '</div>';
}
function inboxTag(p){
  var ib = D.INBOX[p.id];
  if (!realOwner()) return ib && ib.status === 'connected' ? '<span class="tag wh">Inbox on</span>' : '';
  return '<button class="tag' + (ib && ib.status === 'connected' ? ' wh' : ' dash') + '" data-act="inboxfor" data-p="' + p.id + '" type="button" style="cursor:pointer">' +
    (ib ? (ib.status === 'connected' ? 'Inbox: ' + esc(ib.email) : 'Inbox: not connected') : 'Set up inbox') + '</button>';
}
function connectHtml(code){
  var p = P(IBF), ib = D.INBOX[IBF], mine = IBF === ME.id, nm = mine ? 'your' : esc(first(p.name)) + '’s';
  var h = '<h2>Connect ' + nm + ' LLW Gmail</h2>';
  if (!code) return h + '<p class="muted small" style="margin:.3rem 0 1rem">Use the free Gmail you made for ' + (mine ? 'you' : esc(first(p.name))) + ' (like llw.name@gmail.com). Emails go out from it, and replies come back to it.</p>' +
    '<label class="field"><span>LLW Gmail address</span><input class="txt" id="ibEmail" type="email" autocomplete="off" placeholder="llw.name@gmail.com" value="' + esc(ib ? ib.email : '') + '"></label>' +
    '<button class="btn flame block" data-act="ibcode" type="button" style="margin-top:.4rem">Get a connect code</button><button class="btn ghost block" data-act="close" type="button" style="margin-top:.5rem">Cancel</button>';
  return h + '<div class="paircode">' + esc(code) + '</div><p class="muted small" style="text-align:center">Works once, for 24 hours.</p>' +
    '<ol class="steps"><li>On a computer, sign in to <b>' + esc(ib ? ib.email : '') + '</b>.</li><li>Open the <a href="' + SENDER_SHEET + '" target="_blank" rel="noopener">LLW Sender sheet</a> and click <b>Make a copy</b>.</li>' +
    '<li>In the copy, click <b>LLW › Connect my inbox</b>, allow what Google asks, and paste this code.</li></ol>' +
    '<button class="btn ghost block" data-act="copycode" data-code="' + esc(code) + '" type="button">Copy code</button><button class="btn flame block" data-act="close" type="button" style="margin-top:.5rem">Done</button>';
}
ACT.inboxset = function(){ IBF = ME.id; openSheet(connectHtml(), 'sheet'); };
ACT.inboxfor = function(a){ IBF = a.getAttribute('data-p'); if (IBF === ME.id) return toast('Your inbox is the Gmail engine. It’s already connected.'); openSheet(connectHtml(), 'sheet'); };
ACT.ibcode = async function(a){
  var e = ($('ibEmail').value || '').trim(); a.disabled = true;
  try {
    var r = await fn('mail', { action: 'connect', email: e, for: IBF });
    D.INBOX[IBF] = D.INBOX[IBF] || { pid: IBF, status: 'pending', auto: false, warm: null };
    D.INBOX[IBF].email = r.email; if (D.INBOX[IBF].status !== 'connected') D.INBOX[IBF].status = 'pending';
    openSheet(connectHtml(r.code), 'sheet');
  } catch (err) { toast(err.message, true); a.disabled = false; }
};
ACT.copycode = function(a){ try { navigator.clipboard.writeText(a.getAttribute('data-code')).then(function(){ toast('Code copied'); }); } catch (e) { toast('Select the code and copy it', true); } };
ACT.inboxoff = function(){
  confirmBox('Disconnect your inbox?', 'Approved emails go back to review, and nothing sends from it until you connect again.', 'Disconnect', async function(){
    try { await fn('mail', { action: 'disconnect' }); if (D.INBOX[ME.id]) D.INBOX[ME.id].status = 'paused'; toast('Disconnected'); rerender(); } catch (e) { toast(e.message, true); }
  });
};

/* ---------- preloaded texts ---------- */
function smsNum(p){ var d = String(p || '').replace(/\D/g, ''); if (d.length === 10) d = '1' + d; return '+' + d; }
function fillText(t, b){
  var nb = D.BOOK.filter(function(k){ return k.biz === b.id && k.at > Date.now(); }).sort(function(x, y){ return x.at - y.at; })[0];
  var v = { 'my name': first(ME.name), 'business': b.name, 'first name': b.owner ? first(b.owner.name) : '',
    'day': nb ? new Date(nb.at).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }) : null, 'time': nb ? hm(nb.at) : null };
  var miss = false;
  var out = String(t).replace(/\{(my name|business|first name|day|time)\}/gi, function(m, k){ var x = v[k.toLowerCase()]; if (x == null) { miss = true; return m; } return x; });
  return { text: out.replace(/Hi ,/g, 'Hi,').replace(/\s{2,}/g, ' '), miss: miss };
}
function textsHtml(b){
  var h = '<h2>Text ' + esc(b.name) + '</h2><p class="muted small" style="margin:.25rem 0 1rem">' + esc(b.phone) + ' · Opens Messages with the text filled in. You press send.</p><div class="clopts">';
  h += D.TPL.length ? D.TPL.map(function(t){
    var f = fillText(t.body, b);
    if (f.miss) return '<div class="clopt" style="opacity:.55;cursor:default"><span class="t"><b>' + esc(t.title) + '</b><small>Book a time with them first. This one needs a day and time.</small></span></div>';
    return '<a class="clopt" data-act="texted" data-id="' + b.id + '" data-t="' + esc(t.title) + '" href="sms:' + smsNum(b.phone) + '?&body=' + encodeURIComponent(f.text) + '"><span class="t"><b>' + esc(t.title) + '</b><small>' + esc(f.text) + '</small></span></a>';
  }).join('') : '<div class="empty-sm">No texts set up yet.' + (realOwner() ? ' Add them in Settings.' : '') + '</div>';
  return h + '</div><p class="faint small" style="margin-top:.8rem">Many business numbers are landlines, and texts to those won’t arrive.</p><button class="btn ghost block" data-act="close" type="button" style="margin-top:.8rem">Close</button>';
}
ACT.texts = function(a){ openSheet(textsHtml(B(a.getAttribute('data-id'))), 'sheet'); };
ACT.texted = function(a){   // the link opens Messages; log the text and offer to mark the lead
  var b = B(a.getAttribute('data-id'));
  pushFeed({ who: ME.id, kind: 'text', text: 'texted', biz: b.id, meta: { template: a.getAttribute('data-t') } });
  setTimeout(function(){ closeSheet('sheet'); if (canClassify(b)) { CL = { id: b.id, pick: 'contacted', move: true }; openSheet(classifyHtml(), 'sheet'); } }, 800);
};
function textsCard(){
  if (!realOwner()) return '';
  return '<div class="card rv" style="--i:5"><div class="card-h"><div class="eyebrow">Text messages</div><button class="btn sm ghost" data-act="tpladd" type="button">+ Add</button></div>' +
    (D.TPL.length ? D.TPL.map(function(t){ return '<div class="perm"><div class="t"><b>' + esc(t.title) + '</b><small>' + esc(t.body) + '</small></div><button class="btn sm ghost" data-act="tpledit" data-id="' + t.id + '" type="button">Edit</button></div>'; }).join('') : '<div class="empty-sm">No texts yet.</div>') +
    '<p class="faint small" style="margin-top:.7rem">Fill-ins: {my name}, {business}, {first name}, {day}, {time}. Your team can use these but not change them.</p></div>';
}
function tplHtml(t){
  return '<h2>' + (t ? 'Edit text' : 'New text') + '</h2><label class="field"><span>Name</span><input class="txt" id="tplT" maxlength="60" value="' + esc(t ? t.title : '') + '"></label>' +
    '<label class="field"><span>Message</span><textarea class="txt" id="tplB" rows="5" maxlength="600">' + esc(t ? t.body : '') + '</textarea></label>' +
    '<button class="btn flame block" data-act="tplsave" data-id="' + (t ? t.id : '') + '" type="button" style="margin-top:.4rem">Save</button>' +
    (t ? '<button class="btn ghost block" data-act="tpldel" data-id="' + t.id + '" type="button" style="margin-top:.5rem">Delete</button>' : '') +
    '<button class="btn ghost block" data-act="close" type="button" style="margin-top:.5rem">Cancel</button>';
}
ACT.tpladd = function(){ openSheet(tplHtml(null), 'sheet'); };
ACT.tpledit = function(a){ openSheet(tplHtml(byId(D.TPL, a.getAttribute('data-id'))), 'sheet'); };
ACT.tplsave = async function(a){
  var id = a.getAttribute('data-id'), row = { title: $('tplT').value.trim(), body: $('tplB').value.trim(), updated_at: new Date().toISOString() };
  if (!row.title || !row.body) return toast('Add a name and a message', true);
  a.disabled = true;
  var r = id ? await sb.from('text_templates').update(row).eq('id', id).select().single() : await sb.from('text_templates').insert(Object.assign({ sort: D.TPL.length + 1 }, row)).select().single();
  if (r.error) { a.disabled = false; return toast(niceErr(r.error), true); }
  D.TPL = D.TPL.filter(function(x){ return x.id !== r.data.id; }).concat([r.data]).sort(function(x, y){ return x.sort - y.sort; });
  closeSheet('sheet'); toast('Saved'); rerender();
};
ACT.tpldel = function(a){
  var id = a.getAttribute('data-id');
  confirmBox('Delete this text?', 'Your team won’t see it anymore.', 'Delete', async function(){
    var r = await sb.from('text_templates').delete().eq('id', id);
    if (r.error) return toast(niceErr(r.error), true);
    D.TPL = D.TPL.filter(function(x){ return x.id !== id; }); closeSheet('sheet'); rerender();
  });
};

ACT.lfgo = function(a, e){ if (e) e.preventDefault(); var f = a.getAttribute('data-f'); if (f === 'followup') LV.tab = 'followup'; else { LV.tab = 'working'; LV.f = f; } go('leads'); };
ACT.goout = function(a, e){ if (e) e.preventDefault(); IV.tab = 'send'; go('inbox'); };

/* ============================== Liftopedia: learn how LLW helps ==============================
   Civilopedia-style: categories, entries with a big picture, "think of it like", quick facts and links,
   plus short picture courses with a tiny quiz. Kid-simple words. It explains WHY, never HOW we do the work. */
var A_ = { o: '#FF6600', e: '#FF8A3D', w: '#FFFFFF', d: '#2A2420', t: 'rgba(255,102,0,.18)', g: 'rgba(255,255,255,.16)' };
var ART = {
  book: '<path d="M60 26c-12-8-28-9-42-4v52c14-5 30-4 42 4 12-8 28-9 42-4V22c-14-5-30-4-42 4z" fill="#2A2420" stroke="#fff" stroke-width="2.4" stroke-linejoin="round"/><path d="M60 26v52" stroke="#fff" stroke-width="2.4"/><path class="pg" d="M60 26c10-6 22-7 34-4v48c-12-3-24-2-34 4z" fill="#FF6600"/><path d="M26 36h22M26 44h22M26 52h16" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".7"/><g class="spk" fill="#FF8A3D"><path d="M98 10l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/><path d="M14 12l1.5 3.5L19 17l-3.5 1.5L14 22l-1.5-3.5L9 17l3.5-1.5z"/></g>',
  shop: '<path d="M16 82h88" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".5"/><rect x="22" y="34" width="76" height="48" rx="4" fill="#2A2420" stroke="#fff" stroke-width="2.4"/><path d="M18 34h84l-7-16H25z" fill="#FF6600"/><path d="M40 18l-3 16M60 18v16M80 18l3 16" stroke="#fff" stroke-width="3" opacity=".85"/><rect x="51" y="54" width="18" height="28" rx="2" fill="#FF8A3D"/><circle cx="65" cy="69" r="1.6" fill="#0B0A09"/><rect x="28" y="44" width="16" height="14" rx="2" fill="rgba(255,255,255,.16)" stroke="#fff" stroke-width="1.8"/><rect x="76" y="44" width="16" height="14" rx="2" fill="rgba(255,255,255,.16)" stroke="#fff" stroke-width="1.8"/><rect x="51" y="41" width="18" height="8" rx="2" fill="#fff"/><path d="M54 45h12" stroke="#FF6600" stroke-width="2" stroke-linecap="round"/>',
  site: '<rect x="14" y="12" width="92" height="66" rx="8" fill="#2A2420" stroke="#fff" stroke-width="2.4"/><path d="M14 26h92" stroke="#fff" stroke-width="2.4"/><circle cx="22" cy="19" r="2" fill="#FF6600"/><circle cx="29" cy="19" r="2" fill="#fff"/><rect class="pulse" x="22" y="33" width="76" height="18" rx="4" fill="#FF6600"/><path d="M28 40h30M28 45h20" stroke="#0B0A09" stroke-width="2.4" stroke-linecap="round"/><rect x="22" y="56" width="22" height="15" rx="3" fill="rgba(255,255,255,.18)"/><rect x="49" y="56" width="22" height="15" rx="3" fill="rgba(255,255,255,.18)"/><rect x="76" y="56" width="22" height="15" rx="3" fill="rgba(255,255,255,.18)"/>',
  spiff: '<rect x="14" y="14" width="64" height="50" rx="6" fill="#2A2420" stroke="#fff" stroke-width="2" opacity=".45"/><path d="M14 25h64" stroke="#fff" stroke-width="2" opacity=".45"/><path d="M22 34h30M22 41h40M22 48h24" stroke="#fff" stroke-width="2" opacity=".35" stroke-linecap="round"/><rect x="44" y="28" width="64" height="52" rx="7" fill="#2A2420" stroke="#fff" stroke-width="2.4"/><path d="M44 40h64" stroke="#fff" stroke-width="2.4"/><rect x="51" y="46" width="50" height="14" rx="3" fill="#FF6600"/><rect x="51" y="64" width="23" height="10" rx="2" fill="rgba(255,255,255,.2)"/><rect x="78" y="64" width="23" height="10" rx="2" fill="rgba(255,255,255,.2)"/><g class="spk" fill="#FF8A3D"><path d="M106 18l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/><path d="M38 70l1.5 3.5 3.5 1.5-3.5 1.5L38 80l-1.5-3.5L33 75l3.5-1.5z"/></g>',
  peek: '<rect x="20" y="20" width="80" height="56" rx="8" fill="#2A2420" stroke="#fff" stroke-width="2.4"/><path d="M20 32h80" stroke="#fff" stroke-width="2.4"/><rect x="28" y="40" width="64" height="14" rx="3" fill="#FF6600"/><path d="M28 62h40M28 68h26" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".6"/><g class="float"><circle cx="86" cy="62" r="13" fill="#0B0A09" stroke="#FF8A3D" stroke-width="3"/><path d="M95 71l10 10" stroke="#FF8A3D" stroke-width="4" stroke-linecap="round"/><path d="M80 62q6-6 12 0q-6 6-12 0z" fill="#fff"/><circle cx="86" cy="62" r="2" fill="#0B0A09"/></g>',
  address: '<rect x="57" y="34" width="6" height="50" rx="2" fill="#fff"/><path d="M20 20h66l12 10-12 10H20z" fill="#FF6600"/><text x="54" y="34" font-size="12" font-weight="700" fill="#0B0A09" text-anchor="middle" font-family="Sora,sans-serif">www.</text><path d="M78 56h22l-6 6 6 6H78z" fill="#fff"/><path d="M44 84h32" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".5"/>',
  host: '<path class="float" d="M30 52a14 14 0 0 1 4-27 20 20 0 0 1 38-4 16 16 0 0 1 18 31z" fill="rgba(255,255,255,.14)" stroke="#fff" stroke-width="2.2"/><path d="M44 60l16-14 16 14v22H44z" fill="#2A2420" stroke="#fff" stroke-width="2.4" stroke-linejoin="round"/><rect class="glow" x="54" y="64" width="12" height="10" rx="1.5" fill="#FF8A3D"/><path d="M92 54l-8 14h7l-4 12 11-16h-7l4-10z" fill="#FF6600"/>',
  addons: '<rect x="12" y="20" width="62" height="52" rx="7" fill="#2A2420" stroke="#fff" stroke-width="2.4"/><path d="M12 31h62" stroke="#fff" stroke-width="2.4"/><path d="M20 40h30M20 47h40M20 54h22" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".55"/><g class="pop1"><rect x="80" y="12" width="26" height="22" rx="5" fill="#FF6600"/><circle cx="87" cy="20" r="3" fill="#0B0A09"/><path d="M82 32l7-6 5 4 4-3 8 5" stroke="#0B0A09" stroke-width="2" fill="none"/></g><g class="pop2"><rect x="80" y="38" width="26" height="20" rx="5" fill="#fff"/><path d="M85 45h16M85 51h10" stroke="#0B0A09" stroke-width="2.2" stroke-linecap="round"/></g><g class="pop3"><rect x="80" y="62" width="26" height="22" rx="5" fill="#FF8A3D"/><path d="M80 69h26" stroke="#0B0A09" stroke-width="2"/><path d="M88 76l3 3 6-6" stroke="#0B0A09" stroke-width="2.2" fill="none" stroke-linecap="round"/></g>',
  camera: '<rect x="18" y="30" width="84" height="50" rx="9" fill="#2A2420" stroke="#fff" stroke-width="2.4"/><path d="M40 30l6-10h28l6 10" fill="#2A2420" stroke="#fff" stroke-width="2.4" stroke-linejoin="round"/><circle cx="60" cy="55" r="17" fill="#0B0A09" stroke="#fff" stroke-width="2.4"/><circle cx="60" cy="55" r="9" fill="#FF6600"/><circle cx="56" cy="51" r="3" fill="#fff" opacity=".8"/><rect x="86" y="37" width="9" height="6" rx="2" fill="#FF8A3D"/><g class="flash" stroke="#FF8A3D" stroke-width="2.6" stroke-linecap="round"><path d="M104 18l6-6M108 28h8M96 12V4"/></g>',
  video: '<rect x="36" y="8" width="48" height="76" rx="9" fill="#2A2420" stroke="#fff" stroke-width="2.4"/><rect x="41" y="17" width="38" height="56" rx="4" fill="#FF6600"/><path class="pulse" d="M54 36v20l17-10z" fill="#fff"/><g fill="#fff" opacity=".85"><rect x="6" y="28" width="22" height="36" rx="3" fill="none" stroke="#fff" stroke-width="2"/><path d="M10 34h4M10 42h4M10 50h4M10 58h4"/></g><g class="spk" fill="#FF8A3D"><path d="M100 22l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/></g>',
  social: '<rect x="38" y="10" width="44" height="74" rx="9" fill="#2A2420" stroke="#fff" stroke-width="2.4"/><rect x="43" y="19" width="34" height="34" rx="4" fill="rgba(255,255,255,.16)"/><circle cx="54" cy="30" r="5" fill="#FF8A3D"/><path d="M43 50l10-8 8 6 6-4 10 6" stroke="#fff" stroke-width="2" fill="none"/><path d="M45 60h20M45 66h28" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".6"/><g class="hearts" fill="#FF6600"><path class="h1" d="M94 40c-4-6-12-2-8 4l8 8 8-8c4-6-4-10-8-4z"/><path class="h2" d="M24 30c-3-4-9-1-6 3l6 6 6-6c3-4-3-7-6-3z"/><path class="h3" d="M100 18c-2.5-3.5-7.5-1-5 2.5l5 5 5-5c2.5-3.5-2.5-6-5-2.5z"/></g>',
  google: '<path d="M10 30l30-10 40 10 30-10v52l-30 10-40-10-30 10z" fill="#2A2420" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/><path d="M40 20v52M80 30v52" stroke="#fff" stroke-width="1.6" opacity=".4"/><path d="M14 50q24-10 44 4t48-6" stroke="#FF8A3D" stroke-width="2" fill="none" opacity=".6" stroke-dasharray="3 4"/><g class="bounce"><path d="M60 64s-16-16-16-27a16 16 0 0 1 32 0c0 11-16 27-16 27z" fill="#FF6600"/><circle cx="60" cy="37" r="6.5" fill="#fff"/></g>',
  stars: '<path d="M22 16h76a8 8 0 0 1 8 8v20a8 8 0 0 1-8 8H58l-10 10V52H22a8 8 0 0 1-8-8V24a8 8 0 0 1 8-8z" fill="#2A2420" stroke="#fff" stroke-width="2.2"/><path d="M28 30h48M28 38h32" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".6"/><g fill="#FF6600"><path d="M18 70l3 6 6.5 1-4.8 4.5 1.2 6.5-5.9-3-5.9 3 1.2-6.5L8.5 77l6.5-1z"/><path d="M41 70l3 6 6.5 1-4.8 4.5 1.2 6.5-5.9-3-5.9 3 1.2-6.5L31.5 77l6.5-1z"/><path d="M64 70l3 6 6.5 1-4.8 4.5 1.2 6.5-5.9-3-5.9 3 1.2-6.5L54.5 77l6.5-1z"/><path d="M87 70l3 6 6.5 1-4.8 4.5 1.2 6.5-5.9-3-5.9 3 1.2-6.5L77.5 77l6.5-1z"/></g><path class="pulse" d="M110 70l3 6 6.5 1-4.8 4.5 1.2 6.5-5.9-3-5.9 3 1.2-6.5-4.8-4.5 6.5-1z" fill="#fff"/>',
  robot: '<path d="M60 10v10" stroke="#fff" stroke-width="2.4"/><circle class="glow" cx="60" cy="9" r="4" fill="#FF6600"/><rect x="36" y="20" width="48" height="34" rx="10" fill="#2A2420" stroke="#fff" stroke-width="2.4"/><circle class="blink" cx="50" cy="36" r="5" fill="#FF8A3D"/><circle class="blink" cx="70" cy="36" r="5" fill="#FF8A3D"/><path d="M52 46q8 5 16 0" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round"/><rect x="42" y="58" width="36" height="26" rx="7" fill="#2A2420" stroke="#fff" stroke-width="2.4"/><path d="M78 66l14-6" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><g class="float"><rect x="90" y="48" width="22" height="16" rx="3" fill="#FF6600"/><path d="M90 50l11 8 11-8" stroke="#0B0A09" stroke-width="2" fill="none"/></g>',
  brand: '<path d="M38 20l12-8h20l12 8 14 14-10 10-6-6v44H40V38l-6 6-10-10z" fill="#2A2420" stroke="#fff" stroke-width="2.4" stroke-linejoin="round"/><circle cx="60" cy="46" r="11" fill="#FF6600"/><path d="M55 46h10M60 41v10" stroke="#0B0A09" stroke-width="2.6" stroke-linecap="round"/><g class="float"><circle cx="100" cy="66" r="7" fill="#FF6600"/><circle cx="104" cy="80" r="6" fill="#fff"/><circle cx="16" cy="74" r="7" fill="#FF8A3D"/></g>',
  search: '<rect x="30" y="8" width="44" height="74" rx="9" fill="#2A2420" stroke="#fff" stroke-width="2.4"/><path d="M38 22h28" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".6"/><g class="float"><circle cx="76" cy="50" r="18" fill="rgba(11,10,9,.85)" stroke="#FF6600" stroke-width="4"/><path d="M89 63l14 14" stroke="#FF6600" stroke-width="6" stroke-linecap="round"/><path d="M76 59s-7-7-7-12a7 7 0 0 1 14 0c0 5-7 12-7 12z" fill="#fff"/></g>',
  sad: '<path d="M16 82h88" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".4"/><rect x="26" y="34" width="68" height="48" rx="4" fill="#2A2420" stroke="#fff" stroke-width="2.2" opacity=".7"/><path d="M22 34h76l-6-14H28z" fill="#5A524B"/><rect x="50" y="54" width="20" height="28" rx="2" fill="#3B342F"/><path d="M38 46l8 8M46 46l-8 8M74 46l8 8M82 46l-8 8" stroke="#fff" stroke-width="2" opacity=".5"/><g class="bounce"><circle cx="96" cy="20" r="13" fill="#FF6600"/><text x="96" y="26" font-size="17" font-weight="800" fill="#0B0A09" text-anchor="middle" font-family="Sora,sans-serif">?</text></g>',
  grow: '<path d="M38 64h44l-6 20H44z" fill="#FF6600"/><path d="M60 64V36" stroke="#fff" stroke-width="3" stroke-linecap="round"/><path class="leafL" d="M60 48c-10 0-16-6-17-14 9 0 16 5 17 14z" fill="#FF8A3D"/><path class="leafR" d="M60 40c8-1 14-7 14-15-8 1-14 6-14 15z" fill="#FF8A3D"/><g class="rise"><path d="M92 50V14" stroke="#fff" stroke-width="3" stroke-linecap="round"/><path d="M84 22l8-8 8 8" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>',
  clock: '<circle cx="54" cy="48" r="32" fill="#2A2420" stroke="#fff" stroke-width="2.4"/><path d="M54 48V28M54 48l14 8" stroke="#FF6600" stroke-width="3.4" stroke-linecap="round"/><circle cx="54" cy="48" r="3" fill="#fff"/><path class="glow" d="M100 18a12 12 0 1 0 8 20 10 10 0 1 1-8-20z" fill="#FF8A3D"/><g class="spk" fill="#fff"><circle cx="92" cy="50" r="1.6"/><circle cx="108" cy="56" r="1.2"/></g>',
  heart: '<path class="beat" d="M60 80S22 58 22 34a18 18 0 0 1 38-6 18 18 0 0 1 38 6c0 24-38 46-38 46z" fill="#FF6600"/><path d="M40 34a8 8 0 0 1 8-8" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"/><g class="spk" fill="#FF8A3D"><path d="M104 12l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/><path d="M14 58l1.5 3.5L19 63l-3.5 1.5L14 68l-1.5-3.5L9 63l3.5-1.5z"/></g>',
  phone: '<rect x="40" y="10" width="40" height="72" rx="9" fill="#2A2420" stroke="#fff" stroke-width="2.4"/><path d="M53 44l5 5 10-10" stroke="#FF6600" stroke-width="3" fill="none"/><circle cx="60" cy="72" r="3" fill="#fff"/><g class="ring" stroke="#FF8A3D" stroke-width="2.6" fill="none" stroke-linecap="round"><path d="M88 30a14 14 0 0 1 0 20"/><path d="M95 24a24 24 0 0 1 0 32"/><path d="M32 30a14 14 0 0 0 0 20"/><path d="M25 24a24 24 0 0 0 0 32"/></g>',
  calendar: '<rect x="20" y="18" width="80" height="64" rx="8" fill="#2A2420" stroke="#fff" stroke-width="2.4"/><path d="M20 34h80" stroke="#fff" stroke-width="2.4"/><path d="M40 12v12M80 12v12" stroke="#fff" stroke-width="3" stroke-linecap="round"/><g fill="rgba(255,255,255,.2)"><rect x="30" y="42" width="12" height="10" rx="2"/><rect x="54" y="42" width="12" height="10" rx="2"/><rect x="30" y="60" width="12" height="10" rx="2"/><rect x="54" y="60" width="12" height="10" rx="2"/></g><g class="pop1"><rect x="76" y="56" width="16" height="16" rx="3" fill="#FF6600"/><path d="M79 64l3 3 7-7" stroke="#0B0A09" stroke-width="2.4" fill="none" stroke-linecap="round"/></g>',
  trophy: '<path d="M42 14h36v20a18 18 0 0 1-36 0z" fill="#FF6600"/><path d="M42 20H30a10 10 0 0 0 12 14M78 20h12a10 10 0 0 1-12 14" stroke="#FF6600" stroke-width="4" fill="none"/><path d="M60 52v14" stroke="#fff" stroke-width="5"/><rect x="44" y="66" width="32" height="10" rx="3" fill="#fff"/><path d="M60 22l2.6 5.2 5.7.8-4.1 4 1 5.6-5.2-2.7-5.2 2.7 1-5.6-4.1-4 5.7-.8z" fill="#0B0A09"/><g class="spk" fill="#FF8A3D"><path d="M100 14l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/><path d="M18 50l1.5 3.5L23 55l-3.5 1.5L18 60l-1.5-3.5L13 55l3.5-1.5z"/></g>',
  people: '<circle cx="36" cy="36" r="11" fill="#fff"/><path d="M16 78a20 20 0 0 1 40 0z" fill="#fff"/><circle cx="84" cy="36" r="11" fill="#FF8A3D"/><path d="M64 78a20 20 0 0 1 40 0z" fill="#FF8A3D"/><circle class="bounce" cx="60" cy="30" r="13" fill="#FF6600"/><path d="M36 80a24 24 0 0 1 48 0z" fill="#FF6600"/>',
  mega: '<path d="M24 40h14l38-20v52L38 52H24z" fill="#FF6600" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/><path d="M30 52l6 22h10l-4-22" fill="#2A2420" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/><g class="ring" stroke="#FF8A3D" stroke-width="2.6" fill="none" stroke-linecap="round"><path d="M86 36a14 14 0 0 1 0 20"/><path d="M94 28a26 26 0 0 1 0 36"/></g>',
  money: '<rect x="16" y="28" width="72" height="42" rx="7" fill="#2A2420" stroke="#fff" stroke-width="2.4"/><circle cx="52" cy="49" r="11" fill="#FF6600"/><text x="52" y="54" font-size="14" font-weight="800" fill="#0B0A09" text-anchor="middle" font-family="Sora,sans-serif">$</text><g class="rise"><circle cx="98" cy="62" r="10" fill="#FF8A3D"/><circle cx="104" cy="40" r="8" fill="#fff"/><circle cx="96" cy="22" r="6" fill="#FF6600"/></g>',
  chat: '<path d="M14 18h60a8 8 0 0 1 8 8v20a8 8 0 0 1-8 8H40l-12 10V54H14a8 8 0 0 1-8-8V26a8 8 0 0 1 8-8z" fill="#FF6600"/><path d="M20 32h40M20 40h26" stroke="#0B0A09" stroke-width="2.6" stroke-linecap="round"/><path d="M106 40H58a8 8 0 0 0-8 8v16a8 8 0 0 0 8 8h22l10 8v-8h16a8 8 0 0 0 8-8V48a8 8 0 0 0-8-8z" fill="#2A2420" stroke="#fff" stroke-width="2.2"/><path d="M62 54h34M62 62h22" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".7"/>',
  food: '<path d="M18 50h84a42 30 0 0 1-84 0z" fill="#FF6600"/><path d="M14 50h92" stroke="#fff" stroke-width="3" stroke-linecap="round"/><g class="steam" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round" opacity=".7"><path d="M44 40q-6-8 0-16t0-16"/><path d="M60 40q-6-8 0-16t0-16"/><path d="M76 40q-6-8 0-16t0-16"/></g>',
  salon: '<circle cx="38" cy="66" r="12" fill="none" stroke="#fff" stroke-width="3"/><circle cx="82" cy="66" r="12" fill="none" stroke="#fff" stroke-width="3"/><path d="M46 57l38-46M74 57L36 11" stroke="#FF6600" stroke-width="5" stroke-linecap="round"/><circle cx="60" cy="36" r="3.4" fill="#fff"/><g class="spk" fill="#FF8A3D"><path d="M100 28l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/></g>',
  tools: '<path d="M30 80l38-38" stroke="#fff" stroke-width="7" stroke-linecap="round"/><path d="M62 30l16-16 16 16-10 4-10 10z" fill="#FF6600"/><path d="M70 36l18 18" stroke="#2A2420" stroke-width="2"/><path d="M86 66l14 14M82 70l8-8" stroke="#FF8A3D" stroke-width="5" stroke-linecap="round"/>',
  car: '<path d="M14 62v-10l12-18h52l14 18h8a6 6 0 0 1 6 6v4z" fill="#FF6600"/><path d="M32 38h20v14H24zM58 38h18l10 14H58z" fill="#2A2420"/><circle cx="34" cy="64" r="9" fill="#0B0A09" stroke="#fff" stroke-width="3"/><circle cx="86" cy="64" r="9" fill="#0B0A09" stroke="#fff" stroke-width="3"/><path class="dash" d="M4 76h112" stroke="#fff" stroke-width="2.4" stroke-dasharray="10 8" opacity=".5"/>',
  gym: '<rect x="22" y="30" width="10" height="34" rx="3" fill="#FF6600"/><rect x="88" y="30" width="10" height="34" rx="3" fill="#FF6600"/><rect x="12" y="38" width="10" height="18" rx="3" fill="#fff"/><rect x="98" y="38" width="10" height="18" rx="3" fill="#fff"/><rect x="32" y="44" width="56" height="6" rx="3" fill="#fff"/><g class="spk" fill="#FF8A3D"><path d="M60 14l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/></g>',
  bag: '<path d="M26 34h68l-6 48H32z" fill="#FF6600"/><path d="M44 40V28a16 16 0 0 1 32 0v12" stroke="#fff" stroke-width="3.4" fill="none" stroke-linecap="round"/><path class="beat" d="M60 70s-11-7-11-14a6 6 0 0 1 11-3 6 6 0 0 1 11 3c0 7-11 14-11 14z" fill="#fff"/>',
  shield: '<path d="M60 10l38 14v22c0 20-16 34-38 40-22-6-38-20-38-40V24z" fill="#2A2420" stroke="#fff" stroke-width="2.4" stroke-linejoin="round"/><path class="pop1" d="M44 48l11 11 22-22" stroke="#FF6600" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  oops: '<path d="M60 12l46 72H14z" fill="#FF6600" stroke-linejoin="round"/><path d="M60 38v22" stroke="#0B0A09" stroke-width="6" stroke-linecap="round"/><circle cx="60" cy="71" r="4" fill="#0B0A09"/>'
};
function art(k, cls){ return '<svg class="lpa ' + (cls || '') + '" viewBox="0 0 120 90" aria-hidden="true">' + (ART[k] || ART.book) + '</svg>'; }

/* ---------- what we teach ---------- */
var LPS = [
  { id: 'website', name: 'Website', art: 'site', one: 'A website is a business’s home on the internet.', like: 'Think of it like a shop you can visit from your couch.',
    need: [['search', 'People look on their phones before they go anywhere.'], ['clock', 'A website stays open all day and all night, even while the owner sleeps.'], ['heart', 'It shows people the business is real and ready to help.']],
    why: 'To help new people find the business, like it, and reach out.',
    fix: ['People can’t find the business online', 'People think the business closed', 'The owner answers the same questions all day'],
    oops: ['An old website can make a shop look closed', 'A slow or broken website makes people leave fast', 'It needs care, like a garden'],
    helps: 'Getting found', best: 'Every local business', links: ['domain', 'hosting', 'photos', 'google'] },
  { id: 'preview', name: 'Free Preview', art: 'peek', one: 'A free peek at what a business’s new website could look like.', like: 'Think of it like trying on shoes before you buy them.',
    need: [['heart', 'Owners like to see something real before they decide.'], ['clock', 'Busy owners don’t have time to imagine it.'], ['grow', 'Seeing it makes the idea feel easy and exciting.']],
    why: 'To let owners see their new website first, so saying yes feels safe.',
    fix: ['“I can’t picture it”', '“I’m not sure it’s worth it”', 'Owners who were burned before'],
    oops: ['Some owners think a free thing is a trick', 'A preview is not the finished website yet', 'It needs the owner’s real info and photos to finish'],
    helps: 'Saying yes', best: 'Businesses with no website or an old one', links: ['website', 'refresh'] },
  { id: 'refresh', name: 'Website Spiff Up', art: 'spiff', one: 'A spiff up makes an old website look new and work better.', like: 'Think of it like a fresh coat of paint and a new sign.',
    need: [['sad', 'Old websites look like dusty old signs.'], ['phone', 'Old websites look tiny and hard to use on phones.'], ['heart', 'First looks matter a lot.']],
    why: 'To make a tired website look fresh so people trust it again.',
    fix: ['Looks old', 'Hard to use on a phone', 'Missing hours, prices or photos'],
    oops: ['Owners may love their old site and feel nervous about change', 'Changing everything at once can confuse regulars', 'It shines most with good new photos'],
    helps: 'Looking trustworthy', best: 'Businesses with an old website', links: ['website', 'photos', 'brand'] },
  { id: 'domain', name: 'Web Address', art: 'address', one: 'A web address is the name people type to visit a website.', like: 'Think of it like a house address. No address, no visitors.',
    need: [['search', 'People need a name they can type or tap.'], ['heart', 'A short, easy name is easy to remember.'], ['shield', 'Owning the name keeps someone else from taking it.']],
    why: 'To give the website a name people can find and remember.',
    fix: ['Long, messy links nobody remembers', 'Looking less official', 'Someone else grabbing the name'],
    oops: ['If it is not renewed, the website disappears', 'The name you want might be taken', 'Hard to move if nobody knows the login'],
    helps: 'Being found', best: 'Every website', links: ['website', 'hosting'] },
  { id: 'hosting', name: 'Hosting and Care', art: 'host', one: 'Hosting keeps a website turned on. Care keeps it healthy.', like: 'Think of it like keeping the lights on and the floors clean.',
    need: [['host', 'A website needs a place to live online.'], ['shield', 'Things online need checkups and fixes.'], ['clock', 'Busy owners don’t have time for computer chores.']],
    why: 'So the website is always on, safe, and up to date.',
    fix: ['Website going down', 'Old hours or prices staying up', 'Worrying about breaking something'],
    oops: ['If it stops, the website goes dark', 'Updates take a little time each month', 'Cheap hosting can be slow'],
    helps: 'Staying open online', best: 'Every website', links: ['website', 'domain', 'addons'] },
  { id: 'addons', name: 'Website Add-ons', art: 'addons', one: 'Extra parts for a website, like a photo wall, a question form, or a booking button.', like: 'Think of it like adding a mailbox and a door bell to a house.',
    need: [['camera', 'People want to see the work in pictures.'], ['chat', 'People like asking questions with a simple form.'], ['calendar', 'Booking online is easier than calling.']],
    why: 'To let customers do more on the website by themselves.',
    fix: ['Missed calls for simple bookings', 'No place to show off work', 'Messages getting lost'],
    oops: ['Too many extras can make a website messy', 'Forms need someone to answer them fast', 'Booking only works if the calendar is kept up to date'],
    helps: 'Making it easy to buy', best: 'Salons, contractors, coaches', links: ['website', 'robots'] },
  { id: 'photos', name: 'Photography', art: 'camera', one: 'Beautiful pictures of the business, the food, the work and the people.', like: 'Think of it like a window people can peek through from far away.',
    need: [['heart', 'People decide with their eyes first.'], ['shield', 'Real photos build more trust than fake ones.'], ['social', 'Good pictures make posts and websites shine.']],
    why: 'To show the real business at its very best.',
    fix: ['Dark, blurry phone pictures', 'Fake stock photos', 'Nothing good to post'],
    oops: ['Photos get old when the menu or shop changes', 'Bad light or a messy room can spoil a photo', 'Owners need to pick a good time for the shoot'],
    helps: 'Looking great', best: 'Restaurants, salons, shops, auto', links: ['video', 'social', 'website'] },
  { id: 'video', name: 'Promo Videos', art: 'video', one: 'Short little movies that make people want to visit.', like: 'Think of it like a movie trailer for the business.',
    need: [['social', 'Videos catch eyes while people scroll.'], ['heart', 'Moving pictures show how a place feels.'], ['people', 'Fun videos get shared with friends.']],
    why: 'To grab attention fast and show what makes the place special.',
    fix: ['People scroll right past still pictures', 'The vibe is hard to explain in words', 'Nothing fun to share'],
    oops: ['A video has to grab people in the first second', 'Music and timing have to feel right', 'Old videos stop working over time'],
    helps: 'Getting noticed', best: 'Restaurants, salons, gyms', links: ['photos', 'social'] },
  { id: 'social', name: 'Social Media Care', art: 'social', one: 'Posting pictures and videos for a business on Instagram, so neighbors see it.', like: 'Think of it like the town square where everybody hangs out.',
    need: [['people', 'Lots of people check Instagram every day.'], ['mega', 'Posting often keeps a business remembered.'], ['clock', 'Owners are too busy to post.']],
    why: 'To keep the business in front of people again and again.',
    fix: ['Empty or quiet pages', 'Forgetting to post', 'Posts that look messy'],
    oops: ['Results grow slowly, like a plant', 'Posting has to happen often', 'It needs fresh photos and videos'],
    helps: 'Being remembered', best: 'Food, beauty, fitness, shops', links: ['photos', 'video', 'brand'] },
  { id: 'google', name: 'Google Business Profile', art: 'google', one: 'The business’s sign on the Google map.', like: 'Think of it like a big sign on the road that says “we’re right here.”',
    need: [['search', 'People search “near me” on the map.'], ['phone', 'Hours, phone and directions are one tap away.'], ['stars', 'Stars and photos show up right there.']],
    why: 'To help people nearby find the business and call or visit.',
    fix: ['Wrong hours or phone number', 'Not showing up on the map', 'No photos on the listing'],
    oops: ['Anyone can suggest changes to it', 'It needs updates when hours change', 'Bad reviews show up there too'],
    helps: 'Getting found nearby', best: 'Every local business', links: ['reviews', 'photos', 'website'] },
  { id: 'reviews', name: 'Reviews and Stars', art: 'stars', one: 'Notes from happy customers that tell others the business is great.', like: 'Think of it like gold stars on a chart at school.',
    need: [['people', 'People trust other customers more than ads.'], ['grow', 'More good stars help a business show up higher.'], ['clock', 'Happy customers forget to leave reviews.']],
    why: 'To collect gold stars from happy customers.',
    fix: ['Too few reviews', 'Only old reviews', 'One bad review standing out'],
    oops: ['Reviews must be real. Nobody can buy them.', 'Bad reviews need a kind, calm reply', 'Asking too often can bug people'],
    helps: 'Being trusted', best: 'Every local business', links: ['google', 'robots'] },
  { id: 'robots', name: 'Helper Robots', art: 'robot', one: 'Little computer helpers that send texts and reminders all by themselves.', like: 'Think of it like a helper who never sleeps and never forgets.',
    need: [['phone', 'Owners miss calls when their hands are busy.'], ['calendar', 'People forget appointments.'], ['stars', 'Asking for reviews is easy to forget.']],
    why: 'To do the small jobs automatically, so nothing slips through the cracks.',
    fix: ['Missed calls turning into missed money', 'No-shows', 'Forgetting to ask for reviews'],
    oops: ['Too many texts can bug people', 'Helpers need the right info to work', 'Some people still want a real person'],
    helps: 'Never missing a customer', best: 'Contractors, salons, auto shops', links: ['reviews', 'addons'] },
  { id: 'brand', name: 'Branding', art: 'brand', one: 'How a business looks and feels: its logo, colors and style.', like: 'Think of it like a team jersey. You know who it is right away.',
    need: [['heart', 'Matching colors and logo help people remember.'], ['shield', 'A good look makes a business feel trustworthy.'], ['mega', 'It makes the sign, website and posts all match.']],
    why: 'So people know it’s that business the second they see it.',
    fix: ['A logo that looks different everywhere', 'Looking like everyone else', 'Being easy to forget'],
    oops: ['Changing a look too fast can confuse regulars', 'It has to be used the same way every time', 'A logo alone isn’t a whole brand'],
    helps: 'Being remembered', best: 'New businesses and makeovers', links: ['website', 'social', 'refresh'] }
];
var LPW = [
  ['website', 'Website', 'site', 'A business’s home on the internet.', 'Joe’s Tacos has a website that shows the menu.'],
  ['domain', 'Web address', 'address', 'The name you type to visit a website.', 'joestacos.com'],
  ['hosting', 'Hosting', 'host', 'The place a website lives so it stays turned on.', 'Hosting keeps Joe’s website awake.'],
  ['google', 'Google profile', 'google', 'A business’s sign on the Google map.', 'It shows Joe’s hours and phone number.'],
  ['reviews', 'Review', 'stars', 'A note and stars from a customer.', '“Best tacos ever!” ★★★★★'],
  ['social', 'Social media', 'social', 'Apps like Instagram where people share pictures and videos.', 'Joe posts his new taco on Instagram.'],
  ['social', 'Post', 'chat', 'One picture or video shared online.', 'Joe made a post about Taco Tuesday.'],
  ['video', 'Reel', 'video', 'A short video people swipe through.', 'A 10 second reel of tacos sizzling.'],
  ['preview', 'Preview', 'peek', 'A first look at something before it’s finished.', 'We show Joe a preview of his new website.'],
  ['robots', 'Automation', 'robot', 'A computer helper that does a job by itself.', 'It texts Joe’s customers a reminder.'],
  ['brand', 'Brand', 'brand', 'How a business looks and feels.', 'Joe’s orange logo and taco cartoon.'],
  ['website', 'Lead', 'people', 'A business that might want our help.', 'A new bakery with no website is a lead.'],
  ['website', 'Client', 'heart', 'A business that works with us.', 'Joe’s Tacos is our client now!']
];
var LPT = [
  { id: 'food', name: 'Restaurants and food trucks', art: 'food', worry: ['People pick where to eat with their eyes', 'Menus and hours change', 'Lots of places to choose from'], best: ['photos', 'video', 'google', 'social'] },
  { id: 'salon', name: 'Salons and nail spas', art: 'salon', worry: ['People want to see the work first', 'Phone calls interrupt clients', 'No-shows cost money'], best: ['social', 'photos', 'addons', 'robots'] },
  { id: 'home', name: 'Contractors and home services', art: 'tools', worry: ['People are scared to let a stranger in', 'Calls get missed on the job', 'Past work is hard to show'], best: ['website', 'reviews', 'robots', 'addons'] },
  { id: 'auto', name: 'Auto shops and dealers', art: 'car', worry: ['People worry about getting ripped off', 'People search when the car breaks', 'Trust matters most'], best: ['google', 'reviews', 'photos', 'website'] },
  { id: 'fit', name: 'Gyms, trainers and coaches', art: 'gym', worry: ['People need to feel excited to start', 'Classes need booking', 'Staying top of mind'], best: ['video', 'social', 'addons', 'brand'] },
  { id: 'shop', name: 'Shops and boutiques', art: 'bag', worry: ['People want to see what’s new', 'Big stores online are everywhere', 'Being remembered'], best: ['social', 'photos', 'brand', 'google'] }
];
var LPC = [
  { id: 'c1', name: 'Why being online matters', art: 'search', mins: 3,
    cards: [['search', 'When people want tacos, a haircut, or a plumber, they grab their phone.'], ['google', 'They look at the map, the pictures and the stars.'], ['sad', 'If a business isn’t there, people think it might be closed.'], ['site', 'A good website and listing say: we are open and ready!'], ['grow', 'That’s our job. We help local businesses get found and get chosen.']],
    quiz: [['Where do most people look first for a business?', ['On their phone', 'In a phone book', 'On a billboard'], 0], ['What do people think when they can’t find a business online?', ['It might be closed', 'It must be the best', 'It’s free'], 0], ['What does Local Lift Web help with?', ['Getting found and chosen', 'Fixing cars', 'Baking bread'], 0]] },
  { id: 'c2', name: 'Websites 101', art: 'site', mins: 4,
    cards: [['site', 'A website is a business’s home on the internet.'], ['address', 'The web address is how people find that home.'], ['host', 'Hosting keeps the lights on so the website never sleeps.'], ['addons', 'Add-ons are extras like a photo wall or a booking button.'], ['spiff', 'Old websites can get a spiff up to look fresh again.'], ['peek', 'A free preview lets owners see it before they decide.']],
    quiz: [['A web address is like a…', ['House address', 'Phone charger', 'Grocery list'], 0], ['What happens if hosting stops?', ['The website goes dark', 'The website gets faster', 'Nothing'], 0], ['Which add-on lets people pick a time?', ['A booking button', 'A logo', 'A review'], 0]] },
  { id: 'c3', name: 'Pictures and videos', art: 'camera', mins: 3,
    cards: [['heart', 'People decide with their eyes first.'], ['camera', 'Real photos of the real place build trust.'], ['sad', 'Dark, blurry pictures can scare people away.'], ['video', 'Short videos catch people while they scroll.'], ['grow', 'Fresh pictures keep a business looking alive.']],
    quiz: [['Which builds more trust?', ['Real photos of the place', 'Fake stock photos', 'No photos'], 0], ['Why do short videos work?', ['They catch eyes while scrolling', 'They are long', 'They have no pictures'], 0], ['What happens when photos get old?', ['The business can look out of date', 'They get better', 'Nothing'], 0]] },
  { id: 'c4', name: 'Being seen and trusted', art: 'stars', mins: 4,
    cards: [['social', 'Instagram is like a town square where neighbors hang out.'], ['mega', 'Posting often keeps a business remembered.'], ['google', 'The Google profile is the business’s sign on the map.'], ['stars', 'Reviews are gold stars from happy customers.'], ['chat', 'Even bad reviews deserve a kind, calm reply.'], ['shield', 'Reviews must be real. Nobody can buy them.']],
    quiz: [['A Google profile is like…', ['A sign on the map', 'A secret diary', 'A grocery cart'], 0], ['Can a business buy reviews?', ['No, they must be real', 'Yes, anytime', 'Only on Tuesdays'], 0], ['Why post often?', ['So people remember you', 'To use up the phone', 'Because it’s required'], 0]] },
  { id: 'c5', name: 'Helper robots', art: 'robot', mins: 3,
    cards: [['phone', 'Owners miss calls when their hands are busy working.'], ['robot', 'Helper robots can answer, text back and take a message.'], ['calendar', 'They can remind people about appointments.'], ['stars', 'They can ask happy customers for a review.'], ['oops', 'Too many texts can bug people, so helpers stay polite.']],
    quiz: [['What can a helper robot do?', ['Send a reminder text', 'Cook dinner', 'Paint the shop'], 0], ['Why do owners miss calls?', ['Their hands are busy working', 'They hate phones', 'Phones are broken'], 0], ['What happens with too many texts?', ['People get bugged', 'People love it more', 'Nothing'], 0]] },
  { id: 'c6', name: 'Talking with owners', art: 'chat', mins: 4,
    cards: [['heart', 'Owners love their business. Be kind about it.'], ['clock', 'Owners are very busy. Keep it short and simple.'], ['people', '“Word of mouth is enough.” Reviews are word of mouth online.'], ['social', '“I have Facebook.” Not everyone is on Facebook.'], ['money', '“It costs too much.” One new customer can help pay for it.'], ['chat', 'Listen first. Ask about their business before you talk about ours.']],
    quiz: [['What should you do first?', ['Listen and ask questions', 'Talk about prices', 'Hang up fast'], 0], ['“Word of mouth is enough.” What helps?', ['Reviews are word of mouth online', 'Ignore them', 'Argue loudly'], 0], ['How should you talk about their business?', ['Kindly. They love it.', 'Say it looks bad', 'Don’t mention it'], 0]] }
];

/* ---------- state + progress ---------- */
var LP = { page: 'home', id: null, stack: [], cid: null, step: 0, got: 0, pick: null, q: '' };
function lpProg(){ try { return JSON.parse(localStorage.getItem('llw_learn_' + (ME && ME.id || 'me')) || '{}'); } catch (e) { return {}; } }
function lpSave(p){ try { localStorage.setItem('llw_learn_' + (ME && ME.id || 'me'), JSON.stringify(p)); } catch (e) { } }
function lpSvc(id){ return LPS.filter(function(s){ return s.id === id; })[0]; }
function lpTo(page, id){ LP.stack.push([LP.page, LP.id]); LP.page = page; LP.id = id || null; rerender(); window.scrollTo(0, 0); }
ACT.lpto = function(a){ lpTo(a.getAttribute('data-p'), a.getAttribute('data-id')); };
ACT.lpback = function(){ var b = LP.stack.pop() || ['home', null]; LP.page = b[0]; LP.id = b[1]; if (LP.page !== 'play') LP.cid = LP.page === 'course' ? LP.cid : null; rerender(); window.scrollTo(0, 0); };
function lpBack(label){ return '<button class="backlink" type="button" data-act="lpback">' + ic('back', 2.2) + esc(label || 'Back') + '</button>'; }
function lpRow(page, id, k, title, sub){ return '<button type="button" class="lprow" data-act="lpto" data-p="' + page + '" data-id="' + id + '"><span class="lpi">' + art(k) + '</span><span class="t"><b>' + esc(title) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span>' + ic('chev', 2) + '</button>'; }

/* ---------- views ---------- */
VIEWS.learn = function(){
  if (LP.page === 'svc') return lpEntry(lpSvc(LP.id));
  if (LP.page === 'type') return lpType(LPT.filter(function(t){ return t.id === LP.id; })[0]);
  if (LP.page === 'list') return lpList(LP.id);
  if (LP.page === 'play') return lpPlay();
  return lpHome();
};
function lpHome(){
  var pr = lpProg(), done = LPC.filter(function(c){ return pr[c.id] && pr[c.id].done; }).length;
  var h = '<div class="lphero">' + art('book', 'big') + '<div><div class="eyebrow">Local Lift Web</div><h1 class="display uh1" style="margin:2px 0 4px">Liftopedia</h1><p>Everything we do, explained with pictures.</p></div></div>';
  h += '<form class="usearch" id="lpSearch" role="search">' + ic('search', 2) + '<input class="txt" id="lpq" type="search" placeholder="Look something up" value="' + esc(LP.q) + '" aria-label="Search Liftopedia" autocomplete="off"></form><div id="lpres"></div>';
  h += '<div class="lpgrid">' + [['list', 'services', 'site', 'Services', LPS.length + ' things we do'], ['list', 'courses', 'trophy', 'Courses', done + ' of ' + LPC.length + ' done'], ['list', 'words', 'chat', 'Words to know', LPW.length + ' words'], ['list', 'types', 'people', 'Who we help', LPT.length + ' kinds of businesses']].map(function(c, i){
    return '<button type="button" class="lptile" style="--i:' + i + '" data-act="lpto" data-p="' + c[0] + '" data-id="' + c[1] + '">' + art(c[2]) + '<b>' + c[3] + '</b><small>' + c[4] + '</small></button>'; }).join('') + '</div>';
  h += '<div class="ucard lpstory">' + art('shop') + '<div><b>Who we are</b><small>Local Lift Web helps local businesses on the Northshore and in Florida get found, look great, and get more customers.</small></div></div>';
  var next = LPC.filter(function(c){ return !(pr[c.id] && pr[c.id].done); })[0];
  if (next) h += '<div class="lab" style="margin:16px 4px 8px">Up next</div>' + lpCourseCard(next, pr);
  return h;
}
AFTER.learn = function(){
  var q = $('lpq'); if (!q) return; var t;
  q.addEventListener('input', function(){ clearTimeout(t); var v = this.value; t = setTimeout(function(){ LP.q = v; lpSearch(); }, 150); });
  $('lpSearch').addEventListener('submit', function(e){ e.preventDefault(); q.blur(); });
  if (LP.q) lpSearch();
};
function lpSearch(){
  var box = $('lpres'); if (!box) return; var q = LP.q.trim().toLowerCase(); if (!q) { box.innerHTML = ''; return; }
  var hit = function(s){ return s.toLowerCase().indexOf(q) >= 0; }, out = [];
  LPS.forEach(function(s){ if (hit(s.name + ' ' + s.one + ' ' + s.like)) out.push(lpRow('svc', s.id, s.art, s.name, s.one)); });
  LPW.forEach(function(w){ if (hit(w[1] + ' ' + w[3])) out.push(lpRow('svc', w[0], w[2], w[1], w[3])); });
  LPT.forEach(function(t){ if (hit(t.name)) out.push(lpRow('type', t.id, t.art, t.name, '')); });
  box.innerHTML = '<div class="mlist" style="margin-bottom:14px">' + (out.slice(0, 8).join('') || '<div class="mrow sw"><span class="t"><small>Nothing found. Try “photos” or “reviews”.</small></span></div>') + '</div>';
}
function lpList(id){
  var pr = lpProg(), h = lpBack('Liftopedia');
  if (id === 'services') return h + '<h1 class="display uh1">Services</h1><p class="lplead">Everything Local Lift Web does. Tap one to learn why it matters.</p><div class="lpcards">' + LPS.map(function(s, i){
    return '<button type="button" class="lpcard" style="--i:' + Math.min(i, 8) + '" data-act="lpto" data-p="svc" data-id="' + s.id + '">' + art(s.art) + '<b>' + esc(s.name) + '</b><small>' + esc(s.one) + '</small></button>'; }).join('') + '</div>';
  if (id === 'courses') return h + '<h1 class="display uh1">Courses</h1><p class="lplead">Short picture lessons with a tiny quiz at the end.</p>' + LPC.map(function(c){ return lpCourseCard(c, pr); }).join('');
  if (id === 'words') return h + '<h1 class="display uh1">Words to know</h1><div class="lpwords">' + LPW.map(function(w, i){
    return '<button type="button" class="lpword" style="--i:' + Math.min(i, 8) + '" data-act="lpto" data-p="svc" data-id="' + w[0] + '">' + art(w[2]) + '<span><b>' + esc(w[1]) + '</b><small>' + esc(w[3]) + '</small><em>' + esc(w[4]) + '</em></span></button>'; }).join('') + '</div>';
  return h + '<h1 class="display uh1">Who we help</h1><p class="lplead">Different businesses have different worries.</p><div class="lpcards">' + LPT.map(function(t, i){
    return '<button type="button" class="lpcard" style="--i:' + i + '" data-act="lpto" data-p="type" data-id="' + t.id + '">' + art(t.art) + '<b>' + esc(t.name) + '</b></button>'; }).join('') + '</div>';
}
function lpCourseCard(c, pr){ var p = pr[c.id] || {}, pct = p.done ? 100 : Math.round((p.step || 0) / (c.cards.length + c.quiz.length) * 100);
  return '<button type="button" class="lpcourse" data-act="lpstart" data-id="' + c.id + '">' + art(c.art) + '<span class="t"><b>' + esc(c.name) + '</b><small>' + c.cards.length + ' pictures · ' + c.quiz.length + ' questions · ' + c.mins + ' min</small><span class="bar"><i style="width:' + pct + '%"></i></span></span>' +
    (p.done ? '<span class="lpdone">' + ic('check', 2.6) + '</span>' : '<span class="lpgo">' + (p.step ? 'Keep going' : 'Start') + '</span>') + '</button>'; }
function lpEntry(s){
  if (!s) { LP.page = 'home'; return lpHome(); }
  var h = lpBack('Back') + '<div class="lpent">' + art(s.art, 'big') + '</div><h1 class="display uh1" style="margin-bottom:6px">' + esc(s.name) + '</h1><p class="lpone">' + esc(s.one) + '</p>';
  h += '<div class="lplike">' + ic('bulb', 2) + '<span>' + esc(s.like) + '</span></div>';
  h += '<div class="lpfacts"><div><small>Helps with</small><b>' + esc(s.helps) + '</b></div><div><small>Great for</small><b>' + esc(s.best) + '</b></div></div>';
  h += '<div class="lab lpsec">Why people need it</div><div class="lpneed">' + s.need.map(function(n, i){ return '<div class="lpn" style="--i:' + i + '">' + art(n[0]) + '<p>' + esc(n[1]) + '</p></div>'; }).join('') + '</div>';
  h += '<div class="ucard lpwhy">' + art('grow') + '<div><small>What it’s for</small><b>' + esc(s.why) + '</b></div></div>';
  h += '<div class="lab lpsec">Problems it fixes</div><div class="lplist good">' + s.fix.map(function(f){ return '<div>' + ic('check', 2.6) + '<span>' + esc(f) + '</span></div>'; }).join('') + '</div>';
  h += '<div class="lab lpsec">Things that can go wrong</div><div class="lplist bad">' + s.oops.map(function(f){ return '<div><i>!</i><span>' + esc(f) + '</span></div>'; }).join('') + '</div>';
  h += '<div class="lab lpsec">Goes great with</div><div class="lplinks">' + s.links.map(function(id){ var x = lpSvc(id); return x ? '<button type="button" class="chip" data-act="lpto" data-p="svc" data-id="' + id + '">' + esc(x.name) + '</button>' : ''; }).join('') + '</div>';
  var c = LPC.filter(function(c){ return c.cards.some(function(k){ return k[0] === s.art; }); })[0];
  if (c) h += '<div class="lab lpsec">Learn more</div>' + lpCourseCard(c, lpProg());
  return h;
}
function lpType(t){
  if (!t) { LP.page = 'home'; return lpHome(); }
  return lpBack('Back') + '<div class="lpent">' + art(t.art, 'big') + '</div><h1 class="display uh1">' + esc(t.name) + '</h1>' +
    '<div class="lab lpsec">What they worry about</div><div class="lplist bad">' + t.worry.map(function(w){ return '<div><i>?</i><span>' + esc(w) + '</span></div>'; }).join('') + '</div>' +
    '<div class="lab lpsec">What helps them most</div><div class="lpcards">' + t.best.map(function(id, i){ var s = lpSvc(id);
      return '<button type="button" class="lpcard" style="--i:' + i + '" data-act="lpto" data-p="svc" data-id="' + id + '">' + art(s.art) + '<b>' + esc(s.name) + '</b><small>' + esc(s.helps) + '</small></button>'; }).join('') + '</div>';
}
/* course player: pictures first, then a tiny quiz */
ACT.lpstart = function(a){ var id = a.getAttribute('data-id'), p = lpProg()[id] || {}, again = LP.page === 'play'; LP.cid = id; LP.step = p.done || again ? 0 : (p.step || 0); LP.got = p.done || again ? 0 : (p.got || 0); LP.pick = null; if (again) { rerender(); window.scrollTo(0, 0); } else lpTo('play', id); };
function lpPlay(){
  var c = LPC.filter(function(x){ return x.id === LP.cid; })[0]; if (!c) { LP.page = 'home'; return lpHome(); }
  var n = c.cards.length, total = n + c.quiz.length, s = LP.step;
  var h = '<div class="lptop">' + '<button class="ibtn" type="button" data-act="lpback" aria-label="Close course">' + ic('x', 2.4) + '</button><div class="lpdots">' + Array.apply(null, Array(total)).map(function(_, i){ return '<i class="' + (i < s ? 'on' : i === s ? 'now' : '') + '"></i>'; }).join('') + '</div></div>';
  if (s >= total) {
    return h + '<div class="lpfin">' + art('trophy', 'big') + '<h1 class="display uh1">You did it!</h1><p>' + esc(c.name) + '</p><div class="lpscore"><b>' + LP.got + ' of ' + c.quiz.length + '</b><small>questions right</small></div>' + lpConfetti() +
      '<button class="btn flame block" type="button" data-act="lpback">Back to courses</button>' + (LP.got < c.quiz.length ? '<button class="btn ghost block" type="button" data-act="lpstart" data-id="' + c.id + '" style="margin-top:8px">Try again</button>' : '') + '</div>';
  }
  if (s < n) { var k = c.cards[s];
    return h + '<div class="lpslide" key="' + s + '">' + art(k[0], 'big') + '<p>' + esc(k[1]) + '</p></div>' +
      '<div class="lpnav">' + (s ? '<button class="btn ghost" type="button" data-act="lpstep" data-d="-1">Back</button>' : '<span></span>') + '<button class="btn flame" type="button" data-act="lpstep" data-d="1">' + (s === n - 1 ? 'Quiz time' : 'Next') + '</button></div>';
  }
  var q = c.quiz[s - n], order = lpOrder(q[1].length, s);
  return h + '<div class="lpquiz">' + art('chat', 'mid') + '<h2>' + esc(q[0]) + '</h2><div class="lpopts">' + order.map(function(i){
    var cls = LP.pick == null ? '' : i === q[2] ? ' right' : i === LP.pick ? ' wrong' : ' dim';
    return '<button type="button" class="lpopt' + cls + '" data-act="lppick" data-i="' + i + '"' + (LP.pick != null ? ' disabled' : '') + '>' + esc(q[1][i]) + '</button>'; }).join('') + '</div>' +
    (LP.pick != null ? '<div class="lpfeed ' + (LP.pick === q[2] ? 'yes' : 'no') + '">' + (LP.pick === q[2] ? 'Yes! Nice job.' : 'Good try! The answer is: ' + esc(q[1][q[2]])) + '</div><button class="btn flame block" type="button" data-act="lpstep" data-d="1">' + (s === total - 1 ? 'Finish' : 'Next question') + '</button>' : '') + '</div>';
}
function lpOrder(len, seed){ var a = []; for (var i = 0; i < len; i++) a.push(i); var r = (seed * 7 + 3) % len; return a.slice(r).concat(a.slice(0, r)); }
ACT.lpstep = function(a){ var c = LPC.filter(function(x){ return x.id === LP.cid; })[0], d = Number(a.getAttribute('data-d')), total = c.cards.length + c.quiz.length;
  LP.step = Math.max(0, Math.min(total, LP.step + d)); LP.pick = null;
  var pr = lpProg(); pr[c.id] = pr[c.id] || {}; if (LP.step >= total) { pr[c.id].done = true; pr[c.id].best = Math.max(pr[c.id].best || 0, LP.got); pr[c.id].step = 0; } else if (!pr[c.id].done) { pr[c.id].step = LP.step; pr[c.id].got = LP.got; }
  lpSave(pr); rerender(); };
ACT.lppick = function(a){ if (LP.pick != null) return; var c = LPC.filter(function(x){ return x.id === LP.cid; })[0], q = c.quiz[LP.step - c.cards.length], i = Number(a.getAttribute('data-i'));
  LP.pick = i; if (i === q[2]) LP.got++; rerender(); };
function lpConfetti(){ var h = '<div class="lpconf" aria-hidden="true">'; for (var i = 0; i < 18; i++) h += '<i style="--x:' + ((i * 37) % 100) + '%;--d:' + (i % 6) * 0.12 + 's;--c:' + (i % 3 ? '#FF6600' : i % 2 ? '#FFFFFF' : '#FF8A3D') + '"></i>'; return h + '</div>'; }

/* the Learn tab sits between Calendar and Me */
(function(){ var at = 0; NAV.forEach(function(n, i){ if (n.v === 'calendar') at = i + 1; }); NAV.splice(at, 0, { v: 'learn', label: 'Learn', ic: 'learn' }); })();
IC.learn = '<path d="M4 6.5C7 5 10 5 12 7c2-2 5-2 8-.5v12c-3-1.5-6-1.5-8 .5-2-2-5-2-8-.5z"/><path d="M12 7v12"/>';
IC.x = IC.x || '<path d="M6 6l12 12M18 6L6 18"/>';
IC.bulb = '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>';
