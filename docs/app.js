/* Live data layer: sign-in, loading, real-time updates and saving through Supabase.
   It fills the same D object the screens were designed around. */
var SB_URL = 'https://hyxqxmdmwcqbaojjwldd.supabase.co', SB_KEY = 'sb_publishable_ZXbSQEr2ijiAVJyW4D_cSg_LvSgvYDc';
var sb = supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
var KIND_IN = { photoshoot: 'Photoshoot', sales_call: 'Sales call', site_visit: 'Site visit' }, KIND_OUT = { 'Photoshoot': 'photoshoot', 'Sales call': 'sales_call', 'Site visit': 'site_visit' };
var CSTATE = { onboarding: 'Onboarding', building: 'Building', active: 'Active', paused: 'Paused', ended: 'Ended' };
var FOOTER = ['Local Lift Web · (985) 400 7595', '586 Jessica Way, Covington, LA 70435', '', 'P.S. I’m a local web designer reaching out to offer my services. If you don’t want to hear from me again just reply stop and you won’t hear from me again.'];
var LIGHT = 'ig_handle,ig_followers,ig_posts,ig_last_post,reply_tag,reply_at,moment,moment_at,moment_note,call_sheet_at,call_attempts,call_outcome,call_answered_by,call_vm_at,call_next_at,call_next_why,call_dnc,research_requested_at,call_status,call_sheet_by,called_at,called_by,call_note,id,name,category,town,address,zip,phone,lat,lon,website_status,website,quality,email,email_source,instagram,facebook,owner_name,owner_source,pipeline,outreach_step,last_contact_at,assignee,lead_type,lead_note,website_checked_at,delete_flag,delete_flagged_by,contacted_by';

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
  b.ig = r.instagram ? { handle: igHandle(r.instagram), url: /^https?:/.test(r.instagram) ? r.instagram : 'https://instagram.com/' + String(r.instagram).replace(/^@/, '') } : (r.ig_handle ? { handle: '@' + r.ig_handle, url: 'https://instagram.com/' + r.ig_handle } : null); b.igF = r.ig_followers; b.igPosts = r.ig_posts; b.igLast = ts(r.ig_last_post); b.fb = r.facebook || null;
  b.pipe = r.pipeline || 'new';
  b.status = r.pipeline === 'queued' ? 'queued' : r.pipeline === 'outreach' || r.pipeline === 'replied' ? 'outreach' : r.pipeline === 'client' ? 'client' : r.pipeline === 'followup' ? 'followup' : r.pipeline === 'contacted' ? 'contacted' : null;
  b.flag = !!r.delete_flag; b.flagBy = r.delete_flagged_by || null; b.touchedBy = r.contacted_by || null;
  b.replied = r.pipeline === 'replied' ? 'Replied' : null; b.step = r.outreach_step || 0; b.sentAt = ts(r.last_contact_at);
  b.assignee = r.assignee || null; b.lead = r.lead_type || 'local'; b.leadNote = r.lead_note || '';
  b.resReq = ts(r.research_requested_at); b.sheetAt = ts(r.call_sheet_at); b.replyTag = r.reply_tag || null; b.replyAt = ts(r.reply_at); b.moment = r.moment || null; b.momentAt = ts(r.moment_at); b.momentNote = r.moment_note || ''; b.attempts = r.call_attempts || 0; b.outcome = r.call_outcome || null; b.answeredBy = r.call_answered_by || null; b.vmAt = ts(r.call_vm_at); b.nextAt = ts(r.call_next_at); b.nextWhy = r.call_next_why || null; b.dnc = !!r.call_dnc; b.call = r.call_status || null; b.sheetBy = r.call_sheet_by || null; b.calledAt = ts(r.called_at); b.calledBy = r.called_by || null; b.callNote = r.call_note || '';
  return b;
}
function upsertBiz(r){ var b = D.idx[r.id]; if (b) mapBiz(r, b); else { b = mapBiz(r); D.biz.push(b); D.idx[b.id] = b; } return b; }
function mapPerson(p, rate, old){
  var x = old || {}; rate = rate || {};
  var pr = p.perms || {}, any = pr.work || pr.outreach || pr.book || pr.clock;
  x.id = p.id; x.phone = p.phone || ''; x.name = p.name || p.email; x.email = p.email; x.dbRole = p.role; x.status = p.status;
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
function mapClient(c){ return { id: c.id, biz: c.business_id, name: c.name || '', plan: c.plan || '', setup: +c.setup_fee || 0, monthly: +c.monthly || 0, by: c.closed_by, offer: c.offer || '', since: c.since ? new Date(c.since + 'T12:00:00').getTime() : Date.now(), state: CSTATE[c.status] || 'Building', st: c.status || 'building', svc: c.services || [], contact: c.contact || {}, steps: c.steps || {}, kick: c.kickoff_at ? ts(c.kickoff_at) : null, notes: c.notes || '', at: ts(c.created_at) }; }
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
    sb.from('outbox').select('*').gte('created_at', new Date(Date.now() - 14 * 864e5).toISOString()).order('created_at', { ascending: false }).limit(600), sb.from('text_templates').select('*').order('sort'), sb.from('biz_research').select('*').order('researched_at', { ascending: false }).limit(5000)]);
  r2.forEach(function(x){ if (x.error) console.warn(x.error.message); });
  D.INBOX = {}; (r2[0].data || []).forEach(function(x){ D.INBOX[x.profile_id] = mapInbox(x); });
  D.RES = {}; (r2[4].data || []).forEach(function(x){ D.RES[x.business_id] = x; });
  var seenOut = {}; D.OUT = (r2[1].data || []).concat(r2[2].data || []).filter(function(x){ if (seenOut[x.id]) return false; seenOut[x.id] = 1; return true; }).map(function(x){ return mapOut(x); });
  D.TPL = r2[3].data || [];
}
function mapInbox(x, o){ o = o || {}; o.pid = x.profile_id; o.email = x.email; o.status = x.status; o.auto = !!x.auto; o.warm = x.warm_start ? Date.parse(x.warm_start + 'T12:00:00') : null; o.seen = ts(x.last_seen); return o; }
function mapOut(r, o){ o = o || {}; o.id = r.id; o.biz = r.business_id; o.sender = r.sender; o.to = r.to_email; o.subject = r.subject; o.body = r.body; o.step = r.step; o.status = r.status;
  o.edited = !!r.edited; o.error = r.error || ''; o.at = ts(r.created_at); o.sentAt = ts(r.sent_at); o.variant = r.variant || ''; o.after = r.send_after ? (/^infinity$/i.test(r.send_after) ? Infinity : ts(r.send_after)) : null; o.auto = r.auto || null; o.autoWhy = r.auto_why || ''; return o; }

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
  ch.on('postgres_changes', { event: '*', schema: 'public', table: 'biz_research' }, function(p){ if (p.new && p.new.business_id) { D.RES[p.new.business_id] = p.new; soon(); } });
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
  var r = await sb.from('businesses').select('website_evidence,site_info').eq('id', b.id).single(); if (r.error) return;
  b.ev = (r.data.website_evidence || []).map(function(e){ return [e.k, e.t, e.d]; }); b.evAt = Date.now(); b.info = r.data.site_info || null;
  var box = $('evList'); if (box && F.sel === b.id && $('bizSheet').classList.contains('on')) box.innerHTML = evRows(b);
  var fd = $('lfound'); if (fd && F.sel === b.id) fd.innerHTML = foundHtml(b);
}
ACT.recheck = async function(a){
  var b = B(a.getAttribute('data-id')), box = $('evList'); a.disabled = true; a.innerHTML = '<span class="spin"></span>Checking';
  box.innerHTML = '<div><span class="q"><span class="spin" style="display:inline-block;width:14px;height:14px;border:2px solid currentColor;border-right-color:transparent;border-radius:50%"></span></span><span><b>Checking.</b> <span class="faint">Opening their listed sites and likely addresses. This can take up to a minute.</span></span></div>';
  try {
    var r = await fn('check-sites', { id: b.id });
    b.ws = r.website_status; b.site = r.website; b.q = r.quality && r.quality.score != null ? r.quality : null; b.checkedAt = Date.now(); b.evAt = Date.now();
    b.ev = (r.website_evidence || []).map(function(e){ return [e.k, e.t, e.d]; }); b.info = r.site_info || b.info || null;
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
  sun: '<svg class="ill-sun" viewBox="0 0 320 88" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><linearGradient id="uSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2B2A2C"/><stop offset="1" stop-color="#151413"/></linearGradient></defs>' +
    '<rect width="320" height="88" fill="url(#uSky)"/><g class="sunup"><circle cx="232" cy="62" r="20" fill="#E9E2D6"/><circle cx="232" cy="62" r="36" fill="#E9E2D6" opacity=".07"/></g>' +
    '<rect y="58" width="320" height="30" fill="#0B0A09"/><path class="draw" d="M0 52h320" stroke="#FFFFFF" stroke-width="2" opacity=".85"/>' +
    '<path class="draw d2" d="M14 52v12M46 52v12M78 52v12M110 52v12M142 52v12M174 52v12M206 52v12M238 52v12M270 52v12M302 52v12" stroke="#FFFFFF" stroke-width="1.6" opacity=".45"/>' +
    '<path d="M150 72h40M196 78h56M60 76h48M262 70h30" stroke="#B9B1A6" stroke-width="1.6" stroke-linecap="round" opacity=".5"/>' +
    '<path class="bird" d="M54 22q5-5 10 0q5-5 10 0" fill="none" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round" opacity=".7"/><path class="bird b2" d="M92 32q4-4 8 0q4-4 8 0" fill="none" stroke="#FFFFFF" stroke-width="1.4" stroke-linecap="round" opacity=".5"/></svg>',
  plane: '<svg class="ill-plane" width="72" height="56" viewBox="0 0 72 56" aria-hidden="true"><path class="trail" d="M4 50C20 46 26 36 38 32" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="2" stroke-dasharray="4 5"/>' +
    '<g class="fly"><path d="M34 24 68 6 56 40 48 28z" fill="rgba(233,226,214,.08)" stroke="#E9E2D6" stroke-width="2.2" stroke-linejoin="round"/><path d="M48 28 68 6" stroke="#E9E2D6" stroke-width="2.2"/></g></svg>',
  mail: '<svg class="ill-bob" width="44" height="44" viewBox="0 0 44 44" aria-hidden="true"><rect x="3" y="9" width="38" height="27" rx="5" fill="rgba(233,226,214,.06)" stroke="#E9E2D6" stroke-width="2"/><path d="m4 12 18 13 18-13" fill="none" stroke="#E9E2D6" stroke-width="2" stroke-linejoin="round"/><circle cx="37" cy="9" r="5" fill="#FF6600"/></svg>',
  site: function(ws){
    var mark = ws === 'none' ? '<path d="M24 24l16 16M40 24 24 40" stroke="#FF6600" stroke-width="3" stroke-linecap="round"/>'
      : ws === 'has' ? '<path d="m23 32 6 6 12-13" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'
      : '<path d="M28 28a4 4 0 1 1 5.6 3.7c-1 .4-1.6 1.2-1.6 2.3M32 40h0" fill="none" stroke="#8E867C" stroke-width="3" stroke-linecap="round"/>';
    return '<svg width="64" height="52" viewBox="0 0 64 52" aria-hidden="true" style="flex:none"><rect x="2" y="2" width="60" height="48" rx="7" fill="none" stroke="rgba(255,255,255,.5)" stroke-width="2"/><path d="M2 13h60" stroke="rgba(255,255,255,.5)" stroke-width="2"/><circle cx="9" cy="7.5" r="1.6" fill="#FFFFFF"/><circle cx="15" cy="7.5" r="1.6" fill="#FFFFFF"/>' + mark + '</svg>';
  },
  done: '<svg class="ill-done" width="96" height="96" viewBox="0 0 96 96" aria-hidden="true"><circle cx="48" cy="48" r="30" fill="rgba(233,226,214,.06)"/><circle class="ring" cx="48" cy="48" r="30" fill="none" stroke="#E9E2D6" stroke-width="3" pathLength="100" stroke-dasharray="100"/>' +
    '<path class="tick" d="m35 49 9 9 17-19" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" pathLength="100" stroke-dasharray="100"/>' +
    '<path d="M48 6v8M48 82v8M6 48h8M82 48h8M18 18l6 6M72 72l6 6M18 78l6-6M72 24l6-6" stroke="#8E867C" stroke-width="2.4" stroke-linecap="round" class="burst"/></svg>',
  search: '<svg width="88" height="88" viewBox="0 0 88 88" aria-hidden="true"><circle cx="38" cy="38" r="22" fill="rgba(233,226,214,.06)" stroke="#E9E2D6" stroke-width="3"/><path d="m55 55 18 18" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round"/><path d="M30 34h16M30 42h10" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" opacity=".6"/></svg>'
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
  if (part === 'afternoon') return o + '<stop offset="0" stop-color="#36363A"/><stop offset="1" stop-color="#1A1918"/></linearGradient></defs><rect width="320" height="88" fill="url(#sky-afternoon)"/>' +
    '<g class="rays"><path d="M250 4v6M250 42v6M228 26h6M266 26h6M234.4 10.4l4.3 4.3M261.3 37.3l4.3 4.3M234.4 41.6l4.3-4.3M261.3 14.7l4.3-4.3" stroke="#E9E2D6" stroke-width="1.6" stroke-linecap="round" opacity=".6"/></g>' +
    '<circle cx="250" cy="26" r="22" fill="#E9E2D6" opacity=".08"/><circle class="pulse" cx="250" cy="26" r="11" fill="#F4EFE7"/>' + BRIDGE +
    '<g class="shim" stroke="#B9B1A6" stroke-width="1.6" stroke-linecap="round" opacity=".55"><path d="M196 70h70"/><path d="M220 77h60"/><path d="M40 74h80"/><path d="M130 82h90"/></g>' +
    '<g class="boat"><path d="M20 74h18l-3 4H23z" fill="#FFFFFF" opacity=".85"/><path d="M29 73V60l8 13z" fill="#FFFFFF" opacity=".9"/><path d="M28 73V63l-6 10z" fill="#8E867C"/></g></svg>';
  if (part === 'evening') return o + '<stop offset="0" stop-color="#17161A"/><stop offset=".72" stop-color="#3D3632"/><stop offset="1" stop-color="#6B5D52"/></linearGradient></defs><rect width="320" height="88" fill="url(#sky-evening)"/>' +
    '<g class="sunset"><circle cx="160" cy="58" r="42" fill="#E9E2D6" opacity=".08"/><circle cx="160" cy="58" r="22" fill="#E9DDCB"/></g>' + BRIDGE +
    '<g class="refl" stroke="#CFC4B4" stroke-width="2" stroke-linecap="round"><path d="M138 66h44"/><path d="M146 72h28" opacity=".7"/><path d="M152 78h16" opacity=".45"/></g>' +
    '<g class="flock" fill="none" stroke="#0E0C0B" stroke-width="1.6" stroke-linecap="round"><path d="M250 22q4-4 8 0q4-4 8 0"/><path d="M270 14q3-3 6 0q3-3 6 0"/><path d="M236 30q3-3 6 0q3-3 6 0"/></g></svg>';
  var stars = [[22,12],[48,30],[70,8],[96,22],[124,10],[150,34],[178,14],[204,26],[232,8],[262,20],[290,10],[306,32],[110,40],[276,38]];
  return o + '<stop offset="0" stop-color="#05070F"/><stop offset="1" stop-color="#121018"/></linearGradient></defs><rect width="320" height="88" fill="url(#sky-night)"/>' +
    stars.map(function(p, i){ return '<circle class="tw" cx="' + p[0] + '" cy="' + p[1] + '" r="' + (i % 3 ? .9 : 1.4) + '" fill="#FFFFFF" style="animation-delay:' + (i * 0.37 % 3).toFixed(2) + 's"/>'; }).join('') +
    '<path class="shoot" d="M120 6 L170 26" stroke="#FFFFFF" stroke-width="1.4" stroke-linecap="round"/>' +
    '<g class="moon"><circle cx="262" cy="24" r="22" fill="#FFE7C2" opacity=".1"/><path d="M270 12a13 13 0 1 0 0 24a10 10 0 1 1 0-24z" fill="#FFE7C2"/></g>' + BRIDGE +
    [14, 78, 142, 206, 270].map(function(x, i){ return '<circle class="lamp" cx="' + x + '" cy="50" r="1.8" fill="#E9E2D6" style="animation-delay:' + (i * .5) + 's"/>'; }).join('') +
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
  if (v === 'payouts') return seesMoney(); if (v === 'clients') return isOwner();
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
  if (work && typeof dayCard === 'function') h += dayCard();
  if (work && typeof ntCard === 'function') h += ntCard();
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
  growTasks(T, work);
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
  var own = isOwner(), staff = ROLE === 'staff', A = { new: [], followup: [], calls: [], working: [] };
  D.biz.forEach(function(b){
    if (b.lead !== 'local') return;
    if (b.pipe === 'skipped') { if (own) A.working.push(b); return; }
    if ((b.call === 'answered' || b.call === 'noanswer') && b.status !== 'client') { if (!staff || b.calledBy === ME.id || mineToo(b)) A.calls.push(b); return; }
    if (b.call === 'sheet') { if (own && (b.assignee || b.sheetBy !== ME.id)) A.working.push(b); return; }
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
  tab = tab || LV.tab; var q = rqOn() ? '' : LV.q.trim().toLowerCase();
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
  if (tab === 'new') r.sort(function(a, b){ return (b.assignee === ME.id) - (a.assignee === ME.id) || resRank(b) - resRank(a) || wsRank[a.ws] - wsRank[b.ws] || (a.dist || 0) - (b.dist || 0); });
  else if (tab === 'followup') r.sort(function(a, b){ return (a.sentAt || 0) - (b.sentAt || 0); });
  else if (tab === 'calls') r.sort(function(a, b){ return !!b.replied - !!a.replied || (b.calledAt || 0) - (a.calledAt || 0); });
  else r.sort(function(a, b){ return !!b.replied - !!a.replied || (b.sentAt || 0) - (a.sentAt || 0); });
  return r;
}
function lrow(b){
  var tag = LV.tab === 'new' ? (b.assignee === ME.id && ROLE === 'staff' ? '<em>Assigned to you</em> · ' : '')
    : LV.tab === 'calls' ? callTag(b)
    : LV.tab === 'followup' ? '<em' + (followDue(b) ? ' class="hot"' : '') + '>' + (followDue(b) ? 'Due' : 'Later') + '</em> · '
    : '<em' + (b.replied ? ' class="hot"' : '') + '>' + esc(b.flag ? 'Flagged' : b.pipe === 'skipped' ? 'Ignored' : nextStep(b)) + '</em> · ';
  var sub = esc([b.cat, b.town, b.dist != null ? b.dist.toFixed(1) + ' mi' : ''].filter(Boolean).join(' · '));
  if (LV.tab === 'calls' && b.calledAt) sub = esc([b.town, 'called ' + ago(b.calledAt) + (b.calledBy && b.calledBy !== ME.id ? ' by ' + first(P(b.calledBy).name) : '')].filter(Boolean).join(' · '));
  else if (LV.tab !== 'new' && b.sentAt) sub = esc([b.town, 'contacted ' + ago(b.sentAt)].filter(Boolean).join(' · '));
  var sl = canQueue(b), sr = canClassify(b) && b.pipe !== 'skipped' && b.status !== 'client';
  return '<div class="lrow" data-id="' + b.id + '"' + (sl ? ' data-sl="1"' : '') + (sr ? ' data-sr="1"' : '') + '>' +
    (sl ? '<div class="lunder ul" aria-hidden="true">Approve' + ic('send', 2.2) + '</div>' : '') + (sr ? '<div class="lunder ur" aria-hidden="true">' + ic('eyeoff', 2.2) + 'Ignore</div>' : '') +
    '<div class="lfront" data-act="biz" data-id="' + b.id + '" role="button" tabindex="0">' + wsIcon(b) +
    '<span class="t"><b>' + esc(b.name) + crestOf(b) + '</b><small>' + tag + sub + '</small>' + (b.moment && b.momentAt > Date.now() - 30 * 864e5 ? '<small class="lmom">' + ic('spark', 2) + esc(b.momentNote || MOMENT[b.moment] || '') + '</small>' : '') + (rqOn() && LV.why && LV.why[b.id] ? '<small class="lwhy">' + ic('spark', 2) + esc(LV.why[b.id]) + '</small>' : '') + '</span>' +
    (b.phone && ROLE !== 'viewer' ? '<a class="lcall" href="' + esc(telOf(b)) + '" data-act="call" aria-label="Call ' + esc(b.name) + '">' + ic('phone', 2) + '</a>' : '') + '</div></div>';
}
function leadsListHtml(list){
  if (!list.length) return LV.q ? emptyBox(ILL.search, 'No matches', 'Try another word, a town, or a business type like \u201cnails\u201d or \u201croofers\u201d.') :
    LV.tab === 'new' ? emptyBox(ILL.search, ROLE === 'staff' ? 'No new leads for you yet' : 'No new leads here', ROLE === 'staff' ? 'Robert assigns businesses to you, or sets your territory.' : 'Open the map to look in another area.', '<button class="btn flame" data-go="finder" type="button">Open the map</button>') :
    LV.tab === 'followup' ? emptyBox(ILL.done, 'No follow-ups', 'When you mark a lead contacted, it lands here.') :
    LV.tab === 'calls' ? emptyBox(ILL.done, 'No cold calls yet', 'Make a call sheet, call down the list, and every call lands here with its emails.', '<button class="btn flame" data-go="calls" type="button">Open call sheet</button>') : emptyBox(ILL.done, 'Nothing in this list', '');
  return list.slice(0, LV.n).map(lrow).join('') + (list.length > LV.n ? '<button class="btn ghost block lmore" data-act="lmore" type="button">Show more (' + (list.length - LV.n) + ' left)</button>' : '');
}
VIEWS.leads = function(){
  var S = leadSets(), rq = rqOn(), list = rq ? rqList() : leadFilter(S[LV.tab]), own = isOwner(), sh = mySheet().length;
  var h = '<div class="uhead"><h1 class="display uh1" style="margin:0">Leads</h1><div class="row" style="gap:8px;flex-wrap:nowrap">' +
    (ROLE !== 'viewer' ? '<button class="ibtn' + (sh ? ' dot' : '') + '" type="button" data-go="calls" aria-label="Cold call sheet">' + ic('phone', 2) + '</button>' : '') + '<button class="ibtn" type="button" data-go="finder" aria-label="Map">' + ic('map', 2) + '</button><button class="ibtn' + (LV.ws !== 'all' || LV.f !== 'all' ? ' dot' : '') + '" type="button" data-act="lfilter" aria-label="Filter">' + ic('filter', 2) + '</button></div></div>';
  if (ROLE === 'viewer') h += lockMsg('Read-only.');
  h += '<form class="usearch" id="lSearch" role="search">' + ic('search', 2) + '<input class="txt" id="lq" type="search" placeholder="Search leads" value="' + esc(LV.q) + '" aria-label="Search or filter leads" autocomplete="off" enterkeyhint="search"><button type="button" class="usx" data-act="rqclear" aria-label="Clear">' + ic('x', 2.2) + '</button>' +
    (sxVoiceOk() ? '<button type="button" class="umic" data-act="sxvoice" aria-label="Search by voice">' + ic('mic', 2) + '</button>' : '') + '</form><div id="sxp" aria-live="polite"></div>';
  h += '<div id="lreq">' + rqBar() + '</div>';
  h += '<div class="useg' + (rq ? ' dim' : '') + '" role="tablist" aria-label="Lead lists">' + [['new', 'New'], ['followup', 'Follow-ups'], ['calls', 'Calls'], ['working', ROLE === 'staff' ? 'Mine' : 'Working']].map(function(t){
    return '<button type="button" role="tab" aria-selected="' + (LV.tab === t[0]) + '" class="' + (LV.tab === t[0] ? 'on' : '') + '" data-act="ltab" data-t="' + t[0] + '">' + t[1] + ' <span>' + fmtN(leadFilter(S[t[0]], t[0]).length) + '</span></button>'; }).join('') + '</div>';
  var chip = LV.tab === 'new' && LV.ws !== 'all' ? FWS.filter(function(w){ return w[0] === LV.ws; })[0][1] : LV.tab === 'working' && LV.f !== 'all' ? (LFX.filter(function(x){ return x[0] === LV.f; })[0] || ['', ''])[1] : '';
  if (chip) h += '<div class="chips"><button class="chip on" data-act="lclear" type="button">' + esc(chip) + ' ✕</button></div>';
  if (LV.tab === 'calls' && !rq) h += callsHead();
  if (LV.tab === 'new' && !rq && list.length && can('outreach') && 'ontouchstart' in window) h += '<p class="uhint">Swipe left to approve for email. Swipe right to ignore.</p>';
  h += '<div class="llist" id="llist">' + leadsListHtml(list) + '</div>';
  return h;
};
var LFX = [['all', 'Everything'], ['replied', 'Replied'], ['outreach', 'In outreach'], ['queued', 'Queued'], ['contacted', 'Contacted'], ['client', 'Clients'], ['assigned', 'Assigned'], ['unassigned', 'Unassigned'], ['flag', 'Flagged'], ['ignored', 'Ignored']];
function refreshLeads(){ var l = $('llist'); if (!l || view !== 'leads') return; l.innerHTML = leadsListHtml(rqOn() ? rqList() : leadFilter(leadSets()[LV.tab])); var q = $('lreq'); if (q) q.innerHTML = rqBar(); var g = document.querySelector('.useg'); if (g) g.classList.toggle('dim', rqOn()); }
AFTER.leads = function(){
  var t; $('lq').addEventListener('input', function(){ clearTimeout(t); var v = this.value; t = setTimeout(function(){ LV.q = v; LV.req = rqParse(v); LV.n = 40; refreshLeads(); }, 220); });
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
/* what the website checker read off their site: extra emails, socials, hours, builder, booking */
function foundHtml(b){
  var f = b.info; if (!f) return '';
  var link = function(u, t){ return '<a href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(t) + '</a>'; };
  var short = function(u){ return String(u).replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''); };
  var rows = [];
  if (f.builder) rows.push(['Built with', esc(f.builder)]);
  if (f.booking) rows.push(['Books through', esc(f.booking)]);
  if (f.ordering) rows.push(['Orders through', esc(f.ordering)]);
  if (f.hours) rows.push(['Hours', esc(f.hours)]);
  if ((f.emails || []).length > 1) rows.push(['Other emails', f.emails.slice(1, 4).map(esc).join('<br>')]);
  [['tiktok', 'TikTok'], ['youtube', 'YouTube'], ['linkedin', 'LinkedIn'], ['x', 'X'], ['yelp', 'Yelp'], ['google', 'Google']].forEach(function(s){ if (f[s[0]]) rows.push([s[1], link(f[s[0]], s[0] === 'google' ? 'Map listing' : short(f[s[0]]).replace(/^[^/]+\//, ''))]); });
  if (f.form) rows.push(['Contact form', 'Yes']);
  if (!rows.length && !f.about) return '';
  return '<div class="ucard"><div class="lab">From their website</div>' + (f.about ? '<p class="ufound">' + esc(f.about) + '</p>' : '') + (rows.length ? '<dl class="ukv">' + rows.map(function(r){ return '<dt>' + r[0] + '</dt><dd>' + r[1] + '</dd>'; }).join('') + '</dl>' : '') + '</div>';
}
var LD = { id: null, move: true, open: false };
function bizHtml(b){
  if (LD.id !== b.id) { LD = { id: b.id, move: true, open: false }; }
  var d = b.dist != null ? b.dist : distOf(b), work = ROLE !== 'viewer' && ROLE !== 'guest';
  var h = '<div class="ltop"><button class="ibtn" data-act="close" aria-label="Close" type="button">' + ic('back', 2.2) + '</button>' +
    (work ? '<button class="ibtn" data-act="umore" data-id="' + b.id + '" aria-label="More actions" type="button">' + ic('dots', 2.6) + '</button>' : '') + '</div>';
  h += '<div class="lphotos" id="lph">' + phHtml(b) + '</div>';
  h += '<div class="lhead"><small>' + esc(b.cat) + (d != null ? ' · ' + d.toFixed(1) + ' mi away' : '') + '</small><h2 id="bizName">' + esc(b.name) + crestOf(b, 1) + '</h2>' +
    (b.address ? '<p>' + esc(b.address) + '</p>' : '') + '<div id="lstars">' + starsHtml(b) + '</div><div class="ltags">' + '<span class="tag wstag ' + (b.ws === 'none' ? 'fl' : '') + '">' + wsIcon(b, 'sm') + (b.ws === 'none' ? 'No website' : wsShort(b)) + '</span>' + statusTag(b) + '</div></div>';
  if (b.lead && b.lead !== 'local') h += '<div class="lockmsg">' + ic('lock') + '<span><b>' + (b.lead === 'chain' ? 'Chain or franchise.' : 'Not a business we pitch.') + '</b> ' + esc(b.leadNote || '') + '</span></div>';
  var tile = function(on, cls, inner, attrs){ return on ? '<' + (attrs.indexOf('href=') >= 0 ? 'a' : 'button type="button"') + ' class="atile ' + cls + '" ' + attrs + '>' + inner + '</' + (attrs.indexOf('href=') >= 0 ? 'a' : 'button') + '>' : '<span class="atile off" aria-disabled="true">' + inner + '</span>'; };
  h += legitStrip(b);
  h += '<div class="agrid">' +
    tile(!!b.phone && work, 'pri', ic('phone', 2) + 'Call', 'href="' + esc(telOf(b)) + '" data-act="call"') +
    tile(!!b.phone && work, '', ic('text', 1.9) + 'Text', 'data-act="texts" data-id="' + b.id + '"') +
    tile(!!b.email && can('outreach'), '', ic('mail', 1.9) + 'Email', 'href="' + esc(b.email ? gmailCompose(b) : '#') + '" target="_blank" rel="noopener" data-act="mailed" data-id="' + b.id + '"') +
    tile(true, '', ic('go', 1.9) + 'Go', 'href="' + esc(dirOf(b)) + '" target="_blank" rel="noopener"') + '</div>';
  if (work && typeof dmRow === 'function') h += dmRow(b);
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
    ['Instagram', b.ig ? '<a href="' + esc(b.ig.url) + '" target="_blank" rel="noopener">' + esc(b.ig.handle) + '</a>' + (b.igF != null ? '<small class="igst">' + fmtN(b.igF) + ' followers · ' + fmtN(b.igPosts || 0) + ' posts' + (b.igLast ? ' · last post ' + esc(shortAgo(b.igLast)) : '') + '</small>' : '') : '<span class="faint">None found</span>'],
    ['Facebook', b.fb ? '<a href="' + esc(b.fb) + '" target="_blank" rel="noopener">Page</a>' : '<span class="faint">None found</span>'],
    ['Reviews', '<a href="https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(b.name + ' ' + b.address) + '" target="_blank" rel="noopener">' + (b.rating ? b.rating + '★ · ' + b.reviews + ' on Google' : 'See on Google') + '</a>']];
  h += '<div class="ucard"><div class="lab">Contact</div><dl class="ukv">' + kv.map(function(r){ return '<dt>' + r[0] + '</dt><dd>' + r[1] + '</dd>'; }).join('') + '</dl></div>';
  h += '<div id="lfound">' + foundHtml(b) + '</div>' + leadGrowHtml(b);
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
  var f = $('lfoot'); if (f) f.innerHTML = '<div class="udone">' + '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22" fill="#F2EEE8"/><path d="m14 25 7 7 13-15" fill="none" stroke="#0B0A09" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" pathLength="100" stroke-dasharray="100"/></svg>' +
    '<div class="grow"><b>' + (move ? 'In your follow-ups' : 'Marked contacted') + '</b><small>' + (move ? 'It shows on Today when it’s due.' : 'It stays out of your follow-ups.') + '</small></div><button class="btn sm ghost" data-act="uundo" data-id="' + b.id + '" type="button">Undo</button></div>';
  LD.undo = undo; buildNav(); soon(800);
};
ACT.uundo = async function(a){ var b = B(a.getAttribute('data-id')); if (!LD.undo) return; a.disabled = true; var u = LD.undo; LD.undo = null; await u(); var f = $('lfoot'); if (f) f.innerHTML = footHtml(b); buildNav(); soon(800); };
document.addEventListener('toggle', function(e){ if (e.target.id === 'evBox') LD.open = e.target.open; }, true);
ACT.umore = function(a){
  var b = B(a.getAttribute('data-id')), own = isOwner(), it = [];
  var row = function(act, label, sub, danger){ return '<button type="button" class="mrow' + (danger ? ' danger' : '') + '" data-act="umact" data-a="' + act + '" data-id="' + b.id + '"><span class="t"><b>' + label + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</span>' + ic('chev', 2) + '</button>'; };
  if (isOwner() && b.status !== 'client') it.push(row('onbstart', 'Make them a client', 'Step by step onboarding'));
  if (can('outreach') && !b.status) it.push(row('addout', 'Add to email outreach', 'The engine writes and queues an email'));
  if (can('work') && !b.status && !b.call && b.phone) it.push(row('csadd', 'Add to my call sheet', ''));
  if (own) it.push(row('assign', b.assignee ? 'Reassign' : 'Assign to someone', b.assignee ? 'Now: ' + esc(first(P(b.assignee).name)) : ''));
  if (can('work')) it.push(row('logcall', 'Log a call or visit', ''));
  if (can('book')) it.push(row('book', 'Book a call, visit or shoot', ''));
  if (can('work') && b.status !== 'client') it.push(row('bklink', 'Send a booking link', 'They pick a time that works'));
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
function stars(v){ var h = ''; for (var i = 1; i <= 5; i++) { var f = v >= i ? 1 : v >= i - .5 ? .5 : 0; h += '<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="sg' + i + '"><stop offset="' + (f * 100) + '%" stop-color="#E9E2D6"/><stop offset="' + (f * 100) + '%" stop-color="rgba(255,255,255,.22)"/></linearGradient></defs><path fill="url(#sg' + i + ')" d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6L12 16.8 6.6 19.6l1.1-6L3.2 9.4l6.1-.8z"/></svg>'; } return h; }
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
    return '<div class="orow" style="--i:' + Math.min(i, 8) + '"><div class="grow" data-act="uob" data-id="' + o.id + '" role="button" tabindex="0"><div class="otop"><b>' + esc(b.name || o.to) + '</b><span>' + (o.auto === 'spot' ? '<em class="oauto">Spot check</em> ' : o.auto === 'held' ? '<em class="oauto">' + esc(o.autoWhy) + '</em> ' : o.auto === 'auto' ? '<em class="oauto ok">Auto</em> ' : '') + esc((/^call-/.test(o.variant) ? 'Cold call · ' : '') + stepLabel(o.step)) + (o.status === 'approved' && o.after === Infinity ? ' · waits for email ' + (o.step - 1) : o.status === 'approved' && o.after > Date.now() ? ' · sends ' + esc(day(o.after)) : '') + (isOwner() && o.sender !== ME.id ? ' · ' + esc(first(P(o.sender).name)) : '') + '</span></div>' +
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
  return '<div class="rlist">' + D.ALERTS.slice(0, 80).map(function(a, i){ var b = B(a.biz), hot = a.status === 'Replied' || /Interested/.test(a.status || '');
    return '<div class="rcard' + (a.seen ? '' : ' unread') + '" style="--i:' + Math.min(i, 8) + '"><div class="rtop"><span class="mono' + (hot ? ' hot' : '') + '">' + esc(initials(b.name || a.status)) + '</span><div class="grow"><b>' + esc(b.name || a.status) + '</b><small>' + esc([a.status, b.town].filter(Boolean).join(' · ')) + '</small></div><time>' + esc(ago(a.at)) + '</time></div>' +
      (a.text ? '<p>' + esc(a.text) + '</p>' : '') + (a.kind === 'reply' && b.replyTag ? replyTagHtml(b) : '') + '<div class="tbtns">' + (a.kind === 'reply' && b.phone && /interested|question/.test(b.replyTag || '') ? '<a class="btn sm flame" href="' + esc(telOf(b)) + '" data-act="call">' + ic('phone', 2) + 'Call now</a>' : '') + (can('outreach') && a.kind === 'reply' ? '<button class="btn sm flame" data-act="ureply" data-id="' + a.id + '" type="button">Reply</button>' : '') +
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
  if (seesMoney()) biz.push(merow('stripe', 'card', 'Stripe', ST.d && ST.d.ok ? money$(ST.d.available) : 'connect'), merow('clients', 'money', 'Clients and revenue', onbCount() ? onbCount() + ' onboarding' : 'only you'), merow('payouts', 'wallet', 'Payouts', ''));
  if (own && !seesMoney()) biz.push(merow('clients', 'users', 'Clients', onbCount() ? onbCount() + ' onboarding' : ''));
  biz.push(merow('campaign', 'sliders', 'Email campaign', D.camp ? 'running' : ''));
  if (own) biz.push(merow('', 'check', 'Outbox rules', 'auto-send', 'rulesopen'));
  if (own) biz.push(merow('', 'spark', 'Instagram stats', '', 'igopen'));
  if (ROLE === 'staff' || own) biz.push(merow('', 'cal', 'Google Calendar sync', '', 'calopen'));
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
  var tag = { review: o.auto === 'spot' ? '<span class="tag fl">Spot check</span>' : o.auto === 'held' ? '<span class="tag fl">Needs you: ' + esc(o.autoWhy) + '</span>' : '<span class="tag fl">To review</span>', approved: o.after === Infinity ? '<span class="tag wh">Waits for email ' + (o.step - 1) + '</span>' : o.after && o.after > Date.now() ? '<span class="tag wh">Sends ' + esc(day(o.after)) + '</span>' : '<span class="tag wh">Approved</span>', sending: '<span class="tag wh">Sending</span>', sent: '<span class="tag">Sent ' + esc(ago(o.sentAt)) + '</span>',
    cancelled: '<span class="tag dash">Cancelled</span>', skipped: '<span class="tag dash">Skipped' + (o.error ? ': ' + esc(o.error) : '') + '</span>', failed: '<span class="tag dash">Failed' + (o.error ? ': ' + esc(o.error) : '') + '</span>' }[o.status] || '';
  var btns = o.status === 'review' ? '<button class="btn sm flame" data-act="obok" data-id="' + o.id + '" type="button">Approve</button><button class="btn sm ghost" data-act="obedit" data-id="' + o.id + '" type="button">Edit</button><button class="btn sm ghost" data-act="obno" data-id="' + o.id + '" type="button">Cancel</button>'
    : o.status === 'approved' ? '<button class="btn sm ghost" data-act="obback" data-id="' + o.id + '" type="button">Back to review</button><button class="btn sm ghost" data-act="obno" data-id="' + o.id + '" type="button">Cancel</button>' : '';
  return '<div class="obrow"><div class="obtop"><b' + (b.id ? ' data-act="biz" data-id="' + b.id + '" style="cursor:pointer"' : '') + '>' + esc(b.name || o.to) + '</b><span class="faint small">' + esc((/^call-/.test(o.variant) ? 'Cold call · ' : '') + stepLabel(o.step)) + ' · ' + esc(o.to) +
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

/* ============================== grow: request filter, cold call sheet, client onboarding, swipe-to-close ============================== */
IC.plus = '<path d="M12 5v14M5 12h14"/>';
IC.spark = '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>';
IC.star = '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>';
IC.vid = '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3z"/>';
IC.brush = '<path d="M14 4l6 6-9 9H5v-6z"/><path d="M12 6l6 6"/>';
IC.ig = '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r=".6"/>';
function tickSvg(){ return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" pathLength="1"/></svg>'; }
function ownerP(){ return D.TEAM.filter(function(p){ return p.dbRole === 'owner'; })[0] || { name: 'Robert' }; }
D.RES = D.RES || {};
function resOf(b){ return b && D.RES[b.id] || null; }
function resRank(b){ var r = resOf(b); return r ? (r.hot ? (r.verified ? 3 : 2) : 0) : 0; }
function crestSvg(on){ return '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="cs1" d="M12 2.6 19.4 5.4v6.1c0 4.6-3.1 8.4-7.4 9.9-4.3-1.5-7.4-5.3-7.4-9.9V5.4z"/>' + (on ? '<path class="cs2" d="m8.3 12.2 2.6 2.6 4.9-5.3"/>' : '<path class="cs3" d="M9 10.5h6M9 13.5h4"/>') + '</svg>'; }
function crestOf(b, big){ var r = resOf(b); if (!r || r.status === 'closed' || r.status === 'chain') return '';
  return '<span class="crest' + (r.verified ? ' on' : '') + (big ? ' big' : '') + '" title="' + (r.verified ? 'Lift Legit Badge' : 'Lift report') + '" aria-label="' + (r.verified ? 'Lift Legit Badge' : 'Has a Lift report') + '">' + crestSvg(r.verified) + '</span>'; }
function srcName(u){ try { return new URL(u).hostname.replace(/^www\.|^m\./, '').replace(/\.com$/, ''); } catch (e) { return 'source'; } }
function resCard(b){
  var r = resOf(b); if (!r) return '';
  var L = function(a){ return Array.isArray(a) ? a : []; }, fact = function(f){ return '<li>' + esc(f.t || f) + (f.src ? ' <a href="' + esc(f.src) + '" target="_blank" rel="noopener" class="rsrc">' + esc(srcName(f.src)) + '</a>' : '') + '</li>'; };
  var h = '<div class="ucard rescard' + (r.verified ? ' on' : '') + '"><div class="reshead">' + crestSvg(r.verified) + '<div><b>' + (r.verified ? 'Researched and verified' : 'Researched') + '</b><small>' +
    esc(day(Date.parse(r.researched_at))) + (r.hot ? ' · <em class="hot">hot lead</em>' : r.status === 'closed' ? ' · closed' : r.status === 'chain' ? ' · chain' : '') + '</small></div></div>';
  if (r.summary) h += '<p class="upitch">' + esc(r.summary) + '</p>';
  var kv = []; if (r.since) kv.push(['Open since', esc(r.since)]); if (r.owner) kv.push(['Owner', esc(r.owner)]); if (r.verdict) kv.push(['Verdict', esc(r.verdict)]);
  if (kv.length) h += '<dl class="ukv">' + kv.map(function(x){ return '<dt>' + x[0] + '</dt><dd>' + x[1] + '</dd>'; }).join('') + '</dl>';
  if (L(r.hooks).length) h += '<div class="lab">Talking points</div><ul class="reslist hooks">' + L(r.hooks).map(fact).join('') + '</ul>';
  if (L(r.facts).length) h += '<div class="lab">What we found</div><ul class="reslist">' + L(r.facts).map(fact).join('') + '</ul>';
  if (L(r.gaps).length) h += '<div class="lab">Gaps we can fix</div><ul class="reslist gaps">' + L(r.gaps).map(function(g){ return '<li>' + esc(g) + '</li>'; }).join('') + '</ul>';
  if (r.emails) h += '<button class="btn sm ghost" data-go="inbox" type="button" style="margin-top:10px">' + r.emails + ' personal email' + (r.emails === 1 ? '' : 's') + ' in Outbox</button>';
  return h + '</div>';
}
/* Lift Legit: Verify queues a business for the next morning's research; View report opens the full report */
function legitStrip(b){
  var r = resOf(b), q = !!b.resReq, can_ = canCall() || isOwner();
  if (!r && !can_) return '';
  var h = '<div class="legit' + (r && r.verified ? ' on' : '') + '">' + '<span class="lgic">' + crestSvg(!!(r && r.verified)) + '</span><span class="t"><b>' +
    (r ? (r.verified ? 'Lift Legit Badge' : 'Lift report') : q ? 'Queued for research' : 'Not researched yet') + '</b><small>' +
    (r ? (r.verified ? 'Verified ' : 'Researched ') + esc(day(Date.parse(r.researched_at))) + (r.hot ? ' · hot lead' : '') + (q ? ' · re-check queued' : '') : q ? 'It gets researched first thing tomorrow morning' : 'Verify it and we research it tomorrow morning') + '</small></span>';
  if (r) h += '<button class="btn sm' + (r.verified ? ' flame' : ' ghost') + '" type="button" data-act="lreport" data-id="' + b.id + '">View report</button>';
  if (can_ && !q && !r) h += '<button class="btn sm flame" type="button" data-act="lverify" data-id="' + b.id + '">Verify</button>';
  if (can_ && q) h += '<button class="btn sm ghost" type="button" data-act="lunverify" data-id="' + b.id + '">Cancel</button>';
  return h + '</div>';
}
function legitRepaint(b){ var s = document.querySelector('#bizSheet .legit'); if (s) s.outerHTML = legitStrip(b); }
ACT.lverify = async function(a){ var b = B(a.getAttribute('data-id')); a.disabled = true;
  var r = await sb.rpc('request_research', { b: b.id, want: true });
  if (r.error) { a.disabled = false; return toast(niceErr(r.error), true); }
  b.resReq = Date.now(); legitRepaint(b); toast('Queued. It gets researched first thing tomorrow morning.'); };
ACT.lunverify = async function(a){ var b = B(a.getAttribute('data-id'));
  var r = await sb.rpc('request_research', { b: b.id, want: false }); if (r.error) return toast(niceErr(r.error), true);
  b.resReq = null; legitRepaint(b); toast('Research request cancelled'); };
ACT.lreverify = async function(a){ var b = B(a.getAttribute('data-id'));
  var r = await sb.rpc('request_research', { b: b.id, want: true }); if (r.error) return toast(niceErr(r.error), true);
  b.resReq = Date.now(); legitRepaint(b); toast('Fresh research queued for tomorrow morning'); a.textContent = 'Queued'; a.disabled = true; };
ACT.lreport = async function(a){
  var b = B(a.getAttribute('data-id')), p = openSheet('<div class="rpt">' + reportHtml(b, null) + '</div>', 'sheet'); p.classList.add('wide');
  var g = await sb.from('businesses').select('google').eq('id', b.id).maybeSingle();
  var box = p.querySelector('#rptG'); if (box) box.outerHTML = googleHtml(g.data && g.data.google);
};
function rStars(n){ var f = Math.round((n || 0) * 2) / 2, h = ''; for (var i = 1; i <= 5; i++) h += '<i class="' + (f >= i ? 'f' : f >= i - .5 ? 'h' : '') + '"></i>'; return '<span class="rstars">' + h + '</span>'; }
function fmtK(n){ return n == null ? '' : n >= 1000 ? (Math.round(n / 100) / 10) + 'K' : String(n); }
function googleHtml(g){
  if (!g) return '<div class="ucard rptg"><div class="lab">Google</div><p class="faint small">No Google data yet. It fills in on the next research run.</p></div>';
  if (!g.found || g.rating == null) { var why = { no_key: 'Google data turns on once a Google Maps key is added in Settings.', not_on_google: 'Not on Google Maps.', monthly_free_limit: 'Google’s free monthly amount is used up. It refills on the 1st.' }[g.reason] || 'No Google rating found.';
    return '<div class="ucard rptg"><div class="lab">Google</div><p class="faint small">' + esc(why) + '</p></div>'; }
  var h = '<div class="ucard rptg"><div class="lab">Google' + (g.maps ? '<a class="lnk" href="' + esc(g.maps) + '" target="_blank" rel="noopener">Open in Maps</a>' : '') + '</div>' +
    '<div class="rptstar"><b>' + Number(g.rating).toFixed(1) + '</b><div>' + rStars(g.rating) + '<small>' + fmtN(g.count || 0) + ' reviews</small></div></div>';
  if ((g.reviews || []).length) h += '<div class="lab" style="margin-top:12px">What customers say</div><div class="rptrev">' + g.reviews.slice(0, 4).map(function(r){ return '<blockquote>' + rStars(r.rating) + '<p>' + esc(String(r.text || '').slice(0, 260)) + (String(r.text || '').length > 260 ? '…' : '') + '</p><small>' + esc(r.when || '') + '</small></blockquote>'; }).join('') + '</div>';
  if ((g.hours || []).length) h += '<details class="rpthours"><summary>Hours</summary><ul>' + g.hours.map(function(x){ return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></details>';
  return h + '</div>';
}
function reportHtml(b, g){
  var r = resOf(b); if (!r) return '<p class="faint">No report yet.</p>';
  var L = function(a){ return Array.isArray(a) ? a : []; }, sg = r.signals || {}, fact = function(f){ return '<li>' + esc(f.t || f) + (f.src ? ' <a href="' + esc(f.src) + '" target="_blank" rel="noopener" class="rsrc">' + esc(srcName(f.src)) + '</a>' : '') + '</li>'; };
  var HL = { thriving: 'Thriving', steady: 'Steady', struggling: 'Struggling', unknown: 'Unclear' };
  var h = '<div class="rpthead' + (r.verified ? ' on' : '') + '">' + crestSvg(r.verified) + '<div><div class="eyebrow">' + (r.verified ? 'Lift Legit Badge' : 'Lift report') + '</div><h2>' + esc(b.name) + '</h2><small>' +
    esc([b.cat, b.town].filter(Boolean).join(' · ')) + ' · ' + (r.verified ? 'verified ' : 'researched ') + esc(day(Date.parse(r.researched_at))) + '</small></div></div>';
  var pills = []; if (r.hot) pills.push('<span class="pill hot">Hot lead</span>'); if (sg.health && sg.health !== 'unknown') pills.push('<span class="pill ' + esc(sg.health) + '">' + HL[sg.health] + '</span>');
  if (r.status && r.status !== 'open') pills.push('<span class="pill">' + esc(r.status === 'unclear' ? 'Status unclear' : r.status) + '</span>');
  if (pills.length) h += '<div class="rptpills">' + pills.join('') + '</div>';
  if (r.summary) h += '<p class="rptsum">' + esc(r.summary) + '</p>';
  var tiles = [['Open since', r.since], ['Owner', r.owner], ['Google', sg.google_rating != null ? Number(sg.google_rating).toFixed(1) + '★' + (sg.google_reviews != null ? ' · ' + fmtN(sg.google_reviews) : '') : null], ['Followers', sg.followers_total != null ? fmtK(sg.followers_total) : null], ['Locations', sg.locations], ['Hiring', sg.hiring == null ? null : sg.hiring ? 'Yes' : 'No']].filter(function(t){ return t[1] != null && t[1] !== ''; });
  if (tiles.length) h += '<div class="rpttiles">' + tiles.map(function(t, i){ return '<div style="--i:' + i + '"><small>' + t[0] + '</small><b>' + esc(String(t[1])) + '</b></div>'; }).join('') + '</div>';
  if (sg.health_why || sg.review_trend || sg.press) h += '<div class="ucard"><div class="lab">How they’re doing</div>' + [sg.health_why, sg.review_trend, sg.press].filter(Boolean).map(function(x){ return '<p class="upitch" style="margin-top:4px">' + esc(x) + '</p>'; }).join('') + '</div>';
  h += '<div id="rptG">' + (g ? googleHtml(g) : '<div class="ucard rptg"><div class="lab">Google</div><p class="faint small">Loading…</p></div>') + '</div>';
  if (L(r.socials).length) h += '<div class="ucard"><div class="lab">Social</div><div class="rptsoc">' + L(r.socials).map(function(s){ return '<a href="' + esc(s.url || '#') + '" target="_blank" rel="noopener"><b>' + esc(s.site || srcName(s.url)) + '</b><small>' +
      esc([s.followers != null ? fmtK(s.followers) + ' followers' : '', s.last_post ? 'last post ' + s.last_post : ''].filter(Boolean).join(' · ') || 'Open') + '</small></a>'; }).join('') + '</div></div>';
  if (L(r.hooks).length) h += '<div class="ucard"><div class="lab">Talking points</div><ul class="reslist hooks">' + L(r.hooks).map(fact).join('') + '</ul></div>';
  if (L(r.facts).length) h += '<div class="ucard"><div class="lab">What we found</div><ul class="reslist">' + L(r.facts).map(fact).join('') + '</ul></div>';
  if (L(r.gaps).length) h += '<div class="ucard"><div class="lab">Gaps we can fix</div><ul class="reslist gaps">' + L(r.gaps).map(function(x){ return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>';
  if (r.verdict) h += '<div class="ucard"><div class="lab">Verdict</div><p class="upitch">' + esc(r.verdict) + '</p></div>';
  if (L(r.sources).length) h += '<details class="rptsrc"><summary>' + L(r.sources).length + ' sources</summary><ul>' + L(r.sources).map(function(u){ return '<li><a href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(String(u).replace(/^https?:\/\/(www\.)?/, '').slice(0, 70)) + '</a></li>'; }).join('') + '</ul></details>';
  h += '<div class="rptbtns">' + (r.emails ? '<button class="btn flame" type="button" data-go="inbox">' + r.emails + ' email' + (r.emails === 1 ? '' : 's') + ' in Outbox</button>' : '') +
    ((canCall() || isOwner()) ? '<button class="btn ghost" type="button" data-act="lreverify" data-id="' + b.id + '"' + (b.resReq ? ' disabled>Queued' : '>Research again') + '</button>' : '') + '</div>';
  return h;
}
function nrm(s){ return String(s || '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9.\s]/g, ' ').replace(/\s+/g, ' ').trim(); }

/* ---------------------------------------------------------------- request filter ----
   Type what you want in plain words: "nail salons in Mandeville with no website and an email".
   Everything runs on the phone against leads already loaded; nothing is sent anywhere. */
var RQ_SYN = [
  [/^(restaurants?|food|eat|eateries|eatery|dining|diners?|grills?)$/, /restaurant|food|grill|cafe|diner|pizza|bistro|kitchen|eatery|bbq|barbecue|sushi|taco|mexican|italian|seafood|burger|deli|wings|po.?boy|crawfish/i, 'Restaurants'],
  [/^(salons?)$/, /salon|nail|hair|beauty|spa|barber|lash|brow|wax/i, 'Salons'],
  [/^(nails?)$/, /nail/i, 'Nails'], [/^(hair|hairdressers?|stylists?)$/, /hair|salon|barber|styl/i, 'Hair'], [/^(barbers?|barbershops?)$/, /barber/i, 'Barbers'],
  [/^(beauty)$/, /beauty|salon|nail|lash|brow|spa|cosmet|esthet/i, 'Beauty'], [/^(spas?|massages?)$/, /spa|massage/i, 'Spas'],
  [/^(auto|cars?|mechanics?|automotive|tires?|body ?shops?)$/, /auto|car |cars|tire|mechanic|body shop|collision|oil change|transmission|motor/i, 'Auto'],
  [/^(plumbers?|plumbing)$/, /plumb/i, 'Plumbers'], [/^(electricians?|electrical)$/, /electric/i, 'Electricians'], [/^(roofers?|roofing)$/, /roof/i, 'Roofers'],
  [/^(hvac|ac|heating|cooling)$/, /hvac|air cond|heating|cooling|a\/c/i, 'HVAC'],
  [/^(contractors?|builders?|construction|remodel(ing|ers)?|renovations?|handym[ae]n)$/, /contract|construct|remodel|builder|renovat|handyman|cabinet|flooring|painting|painter/i, 'Contractors'],
  [/^(painters?|painting)$/, /paint/i, 'Painters'], [/^(landscapers?|landscaping|lawn|lawncare|trees?)$/, /landscap|lawn|tree|garden|irrigat/i, 'Landscaping'],
  [/^(cleaners?|cleaning|maids?|janitorial)$/, /clean|maid|janitor|pressure wash/i, 'Cleaning'], [/^(dentists?|dental)$/, /dent/i, 'Dentists'],
  [/^(doctors?|clinics?|medical|health|healthcare)$/, /doctor|clinic|medical|health|physician|urgent care|pediatric|therap/i, 'Medical'], [/^(chiropractors?|chiro)$/, /chiro/i, 'Chiropractors'],
  [/^(lawyers?|attorneys?|legal|law)$/, /law|attorney|legal/i, 'Lawyers'], [/^(realtors?|realty)$/, /real estate|realt/i, 'Real estate'],
  [/^(gyms?|fitness|yoga|pilates|crossfit|trainers?)$/, /gym|fitness|yoga|pilates|crossfit|martial|boxing|training|dance/i, 'Fitness'],
  [/^(churches|church|ministry|ministries)$/, /church|ministr|worship/i, 'Churches'], [/^(bakery|bakeries|bakers?|desserts?|donuts?|cakes?)$/, /bak|donut|dessert|cake|cookie|sweet/i, 'Bakeries'],
  [/^(coffee|cafes?|coffeeshops?)$/, /coffee|cafe|espresso|tea/i, 'Coffee'], [/^(boutiques?|clothing|apparel|fashion)$/, /boutique|cloth|apparel|fashion|shoe|jewel/i, 'Boutiques'],
  [/^(shops?|stores?|retail)$/, /shop|store|boutique|retail|market|gift/i, 'Shops'], [/^(pets?|vets?|veterinar(y|ians?)|groomers?|grooming|dogs?)$/, /pet|vet|groom|animal|dog|kennel/i, 'Pets'],
  [/^(insurance)$/, /insur/i, 'Insurance'], [/^(photographers?|photography)$/, /photo/i, 'Photographers'], [/^(florists?|flowers?)$/, /flor|flower/i, 'Florists'],
  [/^(daycares?|childcare|preschools?)$/, /daycare|child care|preschool|learning center/i, 'Daycares'], [/^(pest|exterminators?)$/, /pest|extermin/i, 'Pest control'],
  [/^(pools?)$/, /pool/i, 'Pools'], [/^(tattoos?)$/, /tattoo/i, 'Tattoo'], [/^(events?|venues?|weddings?)$/, /event|venue|wedding|party|reception/i, 'Events'],
  [/^(caterers?|catering)$/, /cater/i, 'Catering'], [/^(trucks?)$/, /truck/i, 'Food trucks'], [/^(bars?|pubs?|breweries|brewery|taverns?|lounges?)$/, /\bbar\b|pub|brew|tavern|lounge|wine|saloon/i, 'Bars'],
  [/^(hotels?|motels?|inns?|lodging)$/, /hotel|inn|motel|lodg|bed and breakfast/i, 'Hotels'], [/^(tutors?|tutoring|schools?)$/, /tutor|school|learning|academy/i, 'Schools'],
  [/^(accountants?|accounting|cpas?|tax|bookkeepers?)$/, /account|tax|bookkeep|cpa/i, 'Accountants'], [/^(movers?|moving)$/, /moving|movers/i, 'Movers'], [/^(storage)$/, /storage/i, 'Storage']
];
var RQ_STOP = ' a an the and or of in at on for to with that which who are is be show me find get give list all any our leads lead businesses business places place companies company ones people them their there please just some near around from by i want see need who what where ';
var RQ_EX = ['Hot verified', 'No website in Covington', 'Salons with an email', 'Not contacted within 5 miles', 'Talked on a cold call', 'Weak website restaurants', 'Replied'];
function rqOn(){ return !!(LV.req && LV.req.parts.length); }
function rqParse(text){
  var s = ' ' + nrm(text) + ' ', parts = [], R = { parts: parts, sort: null, limit: 0 };
  if (!s.trim()) return null;
  var take = function(re, fn){ var m = s.match(re); if (!m) return false; s = s.replace(re, ' '); fn(m); return true; };
  var add = function(key, label, test){ for (var i = parts.length - 1; i >= 0; i--) if (parts[i].key === key) parts.splice(i, 1); parts.push({ key: key, label: label, test: test }); };
  take(/ (top|first|only|just) (\d{1,3}) /, function(m){ R.limit = +m[2]; add('lim', 'Top ' + m[2], function(){ return true; }); });
  take(/ ((good|ok|okay|polite|best) (time )?to call( now)?|callable( now)?) /, function(){ add('pol', 'Good to call now', function(b){ return goodNow(b); }); });
  take(/ call ?backs?( due)?( today)? /, function(){ add('cb', 'Callbacks', function(b){ return b.nextWhy === 'callback' && !b.dnc; }); });
  take(/ prospects? /, function(){ add('pro', 'Prospects', function(b){ return b.outcome === 'prospect' && !b.dnc; }); });
  take(/ (left (a )?voice ?mails?|voice ?mails?( left)?) /, function(){ add('vm', 'Voicemail left', function(b){ return !!b.vmAt; }); });
  take(/ (dont call|do not call|dnc) /, function(){ add('dnc', 'Don\u2019t call', function(b){ return b.dnc; }); });
  take(/ (no|without|missing|dont have|doesnt have|lacks?|lacking|needs?|needing)( a| an| any)? (web ?sites?|sites?) /, function(){ add('ws', 'No website', function(b){ return b.ws === 'none'; }); }) ||
  take(/ (only (on )?facebook|facebook only|just facebook) /, function(){ add('ws', 'Facebook only', function(b){ return /facebook\.com/i.test(b.site || ''); }); }) ||
  take(/ (bad|weak|old|outdated|ugly|poor|slow|crappy|terrible|broken|low score)( web ?sites?| sites?)? /, function(){ add('ws', 'Weak website', function(b){ return b.ws === 'has' && b.q && b.q.score < 60; }); }) ||
  take(/ (needs? (a )?check|unsure|unclear|not sure) /, function(){ add('ws', 'Needs a check', function(b){ return b.ws === 'check'; }); }) ||
  take(/ (has|have|with|got)( a| an)? (web ?sites?|sites?) /, function(){ add('ws', 'Has a website', function(b){ return b.ws === 'has'; }); });
  take(/ (no|without|missing) e ?mails?( address(es)?)? /, function(){ add('em', 'No email', function(b){ return !b.email; }); }) ||
  take(/ ((with|has|have|got)( an?)? e ?mails?( address(es)?)?|emailable) /, function(){ add('em', 'Has email', function(b){ return !!b.email; }); });
  take(/ (no|without) (phones?|numbers?|phone numbers?) /, function(){ add('ph', 'No phone', function(b){ return !b.phone; }); }) ||
  take(/ (with|has|have|got)( an?)? (phones?|numbers?|phone numbers?) /, function(){ add('ph', 'Has phone', function(b){ return !!b.phone; }); });
  take(/ (no|without|not on) (instagram|insta|ig) /, function(){ add('ig', 'No Instagram', function(b){ return !b.ig; }); }) ||
  take(/ (on|with|has|have) (instagram|insta|ig) /, function(){ add('ig', 'On Instagram', function(b){ return !!b.ig; }); });
  take(/ (on|with|has|have) facebook /, function(){ add('fb', 'On Facebook', function(b){ return !!b.fb; }); });
  take(/ (owner known|know(n)? (the )?owners?|owners? names?|with (an? )?owners? name) /, function(){ add('ow', 'Owner known', function(b){ return !!b.owner; }); });
  take(/ (not|never|un) ?(been )?(contacted|reached|touched|called|emailed) | (fresh|untouched|brand new|new leads?) /, function(){ add('st', 'Not contacted', function(b){ return !b.status && !b.call && b.pipe !== 'skipped'; }); }) ||
  take(/ (replied|replies|responded|wrote back|interested) /, function(){ add('st', 'Replied', function(b){ return !!b.replied; }); }) ||
  take(/ (no answer|didnt answer|didnt pick up) /, function(){ add('st', 'No answer', function(b){ return b.call === 'noanswer'; }); }) ||
  take(/ (talked( to| with)?|picked up|answered)( on (a |the )?(cold )?calls?)? /, function(){ add('st', 'Talked', function(b){ return b.call === 'answered'; }); }) ||
  take(/ on (my |the |a )?call sheets? /, function(){ add('st', 'On call sheet', function(b){ return b.call === 'sheet'; }); }) ||
  take(/ (cold ?called|cold calls?|called) /, function(){ add('st', 'Cold called', function(b){ return b.call === 'answered' || b.call === 'noanswer'; }); }) ||
  take(/ (in outreach|being emailed|emailed) /, function(){ add('st', 'In outreach', function(b){ return b.status === 'outreach'; }); }) ||
  take(/ follow ?ups? /, function(){ add('st', 'Follow ups', function(b){ return b.status === 'followup'; }); }) ||
  take(/ contacted /, function(){ add('st', 'Contacted', function(b){ return !!b.status || !!b.call; }); }) ||
  take(/ clients? /, function(){ add('st', 'Clients', function(b){ return b.status === 'client'; }); }) ||
  take(/ (ignored|skipped) /, function(){ add('st', 'Ignored', function(b){ return b.pipe === 'skipped'; }); }) ||
  take(/ flagged /, function(){ add('st', 'Flagged', function(b){ return b.flag; }); });
  var rv = take(/ (crest|verified|researched and verified) /, function(){ add('ver', 'Verified', function(b){ var r = resOf(b); return !!(r && r.verified); }); });
  var rh = take(/ hot( leads?)? /, function(){ add('hot', 'Hot', function(b){ var r = resOf(b); return !!(r && r.hot); }); });
  if (!rv && !rh) take(/ researched /, function(){ add('res', 'Researched', function(b){ return !!resOf(b); }); });
  take(/ (unassigned|not assigned) /, function(){ add('who', 'Unassigned', function(b){ return !b.assignee; }); }) ||
  take(/ (mine|my leads|my own|assigned to me) /, function(){ add('who', 'Mine', function(b){ return b.assignee === ME.id || mineToo(b) || b.calledBy === ME.id; }); });
  D.TEAM.forEach(function(p){ var fn = nrm(first(p.name)); if (!fn || fn.length < 3 || p.id === ME.id) return;
    take(new RegExp(' (assigned to |for )?' + fn + 's? '), function(){ add('who', first(p.name) + '’s', function(b){ return b.assignee === p.id || b.calledBy === p.id || b.touchedBy === p.id; }); }); });
  take(/ (within|under|less than|inside) (\d+(\.\d+)?) ?(mi|miles?) | (\d+(\.\d+)?) ?(mi|miles?)( away| radius| from me)? /, function(m){ var n = +(m[2] || m[5]); add('mi', 'Within ' + n + ' mi', function(b){ var d = b.dist != null ? b.dist : distOf(b); return d != null && d <= n; }); });
  take(/ (closest|nearest) /, function(){ R.sort = 'dist'; add('sort', 'Closest', function(){ return true; }); });
  take(/ (near ?by|close ?by|near me|close to me|around me|around here) /, function(){ add('mi', 'Within 5 mi', function(b){ var d = b.dist != null ? b.dist : distOf(b); return d != null && d <= 5; }); });
  take(/ scores? (under|below|less than|lower than) (\d+) /, function(m){ var n = +m[2]; add('sc', 'Score under ' + n, function(b){ return b.ws === 'has' && b.q && b.q.score < n; }); }) ||
  take(/ scores? (over|above|more than|higher than) (\d+) /, function(m){ var n = +m[2]; add('sc', 'Score over ' + n, function(b){ return b.ws === 'has' && b.q && b.q.score > n; }); });
  // towns: longest names first so "Abita Springs" wins over a bare word
  var towns = rqTowns(), hit = [];
  towns.forEach(function(t){ var k = ' ' + nrm(t) + ' ', k2 = ' ' + nrm(t).replace(/^saint /, 'st ').replace(/^st\.? /, 'st ') + ' ';
    if (s.indexOf(k) >= 0) { s = s.replace(k, ' '); hit.push(t); } else if (k2 !== k && s.indexOf(k2) >= 0) { s = s.replace(k2, ' '); hit.push(t); } });
  s.split(' ').forEach(function(w){ if (w.length < 4) return; var m = towns.filter(function(t){ return nrm(t).split(' ')[0] === w && nrm(t).indexOf(' ') > 0; }); if (m.length === 1 && hit.indexOf(m[0]) < 0) { hit.push(m[0]); s = s.replace(' ' + w + ' ', ' '); } });
  if (hit.length) add('town', hit.join(' or '), function(b){ return hit.indexOf(b.town) >= 0; });
  // business types: exact phrases first ("car wash" never means every car shop), then plain words, then the categories the leads carry
  var cats = rqCats(), ctests = [], clabels = [], ws = s.split(' ').filter(function(w){ return w && RQ_STOP.indexOf(' ' + w + ' ') < 0; }), F = specFind(ws);
  if (F.hits.length) {
    var inter = F.hits.reduce(function(a, h){ return a === null ? h.cats.slice() : a.filter(function(c){ return h.cats.indexOf(c) >= 0; }); }, null);
    var cset = inter.length ? inter : F.hits.reduce(function(a, h){ h.cats.forEach(function(c){ if (a.indexOf(c) < 0) a.push(c); }); return a; }, []);
    R.catWords = [].concat.apply([], F.hits.map(function(h){ return h.words; }));
    ctests.push({ test: function(c){ return cset.indexOf(c) >= 0; } });
    clabels.push(F.hits.map(function(h){ return h.words.join(' '); }).join(inter.length ? ' ' : ' or '));
    F.hits.forEach(function(h){ h.words.forEach(function(w){ s = s.replace(' ' + w + ' ', ' '); }); });
  }
  ws.forEach(function(w, i){ if (F.used[i]) return;
    for (var k = 0; k < RQ_SYN.length; k++) if (RQ_SYN[k][0].test(w)) { ctests.push(RQ_SYN[k][1]); clabels.push(RQ_SYN[k][2]); s = s.replace(' ' + w + ' ', ' '); (R.catWords = R.catWords || []).push(w); return; }
    var stem = w.replace(/(ies)$/, 'y').replace(/(es|s)$/, ''); if (stem.length < 4) return;
    var m = cats.filter(function(c){ return nrm(c).split(' ').some(function(x){ return x.indexOf(stem) === 0; }); });
    if (m.length) { var set = m.slice(); ctests.push({ test: function(c){ return set.indexOf(c) >= 0; } }); clabels.push(w); s = s.replace(' ' + w + ' ', ' '); (R.catWords = R.catWords || []).push(w); } });
  if (ctests.length) { var lab = clabels.join(' or '); add('cat', lab.charAt(0).toUpperCase() + lab.slice(1), function(b){ return ctests.some(function(t){ return t.test(b.cat); }); }); }
  // whatever is left is a name search
  var rest = s.split(' ').filter(function(w){ return w && w.length > 1 && RQ_STOP.indexOf(' ' + w + ' ') < 0 && !/^(website|websites|site|sites|email|emails|phone|leads?)$/.test(w); });
  // the rest goes to the keyword search: names, related words, typos
  R.words = rest; if (rest.length) add('q', '“' + rest.join(' ') + '”', function(){ return true; });
  return R;
}
var RQC = { towns: null, cats: null, n: 0 };
function rqFresh(){ if (RQC.n !== D.biz.length) { RQC.n = D.biz.length; RQC.towns = RQC.cats = null; } }
function rqTowns(){ rqFresh(); if (!RQC.towns) { var o = {}; D.biz.forEach(function(b){ if (b.town) o[b.town] = 1; }); RQC.towns = Object.keys(o).sort(function(a, b){ return b.length - a.length; }); } return RQC.towns; }
function rqCats(){ rqFresh(); if (!RQC.cats) { var o = {}; D.biz.forEach(function(b){ if (b.cat) o[b.cat] = 1; }); RQC.cats = Object.keys(o); } return RQC.cats; }
function rqList(){
  var R = LV.req, S = leadSets(), base = [].concat(S.new, S.followup, S.calls, S.working);
  var ign = R.parts.some(function(p){ return p.label === 'Ignored'; });
  var r = base.filter(function(b){ if (!ign && b.pipe === 'skipped') return false; for (var i = 0; i < R.parts.length; i++) if (!R.parts[i].test(b)) return false; return true; });
  var X = null; LV.why = {};
  if (R.words && R.words.length) { X = sxSearch(R.words); R.loose = X.loose; R.dym = X.dym; LV.why = X.why; r = r.filter(function(b){ return X.score[b.id] != null; }); }
  // a business type with no match falls back to searching names, so "wash" still finds "Wash Me Now"
  if (!r.length && R.catWords && R.catWords.length && !R.relaxed) { var R2 = { parts: R.parts.filter(function(p){ return p.key !== 'cat'; }), words: (R.words || []).concat(R.catWords), sort: R.sort, limit: R.limit, relaxed: true }; var keep = LV.req; LV.req = R2; var r2 = rqList(); LV.req = keep; R.loose = r2.length > 0; return r2; }
  r.forEach(distOf);
  var wsRank = { none: 0, check: 1, wait: 2, has: 3 };
  if (X && R.sort !== 'dist') { r.sort(function(a, b){ return X.score[b.id] - X.score[a.id] || !!b.replied - !!a.replied || (a.dist || 0) - (b.dist || 0); }); return R.limit ? r.slice(0, R.limit) : r; }
  r.sort(R.sort === 'dist' ? function(a, b){ return (a.dist == null ? 1e9 : a.dist) - (b.dist == null ? 1e9 : b.dist); } : function(a, b){ return !!b.replied - !!a.replied || wsRank[a.ws] - wsRank[b.ws] || (a.dist || 0) - (b.dist || 0); });
  return R.limit ? r.slice(0, R.limit) : r;
}
function rqBar(){
  if (!rqOn()) return '';
  var n = rqList().length, R = LV.req;
  return '<div class="rqbar"><div class="rqn"><b>' + fmtN(n) + '</b> ' + (n === 1 ? 'lead matches' : 'leads match') + '<button type="button" class="rqx" data-act="rqclear">Clear</button></div><div class="chips wrap">' +
    LV.req.parts.map(function(p){ return '<button type="button" class="chip on rqc" data-act="rqdrop" data-k="' + esc(p.key) + '" aria-label="Remove ' + esc(p.label) + '">' + esc(p.label) + ' <i>✕</i></button>'; }).join('') + '</div>' +
    (R.loose && n ? '<p class="rqnote">No lead matched every word, so these match some of them.</p>' : '') +
    (!n && R.dym && R.dym.length ? '<p class="rqnote">Did you mean <button type="button" class="lnk" data-act="sxgo" data-q="' + esc(R.dym.join(' ')) + '">' + esc(R.dym.join(' ')) + '</button>?</p>' : '') + '</div>';
}
function rqSet(q){ LV.q = q; LV.req = rqParse(q); LV.n = 40; var i = $('lq'); if (i && i.value !== q) i.value = q; refreshLeads(); }
ACT.rqtry = function(a){ var q = a.getAttribute('data-q'); if (view !== 'leads') { LV.q = q; LV.req = rqParse(q); LV.n = 40; go('leads'); } else rqSet(q); };
ACT.rqclear = function(){ rqSet(''); var i = $('lq'); if (i) i.focus(); };
ACT.rqdrop = function(a){ var k = a.getAttribute('data-k'); a.classList.add('bye');
  setTimeout(function(){ rqSet(LV.req.parts.filter(function(p){ return p.key !== k; }).map(function(p){ return p.label.replace(/[“”]/g, '').replace(/’s$/, 's'); }).join(' ').toLowerCase()); }, 160); };

/* ---------------------------------------------------------------- cold call sheet ---- */
function mySheet(){ var c = Date.now() - 16 * 36e5; return D.biz.filter(function(b){ return b.sheetBy === ME.id && !b.dnc && b.lead === 'local' && (!b.sheetAt || b.sheetAt > c); }); }
function calledToday(){ var t = dayStart(Date.now()); return D.biz.filter(function(b){ return b.calledBy === ME.id && b.calledAt >= t && (b.call === 'answered' || b.call === 'noanswer'); }); }
function canCall(){ return ROLE !== 'viewer' && ROLE !== 'guest' && (isOwner() || can('work') || can('outreach')); }
function callOut(b){ return D.OUT.filter(function(o){ return o.biz === b.id && /^call-/.test(o.variant); }).sort(function(x, y){ return x.step - y.step; }); }
function callTag(b){
  if (b.replied) return '<em class="hot">Replied</em> · ';
  var o = callOut(b), sent = o.filter(function(x){ return x.status === 'sent'; }).length, live = o.filter(function(x){ return ['review', 'approved', 'sending'].indexOf(x.status) >= 0; }).length;
  var e = !o.length ? (b.email ? '' : ' · no email') : live ? ' · email ' + Math.min(o.length, sent + 1) + ' of ' + o.length : ' · ' + sent + ' of ' + o.length + ' sent';
  return (b.vmAt ? '<span class="vmb" title="Voicemail left">🎙 ' + esc(shortDay(b.vmAt)) + '</span> ' : '') + '<em' + (b.call === 'answered' ? ' class="hot"' : '') + '>' + (b.dnc ? 'Don\u2019t call' : b.call === 'answered' ? (CALL_OUT[b.outcome] || 'Talked') : 'No answer') + '</em>' + esc(e) + (b.nextAt && !b.dnc ? ' · ' + esc(nextLabel(b)) : '') + ' · ';
}
function callsHead(){
  var me = mySheet().length, A = leadSets().calls, talk = 0, na = 0, rep = 0;
  A.forEach(function(b){ if (b.replied) rep++; if (b.call === 'answered') talk++; else na++; });
  return (canCall() ? '<button type="button" class="cshead" ' + (me ? 'data-go="calls"' : 'data-act="cgrab"') + '><span class="csic">' + ic('phone', 2) + '</span><span class="t"><b>' + (me ? me + ' to call · Start calling' : 'Grab 25 to call') + '</b><small>' +
    (me ? 'Pick up where you left off' : 'Researched leads first, only ones it\u2019s polite to call right now') + '</small></span>' + ic('chev', 2) + '</button>' : '') +
    (A.length ? '<div class="csstats"><div><b data-count="' + talk + '">' + talk + '</b>talked</div><div><b data-count="' + na + '">' + na + '</b>no answer</div><div><b data-count="' + rep + '">' + rep + '</b>replied</div></div>' : '');
}
async function refetchBiz(ids){ var r = await sb.from('businesses').select(LIGHT).in('id', ids); if (r.error) { toast(niceErr(r.error), true); return []; } (r.data || []).forEach(upsertBiz); return r.data || []; }
ACT.csadd = async function(a){ var b = B(a.getAttribute('data-id'));
  if (b.dnc) return toast(b.name + ' asked not to be called', true);
  var ok = await saveBiz(b, { call_status: b.call || 'sheet', call_sheet_by: ME.id, call_sheet_at: new Date().toISOString() }, b.name + ' is on your call sheet');
  if (ok) { buildNav(); if (view === 'leads') refreshLeads(); }
};
ACT.csdrop = async function(a){ var b = B(a.getAttribute('data-id')), r = a.closest('.csrow'); if (r) r.classList.add('gone');
  var x = await sb.rpc('drop_from_call_sheet', { b: b.id });
  if (x.error) { if (r) r.classList.remove('gone'); return toast(niceErr(x.error), true); }
  b.call = null; b.sheetBy = null; setTimeout(function(){ if (view === 'calls') rerender(); }, 260);
  undoToast(b.name + ' is off your sheet', function(){ saveBiz(b, { call_status: 'sheet', call_sheet_by: ME.id, call_sheet_at: new Date().toISOString() }).then(function(){ if (view === 'calls') rerender(); }); });
};
function senderFirst(){ var ib = myInbox(); return first(ib && ib.status === 'connected' ? ME.name : ownerP().name); }

/* ---------------------------------------------------------------- client onboarding ---- */
var SVC = [
  { k: 'site', n: 'Website', d: 'Designed, built and launched', i: 'globe' },
  { k: 'care', n: 'Website care', d: 'Hosting, updates and small edits', i: 'refresh' },
  { k: 'shoot', n: 'Photoshoot', d: 'Photos of the place, the work and the team', i: 'photo' },
  { k: 'video', n: 'Promo video', d: 'Short video cut to a song', i: 'vid' },
  { k: 'ig', n: 'Instagram', d: 'Posts and stories every month', i: 'ig' },
  { k: 'gbp', n: 'Google profile', d: 'Listing set up and polished', i: 'pin' },
  { k: 'reviews', n: 'Review booster', d: 'Texts that ask happy customers for reviews', i: 'star' }];
var SVCK = {}; SVC.forEach(function(s){ SVCK[s.k] = s; });
var OSTEPS = [
  { k: 'welcome', g: 'Kickoff', n: 'Send the welcome email', h: 'Tells them what happens next and what we need' },
  { k: 'kickoff', g: 'Kickoff', n: 'Hold the kickoff call', h: 'Learn what they want, who it’s for, what they love and hate' },
  { k: 'paid', g: 'Kickoff', n: 'First payment in', money: true },
  { k: 'logo', g: 'Get from them', n: 'Logo and brand colors', need: 'Your logo (any file works) and your colors if you have them', svc: ['site', 'video', 'ig', 'gbp'] },
  { k: 'info', g: 'Get from them', n: 'Hours, services and prices', need: 'Your hours, the services you offer and any prices you want listed', svc: ['site', 'gbp'] },
  { k: 'domain', g: 'Get from them', n: 'Domain login, or pick a new one', need: 'Your domain login, or tell me if you need a new one', svc: ['site', 'care'] },
  { k: 'photos', g: 'Get from them', n: 'Their favorite photos', need: 'Any photos you love of the place, your work or your team', svc: ['site', 'ig'] },
  { k: 'gacc', g: 'Get from them', n: 'Google profile manager access', need: 'Manager access to your Google Business Profile', svc: ['gbp', 'reviews'] },
  { k: 'social', g: 'Get from them', n: 'Instagram and Facebook access', need: 'Access to your Instagram and Facebook', svc: ['ig'] },
  { k: 'shootday', g: 'Make it', n: 'Photoshoot done', svc: ['shoot'] },
  { k: 'photosout', g: 'Make it', n: 'Photos delivered', svc: ['shoot'] },
  { k: 'mockup', g: 'Make it', n: 'They approve the mockup', svc: ['site'] },
  { k: 'live', g: 'Make it', n: 'Website live', svc: ['site'] },
  { k: 'videoout', g: 'Make it', n: 'Promo video delivered', svc: ['video'] },
  { k: 'gbpdone', g: 'Make it', n: 'Google profile updated', svc: ['gbp'] },
  { k: 'posts', g: 'Make it', n: 'First posts scheduled', svc: ['ig'] },
  { k: 'revtext', g: 'Make it', n: 'Review texts running', svc: ['reviews'] },
  { k: 'walk', g: 'Wrap up', n: 'Walk them through everything' },
  { k: 'ask', g: 'Wrap up', n: 'Ask for a review or a referral' }];
var OFFERS = ['Free mockup', 'Cold call', 'Photoshoot', 'Referral', 'Walk-in', 'Instagram'];
function onbSteps(c){ return OSTEPS.filter(function(s){ if (s.money && !seesMoney()) return false; return !s.svc || s.svc.some(function(k){ return c.svc.indexOf(k) >= 0; }); }); }
function onbPct(c){ var st = onbSteps(c), d = st.filter(function(s){ return c.steps[s.k]; }).length; return { done: d, total: st.length, pct: Math.round(d / Math.max(1, st.length) * 100), next: st.filter(function(s){ return !c.steps[s.k]; })[0] || null }; }
function onbCount(){ return D.CLIENTS.filter(function(c){ return c.st === 'onboarding' || c.st === 'building'; }).length; }
function cliOf(b){ return D.CLIENTS.filter(function(c){ return c.biz === b.id; })[0] || null; }
function cliName(c){ var b = c.biz ? B(c.biz) : null; return (b && b.name) || c.name || 'Client'; }
function canSeeCli(c){ return isOwner() || c.by === ME.id; }
var CSTL = { onboarding: 'Onboarding', building: 'Building', active: 'Live', paused: 'Paused', ended: 'Ended' };

var ONB = null;
function onbNew(bizId){
  var b = bizId ? B(bizId) : null;
  ONB = { step: b ? 1 : 0, fixed: !!b, biz: b ? b.id : null, name: '', svc: b && b.ws !== 'has' ? ['site', 'care'] : [], q: '',
    c: { name: b && b.owner ? b.owner.name : '', role: 'Owner', phone: b ? b.phone : '', email: b && b.email ? b.email.addr : '', how: 'Text', when: 'Afternoons' },
    by: b ? (b.calledBy || b.touchedBy || b.assignee || ME.id) : ME.id, offer: b && b.call ? 'Cold call' : 'Free mockup', kick: '', shoot: '', notes: '', setup: '', mo: '' };
  if (b && cliOf(b)) { clientOpen(cliOf(b).id); return; }
  onbShow();
}
ACT.onbstart = function(a){ onbNew(a.getAttribute('data-id')); };
ACT.addclient = function(){ onbNew(null); };
function onbShow(dir){
  var p = openSheet('<div class="onb ' + (dir === -1 ? 'back' : 'fwd') + '">' + onbHtml() + '</div>', 'sheet'); p.classList.add('wide');
  var q = $('onbQ'); if (q) { q.addEventListener('input', function(){ ONB.q = q.value; $('onbR').innerHTML = onbRes(); }); setTimeout(function(){ if (!('ontouchstart' in window)) q.focus(); }, 300); }
}
var ONBT = ['Who said yes?', 'What are they getting?', 'Who do we talk to?', 'How it started, and kickoff', 'Look it over'];
function onbHtml(){
  var s = ONB.step, h = '<div class="onbtop"><span>' + (s ? 'Step ' + s + ' of 4' : 'New client') + '</span><div class="onbbar"><i style="width:' + (s / 4 * 100) + '%"></i></div></div>';
  h += '<h2>' + ONBT[s] + '</h2>' + (ONB.biz && s ? '<p class="onbfor">' + esc(B(ONB.biz).name) + '</p>' : ONB.name && s ? '<p class="onbfor">' + esc(ONB.name) + '</p>' : '');
  h += '<div class="onbbody">' + [onb0, onb1, onb2, onb3, onb4][s]() + '</div>';
  var back = s > (ONB.fixed ? 1 : 0);
  h += '<div class="onbnav">' + (back ? '<button class="btn ghost" data-act="onbback" type="button">Back</button>' : '<button class="btn ghost" data-act="close" type="button">Cancel</button>') +
    (s === 0 ? '' : s < 4 ? '<button class="btn flame" data-act="onbnext" type="button">Next</button>' : '<button class="btn flame" data-act="onbcreate" type="button">Create client</button>') + '</div>';
  return h;
}
function onbRes(){
  var q = nrm(ONB.q), L = D.biz.filter(function(b){ return b.lead === 'local' && b.status !== 'client'; }), r;
  if (q.length >= 2) r = L.filter(function(b){ return nrm(b.name).indexOf(q) >= 0; }).slice(0, 8);
  else r = L.filter(function(b){ return b.replied || b.call === 'answered' || b.status === 'followup'; }).sort(function(a, b){ return !!b.replied - !!a.replied || (b.calledAt || b.sentAt || 0) - (a.calledAt || a.sentAt || 0); }).slice(0, 6);
  var h = q.length < 2 && r.length ? '<div class="lab">Likely ones</div>' : '';
  h += r.map(function(b){ return '<button type="button" class="onbpick" data-act="onbpick" data-id="' + b.id + '"><span class="t"><b>' + esc(b.name) + '</b><small>' + esc([b.cat, b.town].filter(Boolean).join(' · ')) +
    (b.replied ? ' · <em class="hot">replied</em>' : b.call === 'answered' ? ' · <em>talked on a call</em>' : '') + '</small></span>' + ic('chev', 2) + '</button>'; }).join('');
  if (q.length >= 2 && !r.length) h += '<p class="faint small" style="margin:10px 2px">No lead by that name.</p>';
  if (q.length >= 2) h += '<button type="button" class="onbpick add" data-act="onbnewname"><span class="t"><b>Add “' + esc(ONB.q.trim()) + '” as a new client</b><small>Not in the app yet</small></span>' + ic('plus', 2) + '</button>';
  return h;
}
function onb0(){ return '<form class="usearch onbs" onsubmit="return false">' + ic('search', 2) + '<input class="txt" id="onbQ" type="search" placeholder="Business name" autocomplete="off" value="' + esc(ONB.q) + '" aria-label="Business name"></form><div id="onbR">' + onbRes() + '</div>'; }
function onb1(){
  return '<p class="onbhint">Tap everything they signed up for. The checklist builds itself from this.</p><div class="svcgrid">' + SVC.map(function(s, i){ var on = ONB.svc.indexOf(s.k) >= 0;
    return '<button type="button" class="svc' + (on ? ' on' : '') + '" data-act="onbsvc" data-k="' + s.k + '" aria-pressed="' + on + '" style="--i:' + i + '"><span class="svci">' + ic(s.i, 1.9) + '</span><b>' + s.n + '</b><small>' + s.d + '</small><span class="svck">' + tickSvg() + '</span></button>'; }).join('') + '</div>';
}
function chipRow(f, opts, cur){ return '<div class="chips wrap">' + opts.map(function(o){ var v = typeof o === 'string' ? o : o[0], l = typeof o === 'string' ? o : o[1];
  return '<button type="button" class="chip' + (cur === v ? ' on' : '') + '" data-act="onbchip" data-f="' + f + '" data-v="' + esc(v) + '">' + esc(l) + '</button>'; }).join('') + '</div>'; }
function onb2(){ var c = ONB.c;
  return '<label class="lb" for="ocN">Name</label><input class="txt" id="ocN" value="' + esc(c.name) + '" placeholder="Who signs off on things" autocomplete="off">' +
    '<div class="row2"><div><label class="lb" for="ocR">Role</label><input class="txt" id="ocR" value="' + esc(c.role) + '" placeholder="Owner"></div><div><label class="lb" for="ocP">Cell</label><input class="txt" id="ocP" type="tel" inputmode="tel" value="' + esc(c.phone) + '"></div></div>' +
    '<label class="lb" for="ocE">Email</label><input class="txt" id="ocE" type="email" inputmode="email" value="' + esc(c.email) + '" autocomplete="off">' +
    '<label class="lb">Best way to reach them</label>' + chipRow('how', ['Text', 'Call', 'Email'], c.how) +
    '<label class="lb">Best time</label>' + chipRow('when', ['Mornings', 'Afternoons', 'Evenings'], c.when);
}
function onb3(){
  var team = D.TEAM.filter(function(p){ return p.status === 'active' && p.dbRole !== 'viewer'; }).map(function(p){ return [p.id, p.id === ME.id ? 'Me' : first(p.name)]; });
  return '<label class="lb">Who closed it</label>' + chipRow('by', team, ONB.by) +
    '<label class="lb">What won them over</label>' + chipRow('offer', OFFERS, ONB.offer) +
    '<div class="row2 dt"><div><label class="lb" for="okK">Kickoff call</label><input class="txt" id="okK" type="datetime-local" value="' + esc(ONB.kick) + '"></div>' +
    (ONB.svc.indexOf('shoot') >= 0 ? '<div><label class="lb" for="okS">Photoshoot</label><input class="txt" id="okS" type="datetime-local" value="' + esc(ONB.shoot) + '"></div>' : '<div></div>') + '</div>' +
    (seesMoney() ? '<div class="row2"><div><label class="lb" for="okU">Setup $</label><input class="txt" id="okU" inputmode="decimal" value="' + esc(ONB.setup) + '" placeholder="0"></div><div><label class="lb" for="okM">Monthly $</label><input class="txt" id="okM" inputmode="decimal" value="' + esc(ONB.mo) + '" placeholder="0"></div></div>' : '') +
    '<label class="lb" for="okN">Notes</label><textarea class="txt" id="okN" rows="2" placeholder="Anything we promised them">' + esc(ONB.notes) + '</textarea>';
}
function onb4(){
  var c = { svc: ONB.svc, steps: {} }, st = onbSteps(c), g = {};
  st.forEach(function(s){ (g[s.g] = g[s.g] || []).push(s); });
  var when = function(v){ return v ? new Date(v).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : ''; };
  var rows = [['Getting', ONB.svc.map(function(k){ return SVCK[k].n; }).join(', ')], ['Contact', [ONB.c.name, ONB.c.role].filter(Boolean).join(', ') + (ONB.c.phone ? '<br>' + esc(ONB.c.phone) : '') + (ONB.c.email ? '<br>' + esc(ONB.c.email) : '')],
    ['Reach them', esc(ONB.c.how + ', ' + ONB.c.when.toLowerCase())], ['Closed by', esc(first(P(ONB.by).name || ME.name)) + ' · ' + esc(ONB.offer)]];
  if (ONB.kick) rows.push(['Kickoff', esc(when(ONB.kick))]); if (ONB.shoot) rows.push(['Photoshoot', esc(when(ONB.shoot))]);
  if (seesMoney() && (+ONB.setup || +ONB.mo)) rows.push(['Deal', money(+ONB.setup || 0) + ' setup' + (+ONB.mo ? ' · ' + money(+ONB.mo) + '/mo' : '')]);
  return '<dl class="ukv onbsum">' + rows.map(function(r){ return '<dt>' + r[0] + '</dt><dd>' + (r[0] === 'Getting' || r[0] === 'Contact' ? r[1].split('<br>').map(function(x, i){ return i ? x : esc(x); }).join('<br>') : r[1]) + '</dd>'; }).join('') + '</dl>' +
    '<div class="onbplan"><b>' + st.length + ' steps to a happy client</b>' + Object.keys(g).map(function(k){ return '<div><span>' + esc(k) + '</span><small>' + g[k].map(function(s){ return esc(s.n); }).join(' · ') + '</small></div>'; }).join('') + '</div>' +
    (ONB.kick && ONB.biz ? '<p class="onbhint">The kickoff call goes on the calendar' + (ONB.shoot ? ', and so does the shoot' : '') + '.</p>' : '');
}
function onbRead(){
  var v = function(id){ var e = $(id); return e ? e.value.trim() : null; }, set = function(o, k, id){ var x = v(id); if (x !== null) o[k] = x; };
  set(ONB.c, 'name', 'ocN'); set(ONB.c, 'role', 'ocR'); set(ONB.c, 'phone', 'ocP'); set(ONB.c, 'email', 'ocE');
  set(ONB, 'kick', 'okK'); set(ONB, 'shoot', 'okS'); set(ONB, 'setup', 'okU'); set(ONB, 'mo', 'okM'); set(ONB, 'notes', 'okN');
}
ACT.onbpick = function(a){ ONB.biz = a.getAttribute('data-id'); var b = B(ONB.biz);
  ONB.c.name = ONB.c.name || (b.owner ? b.owner.name : ''); ONB.c.phone = b.phone || ''; ONB.c.email = b.email ? b.email.addr : ''; ONB.svc = b.ws !== 'has' ? ['site', 'care'] : [];
  ONB.by = b.calledBy || b.touchedBy || b.assignee || ME.id; if (b.call) ONB.offer = 'Cold call'; ONB.step = 1; onbShow(); };
ACT.onbnewname = function(){ ONB.name = ONB.q.trim(); ONB.biz = null; ONB.step = 1; onbShow(); };
ACT.onbsvc = function(a){ var k = a.getAttribute('data-k'), i = ONB.svc.indexOf(k); if (i >= 0) ONB.svc.splice(i, 1); else ONB.svc.push(k); a.classList.toggle('on', i < 0); a.setAttribute('aria-pressed', i < 0); };
ACT.onbchip = function(a){ var f = a.getAttribute('data-f'), v = a.getAttribute('data-v'); if (f === 'how' || f === 'when') ONB.c[f] = v; else ONB[f] = v;
  each(a.parentNode.querySelectorAll('.chip'), function(c){ c.classList.toggle('on', c === a); }); };
ACT.onbnext = function(){ onbRead();
  if (ONB.step === 1 && !ONB.svc.length) { toast('Pick at least one thing they’re getting', true); return; }
  if (ONB.step === 2 && ONB.c.email && !/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(ONB.c.email)) { toast('That email doesn’t look right', true); return; }
  ONB.step++; onbShow(1); };
ACT.onbback = function(){ onbRead(); ONB.step--; onbShow(-1); };
ACT.onbcreate = async function(a){
  onbRead(); a.disabled = true; a.textContent = 'Creating…';
  var b = ONB.biz ? B(ONB.biz) : null, iso = function(v){ var d = v ? new Date(v) : null; return d && !isNaN(d) ? d.toISOString() : null; };
  var row = { business_id: b ? b.id : null, name: b ? b.name : ONB.name, plan: ONB.svc.map(function(k){ return SVCK[k].n; }).join(' + '), setup_fee: seesMoney() ? (+ONB.setup || 0) : 0, monthly: seesMoney() ? (+ONB.mo || 0) : 0,
    closed_by: ONB.by || ME.id, offer: ONB.offer || null, since: ymd(Date.now()), status: 'onboarding', services: ONB.svc, contact: ONB.c, steps: {}, kickoff_at: iso(ONB.kick), notes: ONB.notes || null };
  var r = await sb.from('clients').insert(row).select().single();
  if (r.error) { a.disabled = false; a.textContent = 'Create client'; return toast(niceErr(r.error), true); }
  var c = mapClient(r.data); D.CLIENTS = D.CLIENTS.filter(function(x){ return x.id !== c.id; }); D.CLIENTS.unshift(c); if (typeof buildRev === 'function') buildRev();
  if (b && b.status !== 'client') await saveBiz(b, { pipeline: 'client' });
  if (b) { var bk = [[iso(ONB.kick), 'sales_call', 30, 'Kickoff call'], [iso(ONB.shoot), 'photoshoot', 120, 'Client photoshoot']];
    for (var i = 0; i < bk.length; i++) if (bk[i][0]) { var k = await sb.from('bookings').insert({ business_id: b.id, kind: bk[i][1], starts_at: bk[i][0], minutes: bk[i][2], assignee: ONB.by || ME.id, notes: bk[i][3], created_by: ME.id }).select().single();
      if (!k.error && !D.BOOK.some(function(x){ return x.id === k.data.id; })) { D.BOOK.push(mapBook(k.data)); D.BOOK.sort(function(x, y){ return x.at - y.at; }); } } }
  pushFeed({ kind: 'deal', text: 'signed on', biz: b ? b.id : null, amt: row.setup_fee + row.monthly });
  ONB = null; buildNav(); clientOpen(c.id, true);
  if (view === 'clients' || view === 'home') setTimeout(rerender, 400);
};

/* client page */
var CLI = { id: null };
function clientOpen(id, fresh){ CLI.id = id; var c = D.CLIENTS.filter(function(x){ return x.id === id; })[0]; if (!c) return;
  var p = openSheet(clientHtml(c, fresh), 'sheet'); p.classList.add('wide'); }
ACT.copen = function(a){ clientOpen(a.getAttribute('data-id')); };
function clientHtml(c, fresh){
  var b = c.biz ? B(c.biz) : {}, P_ = onbPct(c), st = onbSteps(c), g = {}, ct = c.contact || {}, phone = ct.phone || b.phone || '', email = ct.email || (b.email && b.email.addr) || '';
  st.forEach(function(s){ (g[s.g] = g[s.g] || []).push(s); });
  var h = '<div class="cliph' + (fresh ? ' fresh' : '') + '">' + (fresh ? '<div class="burst" aria-hidden="true">' + new Array(12).join('<i></i>') + '</div>' : '') +
    '<div class="eyebrow">' + esc(CSTL[c.st] || 'Client') + (c.since ? ' · since ' + esc(new Date(c.since).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })) : '') + '</div><h2>' + esc(cliName(c)) + '</h2>' +
    '<div class="svcchips">' + c.svc.map(function(k){ return SVCK[k] ? '<span>' + ic(SVCK[k].i, 1.9) + esc(SVCK[k].n) + '</span>' : ''; }).join('') + '</div></div>';
  h += '<div class="cliprog"><div class="bigring' + (P_.pct ? '' : ' zero') + '" style="--p:' + P_.pct + '"><svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="19" pathLength="100" class="bg"/><circle cx="22" cy="22" r="19" pathLength="100" class="fg" stroke-dasharray="100"/></svg><b>' + P_.pct + '<small>%</small></b></div>' +
    '<div class="grow"><b>' + (P_.next ? 'Next: ' + esc(P_.next.n) : 'Everything’s done') + '</b><small>' + P_.done + ' of ' + P_.total + ' steps' + (c.kick && c.kick > Date.now() ? ' · kickoff ' + esc(day(c.kick)) + ', ' + esc(hm(c.kick)) : '') + '</small>' +
    (P_.next ? '<button class="btn sm flame" data-act="ostep" data-k="' + P_.next.k + '" type="button" style="margin-top:10px">' + tickSvg() + 'Mark done</button>' : '') + '</div></div>';
  var tile = function(on, inner, attrs){ return on ? '<a class="atile" ' + attrs + '>' + inner + '</a>' : '<span class="atile off">' + inner + '</span>'; };
  h += '<div class="agrid">' + tile(!!phone, ic('phone', 2) + 'Call', 'href="tel:' + esc(phone.replace(/[^0-9+]/g, '')) + '"') +
    tile(!!phone, ic('text', 1.9) + 'Ask for stuff', 'href="' + esc(needSms(c, phone)) + '" data-act="cneed"') +
    tile(!!email, ic('mail', 1.9) + 'Welcome', 'href="' + esc(welcomeUrl(c, email)) + '" target="_blank" rel="noopener" data-act="cwelcome"') +
    (b.id && can('book') ? '<button type="button" class="atile" data-act="book" data-id="' + b.id + '">' + ic('cal', 1.9) + 'Book</button>' : tile(!!b.id, ic('go', 1.9) + 'Go', b.id ? 'href="' + esc(dirOf(b)) + '" target="_blank" rel="noopener"' : '')) + '</div>';
  Object.keys(g).forEach(function(k){ var L = g[k], d = L.filter(function(s){ return c.steps[s.k]; }).length;
    h += '<div class="ucard ogrp"><div class="lab">' + esc(k) + '<span>' + d + '/' + L.length + '</span></div>' + L.map(function(s){ var x = c.steps[s.k];
      return '<button type="button" class="ostep' + (x ? ' on' : '') + '" data-act="ostep" data-k="' + s.k + '" aria-pressed="' + !!x + '"><span class="ock2">' + tickSvg() + '</span><span class="t"><b>' + esc(s.n) + '</b><small>' +
        (x ? esc((x.by === ME.id ? 'You' : first(P(x.by).name || '')) + ' · ' + day(Date.parse(x.at))) : esc(s.h || (s.need ? 'Ask them for: ' + s.need.charAt(0).toLowerCase() + s.need.slice(1) : ''))) + '</small></span></button>'; }).join('') + '</div>'; });
  h += '<div class="ucard"><div class="lab">Contact<button class="lnk" data-act="cedit" type="button">Edit</button></div><dl class="ukv">' +
    [['Name', esc([ct.name, ct.role].filter(Boolean).join(', ')) || '<span class="faint">Not set</span>'], ['Cell', phone ? '<a href="tel:' + esc(phone.replace(/[^0-9+]/g, '')) + '">' + esc(phone) + '</a>' : '<span class="faint">None</span>'],
     ['Email', email ? esc(email) : '<span class="faint">None</span>'], ['Reach them', esc([ct.how, (ct.when || '').toLowerCase()].filter(Boolean).join(', ')) || '<span class="faint">Any way</span>']].map(function(r){ return '<dt>' + r[0] + '</dt><dd>' + r[1] + '</dd>'; }).join('') + '</dl></div>';
  if (seesMoney()) h += '<div class="ucard"><div class="lab">Deal<button class="lnk" data-act="cdeal" type="button">Edit</button></div><dl class="ukv"><dt>Setup</dt><dd>' + money(c.setup) + '</dd><dt>Monthly</dt><dd>' + (c.monthly ? money(c.monthly) : '–') + '</dd><dt>Closed by</dt><dd>' + esc(first(P(c.by).name || '')) + '</dd><dt>Won by</dt><dd>' + esc(c.offer || '') + '</dd></dl></div>';
  if (c.notes) h += '<div class="ucard"><div class="lab">Notes</div><p class="upitch">' + esc(c.notes) + '</p></div>';
  h += '<div class="lab ulab">Status</div>' + '<div class="chips wrap">' + ['onboarding', 'building', 'active', 'paused'].map(function(s){ return '<button type="button" class="chip' + (c.st === s ? ' on' : '') + '" data-act="cstat" data-s="' + s + '">' + CSTL[s] + '</button>'; }).join('') + '</div>' +
    (b.id ? '<button class="btn ghost block" data-act="biz" data-id="' + b.id + '" type="button" style="margin-top:16px">Open their lead page</button>' : '');
  return h;
}
function cliRepaint(fx){ var c = D.CLIENTS.filter(function(x){ return x.id === CLI.id; })[0], p = $('sheetPanel'); if (!c || !p || !$('sheet').classList.contains('on')) return;
  var y = p.scrollTop; p.innerHTML = '<div class="grab"></div>' + clientHtml(c); p.scrollTop = y;
  if (fx) { var e = p.querySelector('.ostep[data-k="' + fx + '"]'); if (e) e.classList.add('pop'); } }
async function cliSave(c, patch, msg){
  var r = await sb.from('clients').update(patch).eq('id', c.id).select().single();
  if (r.error) { toast(niceErr(r.error), true); return false; }
  var n = mapClient(r.data); for (var i = 0; i < D.CLIENTS.length; i++) if (D.CLIENTS[i].id === n.id) D.CLIENTS[i] = n;
  if (msg) toast(msg); return n;
}
ACT.ostep = async function(a){
  var c = D.CLIENTS.filter(function(x){ return x.id === CLI.id; })[0]; if (!c) return; var k = a.getAttribute('data-k');
  var steps = JSON.parse(JSON.stringify(c.steps || {})), on = !steps[k];
  if (on) steps[k] = { at: new Date().toISOString(), by: ME.id }; else delete steps[k];
  c.steps = steps; var P_ = onbPct(c), gather = onbSteps(c).filter(function(s){ return s.g === 'Get from them' || s.g === 'Kickoff'; }).every(function(s){ return steps[s.k]; });
  var st = c.st; if (P_.done === P_.total) st = 'active'; else if (st === 'active' || (st === 'onboarding' && gather)) st = gather ? 'building' : 'onboarding';
  cliRepaint(on ? k : null);
  var n = await cliSave(c, st !== c.st ? { steps: steps, status: st } : { steps: steps });
  if (!n) return; if (st !== c.st) toast(st === 'active' ? cliName(n) + ' is live. Ask them for a review.' : cliName(n) + ' moved to ' + CSTL[st].toLowerCase());
  if (on && P_.done === P_.total) cliRepaint(); buildNav();
};
ACT.cstat = async function(a){ var c = D.CLIENTS.filter(function(x){ return x.id === CLI.id; })[0]; if (await cliSave(c, { status: a.getAttribute('data-s') })) cliRepaint(); };
function needList(c){ return onbSteps(c).filter(function(s){ return s.need && !c.steps[s.k]; }).map(function(s){ return s.need; }); }
function needSms(c, phone){
  var ct = c.contact || {}, L = needList(c), me = first(ME.name);
  var t = 'Hey' + (ct.name ? ' ' + first(ct.name) : '') + ', it\'s ' + me + ' with Local Lift Web. ' + (L.length ? 'To get rolling I just need a few things:\n\n' + L.map(function(x){ return '• ' + x; }).join('\n') + '\n\nSend whatever you have here or to my email. Thanks!' : 'Just checking in. Anything you need from me?');
  return 'sms:' + String(phone || '').replace(/[^0-9+]/g, '') + '?&body=' + encodeURIComponent(t);
}
function welcomeUrl(c, email){
  var ct = c.contact || {}, L = needList(c), me = first(ME.name), ib = myInbox(), kick = c.kick && c.kick > Date.now() ? new Date(c.kick).toLocaleString('en-US', { weekday: 'long', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';
  var body = 'Hey' + (ct.name ? ' ' + first(ct.name) : '') + ',\n\nReally glad to be working with you. Here\'s how this goes:\n\n1. ' + (kick ? 'We hop on a quick kickoff call ' + kick : 'We hop on a quick kickoff call') + ' so I can learn what you want\n2. You send over the few things I need\n3. I build it and you approve it before anything goes live\n\n' +
    (L.length ? 'What I need from you:\n' + L.map(function(x){ return '• ' + x; }).join('\n') + '\n\nJust reply to this email with whatever you have.\n\n' : '') + me + '\nLocal Lift Web · (985) 400 7595\n586 Jessica Way, Covington, LA 70435';
  return 'https://mail.google.com/mail/?' + (ib && ib.email ? 'authuser=' + encodeURIComponent(ib.email) + '&' : realOwner() ? 'authuser=localliftwebsm@gmail.com&' : '') + 'view=cm&fs=1&to=' + encodeURIComponent(email) + '&su=' + encodeURIComponent('welcome to Local Lift Web') + '&body=' + encodeURIComponent(body);
}
ACT.cwelcome = function(){ var c = D.CLIENTS.filter(function(x){ return x.id === CLI.id; })[0]; if (!c || c.steps.welcome) return;
  setTimeout(function(){ var a = document.querySelector('.ostep[data-k="welcome"]'); if (a && !a.classList.contains('on')) { ACT.ostep(a); toast('Welcome email marked sent. Tap it again if you didn’t send it.'); } }, 600); };
ACT.cneed = function(){};
ACT.cedit = function(){ var c = D.CLIENTS.filter(function(x){ return x.id === CLI.id; })[0], ct = c.contact || {};
  ONB = { step: 2, c: JSON.parse(JSON.stringify(ct)), edit: c.id };
  var p = openSheet('<h2>Contact</h2>' + onb2() + '<div class="onbnav"><button class="btn ghost" data-act="cback" type="button">Back</button><button class="btn flame" data-act="csavec" type="button">Save</button></div>', 'sheet'); p.classList.add('wide'); };
ACT.csavec = async function(){ onbRead(); var c = D.CLIENTS.filter(function(x){ return x.id === CLI.id; })[0]; var n = await cliSave(c, { contact: ONB.c }, 'Contact saved'); ONB = null; if (n) clientOpen(n.id); };
ACT.cback = function(){ ONB = null; clientOpen(CLI.id); };
ACT.cdeal = function(){ var c = D.CLIENTS.filter(function(x){ return x.id === CLI.id; })[0];
  ONB = { by: c.by, offer: c.offer };
  var team = D.TEAM.filter(function(p){ return p.status === 'active'; }).map(function(p){ return [p.id, p.id === ME.id ? 'Me' : first(p.name)]; });
  var p = openSheet('<h2>Deal</h2><div class="row2"><div><label class="lb" for="okU">Setup $</label><input class="txt" id="okU" inputmode="decimal" value="' + (c.setup || '') + '"></div><div><label class="lb" for="okM">Monthly $</label><input class="txt" id="okM" inputmode="decimal" value="' + (c.monthly || '') + '"></div></div>' +
    '<label class="lb">Closed by</label>' + chipRow('by', team, c.by) + '<label class="lb">What won them over</label>' + chipRow('offer', OFFERS, c.offer) +
    '<div class="onbnav"><button class="btn ghost" data-act="cback" type="button">Back</button><button class="btn flame" data-act="csaved" type="button">Save</button></div>', 'sheet'); p.classList.add('wide'); };
ACT.csaved = async function(){ var c = D.CLIENTS.filter(function(x){ return x.id === CLI.id; })[0];
  var n = await cliSave(c, { setup_fee: +($('okU').value || 0) || 0, monthly: +($('okM').value || 0) || 0, closed_by: ONB.by, offer: ONB.offer }, 'Deal saved'); ONB = null; if (typeof buildRev === 'function') buildRev(); if (n) clientOpen(n.id); };

/* clients screen: onboarding board first, money underneath (owner only) */
var _cliMoney = VIEWS.clients;
VIEWS.clients = function(){
  var on = D.CLIENTS.filter(function(c){ return c.st === 'onboarding' || c.st === 'building'; }), live = D.CLIENTS.filter(function(c){ return c.st === 'active'; }), rest = D.CLIENTS.filter(function(c){ return c.st === 'paused' || c.st === 'ended'; });
  var h = '<button class="backlink" type="button" data-go="me">' + ic('back', 2.2) + 'Me</button><div class="uhead"><h1 class="display uh1">Clients</h1><button class="btn sm flame" data-act="addclient" type="button">' + ic('plus', 2.4) + 'New client</button></div>';
  if (!D.CLIENTS.length) h += emptyBox(ILL.done, 'No clients yet', 'When someone says yes, tap New client. It walks you through what they’re getting, who to talk to and everything we need from them.', '<button class="btn flame" data-act="addclient" type="button">Add your first client</button>');
  if (on.length) h += '<div class="lab ulab">Onboarding · ' + on.length + '</div><div class="cboard">' + on.map(cliCard).join('') + '</div>';
  if (live.length) h += '<div class="lab ulab">Live · ' + live.length + '</div><div class="cboard">' + live.map(cliCard).join('') + '</div>';
  if (rest.length) h += '<div class="lab ulab">Paused</div><div class="cboard">' + rest.map(cliCard).join('') + '</div>';
  if (seesMoney() && _cliMoney) { var m = _cliMoney(); m = m.replace(/^<button class="backlink"[\s\S]*?<\/button>/, '').replace(/^<div class="pane-h rv">[\s\S]*?\+ Add client<\/button><\/div>/, '');
    h += '<div class="lab ulab">Money</div><div class="climoney">' + m + '</div>'; }
  return h;
};
function cliCard(c, i){
  var P_ = onbPct(c);
  return '<button type="button" class="ccard" data-act="copen" data-id="' + c.id + '" style="--i:' + i + '"><div class="cct"><b>' + esc(cliName(c)) + '</b><span class="cst ' + c.st + '">' + esc(CSTL[c.st] || '') + '</span></div>' +
    '<div class="svcchips sm">' + c.svc.map(function(k){ return SVCK[k] ? '<span>' + ic(SVCK[k].i, 1.9) + esc(SVCK[k].n) + '</span>' : ''; }).join('') + '</div>' +
    '<div class="cbar"><i style="width:' + P_.pct + '%"></i></div><small>' + (P_.next ? 'Next: ' + esc(P_.next.n) : 'All done') + ' · ' + P_.done + '/' + P_.total + '</small></button>';
}

/* lead page: cold call history and client status */
function leadGrowHtml(b){
  var h = '';
  if (b.call === 'answered' || b.call === 'noanswer') { var o = callOut(b);
    h += '<div class="ucard"><div class="lab">Cold call</div><p class="upitch"><b>' + (b.call === 'answered' ? 'Talked' : 'No answer') + '</b> · ' + esc(b.calledBy === ME.id ? 'you' : first(P(b.calledBy).name || '')) + ', ' + esc(ago(b.calledAt)) + (b.callNote ? '<br>' + esc(b.callNote) : '') + '</p>' +
      (o.length ? '<div class="cstrack">' + o.map(function(x){ var s = x.status === 'sent' ? 'sent' : ['cancelled', 'failed', 'skipped'].indexOf(x.status) >= 0 ? 'stop' : 'wait';
        return '<div class="' + s + '"><i></i><span>' + (x.step === 1 ? 'Email' : 'Follow-up ' + (x.step - 1)) + '<small>' + (s === 'sent' ? 'sent ' + esc(ago(x.sentAt)) : s === 'stop' ? 'stopped' : x.after === Infinity ? 'waits for the one before' : x.after && x.after > Date.now() ? esc(day(x.after)) : x.status === 'review' ? 'needs approval' : 'next send window') + '</small></span></div>'; }).join('') + '</div>' : '') + '</div>'; }
  else if (b.call === 'sheet') h += '<div class="ucard"><div class="lab">Cold call</div><p class="upitch">On ' + esc(b.sheetBy === ME.id ? 'your' : first(P(b.sheetBy).name || 'a') + '’s') + ' call sheet.</p></div>';
  var c = cliOf(b);
  if (c && canSeeCli(c)) { var P_ = onbPct(c);
    h += '<button type="button" class="ucard ccard in" data-act="copen" data-id="' + c.id + '"><div class="cct"><b>Client · ' + esc(CSTL[c.st]) + '</b><span>' + P_.pct + '%</span></div><div class="cbar"><i style="width:' + P_.pct + '%"></i></div><small>' + (P_.next ? 'Next: ' + esc(P_.next.n) : 'All done') + '</small></button>'; }
  else if (!c && b.status !== 'client' && isOwner() && (b.replied || b.call === 'answered')) h += '<button type="button" class="ucard onbcta" data-act="onbstart" data-id="' + b.id + '"><span class="csic">' + ic('plus', 2.2) + '</span><span class="t"><b>They said yes?</b><small>Make them a client in four quick steps</small></span>' + ic('chev', 2) + '</button>';
  return h;
}

/* Today */
function growTasks(T, work){
  if (!work) return;
  if (isOwner()) { var pe = D.OUT.filter(function(o){ return o.variant === 'research' && o.status === 'review' && o.step === 1; }).length;
    var td = ymd(Date.now()), rt = Object.keys(D.RES).filter(function(k){ return D.RES[k].run_day === td; }), hv = rt.filter(function(k){ return D.RES[k].hot && D.RES[k].verified; }).length;
    if (pe || hv) T.push(task('mail', pe ? pe + ' personal email' + (pe === 1 ? '' : 's') + ' to read' : hv + ' hot lead' + (hv === 1 ? '' : 's') + ' researched', (hv ? hv + ' hot, verified lead' + (hv === 1 ? '' : 's') + ' today. ' : '') + 'Each one opens with something real about their business.', pe ? '<button class="btn sm flame" data-go="inbox" type="button">Read them</button>' : '<button class="btn sm ghost" data-act="rqtry" data-q="hot verified" type="button">See them</button>')); }
  var sh = canCall() ? mySheet().length : 0, ct = canCall() ? calledToday().length : 0;
  if (sh) T.push(task('phone', 'Cold calls: ' + sh + ' to call', ct ? ct + ' called today. Keep going.' : 'Your sheet is ready.', '<button class="btn sm flame" data-go="calls" type="button">Start calling</button>'));
  var cbd = canCall() ? callbacksToday().length : 0;
  if (cbd) T.push(task('phone', cbd + ' callback' + (cbd === 1 ? '' : 's') + ' due today', 'People who asked you to call back. They go to the top of your next 25.', '<button class="btn sm ghost" data-act="cgrab" type="button">Grab them</button>'));
  D.CLIENTS.filter(function(c){ return (c.st === 'onboarding' || c.st === 'building') && canSeeCli(c); }).slice(0, 3).forEach(function(c){ var P_ = onbPct(c); if (!P_.next) return;
    T.push(task('users', 'Onboarding ' + esc(cliName(c)), 'Next: ' + esc(P_.next.n) + ' · ' + P_.done + ' of ' + P_.total, '<button class="btn sm ghost" data-act="copen" data-id="' + c.id + '" type="button">Open</button>',
      '<div class="cbar mini"><i style="width:' + P_.pct + '%"></i></div>')); });
}
TABOF.calls = 'leads';

/* ---------------------------------------------------------------- swipe down to close any sheet ---- */
(function(){
  var S = null;
  function end(cancel){ if (!S) return; var s = S; S = null; if (!s.on) return;
    var v = s.dy / Math.max(1, Date.now() - s.t1), far = s.dy > Math.min(150, s.p.offsetHeight * .22) || (v > .55 && s.dy > 36);
    s.p.classList.remove('dragging'); s.p.style.transform = ''; s.sh.style.backgroundColor = '';
    if (!cancel && far) { s.p.classList.add('flung'); setTimeout(function(){ s.p.classList.remove('flung'); }, 500); closeSheet(s.sh.id); } }
  document.addEventListener('touchstart', function(e){
    S = null; if (e.touches.length !== 1) return;
    var sh = e.target.closest && e.target.closest('.sheet.on'); if (!sh || sh.id === 'confirm') return;
    var p = sh.querySelector('.panel'); if (!p || !p.contains(e.target) || window.innerWidth >= 1024) return;
    if (e.target.closest('input, textarea, select, .phs, .lphotos, .gmapw, .scroll, iframe')) return;
    var t = e.touches[0]; S = { p: p, sh: sh, x: t.clientX, y: t.clientY, top: p.scrollTop <= 0, on: false, dy: 0, t1: Date.now() };
  }, { passive: true });
  document.addEventListener('touchmove', function(e){
    if (!S) return; var t = e.touches[0], dx = t.clientX - S.x, dy = t.clientY - S.y;
    if (!S.on) {
      if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) { S = null; return; }
      if (dy < -4 || !S.top || S.p.scrollTop > 0) { S = null; return; }
      if (dy < 8) return;
      S.on = true; S.y = t.clientY; S.t1 = Date.now(); S.p.classList.add('dragging');
    }
    S.dy = Math.max(0, t.clientY - S.y); var d = S.dy < 0 ? 0 : S.dy;
    S.p.style.transform = 'translateY(' + d + 'px)';
    S.sh.style.backgroundColor = 'rgba(0,0,0,' + (0.62 * Math.max(0, 1 - d / 520)).toFixed(3) + ')';
    if (e.cancelable) e.preventDefault();
  }, { passive: false });
  document.addEventListener('touchend', function(){ end(false); });
  document.addEventListener('touchcancel', function(){ end(true); });
})();
/* ============================== calls: grab 25, call sessions, one tap logging ============================== */
IC.mic = '<path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>';
var CALL_OUT = { prospect: 'Prospect', neutral: 'Neutral', not_interested: 'Not interested', unhappy: 'Not happy to talk' };
var OBJ = [
  ['busy', 'Too busy', 'Totally get it. When’s a better time for a 2 minute call? I’ll put it on my calendar.'],
  ['have', 'Already have someone', 'Love that. Mind if I send a couple ideas anyway? No pressure, you can pass them along.'],
  ['price', 'How much?', 'Depends on what you need, most local spots start small. Easiest is a quick 15 minute sit down so I can give you a real number.'],
  ['info', 'Send me info', 'For sure. What’s the best email? I’ll keep it short.'],
  ['nosite', 'Don’t need a website', 'Fair. How do most new customers find you right now? Most people check Google before they ever call.'],
  ['hassite', 'Already have a website', 'Nice. When’s the last time it brought you a customer? I can take a quick look for free.'],
  ['later', 'Bad timing', 'No worries. When’s slower for you? I’ll call back then.']];

/* polite calling hours, Central time. Keep in step with private.call_windows in the database. */
var CALL_WHY = { food: 'Restaurants: between the lunch and dinner rush', trade: 'Trades: early morning or late afternoon', office: 'Offices: weekday business hours', shop: 'Shops: mid morning or afternoon' };
function callGroup(cat){ cat = String(cat || '');
  if (/(restaurant|cafe|café|coffee|\bbar\b|grill|pizza|bakery|food|diner|kitchen|bbq|barbecue|sushi|taco|catering|brew|\bpub\b|deli|ice cream|donut|seafood|po.?boy|snack|dessert|bistro|eatery|wings|burger|steak|crawfish)/i.test(cat)) return 'food';
  if (/(plumb|roof|hvac|air condition|heating|electric|contractor|construct|landscap|lawn|tree|pest|clean|pressure|paint|fenc|pool|remodel|handyman|concrete|moving|mover|towing|auto|mechanic|repair|garage|tire|weld|septic|gutter|floor|cabinet|carpent|glass|locksmith|drywall|siding|irrigation|excavat|paving|masonry|foundation|solar|appliance|car wash|detailing|body shop)/i.test(cat)) return 'trade';
  if (/(\blaw\b|lawyer|attorney|legal|insurance|accountant|accounting|\bcpa\b|\btax|real estate|realtor|\btitle\b|financ|\bbank|mortgage|consult|agency|marketing|architect|engineer|church|school|nonprofit|office|notary|investment|broker)/i.test(cat)) return 'office';
  return 'shop';
}
function callWin(g, dow){
  if (dow === 0) return [];
  if (g === 'food') return [[570, 660], [840, 990]];
  if (g === 'trade') return dow === 6 ? [[480, 660]] : [[480, 540], [930, 1080]];
  if (g === 'office') return dow === 6 ? [] : [[540, 690], [810, 990]];
  return dow === 6 ? [[600, 720]] : [[570, 690], [810, 1050]];
}
var CT_FMT = null;
function ctNow(t){
  try { CT_FMT = CT_FMT || new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' });
    var p = {}; CT_FMT.formatToParts(new Date(t)).forEach(function(x){ p[x.type] = x.value; });
    return { dow: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday), m: (+p.hour % 24) * 60 + (+p.minute) };
  } catch (e) { var d = new Date(t); return { dow: d.getDay(), m: d.getHours() * 60 + d.getMinutes() }; }
}
function politeOk(cat, t){ var c = ctNow(t || Date.now()); return callWin(callGroup(cat), c.dow).some(function(w){ return c.m >= w[0] && c.m < w[1]; }); }
function politeNext(cat, t){
  t = t || Date.now(); if (politeOk(cat, t)) return t;
  var c = ctNow(t), g = callGroup(cat);
  for (var d = 0; d < 9; d++) { var w = callWin(g, (c.dow + d) % 7);
    for (var i = 0; i < w.length; i++) if (d > 0 || w[i][0] > c.m) return t + ((d * 1440 + w[i][0] - c.m) * 60000) - (t % 60000); }
  return null;
}
function whenLabel(t){ var d = new Date(t), n = new Date(); var same = d.toDateString() === n.toDateString(), tom = new Date(n.getTime() + 864e5).toDateString() === d.toDateString();
  return (same ? '' : tom ? 'tomorrow ' : d.toLocaleDateString('en-US', { weekday: 'short' }) + ' ') + d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); }
function shortDay(t){ return new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); }
function nextLabel(b){
  if (!b.nextAt) return '';
  var d = shortDay(b.nextAt);
  return b.nextWhy === 'callback' ? 'Call back ' + whenLabel(b.nextAt) : b.nextWhy === 'cooldown60' ? 'Resting till ' + d : b.nextWhy === 'rest' ? 'Resting till ' + d : 'Next call ' + d;
}
function callbacksToday(){ var e = dayStart(Date.now()) + 864e5; return D.biz.filter(function(b){ return b.nextWhy === 'callback' && b.nextAt && b.nextAt < e && !b.dnc && b.sheetBy !== ME.id && (b.calledBy === ME.id || b.assignee === ME.id || isOwner()); }); }
function ownerFirst(b){ return b.owner && b.owner.name ? first(b.owner.name) : ''; }
function slowPhone(p){ var d = String(p || '').replace(/\D/g, '').slice(-10); return d.length === 10 ? d.slice(0, 3) + ' ' + d.slice(3, 6) + ' ' + d.slice(6) : p; }

/* ---------- my call history (for today's numbers and the streak) ---------- */
D.CALLS = D.CALLS || [];
async function loadCalls(){
  var r = await sb.from('call_log').select('id,business_id,caller,at,picked_up,voicemail,outcome,answered_by').eq('caller', ME.id).gte('at', new Date(Date.now() - 62 * 864e5).toISOString()).order('at', { ascending: false }).limit(2000);
  if (!r.error) { D.CALLS = r.data || []; CALLS_AT = Date.now(); }
}
var CALLS_AT = 0;
function callStats(since){
  var L = D.CALLS.filter(function(c){ return Date.parse(c.at) >= since; }), dials = 0;
  dials = L.length;
  return { dials: dials, picks: L.filter(function(c){ return c.picked_up; }).length, vms: L.filter(function(c){ return c.voicemail; }).length, pros: L.filter(function(c){ return c.outcome === 'prospect'; }).length };
}
function callStreak(){
  var days = {}; D.CALLS.forEach(function(c){ days[ymd(Date.parse(c.at))] = 1; });
  var n = 0, t = Date.now(); if (!days[ymd(t)]) t -= 864e5;
  while (days[ymd(t)]) { n++; t -= 864e5; } return n;
}

/* ---------- calls page: grab 25, the sheet, follow-ups ---------- */
VIEWS.calls = function(){
  var h = '<button class="backlink" type="button" data-go="leads">' + ic('back', 2.2) + 'Leads</button><div class="uhead"><h1 class="display uh1">Cold calls</h1></div>';
  if (!canCall()) return h + '<div class="lockmsg">' + ic('lock') + '<span>Your account can’t make calls. Ask Robert.</span></div>';
  if (Date.now() - CALLS_AT > 6e4) loadCalls().then(function(){ if (view === 'calls') { var s = $('cstrip'); if (s) s.outerHTML = callStrip(); } });
  h += callStrip();
  var to = sheetOrder(mySheet());
  if (!to.length) {
    var nx = ['restaurant', 'plumber', 'law office', 'salon'].map(function(c){ return politeNext(c); }).filter(Boolean).sort()[0];
    h += emptyBox(ILL.done, 'Ready when you are', 'Grab 25 businesses to call. Callbacks due today come first, then researched leads, and only ones it’s polite to call right now.' +
      (nx && nx > Date.now() + 6e4 ? ' Next good window: ' + whenLabel(nx) + '.' : ''), '<button class="btn flame" data-act="cgrab" type="button">' + ic('phone', 2) + 'Grab 25</button>');
  } else {
    var ok = to.filter(function(b){ return politeOk(b.cat); }).length;
    h += '<button class="btn flame block cstart" data-act="cstart" type="button">' + ic('phone', 2.2) + 'Start calling<small>' + to.length + ' on your list · ' + (ok ? ok + ' good to call now' : 'none good to call right now') + '</small></button>';
    h += '<div class="lab ulab">Your list · ' + to.length + (to.length < 25 ? '<button class="lnk" data-act="cgrab" type="button">Grab more</button>' : '') + '</div><div class="cslist">' + to.map(csRow2).join('') + '</div>';
  }
  h += followHtml();
  h += '<button class="btn ghost block" type="button" data-act="lfgo" data-f="calls" style="margin-top:14px">Every cold call and its emails</button>';
  return h;
};
function callStrip(){
  var s = callStats(dayStart(Date.now())), k = callStreak();
  return '<div class="cstrip" id="cstrip">' + [['dials', s.dials, 'calls'], ['picks', s.picks, 'picked up'], ['vms', s.vms, 'voicemails'], ['pros', s.pros, 'prospects']].map(function(x){
    return '<div><b data-count="' + x[1] + '">' + x[1] + '</b><small>' + x[2] + '</small></div>'; }).join('') + (k > 1 ? '<div class="streak"><b>' + k + '</b><small>day streak</small></div>' : '') + '</div>';
}
function sheetOrder(list){
  var now = Date.now();
  return list.slice().sort(function(a, b){
    var ca = a.nextWhy === 'callback' ? 0 : 1, cb = b.nextWhy === 'callback' ? 0 : 1, pa = politeOk(a.cat) ? 0 : 1, pb = politeOk(b.cat) ? 0 : 1;
    return ca - cb || pa - pb || (resRank ? resRank(b) - resRank(a) : 0) || (a.sheetAt || 0) - (b.sheetAt || 0) || a.name.localeCompare(b.name); });
}
function callBadges(b){
  var x = [];
  if (b.nextWhy === 'callback' && b.nextAt) x.push('<span class="cbadge cb">' + ic('clock', 2) + 'Call back ' + esc(whenLabel(b.nextAt)) + '</span>');
  if (b.attempts === 1) x.push('<span class="cbadge">Try 2 of 2</span>');
  if (b.vmAt) x.push('<span class="cbadge vm">🎙 ' + esc(shortDay(b.vmAt)) + '</span>');
  if (b.outcome === 'prospect') x.push('<span class="cbadge pro">Prospect</span>');
  return x.join('');
}
function politePill(b){
  if (politeOk(b.cat)) return '<span class="cpill ok">Good time now</span>';
  var n = politeNext(b.cat); return '<span class="cpill">' + (n ? 'Best ' + esc(whenLabel(n)) : 'Not today') + '</span>';
}
function csRow2(b, i){
  var o = ownerFirst(b);
  return '<button type="button" class="csrow c2" data-act="cstart" data-id="' + b.id + '" style="--i:' + Math.min(i, 14) + '"><span class="csn">' + (i + 1) + '</span><span class="t"><b>' + esc(b.name) + crestOf(b) + '</b>' +
    '<small>' + (o ? 'Ask for ' + esc(o) : 'Owner unknown') + ' · ' + esc([b.cat, b.town].filter(Boolean).join(' · ')) + '</small><span class="cbads">' + callBadges(b) + politePill(b) + '</span></span>' + ic('chev', 2) + '</button>';
}
function followHtml(){
  var mine = function(b){ return isOwner() || b.calledBy === ME.id || b.assignee === ME.id; };
  var G = [
    ['Callbacks', function(b){ return b.nextWhy === 'callback' && !b.dnc && b.sheetBy !== ME.id; }],
    ['Prospects', function(b){ return b.outcome === 'prospect' && !b.dnc && b.status !== 'client'; }],
    ['Warming up', function(b){ return b.nextWhy === 'warm' && b.outcome !== 'prospect' && !b.dnc; }],
    ['Resting 60 days', function(b){ return b.nextWhy === 'cooldown60' && b.nextAt > Date.now(); }],
    ['Resting 6 months', function(b){ return b.nextWhy === 'rest' && b.nextAt > Date.now(); }],
    ['Don’t call', function(b){ return b.dnc; }]];
  var h = '';
  G.forEach(function(g){
    var L = D.biz.filter(function(b){ return b.lead === 'local' && mine(b) && g[1](b); }).sort(function(a, b){ return (a.nextAt || 9e15) - (b.nextAt || 9e15); });
    if (!L.length) return;
    h += '<details class="cfu"' + (g[0] === 'Callbacks' || g[0] === 'Prospects' ? ' open' : '') + '><summary><b>' + g[0] + '</b><span>' + L.length + '</span></summary><div class="cfl">' +
      L.slice(0, 40).map(function(b){ return '<button type="button" class="cfr" data-act="biz" data-id="' + b.id + '"><span class="t"><b>' + esc(b.name) + '</b><small>' +
        esc([b.outcome ? CALL_OUT[b.outcome] : '', b.nextAt && !b.dnc ? nextLabel(b) : '', b.vmAt ? 'voicemail ' + shortDay(b.vmAt) : ''].filter(Boolean).join(' · ')) + '</small></span>' + ic('chev', 2) + '</button>'; }).join('') +
      (L.length > 40 ? '<p class="faint small">And ' + (L.length - 40) + ' more.</p>' : '') + '</div></details>';
  });
  return h ? '<div class="lab ulab">Follow-ups</div>' + h : '';
}
ACT.cgrab = async function(a){
  if (a) a.disabled = true;
  var r = await sb.rpc('grab_calls', { n: 25 });
  if (a) a.disabled = false;
  if (r.error) return toast(niceErr(r.error), true);
  var got = await sb.from('businesses').select(LIGHT).eq('call_sheet_by', ME.id).limit(60);
  (got.data || []).forEach(upsertBiz);
  var x = r.data || {};
  if (!x.count) toast(x.next_window ? 'Nobody’s polite to call right now. Next good window: ' + whenLabel(Date.parse(x.next_window)) : 'Nobody left to call right now', true);
  else toast(x.added ? x.added + ' added. ' + x.count + ' on your list.' : 'Your list is full: ' + x.count + ' to call.');
  buildNav(); if (view === 'calls') rerender(); else go('calls');
};

/* ---------- the session: one lead at a time ---------- */
var CS = null;
function csNew(id){
  var ids = sheetOrder(mySheet()).map(function(b){ return b.id; });
  CS = { ids: ids, i: Math.max(0, id ? ids.indexOf(id) : 0), start: Date.now(), n: { dials: 0, picks: 0, vms: 0, pros: 0, bad: 0 }, done: 0 };
  csReset();
}
function csReset(){ CS.step = 'brief'; CS.dialAt = 0; CS.picked = false; CS.who = null; CS.out = null; CS.obj = []; CS.cb = null; CS.book = null; CS.dnc = false; CS.owner = ''; CS.tries = 0; }
function csLead(){ return CS && CS.ids[CS.i] ? B(CS.ids[CS.i]) : null; }
ACT.cstart = function(a){ var id = a && a.getAttribute('data-id'); csNew(id); if (!CS.ids.length) return toast('Grab some leads first', true); go('dial'); };
TABOF.dial = 'leads';
VIEWS.dial = function(){
  if (!CS) csNew();
  var b = csLead();
  if (!b) return csSummary();
  var h = '<div class="dtop"><button class="backlink" type="button" data-act="cend">' + ic('x', 2.2) + 'End</button><span class="dpos">' + (CS.i + 1) + ' of ' + CS.ids.length + '</span><button class="lnk" data-act="cskip" type="button">Skip</button></div>' +
    '<div class="dbar"><i style="width:' + Math.round(CS.i / Math.max(1, CS.ids.length) * 100) + '%"></i></div>';
  h += '<div class="dcard" data-id="' + b.id + '">' + briefHtml(b) + '</div>';
  h += '<div class="dact" id="dact">' + stepHtml(b) + '</div>';
  return h;
};
function briefHtml(b){
  var r = resOf(b), o = ownerFirst(b), me = first(ME.name) || 'me', L = [], sg = (r && r.signals) || {};
  var h = '<div class="dname"><h2>' + esc(b.name) + crestOf(b, 1) + '</h2><small>' + esc([b.cat, b.town].filter(Boolean).join(' · ')) + '</small><div class="cbads">' + callBadges(b) + politePill(b) + '</div></div>';
  h += '<div class="downer' + (o ? '' : ' warn') + '">' + ic('users', 2) + (o ? '<span>Ask for <b>' + esc(b.owner.name) + '</b>' + (b.owner.src ? ' <small>(' + esc(b.owner.src) + ')</small>' : '') + '</span>' : '<span><b>Owner unknown.</b> Ask who the owner is and when they’re in.</span>') + '</div>';
  if (b.moment && b.momentAt > Date.now() - 30 * 864e5) L.unshift('<b class="mom">' + esc(MOMENT[b.moment] || 'Timely') + '</b> ' + esc(b.momentNote || ''));
  if (r && r.summary) L.push(esc(r.summary));
  if (r && r.since) L.push('Open since ' + esc(r.since));
  if (sg.google_rating != null) L.push(Number(sg.google_rating).toFixed(1) + '★ on Google' + (sg.google_reviews ? ' from ' + fmtN(sg.google_reviews) + ' reviews' : ''));
  if (sg.health_why) L.push(esc(sg.health_why));
  if (sg.press) L.push('In the news: ' + esc(sg.press));
  (r && Array.isArray(r.gaps) ? r.gaps.slice(0, 1) : []).forEach(function(g){ L.push('Gap: ' + esc(g)); });
  if (!r) { L.push(b.ws === 'none' ? 'No website we could find' : 'Website: ' + esc(wsShort(b))); if (b.email) L.push('Email on file'); }
  var hooks = r && Array.isArray(r.hooks) ? r.hooks.slice(0, 2) : [];
  h += '<ul class="dfacts">' + L.map(function(x){ return '<li>' + x + '</li>'; }).join('') + '</ul>';
  if (hooks.length) h += '<div class="lab">Talk about</div><ul class="dfacts hooks">' + hooks.map(function(k){ return '<li>' + esc(k.t || k) + '</li>'; }).join('') + '</ul>';
  h += '<div class="dopen"><div class="lab">Opener</div><p>“Hey, is this ' + esc(o || 'the owner') + '? This is ' + esc(me) + ', I’m a local web designer here in ' + esc(b.town || 'the Northshore') + '. ' +
    (b.ws === 'none' ? 'I noticed ' + esc(b.name) + ' doesn’t have a website yet and had a couple ideas.' : 'I had a couple ideas for how people find ' + esc(b.name) + ' online.') + '”</p></div>';
  var t = touches(b); if (t) h += '<div class="dtouch">' + ic('clock', 2) + '<span>' + t + '</span></div>';
  h += '<button class="lnk dobj" data-act="cobjs" type="button">' + ic('reply', 2) + 'If they say…</button>';
  return h;
}
function touches(b){
  var x = [], sent = D.OUT.filter(function(o){ return o.biz === b.id && o.status === 'sent'; }).length;
  if (sent) x.push(sent + ' email' + (sent === 1 ? '' : 's') + ' sent');
  if (b.calledAt) x.push('last call ' + shortDay(b.calledAt) + (b.call === 'answered' ? ' (' + (CALL_OUT[b.outcome] || 'talked') + ')' : ' (no answer)'));
  if (b.vmAt) x.push('voicemail ' + shortDay(b.vmAt));
  if (b.callNote) x.push('note: “' + esc(b.callNote) + '”');
  return x.length ? 'Before: ' + esc(x.join(' · ')).replace(/&amp;ldquo;|&amp;rdquo;/g, '') : '';
}
function vmHtml(b){
  var o = ownerFirst(b), ph = ME.phone;
  return '<div class="vmcard"><div class="lab">' + ic('mic', 2) + 'Voicemail script</div><p>“Hey, this is <b>' + esc(first(ME.name) || 'me') + '</b>. I was just looking for <b>' + esc(o || 'the owner') +
    '</b>, so whenever you get a chance call me back' + (ph ? ' at <b>' + esc(slowPhone(ph)) + '</b>' : '') + '.”</p>' +
    (o ? '' : '<small class="warn">No owner name on file yet. Ask for it next time someone picks up.</small>') +
    (ph ? '' : '<div class="vmph"><input class="txt" id="cmyPhone" type="tel" inputmode="tel" placeholder="Your phone number" autocomplete="tel"><button class="btn sm ghost" data-act="cphone" type="button">Save</button></div><small>Add your number so the script reads it out.</small>') + '</div>';
}
function qBtns(q, opts){ return '<div class="dq"><b>' + q + '</b><div class="dqb' + (opts.length > 2 ? ' many' : '') + '">' + opts.map(function(o){ return '<button type="button" class="btn ' + (o[2] || 'ghost') + '" data-act="' + o[0] + '"' + (o[3] ? ' data-v="' + o[3] + '"' : '') + '>' + o[1] + '</button>'; }).join('') + '</div></div>'; }
function badRow(){ return '<div class="dbad"><small>Problem with this lead?</small>' + [['wrong', 'Wrong number'], ['disconnected', 'Disconnected'], ['closed', 'Closed'], ['has_site', 'Has a website']].map(function(x){ return '<button type="button" class="chip" data-act="cbad" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>'; }
function dialBtn(b, label, n){
  if (!politeOk(b.cat)) { var nx = politeNext(b.cat); return '<div class="dlock">' + ic('lock', 2) + '<span><b>Not a polite time to call.</b> ' + esc(CALL_WHY[callGroup(b.cat)]) + '. ' + (nx ? 'Best ' + esc(whenLabel(nx)) + '.' : '') + '</span></div>'; }
  return '<a class="btn flame block dcall" href="' + esc(telOf(b)) + '" data-act="cdial" data-n="' + (n || 1) + '">' + ic('phone', 2.4) + label + '</a>';
}
function stepHtml(b){
  var s = CS.step;
  if (s === 'brief') return (b.attempts === 1 ? '<div class="dnote">Second try. If it goes to voicemail, read this.</div>' : '') + dialBtn(b, 'Call ' + esc(b.phone), 1) + (b.attempts === 1 ? vmHtml(b) : '') + '<div class="dsmall"><button class="lnk" data-act="clogno" type="button">Already called? Log it</button></div>';
  if (s === 'picked') return qBtns('Did they pick up?', [['cyes', 'Yes', 'flame'], ['cno', 'No']]) + badRow();
  if (s === 'redial') return '<div class="dnote">No answer. Call right back, people often pick up the second time.</div>' + dialBtn(b, 'Call again now', 2) + vmHtml(b) + '<div class="dsmall"><button class="lnk" data-act="cskip" type="button">Skip for now</button></div>';
  if (s === 'picked2') return qBtns('Pick up this time?', [['cyes', 'Yes', 'flame'], ['cno2', 'No']]) + vmHtml(b) + badRow();
  if (s === 'vmq') return qBtns('Did you leave a voicemail?', [['cvm', 'Yes', 'flame', '1'], ['cvmno', 'No']]) + vmHtml(b);
  if (s === 'vmretry') return '<div class="dnote">Call once more and leave this voicemail.</div>' + vmHtml(b) + dialBtn(b, 'Call to leave a voicemail', 3);
  if (s === 'vmq2') return qBtns('Voicemail left?', [['cvm', 'Yes', 'flame', '1'], ['cvm', 'Couldn’t, move on', 'ghost', '0']]);
  if (s === 'who') return qBtns('Who answered?', [['cwho', 'Owner', 'flame', 'owner'], ['cwho', 'Staff', 'ghost', 'staff']]) + badRow();
  if (s === 'staff') return '<div class="dq"><b>Get the owner’s name and when they’re in</b><input class="txt" id="cOwner" placeholder="Owner’s name" value="' + esc(b.owner ? b.owner.name : '') + '" autocomplete="off"></div>' +
    cbChips('When should we call back?') + '<button class="btn flame block" data-act="csave" type="button" style="margin-top:12px">Save</button><div class="dsmall"><button class="lnk" data-act="cwho" data-v="owner" type="button">The owner got on after all</button></div>';
  if (s === 'mood') return (b.owner ? '' : '<div class="dq"><b>Who did you talk to?</b><small>Their name helps every follow-up.</small><input class="txt" id="cOwner" placeholder="Owner\u2019s name" autocomplete="off" value="' + esc(CS.owner || '') + '"></div>') + qBtns('How did it go?', [['cmood', 'Prospect', 'flame', 'prospect'], ['cmood', 'Neutral', 'ghost', 'neutral'], ['cmood', 'Not interested', 'ghost', 'not_interested'], ['cmood', 'Not happy to talk', 'ghost', 'unhappy']]) +
    '<div class="dsmall"><button class="lnk danger" data-act="cdnc" type="button">They asked us not to call again</button></div>' + badRow();
  if (s === 'wrap') return wrapHtml(b);
  return '';
}
function cbChips(q){
  var opts = [['', 'No callback'], ['today', 'Later today'], ['am', 'Tomorrow morning'], ['pm', 'Tomorrow afternoon'], ['3d', 'In 3 days'], ['wk', 'Next week']];
  return '<div class="dq"><b>' + q + '</b><div class="chips wrap">' + opts.map(function(o){ return '<button type="button" class="chip' + ((CS.cbKey || '') === o[0] ? ' on' : '') + '" data-act="ccb" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') +
    '</div><input class="txt cdate" id="cbPick" type="datetime-local" aria-label="Pick a day and time" value=""></div>';
}
function wrapHtml(b){
  var pro = CS.out === 'prospect';
  var h = '<div class="dq"><b>What did they say?</b><small>Optional. Tap any that came up.</small><div class="chips wrap">' + OBJ.map(function(o){ return '<button type="button" class="chip' + (CS.obj.indexOf(o[0]) >= 0 ? ' on' : '') + '" data-act="cobj" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>' +
    (CS.obj.length ? '<div class="objans">' + CS.obj.map(function(k){ var o = OBJ.filter(function(x){ return x[0] === k; })[0]; return '<p><b>' + o[1] + '</b> ' + o[2] + '</p>'; }).join('') + '</div>' : '') + '</div>';
  if (CS.obj.indexOf('info') >= 0 && !b.email) h += '<div class="dq"><b>Their email</b><input class="txt" id="cEmail" type="email" inputmode="email" placeholder="name@business.com" autocomplete="off"></div>';
  if (pro) h += '<div class="dq"><b>Book it now?</b><div class="chips wrap">' + [['', 'Not yet'], ['sales_call', 'Meeting'], ['photoshoot', 'Photoshoot']].map(function(o){ return '<button type="button" class="chip' + ((CS.book ? CS.book.kind : '') === o[0] ? ' on' : '') + '" data-act="cbook" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>' +
    (CS.book ? '<input class="txt cdate" id="cBookAt" type="datetime-local" aria-label="When" value="' + esc(CS.book.at || '') + '">' : '<button class="btn sm ghost" data-act="bklink" data-id="' + b.id + '" type="button" style="margin-top:8px">' + ic('cal', 2) + 'Text them my booking link</button>') + '</div>';
  h += cbChips(pro ? 'Call them back?' : 'Call back?');
  h += '<button class="btn flame block" data-act="csave" type="button" style="margin-top:14px">Save and next</button>';
  return h;
}
function paint(){ var b = csLead(), d = $('dact'); if (!b || !d) return rerender(); d.innerHTML = stepHtml(b); d.classList.remove('in'); void d.offsetWidth; d.classList.add('in'); }
ACT.cdial = function(a){ CS.dialAt = Date.now(); CS.tries++; CS.n.dials++; var n = +a.getAttribute('data-n'); setTimeout(function(){ CS.step = n === 1 ? 'picked' : n === 2 ? 'picked2' : 'vmq2'; paint(); }, 400); };
ACT.clogno = function(){ CS.n.dials++; CS.tries++; CS.step = 'picked'; paint(); };
ACT.cyes = function(){ CS.picked = true; CS.n.picks++; CS.step = 'who'; paint(); };
ACT.cno = async function(a){
  var b = csLead(); a.disabled = true;
  if (b.attempts >= 1) { CS.step = 'vmq'; return paint(); }
  var r = await save({ picked: false }); if (!r) return;
  if (r.next === 'redial') { b.attempts = 1; CS.step = 'redial'; paint(); } else next();
};
ACT.cno2 = function(){ CS.step = 'vmq'; paint(); };
ACT.cvmno = function(){ CS.step = 'vmretry'; paint(); };
ACT.cvm = async function(a){ var v = a.getAttribute('data-v') === '1'; a.disabled = true; var r = await save({ picked: false, voicemail: v }); if (r) { if (v) CS.n.vms++; next(); } };
ACT.cwho = function(a){ CS.who = a.getAttribute('data-v'); CS.step = CS.who === 'staff' ? 'staff' : 'mood'; paint(); };
ACT.cmood = function(a){ var o = $('cOwner'); if (o) CS.owner = o.value.trim(); CS.out = a.getAttribute('data-v'); CS.step = 'wrap'; paint(); };
ACT.cobj = function(a){ var k = a.getAttribute('data-v'), i = CS.obj.indexOf(k); if (i >= 0) CS.obj.splice(i, 1); else CS.obj.push(k); keepInputs(paint); };
ACT.cbook = function(a){ var k = a.getAttribute('data-v'); CS.book = k ? { kind: k, at: CS.book && CS.book.at || '' } : null; keepInputs(paint); };
ACT.ccb = function(a){ CS.cbKey = a.getAttribute('data-v'); var p = $('cbPick'); if (p) p.value = ''; each(document.querySelectorAll('[data-act="ccb"]'), function(x){ x.classList.toggle('on', x === a); }); };
function keepInputs(fn){ var keep = {}; ['cOwner', 'cEmail', 'cBookAt', 'cbPick'].forEach(function(k){ var e = $(k); if (e) keep[k] = e.value; }); if (keep.cBookAt && CS.book) CS.book.at = keep.cBookAt; fn(); Object.keys(keep).forEach(function(k){ var e = $(k); if (e && keep[k]) e.value = keep[k]; }); }
function cbTime(){
  var p = $('cbPick'); if (p && p.value) return new Date(p.value).toISOString();
  var k = CS.cbKey || '', d = new Date(), at = function(days, h, m){ var x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + days, h, m || 0); return x.toISOString(); };
  if (k === 'today') return new Date(Date.now() + 3 * 36e5).toISOString();
  if (k === 'am') return at(1, 9, 30); if (k === 'pm') return at(1, 14, 30); if (k === '3d') return at(3, 10, 0); if (k === 'wk') return at(7, 10, 0);
  return null;
}
ACT.cdnc = async function(a){ a.disabled = true; CS.dnc = true; var o = $('cOwner'), p = { picked: true, who: CS.who || 'owner', outcome: 'unhappy', dnc: true }; if (o && o.value.trim()) p.owner_name = o.value.trim(); var r = await save(p); if (r) next(); };
ACT.cbad = async function(a){ a.disabled = true; var r = await save({ picked: CS.picked, bad: a.getAttribute('data-v') }); if (r) { CS.n.bad++; toast({ wrong: 'Wrong number noted. Research will look for the right one.', disconnected: 'Disconnected number noted. Research will look for a new one.', closed: 'Marked closed. It’s off every list.', has_site: 'Noted. We’ll check their website again.' }[a.getAttribute('data-v')]); next(); } };
ACT.csave = async function(a){
  var b = csLead(); a.disabled = true;
  var p = { picked: true, who: CS.who, outcome: CS.who === 'staff' ? null : CS.out, objections: CS.obj, callback_at: cbTime() };
  var on = $('cOwner'); if (on && on.value.trim()) p.owner_name = on.value.trim(); else if (CS.owner) p.owner_name = CS.owner;
  var em = $('cEmail'); if (em && /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(em.value.trim())) { await saveBiz(b, { email: em.value.trim().toLowerCase(), email_source: 'Cold call' }); }
  if (CS.book) {
    var w = $('cBookAt'), at = w && w.value ? new Date(w.value) : null;
    if (!at || isNaN(at)) { a.disabled = false; return toast('Pick a day and time for the ' + (CS.book.kind === 'photoshoot' ? 'photoshoot' : 'meeting'), true); }
    var k = await sb.from('bookings').insert({ business_id: b.id, kind: CS.book.kind, starts_at: at.toISOString(), minutes: CS.book.kind === 'photoshoot' ? 90 : 30, assignee: ME.id, notes: 'Booked on a cold call', created_by: ME.id }).select().single();
    if (k.error) { a.disabled = false; return toast(niceErr(k.error), true); }
    p.booked = true;
  }
  var r = await save(p); if (!r) { a.disabled = false; return; }
  if (CS.out === 'prospect') { CS.n.pros++; var firstToday = !D.CALLS.some(function(c){ return c.outcome === 'prospect' && Date.parse(c.at) >= dayStart(Date.now()) && c.business_id !== b.id; }); if (firstToday) celebrate(); }
  next();
};
async function save(p){
  var b = csLead(); p.b = b.id; if (CS.dialAt) p.secs = Math.round((Date.now() - CS.dialAt) / 1000);
  var r = await sb.rpc('call_log_save', { p: p });
  if (r.error) { toast(niceErr(r.error), true); paint(); return null; }
  D.CALLS.unshift({ business_id: b.id, caller: ME.id, at: new Date().toISOString(), picked_up: !!p.picked, voicemail: p.voicemail || null, outcome: p.outcome || null });
  await refetchBiz([b.id]);
  var ob = await sb.from('outbox').select('*').eq('business_id', b.id); (ob.data || []).forEach(function(x){ var o = byId(D.OUT, x.id); if (o) mapOut(x, o); else D.OUT.unshift(mapOut(x)); });
  var x = r.data || {};
  if (x.next === 'done' && !p.bad) toast(x.emails ? 'Saved. ' + (x.review ? x.emails + ' follow-up email' + (x.emails === 1 ? '' : 's') + ' wait in Outbox.' : 'Follow-up emails are set.') : x.next_why === 'callback' ? 'Saved. Callback ' + whenLabel(Date.parse(x.next_at)) + '.' : 'Saved.');
  return x;
}
function next(){ CS.done++; CS.i++; while (CS.i < CS.ids.length && (!B(CS.ids[CS.i]) || B(CS.ids[CS.i]).sheetBy !== ME.id)) CS.i++; csReset(); buildNav(); rerender(); window.scrollTo(0, 0); }
ACT.cskip = function(){ CS.i++; csReset(); rerender(); window.scrollTo(0, 0); };
ACT.cend = function(){ CS.i = CS.ids.length; rerender(); };
ACT.cphone = async function(){ var v = ($('cmyPhone') || {}).value || ''; if (String(v).replace(/\D/g, '').length < 10) return toast('That number looks short', true);
  var r = await sb.rpc('set_my_phone', { p: v }); if (r.error) return toast(niceErr(r.error), true); ME.phone = v; toast('Saved. Your number is in the script.'); paint(); };
ACT.cobjs = function(){ openSheet('<div class="eyebrow">During the call</div><h2>If they say…</h2><div class="objlist">' + OBJ.map(function(o){ return '<div class="ucard"><b>' + o[1] + '</b><p>' + o[2] + '</p></div>'; }).join('') + '</div>', 'sheet'); };
function celebrate(){
  var w = document.createElement('div'); w.className = 'cwin'; w.setAttribute('role', 'status');
  w.innerHTML = '<div class="burst" aria-hidden="true">' + new Array(13).join('<i></i>') + '</div><b>First prospect of the day</b><small>Keep it rolling.</small>';
  document.body.appendChild(w); setTimeout(function(){ w.classList.add('bye'); }, 2200); setTimeout(function(){ w.remove(); }, 2700);
}
function csSummary(){
  var m = Math.max(1, Math.round((Date.now() - CS.start) / 6e4)), n = CS.n;
  return '<div class="csum"><div class="eyebrow">Session done</div><h1 class="display uh1">' + (n.pros ? n.pros + ' prospect' + (n.pros === 1 ? '' : 's') : 'Nice work') + '</h1>' +
    '<div class="cstrip big">' + [[n.dials, 'calls'], [n.picks, 'picked up'], [n.vms, 'voicemails'], [n.pros, 'prospects']].map(function(x){ return '<div><b data-count="' + x[0] + '">' + x[0] + '</b><small>' + x[1] + '</small></div>'; }).join('') + '</div>' +
    '<p class="faint">' + m + ' minute' + (m === 1 ? '' : 's') + (callStreak() > 1 ? ' · ' + callStreak() + ' day streak' : '') + '</p>' +
    (mySheet().length ? '<button class="btn flame block" data-act="cstart" type="button">Keep going · ' + mySheet().length + ' left</button>' : '<button class="btn flame block" data-act="cgrab" type="button">Grab 25 more</button>') +
    '<button class="btn ghost block" data-go="calls" type="button" style="margin-top:10px">Back to calls</button></div>';
}
/* ============================== day: Start my day, reply tags, outbox rules, booking link, calendar sync, timely openers ============================== */
var RTAG = { interested: ['Interested', 'hot'], question: ['Asked a question', 'hot'], not_now: ['Not right now · back in 60 days', ''], wrong_person: ['Wrong person', ''], not_interested: ['Not interested', 'dim'], stop: ['Asked to stop', 'dim'], reply: ['Replied', ''] };
var MOMENT = { site_down: 'Website went down', domain_expiring: 'Domain expiring', just_opened: 'Just opened' };
function replyTagHtml(b){
  var t = RTAG[b.replyTag] || RTAG.reply;
  return '<div class="rtag"><button type="button" class="chip ' + t[1] + '" data-act="rtagset" data-id="' + b.id + '" aria-label="Change what kind of reply this is">' + esc(t[0]) + ' <i>' + ic('chev', 2) + '</i></button>' +
    (b.replyTag === 'wrong_person' && b.owner && b.owner.name ? '<small>Saved the owner: ' + esc(b.owner.name) + '</small>' : '') + '</div>';
}
ACT.rtagset = function(a){
  var b = B(a.getAttribute('data-id'));
  openSheet('<div class="eyebrow">' + esc(b.name) + '</div><h2>What kind of reply is it?</h2><p class="faint">The app sorted it by its words. Fix it if it guessed wrong.</p><div class="mlist">' +
    ['interested', 'question', 'not_now', 'wrong_person', 'not_interested', 'stop'].map(function(k){ return '<button type="button" class="mrow" data-act="rtagpick" data-id="' + b.id + '" data-v="' + k + '"><span class="t"><b>' + esc(RTAG[k][0].split(' · ')[0]) + '</b></span>' + (b.replyTag === k ? ic('check', 2.4) : '') + '</button>'; }).join('') + '</div>', 'sheet');
};
ACT.rtagpick = async function(a){
  var b = B(a.getAttribute('data-id')), k = a.getAttribute('data-v'), up = { reply_tag: k };
  if (k === 'interested' || k === 'question') { up.call_next_at = new Date().toISOString(); up.call_next_why = 'callback'; if (k === 'interested') up.call_outcome = 'prospect'; }
  if (k === 'not_now') { up.call_next_at = new Date(Date.now() + 60 * 864e5).toISOString(); up.call_next_why = 'warm'; }
  if (await saveBiz(b, up, 'Sorted as ' + RTAG[k][0].split(' · ')[0].toLowerCase())) { closeSheet('sheet'); rerender(); }
};

/* ---------- Start my day: one queue for everything ---------- */
function dayParts(){
  var me = ME.id, own = isOwner();
  var replies = D.ALERTS.filter(function(a){ var b = B(a.biz); return a.kind === 'reply' && !a.seen && b.id && (own || mineToo(b)) && b.replyTag !== 'stop' && b.replyTag !== 'not_interested'; });
  var cbs = canCall() ? callbacksToday().length + mySheet().filter(function(b){ return b.nextWhy === 'callback'; }).length : 0;
  var calls = canCall() ? D.biz.filter(goodNow).length : 0;
  var rev = (typeof obPool === 'function' ? obPool() : []).filter(function(o){ return o.status === 'review'; }).length;
  var book = D.BOOK.filter(function(k){ return k.at > Date.now() && k.at < dayStart(Date.now()) + 864e5 && (own || k.who === me); }).length;
  return { replies: replies, cbs: cbs, calls: calls, rev: rev, book: book };
}
function dayCard(){
  var p = dayParts(), n = p.replies.length + p.cbs + (p.rev ? 1 : 0);
  var bits = [p.replies.length ? p.replies.length + ' repl' + (p.replies.length === 1 ? 'y' : 'ies') : '', p.cbs ? p.cbs + ' callback' + (p.cbs === 1 ? '' : 's') : '', p.calls ? Math.min(p.calls, 25) + (p.calls > 25 ? '+' : '') + ' to call' : '', p.rev ? p.rev + ' to approve' : '', p.book ? p.book + ' booked today' : ''].filter(Boolean);
  return '<button type="button" class="daycard" data-go="day"><span class="dcic">' + ic('spark', 2.2) + '</span><span class="t"><b>Start my day</b><small>' + esc(bits.join(' · ') || 'Nothing waiting. Grab some calls.') + '</small></span>' + (n ? '<span class="dcn">' + n + '</span>' : '') + ic('chev', 2) + '</button>';
}
TABOF.day = 'home';
var DAY = { i: 0 };
VIEWS.day = function(){
  var p = dayParts();
  var steps = [
    { k: 'replies', t: 'Answer replies', n: p.replies.length, s: p.replies.length ? 'Interested people first. Call or reply while it\u2019s fresh.' : 'No new replies.', go: '<button class="btn flame" data-act="dayreplies" type="button">Open replies</button>' },
    { k: 'calls', t: 'Make your calls', n: p.cbs + Math.min(p.calls, 25), s: (p.cbs ? p.cbs + ' callback' + (p.cbs === 1 ? '' : 's') + ' first, then ' : '') + (p.calls ? 'businesses it\u2019s polite to call right now.' : 'nobody\u2019s polite to call right now.'), go: canCall() ? '<button class="btn flame" data-act="daycalls" type="button">' + ic('phone', 2) + 'Start calling</button>' : '' },
    { k: 'approve', t: 'Approve emails', n: p.rev, s: p.rev ? 'Spot checks and anything the rules held back.' : 'Nothing waiting for you.', go: '<button class="btn flame" data-act="dayapprove" type="button">Open the Outbox</button>' },
    { k: 'book', t: 'Today\u2019s bookings', n: p.book, s: p.book ? 'On your timeline with reminders.' : 'No meetings booked today yet.', go: '<button class="btn ghost" data-go="calendar" type="button">See the day</button>' }];
  var h = '<button class="backlink" type="button" data-go="home">' + ic('back', 2.2) + 'Today</button><div class="uhead"><h1 class="display uh1">Your day</h1></div>';
  h += '<div class="daysteps">' + steps.map(function(s, i){ var done = !s.n;
    return '<div class="dstep' + (done ? ' done' : '') + '" style="--i:' + i + '"><span class="dsn">' + (done ? ic('check', 2.6) : i + 1) + '</span><div class="t"><b>' + s.t + (s.n ? ' <em>' + fmtN(s.n) + '</em>' : '') + '</b><small>' + esc(s.s) + '</small>' + (s.n && s.go ? '<div class="dsgo">' + s.go + '</div>' : '') + '</div></div>'; }).join('') + '</div>';
  var mo = D.biz.filter(function(b){ return b.moment && b.momentAt > Date.now() - 30 * 864e5 && b.lead === 'local' && b.pipe !== 'skipped'; });
  if (mo.length) h += '<div class="lab ulab">Timely openers</div><div class="mlist">' + mo.slice(0, 6).map(function(b){ return '<button type="button" class="mrow" data-act="biz" data-id="' + b.id + '"><span class="mi">' + ic('spark', 1.9) + '</span><span class="t"><b>' + esc(b.name) + '</b><small>' + esc(b.momentNote || MOMENT[b.moment] || '') + '</small></span>' + ic('chev', 2) + '</button>'; }).join('') + '</div>';
  return h;
};
ACT.dayreplies = function(){ IV.tab = 'replies'; go('inbox'); };
ACT.dayapprove = function(){ IV.tab = 'send'; OB.f = 'review'; go('inbox'); };
ACT.daycalls = async function(a){ if (!mySheet().length) await ACT.cgrab(a); if (mySheet().length) { csNew(); go('dial'); } };

/* ---------- Outbox rules ---------- */
ACT.rulesopen = async function(){
  var r = await sb.from('settings').select('value').eq('key', 'outbox_rules').maybeSingle(), v = (r.data && r.data.value) || { on: false, variants: [], spot: 10, need_owner: true };
  var has = function(x){ return (v.variants || []).indexOf(x) >= 0; };
  var held = D.OUT.filter(function(o){ return o.status === 'review' && o.auto === 'held'; }), spot = D.OUT.filter(function(o){ return o.status === 'review' && o.auto === 'spot'; }).length, auto = D.OUT.filter(function(o){ return o.auto === 'auto' && o.at > Date.now() - 7 * 864e5; }).length;
  openSheet('<div class="eyebrow">Outbox rules</div><h2>Good emails send on their own</h2><p class="faint">Every 10 minutes the app checks waiting emails. If an email passes every check it\u2019s approved and goes out in sending hours. The rest wait for you with the reason.</p>' +
    '<div class="mlist"><div class="mrow sw"><span class="t"><b>Rules on</b><small>' + auto + ' approved by the rules this week</small></span><label class="switch"><input type="checkbox" id="rOn"' + (v.on ? ' checked' : '') + '><span></span></label></div>' +
    '<div class="mrow sw"><span class="t"><b>Research emails</b><small>The personal ones from the daily research</small></span><label class="switch"><input type="checkbox" id="rRes"' + (has('research') ? ' checked' : '') + '><span></span></label></div>' +
    '<div class="mrow sw"><span class="t"><b>Cold call follow-ups</b><small>Voicemail, prospect, neutral and tip emails</small></span><label class="switch"><input type="checkbox" id="rCall"' + (has('call-') ? ' checked' : '') + '><span></span></label></div>' +
    '<div class="mrow sw"><span class="t"><b>Owner name required</b><small>No name, no auto-send</small></span><label class="switch"><input type="checkbox" id="rOwn"' + (v.need_owner !== false ? ' checked' : '') + '><span></span></label></div></div>' +
    '<div class="lab" style="margin:16px 2px 8px">Spot check</div><div class="chips">' + [[0, 'None'], [10, '1 in 10'], [20, '1 in 5']].map(function(c){ return '<button type="button" class="chip' + ((v.spot || 0) === c[0] ? ' on' : '') + '" data-act="rspot" data-v="' + c[0] + '">' + c[1] + '</button>'; }).join('') + '</div>' +
    '<p class="faint small" style="margin-top:12px">Every check: owner name known, no dashes, the address still matches the lead, a working mail server, not opted out, lead not hidden.</p>' +
    (held.length || spot ? '<p class="small" style="margin-top:8px">' + (spot ? spot + ' spot check' + (spot === 1 ? '' : 's') + ' and ' : '') + held.length + ' held for a reason are waiting in the Outbox.</p>' : '') +
    '<button class="btn flame block" data-act="rsave" type="button" style="margin-top:16px">Save rules</button>', 'sheet');
  RS = v.spot || 0;
};
var RS = 10;
ACT.rspot = function(a){ RS = +a.getAttribute('data-v'); each(document.querySelectorAll('[data-act="rspot"]'), function(x){ x.classList.toggle('on', x === a); }); };
ACT.rsave = async function(){
  var v = { on: $('rOn').checked, variants: [].concat($('rRes').checked ? ['research'] : [], $('rCall').checked ? ['call-'] : []), spot: RS, need_owner: $('rOwn').checked };
  var r = await sb.from('settings').upsert({ key: 'outbox_rules', value: v, updated_at: new Date().toISOString() });
  if (r.error) return toast(niceErr(r.error), true);
  closeSheet('sheet'); toast(v.on ? 'Rules saved. They run every 10 minutes.' : 'Rules off. You approve every email.');
};

/* ---------- booking link ---------- */
async function bookUrl(b){ var r = await sb.rpc('book_link', { b: b.id }); if (r.error) { toast(niceErr(r.error), true); return null; } return r.data; }
ACT.bklink = async function(a){
  var b = B(a.getAttribute('data-id')), u = await bookUrl(b); if (!u) return;
  try { if (navigator.share && /Mobi/i.test(navigator.userAgent)) { await navigator.share({ title: 'Pick a time', url: u }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(u); toast('Booking link copied. Paste it in a text or email.'); } catch (e) { prompt('Booking link', u); }
};

/* ---------- Google Calendar sync (a small script in your own Google account) ---------- */
ACT.calopen = async function(){
  var r = await sb.from('cal_keys').select('at,last_sync').eq('profile_id', ME.id).maybeSingle(), k = r.data;
  var st = k ? (k.last_sync && Date.parse(k.last_sync) > Date.now() - 30 * 6e4 ? '<span class="cpill ok">Synced ' + esc(ago(ts(k.last_sync))) + '</span>' : '<span class="cpill">' + (k.last_sync ? 'Last synced ' + esc(ago(ts(k.last_sync))) : 'Waiting for the first sync') + '</span>') : '';
  openSheet('<div class="eyebrow">Google Calendar</div><h2>Bookings go on your calendar by themselves</h2>' + st +
    '<p class="faint">A small script in your own Google account checks every 10 minutes. New bookings land on your calendar with a 30 minute reminder, and anything already on your calendar is never offered on your booking link.</p>' +
    '<button class="btn flame block" data-act="calkey" type="button">' + (k ? 'Make a new key and script' : 'Set it up') + '</button>' + (k ? '<p class="faint small" style="margin-top:8px">Making a new key stops the old script until you paste the new one.</p>' : ''), 'sheet');
};
ACT.calkey = async function(a){
  a.disabled = true; var r = await sb.rpc('cal_key_new'); a.disabled = false;
  if (r.error) return toast(niceErr(r.error), true);
  var code = calScript(r.data);
  openSheet('<div class="eyebrow">Google Calendar · 2 minutes</div><h2>Paste this script</h2><ol class="calsteps">' +
    '<li>On a computer signed in to the Google account with your calendar, open <b>script.google.com</b> and tap <b>New project</b>.</li>' +
    '<li>Delete what\u2019s there, then paste the script below.</li>' +
    '<li>Pick <b>setup</b> in the function menu at the top and press <b>Run</b>.</li>' +
    '<li>Google asks for permission to use your calendar. Allow it. That\u2019s it, it runs every 10 minutes from now on.</li></ol>' +
    '<button class="btn flame block" data-act="calcopy" type="button">' + ic('copy', 2) + 'Copy the script</button>' +
    '<pre class="calcode" id="calCode">' + esc(code) + '</pre><p class="faint small">The script holds your private key. Don\u2019t share it.</p>', 'sheet');
  CALCODE = code;
};
var CALCODE = '';
ACT.calcopy = async function(){ try { await navigator.clipboard.writeText(CALCODE); toast('Script copied'); } catch (e) { var p = $('calCode'); if (p) { var s = window.getSelection(), rg = document.createRange(); rg.selectNodeContents(p); s.removeAllRanges(); s.addRange(rg); } toast('Select the script and copy it', true); } };
function calScript(key){
  return [
    '// Local Lift Web: puts your app bookings on this Google Calendar and keeps your busy times off the booking link.',
    "var KEY = '" + key + "';",
    "var URL = 'https://hyxqxmdmwcqbaojjwldd.supabase.co/functions/v1/cal';",
    'function setup() {',
    '  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });',
    "  ScriptApp.newTrigger('sync').timeBased().everyMinutes(10).create();",
    '  sync();',
    '}',
    'function call_(body) {',
    "  var r = UrlFetchApp.fetch(URL, { method: 'post', contentType: 'application/json', headers: { 'x-cal-key': KEY }, payload: JSON.stringify(body), muteHttpExceptions: true });",
    "  return JSON.parse(r.getContentText() || '{}');",
    '}',
    'function sync() {',
    '  var cal = CalendarApp.getDefaultCalendar(), now = new Date(), end = new Date(now.getTime() + 15 * 864e5);',
    "  var busy = cal.getEvents(now, end).filter(function (e) { return !e.getTag('llw') && !e.isAllDayEvent(); })",
    '    .map(function (e) { return [e.getStartTime().toISOString(), e.getEndTime().toISOString()]; });',
    '  var j = call_({ busy: busy }), done = [];',
    '  (j.bookings || []).forEach(function (b) {',
    '    var ev = cal.createEvent(b.title, new Date(b.start), new Date(b.end), { description: b.description, location: b.location || "" });',
    "    ev.setTag('llw', b.id); ev.addPopupReminder(30); done.push({ id: b.id, gcal: ev.getId() });",
    '  });',
    '  (j.cancel || []).forEach(function (c) {',
    '    try { var ev = cal.getEventById(c.gcal); if (ev) ev.deleteEvent(); } catch (e) {}',
    '    done.push({ id: c.id, cancelled: true });',
    '  });',
    '  if (done.length) call_({ done: done });',
    '}'].join('\n');
}
/* ============================== New in town, send-it-yourself messages, Instagram stats ============================== */
Object.assign(MOMENT, { liquor_permit: 'Applying for a liquor permit', pre_opening: 'Opening soon', just_filed: 'Just registered', ig_quiet: 'Instagram gone quiet' });
function shortAgo(t){ return Date.now() - t > 60 * 864e5 ? new Date(t).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : ago(t); }
function tcase(s){ return String(s || '').toLowerCase().replace(/(^|[\s\-/&(])([a-z])/g, function(m, a, b){ return a + b.toUpperCase(); }).replace(/\b(Llc|Inc|Dba|Ii|Iii)\b/g, function(m){ return m.toUpperCase(); }); }

/* ---------- public records feed ---------- */
var NT = { f: 'all', n: 60, busy: {} };
var SRC = { food: ['Opening soon', 'Health dept opening inspection'], liquor: ['Liquor permit', 'Applied for a liquor permit'], sos: ['Just registered', 'Registered with the state'] };
async function loadSignals(){
  if (NT.loading) return; NT.loading = true;
  var since = new Date(Date.now() - 90 * 864e5).toISOString().slice(0, 10);
  var r = await sb.from('signals').select('id,source,name,dba,kind,detail,street,city,zip,owners,event_on,domain_free,status,business_id').eq('status', 'new').gte('event_on', since).order('event_on', { ascending: false }).limit(600);
  NT.loading = false;
  if (r.error) { D.SIG = []; return; }
  D.SIG = (r.data || []).map(function(s){ s.at = Date.parse(s.event_on + 'T12:00:00'); return s; });
  if (view === 'home' || view === 'newtown') rerender();
}
function ntCard(){
  if (!D.SIG) { loadSignals(); return ''; }
  var wk = D.SIG.filter(function(s){ return s.at > Date.now() - 8 * 864e5; }), hot = D.SIG.filter(function(s){ return s.source !== 'sos'; });
  if (!D.SIG.length) return '';
  var bits = [hot.length ? hot.length + ' opening soon or getting a liquor permit' : '', wk.length ? wk.length + ' new this week' : fmtN(D.SIG.length) + ' new businesses'].filter(Boolean);
  return '<button type="button" class="ntcard" data-go="newtown"><span class="dcic nt">' + ic('pin', 2.2) + '</span><span class="t"><b>New in town</b><small>' + esc(bits.join(' · ')) + '</small></span>' + ic('chev', 2) + '</button>';
}
TABOF.newtown = 'home';
function sigRow(s, i){
  var name = tcase(s.dba || s.name).replace(/,?\s+(LLC|L\.L\.C\.?|Inc\.?|Corp\.?)$/i, ''), own = (s.owners || [])[0], legal = s.dba ? tcase(s.name) : '';
  var tag = s.source === 'food' ? '<span class="tag fl">Opening soon</span>' : s.source === 'liquor' ? '<span class="tag fl">Liquor permit</span>' : '<span class="tag">Just registered</span>';
  return '<div class="ntrow" style="--i:' + Math.min(i, 12) + '" id="sg' + s.id + '"><div class="t"><b>' + esc(name) + '</b>' +
    '<small>' + esc([s.source === 'sos' ? s.kind : (s.kind || ''), s.street ? tcase(s.street) : '', s.city].filter(Boolean).join(' · ')) + '</small>' +
    '<div class="ntmeta">' + tag + (s.domain_free ? '<span class="tag ok">' + esc(name.replace(/[^A-Za-z0-9]/g, '').toLowerCase()) + '.com is free</span>' : '') +
    '<span class="faint">' + esc(shortAgo(s.at)) + '</span></div>' +
    (own ? '<small class="ntown">Owner: ' + esc(tcase(own)) + (legal && legal !== name ? ' · ' + esc(legal) : '') + '</small>' : (legal && legal !== name ? '<small class="ntown">' + esc(legal) + '</small>' : '')) + '</div>' +
    '<div class="ntbtn"><button class="btn sm flame" type="button" data-act="sigadd" data-id="' + s.id + '" data-r="1">Add + research</button>' +
    '<button class="btn sm ghost" type="button" data-act="sigadd" data-id="' + s.id + '">Add</button>' +
    '<button class="btn sm ghost" type="button" data-act="sigskip" data-id="' + s.id + '" aria-label="Skip">Skip</button></div></div>';
}
VIEWS.newtown = function(){
  if (!D.SIG) { loadSignals(); return '<button class="backlink" type="button" data-go="home">' + ic('back', 2.2) + 'Today</button><h1 class="display uh1">New in town</h1><p class="faint">Loading public records…</p>'; }
  var f = NT.f, list = D.SIG.filter(function(s){ return f === 'all' ? true : f === 'com' ? s.domain_free : s.source === f; });
  var cnt = function(k){ return D.SIG.filter(function(s){ return k === 'com' ? s.domain_free : s.source === k; }).length; };
  var h = '<button class="backlink" type="button" data-go="home">' + ic('back', 2.2) + 'Today</button><div class="uhead"><h1 class="display uh1">New in town</h1></div>' +
    '<p class="faint" style="margin:-6px 0 14px">New Northshore businesses from public records: state filings, liquor permit notices and health dept opening inspections. Add the ones worth a call.</p>' +
    '<div class="chips ntchips">' + [['all', 'All', D.SIG.length], ['food', 'Opening soon', cnt('food')], ['liquor', 'Liquor permits', cnt('liquor')], ['sos', 'Just registered', cnt('sos')], ['com', '.com free', cnt('com')]].map(function(c){
      return '<button type="button" class="chip' + (f === c[0] ? ' on' : '') + '" data-act="ntf" data-v="' + c[0] + '">' + c[1] + ' <em>' + fmtN(c[2]) + '</em></button>'; }).join('') + '</div>';
  if (!list.length) return h + '<div class="ucard"><p class="faint">Nothing here right now. New records come in every morning.</p></div>';
  h += '<div class="ntlist">' + list.slice(0, NT.n).map(sigRow).join('') + '</div>';
  if (list.length > NT.n) h += '<button class="btn ghost block" type="button" data-act="ntmore" style="margin-top:12px">Show more (' + fmtN(list.length - NT.n) + ')</button>';
  return h;
};
ACT.ntf = function(a){ NT.f = a.getAttribute('data-v'); NT.n = 60; rerender(); };
ACT.ntmore = function(){ NT.n += 60; rerender(); };
function sigGone(id, msg){
  D.SIG = D.SIG.filter(function(s){ return String(s.id) !== String(id); });
  var el = $('sg' + id); if (el) { el.classList.add('gone'); setTimeout(function(){ if (view === 'newtown') rerender(); }, 260); }
  if (msg) toast(msg);
}
ACT.sigadd = async function(a){
  var id = +a.getAttribute('data-id'), res = a.getAttribute('data-r') === '1';
  if (NT.busy[id]) return; NT.busy[id] = 1; a.disabled = true;
  var r = await sb.rpc('signal_add', { s: id, research: res });
  NT.busy[id] = 0;
  if (r.error) { a.disabled = false; return toast(niceErr(r.error), true); }
  sigGone(id, res ? 'Added. Research runs tomorrow morning.' : 'Added to your leads');
  try { await loadBiz(); } catch (e) {}
};
ACT.sigskip = async function(a){
  var id = +a.getAttribute('data-id'); a.disabled = true;
  var r = await sb.rpc('signal_ignore', { s: id });
  if (r.error) { a.disabled = false; return toast(niceErr(r.error), true); }
  sigGone(id);
};

/* ---------- send it yourself: Instagram, Facebook, contact form ---------- */
var DMV = [
  function(x){ return 'Hey ' + x.hi + '! I came across ' + x.biz + ' and wanted to reach out. I\u2019m ' + x.me + ' with Local Lift Web here on the Northshore. We help local spots get more customers with websites, photos and Instagram. Would you be up for a quick chat this week?'; },
  function(x){ return 'Hi ' + x.hi + ', quick question. Who handles the website and online stuff for ' + x.biz + '? I\u2019m local in ' + x.town + ' and I help businesses like yours get found on Google.'; },
  function(x){ return 'Hey ' + x.hi + ', love what you\u2019ve got going at ' + x.biz + '. I\u2019m ' + x.me + ', I do websites, photos and Instagram for businesses around ' + x.town + '. Any interest in seeing a couple ideas for you?'; }];
var DM = { b: null, ch: 'ig', v: 0, text: '' };
function dmFacts(b){
  var o = b.owner && b.owner.name ? String(b.owner.name).split(/\s+/)[0] : '';
  return { hi: o || 'there', biz: b.name, town: b.town || 'the Northshore', me: first((P(ME.id) || {}).name || 'Robert') };
}
function dmDraft(b, v){
  var x = dmFacts(b), t = DMV[v % DMV.length](x);
  if (b.moment && /just_opened|pre_opening|liquor_permit|just_filed/.test(b.moment) && b.momentAt > Date.now() - 60 * 864e5) t = 'Congrats on ' + x.biz + '! ' + t.replace(/^(Hey|Hi) [^!,]+[!,]\s*/, '');
  if (b.moment === 'ig_quiet') t = t.replace(/\?$/, '? I noticed your Instagram has been quiet lately and I can help keep it going too.');
  if (DM.ch === 'form') t += ' You can reach me at ' + (ME.phone || '(985) 400-7595') + '.';
  return t.replace(/\s[\u2013\u2014-]\s/g, ', ');
}
function fbLink(u){ var m = String(u || '').match(/facebook\.com\/([A-Za-z0-9.]{3,})/i); return m && !/^(pages|profile\.php|people|groups)$/i.test(m[1]) ? 'https://m.me/' + m[1] : u; }
function formLink(b){ return b.site ? 'https://' + String(b.site).replace(/^https?:\/\//, '').replace(/\/.*$/, '') + '/contact' : ''; }
function dmRow(b){
  var c = [];
  if (b.ig) c.push('<button type="button" class="dmb" data-act="dmopen" data-ch="ig" data-id="' + b.id + '">' + ic('spark', 1.9) + 'Instagram</button>');
  if (b.fb) c.push('<button type="button" class="dmb" data-act="dmopen" data-ch="fb" data-id="' + b.id + '">' + ic('text', 1.9) + 'Facebook</button>');
  if (b.site && b.ws === 'has') c.push('<button type="button" class="dmb" data-act="dmopen" data-ch="form" data-id="' + b.id + '">' + ic('mail', 1.9) + 'Contact form</button>');
  if (!c.length) return '';
  return '<div class="dmrow"><span class="lab">Message them yourself</span><div class="dmbs">' + c.join('') + '</div></div>';
}
ACT.dmopen = function(a){
  var b = B(a.getAttribute('data-id')); DM = { b: b, ch: a.getAttribute('data-ch'), v: Math.floor(Math.random() * DMV.length), text: '' };
  DM.text = dmDraft(b, DM.v); dmSheet();
};
function dmSheet(){
  var b = DM.b, where = DM.ch === 'ig' ? 'Instagram' : DM.ch === 'fb' ? 'Facebook Messenger' : 'their website';
  openSheet('<div class="eyebrow">' + esc(b.name) + '</div><h2>Message on ' + esc(DM.ch === 'form' ? 'their contact form' : where) + '</h2>' +
    '<p class="faint">Edit it if you want. Copy & open puts it on your clipboard and opens ' + esc(where) + '. Paste it and send it yourself.</p>' +
    '<textarea class="txt dmtxt" id="dmText" rows="6">' + esc(DM.text) + '</textarea>' +
    '<div class="dmtools"><button class="btn sm ghost" type="button" data-act="dmnext">Try another</button><small class="faint">Version ' + 'ABC'[DM.v % 3] + '</small></div>' +
    '<button class="btn flame block" type="button" data-act="dmgo">' + ic('copy', 2) + 'Copy & open</button>' +
    '<div id="dmAfter"></div>', 'sheet');
}
ACT.dmnext = function(){ var t = $('dmText'); DM.v = (DM.v + 1) % DMV.length; DM.text = dmDraft(DM.b, DM.v); if (t) t.value = DM.text; var s = document.querySelector('.dmtools small'); if (s) s.textContent = 'Version ' + 'ABC'[DM.v]; };
ACT.dmgo = async function(){
  var b = DM.b, t = $('dmText'), msg = t ? t.value.trim() : DM.text;
  try { await navigator.clipboard.writeText(msg); } catch (e) { if (t) { t.select(); try { document.execCommand('copy'); } catch (x) {} } }
  var url = DM.ch === 'ig' ? b.ig.url : DM.ch === 'fb' ? fbLink(b.fb) : formLink(b);
  if (url) window.open(url, '_blank', 'noopener');
  var af = $('dmAfter'); if (af) af.innerHTML = '<div class="dmask"><b>Did you send it?</b><div class="tbtns"><button class="btn sm flame" type="button" data-act="dmsent">Yes, sent</button><button class="btn sm ghost" type="button" data-act="close">Not yet</button></div></div>';
};
ACT.dmsent = async function(a){
  var b = DM.b, ch = DM.ch === 'ig' ? 'Instagram' : DM.ch === 'fb' ? 'Facebook' : 'their contact form'; a.disabled = true;
  pushFeed({ kind: 'dm', biz: b.id, text: 'messaged them on ' + ch, meta: { channel: DM.ch, variant: 'ABC'[DM.v % 3] } });
  var ok = await saveBiz(b, { pipeline: b.status === 'client' ? undefined : 'followup', last_contact_at: new Date().toISOString() });
  closeSheet('sheet'); toast(ok ? 'Logged. It\u2019s in your follow-ups.' : 'Logged');
  var bs = $('bizSheet'); if (bs && bs.classList.contains('on')) openSheet(bizHtml(b), 'bizSheet');
};

/* ---------- Instagram stats: connect the owner's own Meta app ---------- */
ACT.igopen = async function(){
  var r = await sb.from('signal_runs').select('result,at').eq('job', 'ig').eq('key', 'status').maybeSingle(), st = (r.data && r.data.result) || {};
  var on = st.state === 'ok', err = st.state === 'error';
  var have = D.biz.filter(function(b){ return b.igF != null; }).length;
  openSheet('<div class="eyebrow">Instagram stats</div><h2>' + (on ? 'Connected as @' + esc(st.username || '') : 'See every lead\u2019s Instagram') + '</h2>' +
    (on ? '<p class="faint">Checks about 80 leads a day. ' + fmtN(have) + ' leads have stats so far. Quiet accounts get flagged as a timely opener.</p>' :
      err ? '<p class="flame-t">' + esc(st.why || 'Something went wrong.') + '</p>' : st.state === 'checking' ? '<p class="faint">Checking your token now. Open this again in a minute.</p>' :
      '<p class="faint">Instagram\u2019s official API shows any business account\u2019s followers, post count and when they last posted. It\u2019s free, using a small app in your own Meta developer account.</p>') +
    '<ol class="calsteps">' +
    '<li>Make sure @localliftweb is a professional account linked to your Facebook Page.</li>' +
    '<li>On a computer, open <b>developers.facebook.com</b>, tap <b>My Apps</b>, then <b>Create app</b>. Pick the Business type and add the <b>Instagram</b> product (API setup with Facebook login).</li>' +
    '<li>Open <b>Tools \u2192 Graph API Explorer</b>, pick your app, then <b>Get User Access Token</b> with <b>instagram_basic</b>, <b>pages_show_list</b> and <b>business_management</b>. Facebook asks you to approve. Approve it yourself.</li>' +
    '<li>Tap the <b>i</b> next to the token, open it in the Access Token Tool and press <b>Extend Access Token</b>. Copy the long one.</li>' +
    '<li>Paste it below. The app finds your Instagram account by itself.</li></ol>' +
    '<input class="txt" id="igTok" type="password" autocomplete="off" placeholder="Paste the long token here">' +
    '<button class="btn flame block" type="button" data-act="igsave" style="margin-top:10px">' + (on ? 'Replace token' : 'Connect') + '</button>' +
    (on || err ? '<button class="btn ghost block" type="button" data-act="igoff" style="margin-top:8px">Disconnect</button>' : '') +
    '<p class="faint small" style="margin-top:10px">The token stays on the server and is only used to read public business stats. You can remove it any time in your Meta account.</p>', 'sheet');
};
ACT.igsave = async function(a){
  var t = $('igTok'), v = t ? t.value.trim() : ''; if (!v) return toast('Paste the token first', true);
  a.disabled = true; var r = await sb.rpc('ig_connect', { token: v }); a.disabled = false;
  if (t) t.value = '';
  if (r.error) return toast(niceErr(r.error), true);
  closeSheet('sheet'); toast('Saved. Checking it now.');
};
ACT.igoff = async function(){ var r = await sb.rpc('ig_disconnect'); if (r.error) return toast(niceErr(r.error), true); closeSheet('sheet'); toast('Instagram disconnected'); };
/* ============================== kw: specific keywords for every business type ==============================
   One line per business type: Type|words and phrases people search for it, comma separated.
   A phrase only finds the types that list it, so "car wash" finds car washes and never repair shops.
   Broad words (car, food, beauty, home) are listed on every type they fit, so a one word search still finds them all. */
var KW_SPEC = `
Real estate agent|realtor, real estate, real estate agent, agent, realty, homes for sale, buy a house, sell my house, listings, property, broker
Real estate service|real estate, realty, property, homes, real estate office, brokerage
Real estate investment|real estate investor, we buy houses, investment property, flipping
Commercial real estate|commercial real estate, commercial property, office space, retail space, lease
Property management|property management, property manager, rentals, rental homes, landlord, leasing
Apartment|apartments, apartment complex, rentals, rent, leasing
Escrow service|escrow, closing, title
Appraisal service|appraisal, appraiser, home appraisal, valuation
Home inspector|home inspection, home inspector, inspection
Insurance agency|insurance, insurance agent, insurance agency, home insurance, auto insurance, car insurance, life insurance, coverage, policy
Auto insurance|auto insurance, car insurance, insurance, coverage
Life insurance|life insurance, insurance, coverage
Hair salon|hair salon, hair, haircut, hair cut, hairstylist, stylist, color, highlights, balayage, blowout, extensions, salon, beauty
Hair stylist|hairstylist, stylist, hair, haircut, color, salon, beauty
Kids hair salon|kids haircut, kids hair, children haircut, hair, salon
Beauty salon|beauty salon, beauty, salon, hair, makeup, glam
Nail salon|nail salon, salon, nails, nail, manicure, mani, pedicure, pedi, mani pedi, gel, acrylic, acrylics, dip, dip powder, polish, nail tech, beauty
Barber|barber, barbershop, barber shop, haircut, mens haircut, fade, taper, lineup, shave, beard, beard trim
Mens grooming salon|mens grooming, barber, haircut, beard, shave
Spa|spa, day spa, facial, facials, relax, pamper, beauty
Day spa|day spa, spa, facial, facials, pamper, beauty
Skin care and makeup|skin care, skincare, esthetician, facial, makeup, makeup artist, beauty
Makeup artist|makeup artist, makeup, mua, bridal makeup, glam, beauty
Waxing|waxing, wax, brazilian, eyebrow wax, brows, beauty
Eyelash service|lashes, lash, eyelash extensions, lash lift, lash tech, beauty
Threading service|threading, eyebrow threading, brows, beauty
Tanning salon|tanning, tanning salon, tan, tanning bed, spray tan, beauty
Spray tanning|spray tan, tanning, airbrush tan, beauty
Hair removal|hair removal, laser hair removal, waxing, beauty
Permanent makeup|permanent makeup, microblading, brows, beauty
Personal or beauty service|beauty, personal care, salon
Beauty supply store|beauty supply, hair products, wigs, braiding hair, beauty
Hair supply store|hair supply, wigs, extensions, braiding hair
Tattoo and piercing|tattoo, tattoos, tattoo shop, tattoo parlor, ink, piercing, piercings
Tattoo|tattoo, tattoos, tattoo shop, ink
Contractor|contractor, general contractor, construction, remodel, remodeling, renovation, home improvement, builder, home repair, home
Building or construction service|construction, contractor, builder, commercial construction, home builder, remodel
Building contractor|contractor, builder, construction, general contractor
Builder|builder, home builder, custom homes, new construction, construction
Home developer|home builder, developer, new homes, subdivision, custom homes, construction
Altering and remodeling contractor|remodel, remodeling, renovation, contractor
Kitchen remodeling|kitchen remodel, kitchen remodeling, kitchen, cabinets, countertops, remodel
Bathroom remodeling|bathroom remodel, bath remodel, bathroom, shower, remodel
Home service|home services, handyman, home repair, home
Handyman|handyman, home repair, odd jobs, fix, repairs, home
Carpenter|carpenter, carpentry, woodwork, trim, framing, decks
Masonry concrete|masonry, concrete, brick, stone, driveway, slab, patio, foundation
Paving contractor|paving, asphalt, driveway, parking lot, concrete
Drywall service|drywall, sheetrock, plaster, patch
Stucco service|stucco, plaster
Tiling|tile, tiling, tile install, backsplash, shower tile
Siding|siding, vinyl siding, hardie board
Insulation installation|insulation, spray foam, attic insulation
Waterproofing|waterproofing, foundation repair, leaks
Demolition service|demolition, demo, tear down
Excavation service|excavation, dirt work, land clearing, grading, site work
Deck and railing sales service|decks, deck builder, railings, deck
Patio covers|patio covers, patio, pergola, awning
Roofing|roofing, roofer, roof, roof repair, new roof, shingles, metal roof, roof replacement, storm damage
Gutter service|gutters, gutter cleaning, gutter install, seamless gutters
Chimney sweep|chimney, chimney sweep, fireplace
Hvac service|hvac, ac, a c, air conditioning, ac repair, air conditioner, heating, heater, furnace, heat pump, cooling, mini split, duct
Hvac supplier|hvac supply, hvac parts, ac parts
Commercial refrigeration|refrigeration, walk in cooler, freezer repair, ice machine
Plumbing|plumber, plumbing, pipes, leak, water heater, drain, clogged drain, toilet, sewer, repipe
Water softening equipment supplier|water softener, water treatment, water filter
Water purification service|water filtration, water purification, water filter, drinking water
Well drilling|well drilling, water well, well pump
Electrician|electrician, electrical, electric, wiring, panel, breaker, outlets, lighting install, generator
Generator installation repair|generator, generac, standby generator, backup power
Solar installation|solar, solar panels, solar installer
Lighting store|lighting, lights, lamps, fixtures, chandeliers
Electrical supply store|electrical supply, wire, breakers
Landscaping|landscaping, landscaper, landscape, yard, lawn, sod, mulch, flower beds, hardscape, outdoor
Lawn service|lawn care, lawn service, mowing, lawn mowing, grass cutting, yard work, edging, yard
Gardener|gardener, gardening, yard, garden
Tree service|tree service, tree removal, tree trimming, stump grinding, arborist, tree
Irrigation service|irrigation, sprinkler, sprinklers, sprinkler repair
Landscape architect|landscape design, landscape architect
Nursery and gardening store|nursery, garden center, plants, flowers, trees, shrubs, mulch, potting soil, garden
Pest control service|pest control, exterminator, bugs, termites, roaches, ants, mosquito, rodent, mice, rats
Home cleaning|house cleaning, home cleaning, maid, maids, cleaning lady, deep clean, move out cleaning, cleaning
Cleaning service|cleaning, cleaners, cleaning service, maid, janitorial
Janitorial service|janitorial, commercial cleaning, office cleaning, cleaning
Office cleaning|office cleaning, commercial cleaning, janitorial, cleaning
Carpet cleaning|carpet cleaning, rug cleaning, upholstery cleaning, steam clean
Pressure washing|pressure washing, pressure wash, power washing, power wash, soft wash, house wash, driveway cleaning
Window washing|window washing, window cleaning
Junk removal and hauling|junk removal, hauling, haul away, trash removal, cleanout
Dumpster rental|dumpster, dumpster rental, roll off
Damage restoration|water damage, restoration, mold, flood damage, fire damage
Fire and water damage restoration|water damage, fire damage, restoration, mold, flood
Pool and hot tub service|pool service, pool repair, hot tub, spa repair, pool, pool cleaning
Pool cleaning|pool cleaning, pool service, pool, pool maintenance
Swimming pool|pool, swimming pool, pool builder
Fence and gate sales service|fence, fencing, fence install, gate, privacy fence, wood fence
Glass and mirror sales service|glass, mirrors, shower doors, window glass
Windows installation|windows, window install, window replacement
Window supplier|windows, window supplier
Door sales service|doors, door install, front door
Garage door service|garage door, garage door repair, garage door opener
Cabinet sales service|cabinets, kitchen cabinets, cabinet maker, custom cabinets
Countertop installation|countertops, granite, quartz, marble, counters
Granite supplier|granite, countertops, stone
Flooring contractor|flooring, floors, floor install, hardwood, vinyl plank, lvp, tile floor
Flooring store|flooring, floors, carpet, hardwood, vinyl, tile
Carpet store|carpet, flooring, rugs
Painting|painter, painting, house painting, interior painting, exterior painting, paint, cabinet painting
Shutters|shutters, storm shutters, plantation shutters
Home window tinting|window tint, window tinting, home tint
Security systems|security system, alarm, alarms, security cameras, cameras, home security
Home security|home security, alarm, security cameras, cameras
Security service|security guard, security, guards
Key and locksmith|locksmith, locked out, keys, rekey, lock
Appliance repair service|appliance repair, washer repair, dryer repair, fridge repair, refrigerator repair
Appliance store|appliances, refrigerator, washer, dryer, stove
Mover|movers, moving, moving company, relocation
Self storage facility|storage, self storage, storage units, storage unit
Storage facility|storage, storage units, self storage
Boat storage facility|boat storage, storage
Rv storage facility|rv storage, storage
Restaurant|restaurant, food, eat, dining, dine in, lunch, dinner, takeout
Seafood restaurant|seafood, seafood restaurant, fish, shrimp, oysters, crawfish, crab, boiled seafood, fried seafood, restaurant, food
Cajun and creole restaurant|cajun, creole, gumbo, jambalaya, etouffee, crawfish, po boy, restaurant, food
Mexican restaurant|mexican, mexican food, tacos, burritos, enchiladas, margaritas, tex mex, restaurant, food
Taco restaurant|tacos, taco, mexican, restaurant, food
Italian restaurant|italian, italian food, pasta, lasagna, restaurant, food
Pizza restaurant|pizza, pizzeria, pizza delivery, restaurant, food
American restaurant|american food, burgers, restaurant, food
Burger restaurant|burgers, burger, hamburgers, cheeseburger, restaurant, food
Sandwich shop|sandwich, sandwiches, subs, po boy, po boys, poboy, deli, lunch, food
Delicatessen|deli, sandwiches, food
Chicken restaurant|chicken, fried chicken, chicken tenders, restaurant, food
Chicken wings restaurant|wings, chicken wings, restaurant, food
Barbecue restaurant|bbq, barbecue, bar b q, smoked meat, brisket, ribs, pulled pork, restaurant, food
Steakhouse|steakhouse, steak, steaks, restaurant, food
Sushi restaurant|sushi, sushi bar, rolls, sashimi, japanese, restaurant, food
Japanese restaurant|japanese, hibachi, sushi, ramen, restaurant, food
Chinese restaurant|chinese, chinese food, takeout, restaurant, food
Thai restaurant|thai, thai food, pad thai, restaurant, food
Vietnamese restaurant|vietnamese, pho, banh mi, restaurant, food
Asian restaurant|asian, asian food, restaurant, food
Asian fusion restaurant|asian fusion, asian, restaurant, food
Pan asian restaurant|asian, restaurant, food
Korean restaurant|korean, korean bbq, restaurant, food
Indian restaurant|indian, curry, restaurant, food
Mediterranean restaurant|mediterranean, gyros, hummus, restaurant, food
Lebanese restaurant|lebanese, mediterranean, hummus, restaurant, food
Greek restaurant|greek, gyros, restaurant, food
Middle eastern restaurant|middle eastern, shawarma, restaurant, food
French restaurant|french, french food, restaurant, food
Jamaican restaurant|jamaican, jerk chicken, caribbean, restaurant, food
Honduran restaurant|honduran, latin, restaurant, food
Peruvian restaurant|peruvian, latin, restaurant, food
Cuban restaurant|cuban, latin, restaurant, food
Latin american restaurant|latin, latin food, restaurant, food
Spanish restaurant|spanish, tapas, restaurant, food
Hawaiian restaurant|hawaiian, poke, restaurant, food
Southern american restaurant|southern food, soul food, comfort food, restaurant, food
Soul food|soul food, southern food, restaurant, food
Comfort food restaurant|comfort food, home cooking, restaurant, food
Breakfast and brunch restaurant|breakfast, brunch, pancakes, waffles, restaurant, food
Diner|diner, breakfast, burgers, restaurant, food
Buffet restaurant|buffet, all you can eat, restaurant, food
Fast food restaurant|fast food, drive thru, drive through, restaurant, food
Bar and grill restaurant|bar and grill, grill, burgers, wings, restaurant, bar, food
Gastropub|gastropub, pub, restaurant, bar, food
Hot dog restaurant|hot dogs, hot dog, restaurant, food
Vegetarian restaurant|vegetarian, vegan, plant based, restaurant, food
Health food restaurant|healthy food, health food, salads, bowls, restaurant, food
Theme restaurant|restaurant, food
Poke restaurant|poke, poke bowl, restaurant, food
Acai bowls|acai, acai bowls, smoothie bowls, food
Food truck stand|food truck, food trucks, truck, food
Caterer|catering, caterer, event food, party food, food
Food delivery service|food delivery, meal delivery, meal prep, food
Food service|food service, catering, food
Bakery|bakery, bakers, cakes, cake, cupcakes, cookies, bread, pastries, king cake, king cakes, dessert
Cupcake shop|cupcakes, cupcake, cakes, bakery, dessert
Donut shop|donuts, doughnuts, donut, kolaches, breakfast, dessert
Dessert shop|desserts, dessert, sweets, treats
Ice cream shop|ice cream, gelato, frozen custard, sundaes, dessert
Shaved ice shop|snoballs, sno balls, snowballs, shaved ice, sno ball, dessert
Frozen yogurt shop|frozen yogurt, froyo, dessert
Candy store|candy, sweets, chocolate, fudge
Coffee shop|coffee, coffee shop, cafe, espresso, latte, cold brew, iced coffee
Cafe|cafe, coffee, breakfast, lunch, food
Tea room|tea, tea room, high tea
Bubble tea shop|boba, bubble tea, tea
Smoothie juice bar|smoothies, smoothie, juice, juice bar, shakes, protein shakes, nutrition shakes
Bar|bar, bars, drinks, nightlife, happy hour, cocktails, beer
Cocktail bar|cocktail bar, cocktails, drinks, bar, nightlife
Sports bar|sports bar, bar, watch the game, wings, beer
Dive bar|dive bar, bar, beer
Wine bar|wine bar, wine, bar
Beer bar|beer bar, beer, craft beer, bar
Pub|pub, bar, beer
Lounge|lounge, bar, nightlife, drinks
Hookah bar|hookah, hookah lounge, bar
Cigar bar|cigar bar, cigars, bar
Beer garden|beer garden, beer, bar
Brewery|brewery, craft beer, beer, taproom
Winery|winery, wine, wine tasting
Dance club|club, nightclub, dancing, nightlife
Tapas bar|tapas, bar, restaurant
Liquor store|liquor store, liquor, wine, beer, spirits
Beer wine spirits store|liquor, wine, beer, spirits
Grocery store|grocery, groceries, grocery store, supermarket, market, food
Asian grocery store|asian grocery, asian market, grocery
Convenience store|convenience store, gas station, corner store, snacks
Specialty foods store|specialty foods, gourmet, food
Health food store|health food, organic, vitamins, natural foods
Health market|health market, organic, natural foods
Seafood market|seafood market, fresh seafood, shrimp, crawfish, fish market, seafood
Fishmonger|fish market, fresh fish, seafood
Butcher shop|butcher, meat market, meats, steaks
Produce store|produce, fruits, vegetables, fresh produce
Farmers market|farmers market, local produce, market
Farm|farm, farms, local farm, produce, eggs, beef, u pick
Herb and spice store|spices, herbs
Food and beverage store|food, drinks
Automotive repair|mechanic, auto repair, car repair, auto shop, repair shop, engine, check engine light, ac repair car, auto, car, vehicle
Automotive service|auto service, car service, mechanic, auto, car
Engine repair service|engine repair, mechanic, auto, car
Transmission repair|transmission, transmission repair, auto, car
Brake service and repair|brakes, brake repair, auto, car
Oil change station|oil change, lube, auto, car
Truck repair|truck repair, diesel mechanic, diesel, truck
Motorcycle repair|motorcycle repair, bike repair, motorcycle
Auto body shop|body shop, collision, collision repair, auto body, dent, paint, bumper, hail damage, auto, car
Mobile dent repair|dent repair, paintless dent, hail damage, auto, car
Auto glass service|windshield, windshield repair, auto glass, car glass, auto, car
Auto detailing|detailing, detail, car detailing, auto detailing, mobile detailing, ceramic coating, interior cleaning, auto, car
Car wash|car wash, carwash, hand wash, auto wash, wash, auto, car
Car window tinting|window tint, window tinting, car tint, tint, auto, car
Vehicle wrap|wraps, vehicle wrap, car wrap, auto, car
Auto customization|custom cars, lift kits, wheels, rims, auto, car
Auto restoration service|car restoration, classic cars, auto, car
Auto upholstery|auto upholstery, car seats, upholstery
Wheel and rim repair|rims, wheel repair, auto, car
Car stereo store|car audio, car stereo, speakers, subwoofer, auto, car
Car stereo installation|car audio, stereo install, auto, car
Car inspection|inspection sticker, car inspection, brake tag, auto, car
Tire dealer and repair|tires, tire shop, tire repair, flat tire, alignment, auto, car
Tire shop|tires, tire shop, flat tire, auto, car
Auto parts store|auto parts, car parts, parts, auto, car
Truck parts and accessories|truck parts, truck accessories, truck
Auto dealer|car dealer, dealership, car lot, new cars, used cars, auto, car, vehicle
Used auto dealer|used cars, car lot, used car dealer, pre owned, buy here pay here, auto, car
Vehicle dealer|dealer, dealership, vehicles, auto, car
Truck dealer|truck dealer, trucks
Commercial vehicle dealer|commercial trucks, work trucks
Auto broker|car broker, auto, car
Car buyer|we buy cars, sell my car, cash for cars, auto, car
Motorcycle dealer|motorcycles, motorcycle dealer, harley, bikes
Golf cart dealer|golf carts, golf cart dealer, golf cart
Golf cart rental|golf cart rental, golf carts
Recreational vehicle dealer|rv, rvs, campers, rv dealer
Recreation vehicle repair|rv repair, camper repair
Boat dealer|boats, boat dealer, boat sales
Boat service|boat repair, boat service, outboard, marine mechanic, boat
Boat parts store|boat parts, marine supply, boat
Towing service|towing, tow truck, tow, roadside assistance, wrecker
Vehicle rental service|car rental, rental car, truck rental
Limo service|limo, limousine, party bus, car service
Taxi service|taxi, cab, ride
Attorney or law firm|lawyer, attorney, law firm, legal, law office
Legal service|legal, lawyer, attorney, legal services
Personal injury law|personal injury, accident lawyer, injury lawyer, car accident lawyer, lawyer, attorney
Divorce and family law|divorce, family law, custody, child custody, divorce lawyer, lawyer, attorney
Criminal defense law|criminal defense, criminal lawyer, defense attorney, lawyer, attorney
Dui law|dui, dwi, dui lawyer, lawyer, attorney
Bankruptcy law|bankruptcy, bankruptcy lawyer, lawyer, attorney
Estate planning law|estate planning, wills, trusts, lawyer, attorney
Wills trusts and probate|wills, trusts, probate, estate, lawyer, attorney
Trusts|trusts, estate planning, wills
Immigration law|immigration, immigration lawyer, visa, lawyer, attorney
Employment law|employment lawyer, labor law, lawyer, attorney
Business law|business lawyer, contracts, lawyer, attorney
Real estate law|real estate lawyer, closing attorney, lawyer, attorney
Tax law|tax lawyer, lawyer, attorney
General litigation|litigation, lawyer, attorney
Mediator|mediation, mediator
Notary public|notary, notary public, notarize
Court reporter|court reporter, deposition
Bail bonds service|bail bonds, bail, bondsman
Private investigation|private investigator, pi, investigator
Accountant|accountant, cpa, accounting, taxes, tax prep, bookkeeping
Tax service|tax prep, taxes, tax preparation, tax service, tax return
Bookkeeper|bookkeeping, bookkeeper, accounting
Payroll service|payroll, payroll service
Billing service|billing, medical billing, invoicing
Financial service|financial, finance, money, financial services
Financial advising|financial advisor, financial planner, retirement planning, investing, wealth management
Investment management company|investing, wealth management, investments
Investing|investing, investments
Mortgage broker|mortgage, mortgage broker, home loan, refinance, loan officer
Mortgage lender|mortgage, home loan, lender, refinance
Installment loans|loans, personal loans, installment loans
Check cashing payday loans|payday loans, check cashing, cash advance
Credit and debt counseling|credit repair, debt relief, credit counseling
Debt relief service|debt relief, debt help
Collection agency|collections, collection agency
Pawn shop|pawn shop, pawn, pawnbroker, buy sell
Gold buyer|gold buyer, sell gold, cash for gold
Coin dealer|coins, coin dealer, bullion
Gym|gym, fitness, workout, weights, fitness center, health club, 24 hour gym
Sport or fitness facility|fitness, gym, sports, training facility
Fitness trainer|personal trainer, trainer, personal training, fitness coach, workout
Boot camp|boot camp, fitness classes, workout
Pilates studio|pilates, reformer, fitness
Yoga studio|yoga, hot yoga, yoga classes, fitness
Martial arts club|martial arts, karate, taekwondo, jiu jitsu, bjj, mma, kickboxing, self defense
Karate club|karate, martial arts
Kickboxing club|kickboxing, boxing, martial arts
Boxing class|boxing, boxing gym, fitness
Rock climbing gym|climbing, rock climbing, bouldering
Gymnastics center|gymnastics, tumbling, cheer
Gymnastics club|gymnastics, tumbling
Dance studio|dance, dance studio, dance classes, ballet, hip hop dance, tap, jazz
Swimming instructor|swim lessons, swimming lessons
Golf instructor|golf lessons, golf
Golf course|golf course, golf, tee times
Golf club|golf club, golf
Country club|country club, golf, tennis, club
Sports and recreation|sports, recreation, rec
Sport league|league, sports league, youth sports
Sports complex|sports complex, fields
Party and event planning|event planner, party planner, party planning, events, party
Event venue|event venue, venue, wedding venue, reception hall, party venue, banquet hall, events
Wedding planning|wedding planner, wedding planning, weddings
Event photography service|event photographer, wedding photographer, photography, photographer
Party equipment rental|party rentals, tent rental, table rental, chairs, bounce house, party
Party supply store|party supplies, balloons, party
Bounce house rental|bounce house, moonwalk, inflatables, party
Kids recreation and party|kids party, birthday party, kids fun
Dj service|dj, wedding dj, party dj
Photo booth rental|photo booth, party
Event or party service|events, party
Photography service|photographer, photography, photos, photoshoot, portraits, headshots, family photos
Session photography service|photographer, portraits, photoshoot, family photos, senior photos
Boudoir photography service|boudoir, photographer
Videographer|videographer, video, wedding video
Video film production|video production, videographer, film
Flowers and gifts store|florist, flowers, flower shop, bouquets, arrangements, gifts, gift shop
Florist|florist, flowers, flower shop, bouquets, arrangements, wedding flowers
Gift shop|gift shop, gifts, souvenirs, boutique
Womens clothing store|womens clothing, boutique, clothing, clothes, dresses, fashion
Mens clothing store|mens clothing, clothing, clothes, menswear
Childrens clothing store|kids clothes, childrens clothing, baby clothes, clothing
Clothing store|clothing, clothes, apparel, fashion
Fashion boutique|boutique, fashion, clothing, clothes
Second hand clothing store|thrift, consignment, resale clothing, clothing
Second hand store|thrift store, thrift, consignment, resale, used
Bridal shop|bridal, wedding dresses, bridal shop
Shoe store|shoes, shoe store, sneakers, boots
Jewelry store|jewelry, jeweler, rings, engagement rings, necklaces, watches
Fashion accessories store|accessories, purses, handbags
Eyewear store|glasses, eyewear, sunglasses
Uniform store|uniforms, scrubs
T shirt printing service|t shirts, custom shirts, shirt printing, screen printing
Screen printing service|screen printing, custom shirts, t shirts
Custom t shirt store|custom shirts, t shirts
Embroidery and crochet store|embroidery
Sewing and alterations|alterations, tailor, sewing, hemming
Tailor|tailor, alterations
Dry cleaning|dry cleaning, dry cleaners, cleaners, laundry
Laundromat|laundromat, laundry, coin laundry, wash and fold
Laundry service|laundry, wash and fold, laundry service
Shoe repair|shoe repair, cobbler
Furniture store|furniture, furniture store, couches, sofas, beds, mattresses, home decor
Home goods store|home goods, home decor, decor, gifts
Home decor store|home decor, decor
Mattress store|mattress, mattresses, beds
Antique store|antiques, antique store, vintage, collectibles
Art gallery|art gallery, art, artwork, paintings, artist
Artist studio|artist, art studio, art
Arts crafts and hobby store|crafts, craft store, hobby, art supplies
Hobby shop|hobby shop, hobbies, models
Framing store|framing, custom framing, frames
Bookstore|bookstore, books, book store
Comic books store|comics, comic books
Toy store|toys, toy store, kids
Video game store|video games, games
Music and dvd store|music, records, vinyl
Musical instrument store|music store, guitars, instruments
Sporting goods store|sporting goods, sports equipment, sports store
Outdoor store|outdoor gear, camping, hunting, fishing
Hunting and fishing store|hunting, fishing, bait, tackle, outdoors
Gun and ammo store|guns, gun store, ammo, firearms, gun shop
Shooting range|shooting range, gun range, range
Archery store|archery, bows
Bike store|bikes, bicycles, bike shop, bike repair
Hardware store|hardware, hardware store, tools
Home improvement store|home improvement, hardware, building supplies
Building supply store|building supplies, lumber, materials
Lumber store|lumber, wood, building supplies
Paint store|paint store, paint
Kitchen and bath store|kitchen, bath, fixtures
Tobacco shop|tobacco, smoke shop, cigars, cigarettes, vape
Smoke and vape store|vape, vape shop, smoke shop, cbd, kratom
Cannabis dispensary|cbd, dispensary, hemp, delta 8, thc
Fireworks store|fireworks
Pet store|pet store, pet supplies, pet food, pets
Pet groomer|dog grooming, pet grooming, groomer, dog groomer, dog wash, pets
Pet boarding|dog boarding, pet boarding, kennel, doggy daycare, dog daycare, pets
Pet sitting|pet sitting, pet sitter, dog sitter, pets
Dog walker|dog walker, dog walking, pets
Dog trainer|dog training, dog trainer, obedience, puppy training, pets
Pet training|dog training, pet training, pets
Pet breeder|puppies, breeder, pets
Animal or pet service|pets, pet services
Animal rescue service|animal rescue, rescue, adopt a pet, adoption
Animal shelter|animal shelter, shelter, adopt a pet
Aquatic pet store|fish store, aquarium, fish tanks
Horse trainer|horse training, horse trainer, horses
Horseback riding service|horseback riding, trail rides, horses
Equestrian facility|horses, horse boarding, equestrian, riding lessons, stables
Horse boarding|horse boarding, stables, horses
Livestock breeder|livestock, cattle, goats
Livestock feed and supply store|feed store, livestock feed, farm supply
Taxidermist|taxidermy, taxidermist
Child care and day care|daycare, day care, childcare, child care, preschool, infant care, after school
Kindergarten|kindergarten, preschool, school
Tutoring service|tutoring, tutor, homework help, math tutor
Private tutor|tutor, tutoring
Test preparation|test prep, act prep, sat prep
Educational service|education, learning, classes
Education|education, school, learning
Educational camp|summer camp, camp, kids camp
Hotel|hotel, hotels, rooms, stay, lodging
Motel|motel, rooms, lodging
Lodging|lodging, rooms, stay, hotel, inn
Bed and breakfast|bed and breakfast, b and b, bnb, inn, lodging
Holiday rental home|vacation rental, airbnb, short term rental, rental home
Guest house|guest house, lodging
Cottage|cottage, rental
Resort|resort, lodging
Campground|campground, camping, rv park
Marina|marina, boat slip, boat launch, docks, boats
Fishing charter|fishing charter, fishing trip, fishing guide, charter, redfish, speckled trout
Boat tour|boat tour, swamp tour, tours
Tour operator|tours, tour, swamp tour
Sightseeing tour agency|tours, sightseeing
Travel service|travel agency, travel, vacations, trips
Travel agent|travel agent, travel, vacations
Dive store|scuba, diving
Scuba diving center|scuba, diving
Canoe and kayak hire service|kayak rental, kayaking, canoe
Paddleboarding center|paddleboard, sup
Marketing agency|marketing agency, marketing, digital marketing, social media marketing, seo, advertising
Advertising agency|advertising, ads, marketing, advertising agency
Internet marketing service|digital marketing, seo, online marketing, marketing
B2b marketing consultant|marketing consultant, marketing
Web designer|web design, website design, web designer, websites, website
Graphic designer|graphic design, logo design, branding, designer
Sign making|signs, sign shop, banners, signage
Printing service|printing, print shop, business cards, flyers, banners
Commercial printer|printing, commercial printing
Print media|newspaper, magazine, print media
Media news company|news, media
Radio station|radio, radio station
Publisher|publisher, publishing
It service and computer repair|computer repair, it services, it support, laptop repair, pc repair, tech support
Information technology company|it company, it services, technology
It consultant|it consultant, it services
Software development|software, app development, developers
Computer store|computers, computer store
Mobile phone store|cell phones, phone store
Mobile phone repair|phone repair, cell phone repair, iphone repair, screen repair
Telecommunications service|internet, phone service
Internet service provider|internet, wifi, broadband
Business consulting|business consultant, consulting, consultant
Professional service|professional services
Corporate or business office|office, corporate office
B2b service|business services
Employment agency|staffing, staffing agency, jobs, employment, temp jobs
Temp agency|temp agency, staffing, jobs
Engineering service|engineering, engineers, engineer
Civil engineer|civil engineer, engineering
Structural engineer|structural engineer, engineering
Architect|architect, architecture, house plans
Architectural designer|house plans, architectural design, drafting
Interior design|interior design, interior designer, decorator, home staging
Land surveying|surveyor, land survey, surveying
Manufacturer|manufacturer, manufacturing, factory
Industrial equipment manufacturer|industrial equipment, manufacturer
Metal fabricator|metal fabrication, welding, fabrication, steel
Steel fabricator|steel fabrication, welding
Iron fabricator|iron work, welding
Welder|welding, welder
Machine shop|machine shop, machining, cnc
Freight and cargo service|freight, shipping, trucking, cargo
Freight forwarding agency|freight forwarding, shipping
Shipping center|shipping, ups, fedex, packages, mailbox
Courier and delivery service|courier, delivery
Motor freight trucking|trucking, freight
Travel and transportation|transportation, travel
Funeral service|funeral home, funeral, funerals, memorial, burial
Cremation service|cremation, funeral
Church|church, churches, worship
Civic organization|civic, nonprofit, club, organization
Youth organization|youth, kids programs, nonprofit
Veterans organization|veterans, vfw, american legion
Community center|community center, rec center
Art museum|museum, art museum, art
History museum|museum, history
Museum|museum
Performing arts venue|theater, performing arts, shows
Music venue|live music, music venue, concerts, shows
Theatre venue|theater, theatre, plays, shows
Theatrical production|theater, plays
Arts and entertainment|entertainment, things to do
Bowling alley|bowling, bowling alley
Arcade|arcade, games
Paintball|paintball
Miniature golf course|mini golf, putt putt
Roller skating rink|skating rink, roller skating
Movie theater|movies, movie theater, cinema
Escape room|escape room
Paint and sip venue|paint and sip, painting class
Paint your own pottery venue|pottery painting, pottery
Shopping|shopping, shop, store, retail
Shopping mall|mall, shopping center, shopping
Warehouse club store|wholesale club, warehouse store
Discount store|discount store, dollar store
Flea market|flea market, market
Office supply store|office supplies
Electronics store|electronics, tvs
Party supply store|party supplies, balloons
Trophy store|trophies, awards, plaques
Christmas tree store|christmas trees
Rental service|rentals, equipment rental
Machine and tool rental|tool rental, equipment rental
Sport league|sports league
`;
var SPEC = (function(){
  var cat = {}, idx = {};
  function stem(w){ return w.length > 3 ? w.replace(/ies$/, 'y').replace(/(sh|ch|ss|x|z)es$/, '$1').replace(/([^s])s$/, '$1') : w; }
  function key(s){ return nrm(s).split(' ').filter(Boolean).map(stem).join(' '); }
  KW_SPEC.trim().split('\n').forEach(function(l){
    var p = l.split('|'); if (p.length < 2) return; var c = p[0].trim(), terms = p[1].split(',').map(function(t){ return t.trim(); }).filter(Boolean);
    cat[c] = terms;
    terms.concat([c]).forEach(function(t){ var k = key(t); if (!k) return; (idx[k] = idx[k] || []); if (idx[k].indexOf(c) < 0) idx[k].push(c); });
  });
  return { cat: cat, idx: idx, key: key, stem: stem, max: 4 };
})();
// the specific words a business type is found by (plus anything the owner taught the search)
function specTerms(c){ var t = (SPEC.cat[c] || []).slice(); Object.keys(SX.words || {}).forEach(function(w){ if ((SX.words[w] || []).indexOf(c) >= 0) t.push(w); }); return t; }
// find business types named in a query, longest phrase first: "car wash" wins over "car"
function specFind(words){
  var used = {}, hits = [], i, n, k, st = words.map(SPEC.stem);
  for (i = 0; i < words.length; i++) {
    if (used[i]) continue;
    for (n = Math.min(SPEC.max, words.length - i); n >= 1; n--) {
      k = st.slice(i, i + n).join(' ');
      var cats = SPEC.idx[k] || (n === 1 && SX.words && SX.words[words[i]] && SX.words[words[i]].length ? SX.words[words[i]] : null);
      if (cats) { hits.push({ words: words.slice(i, i + n), cats: cats.slice() }); for (var j = i; j < i + n; j++) used[j] = 1; break; }
    }
  }
  return { hits: hits, used: used };
}
/* ============================== search: keyword profiles, typo-proof ranking, suggestions, voice ==============================
   Every lead gets a keyword profile built on the phone from its name, type, related words, town and status.
   Searching is plain matching against that profile: instant and free. */
IC.mic = IC.mic || '<path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>';
// related words for each kind of business: [what the category says, extra words it should be found by]
var KW = [
  [/hair salon|hair stylist|kids hair|hair supply/i, 'hair salon stylist haircut cut color highlights blowout extensions beauty'],
  [/beauty salon|beauty supply|personal or beauty|beauty product/i, 'beauty salon hair nails makeup lashes brows'],
  [/nail/i, 'nails nail salon manicure mani pedicure pedi gel acrylic dip polish'],
  [/barber|mens grooming/i, 'barber barbershop haircut fade shave beard grooming'],
  [/\bspa\b/i, 'spa facial relax pamper beauty'],
  [/skin care|makeup|waxing|eyelash|threading|tanning|spray tan|hair removal|permanent makeup|image consultant/i, 'beauty skincare esthetician facial makeup lashes brows wax tan'],
  [/real estate|realt|property management|escrow|appraisal|home inspector|apartment|mobile home park/i, 'realtor realty agent broker homes houses property listings rentals'],
  [/insurance/i, 'insurance agent agency coverage policy'],
  [/contractor|construction|builder|home developer|remodel|carpent|handyman|masonry|concrete|paving|drywall|stucco|tiling|siding|insulation|waterproofing|demolition|excavation|deck|patio|home service/i, 'contractor construction builder remodel renovation home improvement repair trades'],
  [/restaurant|diner|steakhouse|buffet|gastropub|\bcafe\b|food truck|soul food|acai|poke|tapas|food and drink|food service/i, 'restaurant food eat dining lunch dinner menu takeout'],
  [/seafood|fishmonger|cajun|creole/i, 'seafood fish shrimp crawfish oysters crab boil cajun creole'],
  [/mexican|taco|latin|honduran|peruvian|cuban|spanish/i, 'mexican tacos burritos latin'],
  [/pizza|italian/i, 'pizza italian pasta'],
  [/burger|hot dog|chicken|wings|fast food|sandwich|delicatessen|bagel/i, 'burgers sandwiches fast food quick lunch'],
  [/sushi|japanese|chinese|thai|vietnamese|asian|korean|indian|mediterranean|lebanese|greek|middle eastern|french|jamaican|hawaiian/i, 'international cuisine asian ethnic'],
  [/barbecue/i, 'bbq barbecue smoked brisket ribs'],
  [/breakfast|brunch/i, 'breakfast brunch'],
  [/bakery|donut|cupcake|dessert|ice cream|shaved ice|frozen yogurt|candy|cake/i, 'bakery sweets dessert cakes donuts treats snoballs'],
  [/coffee|tea room|smoothie|juice|bubble tea/i, 'coffee cafe espresso latte tea smoothie juice drinks'],
  [/\bbar\b|\bpub\b|lounge|brewery|winery|wine bar|cocktail|beer|tavern|dance club|hookah|cigar|strip club/i, 'bar drinks nightlife cocktails beer happy hour'],
  [/caterer|catering|food delivery|bartender/i, 'catering caterer events party food'],
  [/automotive|auto repair|auto body|tire|brake|transmission|oil change|engine repair|auto glass|auto detailing|car wash|window tint|auto customization|auto restoration|auto upholstery|wheel|dent repair|car stereo|vehicle wrap|car inspection|truck repair|motorcycle repair/i, 'auto car mechanic repair automotive tires brakes oil bodyshop detailing'],
  [/auto dealer|vehicle dealer|truck dealer|motorcycle dealer|golf cart dealer|boat dealer|recreational vehicle|car buyer|auto broker|commercial vehicle|mobile home dealer/i, 'dealer dealership cars trucks vehicles sales'],
  [/towing/i, 'towing tow truck roadside wrecker'],
  [/attorney|\blaw\b|legal|mediator|court reporter|bail bonds|notary|private investigation|litigation|probate/i, 'lawyer attorney lawfirm legal'],
  [/accountant|bookkeep|\btax|payroll|billing/i, 'accountant cpa taxes bookkeeping payroll'],
  [/financ|mortgage|loan|investment|investing|trusts|credit|debt|check cashing|gold buyer|coin dealer|pawn|broker/i, 'finance money loans mortgage financial advisor investing'],
  [/gym|fitness|pilates|yoga|martial|karate|kickboxing|boxing|boot camp|climbing|gymnastics|dance studio/i, 'gym fitness workout exercise training classes'],
  [/hvac|air condition|heating|refrigeration/i, 'hvac ac aircon air conditioning heating cooling heatpump'],
  [/plumb|water softening|water purification|well drilling|septic/i, 'plumber plumbing pipes waterheater drains'],
  [/electric|generator|lighting|solar/i, 'electrician electrical wiring lights power'],
  [/roof|gutter|chimney/i, 'roofer roofing roof shingles gutters'],
  [/landscap|lawn|tree service|gardener|irrigation|nursery|forestry/i, 'landscaping landscaper lawn yard mowing trees garden'],
  [/clean|janitorial|maid|pressure washing|window washing|junk removal|dumpster|restoration/i, 'cleaning cleaners maid janitorial pressurewashing'],
  [/pest/i, 'pest control exterminator bugs termites'],
  [/pool|hot tub|swimming/i, 'pool poolservice swimming'],
  [/\bpet|dog|animal|groom|boarding|aquatic|horse|equestrian|livestock|taxidermist/i, 'pets dog cat grooming groomer boarding animals'],
  [/photo|videograph|video film|boudoir/i, 'photographer photography photos pictures video'],
  [/flower|florist/i, 'florist flowers bouquets arrangements gifts'],
  [/clothing|boutique|fashion|apparel|shoe store|bridal|lingerie|swimwear|hat store|uniform|t shirt|accessories|jewelry|eyewear|sunglasses/i, 'boutique clothing clothes fashion apparel shop'],
  [/store|shop\b|market|mall|outlet|retail|supply/i, 'shop store retail'],
  [/event|party|wedding|venue|festival|bounce house|dj service|photo booth|kids recreation/i, 'events party venue wedding rentals celebration'],
  [/hotel|motel|lodging|lodge|\binn\b|bed and breakfast|holiday rental|guest house|cottage|resort|campground/i, 'hotel lodging stay rooms vacation rental bnb'],
  [/child care|day care|kindergarten|tutor|educat|school|camp|test prep|youth/i, 'kids children daycare school tutoring learning education'],
  [/church|religious|spiritual/i, 'church faith ministry'],
  [/tattoo|piercing/i, 'tattoo piercing ink'],
  [/mover|moving|storage|shipping|freight|courier|packing|delivery|trucking/i, 'moving movers storage shipping delivery'],
  [/marketing|advertising|web designer|graphic design|sign making|printing|print media|media|publisher/i, 'marketing advertising design printing signs agency'],
  [/it service|computer|software|information technology|internet|telecom|phone repair|mobile phone|it consultant/i, 'it tech computer repair software'],
  [/fence|gate|glass|mirror|window|door|cabinet|countertop|flooring|carpet|kitchen|bath|shutters|paint|granite/i, 'homeimprovement install repair remodel'],
  [/boat|marina|fishing|dive|kayak|paddleboard|flyboard|scuba/i, 'boats fishing marina charter water'],
  [/farm|produce|agricultur|dairy|grain/i, 'farm fresh produce local'],
  [/\bart\b|gallery|museum|theatre|theater|performing|music venue|comedy|opera|pottery|paint and sip/i, 'arts entertainment gallery music theater'],
  [/golf|bowling|arcade|skating|paintball|batting|shooting range|race track|sky diving|trampoline|escape/i, 'fun recreation entertainment activities'],
  [/security|locksmith|alarm/i, 'security locks alarms cameras'],
  [/funeral|cremation|monument/i, 'funeral memorial'],
  [/tailor|sewing|alteration|dry clean|laundr|shoe repair/i, 'alterations tailor drycleaning laundry'],
  [/liquor|spirits|tobacco|smoke|vape|cannabis/i, 'liquor tobacco smoke vape']];
var SX = { n: -1, at: 0, docs: [], vocab: null, words: {}, wordsAt: 0, cache: {}, cats: null };
var SXW = [10, 6, 5, 4, 3, 1.5]; // name, type, related words, place, status, report
function sxTok(s){ return nrm(s).split(' ').filter(function(w){ return w.length > 0; }); }
// specific words for the type; the broad groups only cover types the specific list doesn't have yet
function catKw(cat){ if (SPEC.cat[cat]) return specTerms(cat).join(' '); var out = []; KW.forEach(function(k){ if (k[0].test(cat || '')) out.push(k[1]); });
  Object.keys(SX.words).forEach(function(w){ if ((SX.words[w] || []).indexOf(cat) >= 0) out.push(w); }); return out.join(' '); }
function sxTags(b){
  var r = resOf(b), t = [b.ws === 'none' ? 'nosite nowebsite' : b.ws === 'has' ? (b.q && b.q.score < 60 ? 'weak website' : 'website') : 'website'];
  if (b.email) t.push('email'); if (b.phone) t.push('phone'); if (b.ig) t.push('instagram'); if (b.fb) t.push('facebook');
  if (r) { t.push('researched report'); if (r.verified) t.push('verified legit'); if (r.hot) t.push('hot'); }
  if (b.outcome) t.push(CALL_OUT[b.outcome]); if (b.vmAt) t.push('voicemail'); if (b.nextWhy === 'callback') t.push('callback');
  if (b.call === 'answered' || b.call === 'noanswer') t.push('called');
  if (b.status) t.push(b.status === 'followup' ? 'followup' : b.status); if (b.replied) t.push('replied');
  return t.join(' ');
}
function sxBuild(force){
  if (!force && SX.vocab && SX.n === D.biz.length && Date.now() - SX.at < 6e4) return;
  var vocab = Object.create(null), docs = [];
  D.biz.forEach(function(b, i){
    var r = resOf(b), name = sxTok(b.name), F = [
      name.concat([name.join('')]),
      sxTok(b.cat),
      sxTok(catKw(b.cat)),
      sxTok([b.town, b.zip, b.address].join(' ')),
      sxTok(sxTags(b)),
      sxTok([b.owner && b.owner.name, r && r.summary].join(' '))];
    docs.push({ b: b, cat: sxTok(b.cat) });
    F.forEach(function(toks, f){ toks.forEach(function(t){ if (t.length < 2 && f) return; var e = vocab[t] || (vocab[t] = []); var l = e[e.length - 1]; if (!(l && l[0] === i && l[1] <= f)) e.push([i, f]); }); });
  });
  SX.vocab = vocab; SX.docs = docs; SX.n = D.biz.length; SX.at = Date.now(); SX.cache = {}; SX.cats = null;
  if (Date.now() - SX.wordsAt > 3e5) { SX.wordsAt = Date.now(); sb.from('search_words').select('word,cats').then(function(r){ if (r.error || !r.data) return; var o = {}; r.data.forEach(function(x){ o[x.word] = x.cats || []; }); var ch = JSON.stringify(o) !== JSON.stringify(SX.words); SX.words = o; if (ch) { SX.at = 0; if (view === 'leads' && rqOn()) refreshLeads(); } }); }
}
function dl(a, b, max){
  if (Math.abs(a.length - b.length) > max) return max + 1;
  var pp = null, p = [], c, i, j, lo;
  for (j = 0; j <= b.length; j++) p[j] = j;
  for (i = 1; i <= a.length; i++) {
    c = [i]; lo = i;
    for (j = 1; j <= b.length; j++) {
      c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (pp && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], pp[j - 2] + 1);
      if (c[j] < lo) lo = c[j];
    }
    if (lo > max) return max + 1;
    pp = p; p = c;
  }
  return p[b.length];
}
// every vocabulary word a typed word could mean, with how good the match is
function sxMatch(q){
  if (SX.cache[q]) return SX.cache[q];
  var out = [], st = q.replace(/(ies)$/, 'y').replace(/([^s])s$/, '$1'), max = q.length >= 8 ? 2 : q.length >= 4 ? 1 : 0;
  for (var v in SX.vocab) {
    var m = 0;
    if (v === q) m = 1; else if (v === st || v.replace(/([^s])s$/, '$1') === st) m = .95;
    else if (q.length >= 2 && v.indexOf(q) === 0) m = .85;
    else if (q.length >= 4 && v.length > q.length && v.indexOf(q) > 0) m = .55;
    else if (max && dl(q, v, max) <= max) m = .6;
    if (m) out.push([v, m]);
  }
  // close spellings only help when the word itself isn't found
  var strong = out.filter(function(x){ return x[1] >= .85; });
  return (SX.cache[q] = strong.length ? strong : out);
}
function sxSearch(words){
  sxBuild();
  var all = null, best = {}, miss = [];
  words.forEach(function(w){
    var sc = {}, hit = sxMatch(w);
    if (!hit.length) miss.push(w);
    hit.forEach(function(h){ (SX.vocab[h[0]] || []).forEach(function(e){ var s = SXW[e[1]] * h[1]; if (!sc[e[0]] || sc[e[0]][0] < s) sc[e[0]] = [s, e[1], h[0], h[1]]; }); });
    best[w] = sc;
    all = all === null ? Object.keys(sc) : all.filter(function(i){ return sc[i]; });
  });
  var loose = false;
  if (!all || !all.length) { loose = words.length > 1; all = loose ? Object.keys(words.reduce(function(o, w){ Object.keys(best[w]).forEach(function(i){ o[i] = 1; }); return o; }, {})) : []; }
  var score = {}, why = {}, catN = {}; sxCats().cats.forEach(function(c){ catN[c[0]] = c[1]; });
  all.forEach(function(i){
    var d = SX.docs[i], s = 0, y = null;
    words.forEach(function(w){ var x = best[w][i]; if (!x) return; s += x[0];
      if (!y && x[3] === .6) y = 'Close match for \u201c' + w + '\u201d';
      else if (!y && x[1] === 2 && x[3] >= .85) y = w + ' \u2192 ' + d.b.cat; });
    score[d.b.id] = s + (resOf(d.b) ? 1 : 0) + Math.log(1 + (catN[d.b.cat] || 0)) / 20; if (y) why[d.b.id] = y;
  });
  var dym = miss.map(function(w){ var lim = w.length >= 7 ? 2 : 1, bst = null, bd = lim + 1; if (w.length < 4) return null;
    for (var v in SX.vocab) { if (v.length < 3 || SX.vocab[v].length < 2) continue; var x = dl(w, v, lim); if (x < bd) { bd = x; bst = v; } } return bst; }).filter(Boolean);
  return { score: score, why: why, loose: loose, dym: dym };
}

/* ---------- the dropdown under the search bar ---------- */
var SXF = { focus: false, t: 0 };
function sxRecent(){ try { return JSON.parse(localStorage.getItem('llw_recent_q') || '[]'); } catch (e) { return []; } }
function sxRemember(q){ q = String(q || '').trim(); if (q.length < 2) return; try { var r = sxRecent().filter(function(x){ return x.toLowerCase() !== q.toLowerCase(); }); r.unshift(q); localStorage.setItem('llw_recent_q', JSON.stringify(r.slice(0, 8))); } catch (e) {} }
function sxCats(){ if (!SX.cats) { var o = {}, t = {}; D.biz.forEach(function(b){ if (b.lead !== 'local' || b.pipe === 'skipped') return; if (b.cat) o[b.cat] = (o[b.cat] || 0) + 1; if (b.town) t[b.town] = (t[b.town] || 0) + 1; });
  SX.cats = { cats: Object.keys(o).filter(function(k){ return !/^(other|geographic entities|services and business)$/i.test(k); }).map(function(k){ return [k, o[k]]; }).sort(function(a, b){ return b[1] - a[1]; }), towns: Object.keys(t).map(function(k){ return [k, t[k]]; }).sort(function(a, b){ return b[1] - a[1]; }) }; } return SX.cats; }
function sxChip(q, label, n, cls){ return '<button type="button" class="chip' + (cls ? ' ' + cls : '') + '" data-act="sxgo" data-q="' + esc(q) + '">' + esc(label) + (n != null ? ' <span>' + fmtN(n) + '</span>' : '') + '</button>'; }
function sxPanel(){
  var q = ($('lq') || {}).value || '';
  if (!SXF.focus) return '';
  if (!q.trim()) {
    var picks = [], n;
    if (canCall()) { n = callbacksToday().length; if (n) picks.push(sxChip('callbacks', 'Callbacks due', n, 'pick')); }
    n = D.biz.filter(function(b){ var r = resOf(b); return r && r.hot && r.verified; }).length; if (n) picks.push(sxChip('hot verified', 'Hot and verified', n, 'pick'));
    n = D.biz.filter(goodNow).length; if (n) picks.push(sxChip('good to call now', 'Good to call now', n, 'pick'));
    n = D.biz.filter(function(b){ return b.outcome === 'prospect' && !b.dnc && b.status !== 'client'; }).length; if (n) picks.push(sxChip('prospects', 'Prospects', n, 'pick'));
    n = D.biz.filter(function(b){ return b.replied; }).length; if (n) picks.push(sxChip('replied', 'Replied', n, 'pick'));
    var rec = sxRecent(), C = sxCats(), h = '';
    if (picks.length) h += '<div class="sxsec"><div class="lab">Smart picks</div><div class="chips wrap">' + picks.join('') + '</div></div>';
    if (rec.length) h += '<div class="sxsec"><div class="lab">Recent<button type="button" class="lnk" data-act="sxforget">Clear</button></div><div class="sxrec">' + rec.slice(0, 5).map(function(x){ return '<button type="button" class="sxr" data-act="sxgo" data-q="' + esc(x) + '">' + ic('clock', 2) + '<span>' + esc(x) + '</span></button>'; }).join('') + '</div></div>';
    h += '<div class="sxsec"><div class="lab">Business types</div><div class="chips wrap">' + C.cats.slice(0, 8).map(function(c){ return sxChip(c[0].toLowerCase(), c[0], c[1]); }).join('') + '</div></div>';
    h += '<div class="sxsec"><div class="lab">Towns</div><div class="chips wrap">' + C.towns.slice(0, 6).map(function(c){ return sxChip(c[0], c[0], c[1]); }).join('') + '</div></div>';
    if (isOwner()) h += '<button type="button" class="sxmiss" data-act="sxmiss">' + ic('search', 2) + '<span>Searches that found nothing</span>' + ic('chev', 2) + '</button>';
    return '<div class="sxdrop">' + h + '</div>';
  }
  // while typing: matching business types and towns, then the best names
  var last = nrm(q).split(' ').pop(), C2 = sxCats(), h2 = '';
  if (last.length >= 2) {
    var cm = C2.cats.filter(function(c){ var t = nrm(c[0] + ' ' + catKw(c[0])); return t.split(' ').some(function(w){ return w.indexOf(last) === 0 || (last.length >= 4 && dl(last, w, 1) <= 1); }); }).slice(0, 4);
    var tm = C2.towns.filter(function(c){ return nrm(c[0]).indexOf(last) === 0; }).slice(0, 2);
    if (cm.length || tm.length) h2 += '<div class="chips wrap">' + cm.map(function(c){ return sxChip(c[0].toLowerCase(), c[0], c[1]); }).join('') + tm.map(function(c){ return sxChip(c[0], c[0], c[1], 'town'); }).join('') + '</div>';
  }
  var top = rqOn() ? rqList().filter(function(b){ var w = (LV.req.words || []).join(' '); return w && nrm(b.name).indexOf(nrm(w).split(' ')[0]) >= 0; }).slice(0, 3) : [];
  if (top.length) h2 += '<div class="sxnames">' + top.map(function(b){ return '<button type="button" class="sxr" data-act="biz" data-id="' + b.id + '">' + ic('pin', 2) + '<span><b>' + esc(b.name) + '</b><small>' + esc([b.cat, b.town].filter(Boolean).join(' · ')) + '</small></span></button>'; }).join('') + '</div>';
  return h2 ? '<div class="sxdrop typing">' + h2 + '</div>' : '';
}
function goodNow(b){ return b.lead === 'local' && b.phone && !b.dnc && b.pipe !== 'skipped' && b.status !== 'client' && !(b.nextAt && b.nextAt > Date.now()) && politeOk(b.cat); }
function sxPaint(){ var p = $('sxp'); if (p) p.innerHTML = sxPanel(); }
ACT.sxgo = function(a){ var q = a.getAttribute('data-q'), i = $('lq'); if (i) i.value = q; sxRemember(q); sxLog(q, 'tap'); rqSet(q); SXF.focus = false; sxPaint(); if (i) i.blur(); };
ACT.sxforget = function(){ try { localStorage.removeItem('llw_recent_q'); } catch (e) {} var i = $('lq'); if (i) i.focus(); SXF.focus = true; sxPaint(); };

/* ---------- record searches; misses teach the search new words ---------- */
var SXL = {};
function sxLog(q, via){
  q = String(q || '').trim(); if (q.length < 2 || SXL[q.toLowerCase()]) return; SXL[q.toLowerCase()] = 1;
  var n = rqOn() ? rqList().length : leadFilter(leadSets()[LV.tab]).length;
  sb.from('search_log').insert({ who: ME.id, q: q.slice(0, 120), n: n, via: via || 'type' }).then(function(){}, function(){});
}
ACT.sxmiss = async function(){
  var r = await sb.from('search_log').select('q,n,at').eq('n', 0).gte('at', new Date(Date.now() - 60 * 864e5).toISOString()).order('at', { ascending: false }).limit(500);
  if (r.error) return toast('Search history isn\u2019t ready yet', true);
  var o = {}; (r.data || []).forEach(function(x){ var k = nrm(x.q); if (!k || SX.words[k]) return; o[k] = (o[k] || 0) + 1; });
  var L = Object.keys(o).sort(function(a, b){ return o[b] - o[a]; }).slice(0, 40), C = sxCats().cats;
  openSheet('<div class="eyebrow">Teach the search</div><h2>Searches that found nothing</h2><p class="faint">Pick the business type each word should find. From then on it finds them for everyone.</p>' +
    (L.length ? '<div class="sxml">' + L.map(function(k){ return '<div class="ucard sxm" data-w="' + esc(k) + '"><div class="row"><b>\u201c' + esc(k) + '\u201d</b><small>' + o[k] + '\u00d7</small></div>' +
      '<div class="row"><select class="sel" aria-label="Business type for ' + esc(k) + '"><option value="">Pick a business type\u2026</option>' + C.slice(0, 160).map(function(c){ return '<option>' + esc(c[0]) + '</option>'; }).join('') + '</select>' +
      '<button class="btn sm flame" type="button" data-act="sxteach">Teach</button><button class="btn sm ghost" type="button" data-act="sxignore">Ignore</button></div></div>'; }).join('') + '</div>'
      : emptyBox(ILL.done, 'No misses', 'Every search found something. Nice.')), 'sheet');
};
async function sxSaveWord(card, cats){
  var w = card.getAttribute('data-w'), r = await sb.from('search_words').upsert({ word: w, cats: cats, by: ME.id, at: new Date().toISOString() });
  if (r.error) return toast(niceErr(r.error), true);
  SX.words[w] = cats; SX.at = 0; card.classList.add('bye'); setTimeout(function(){ card.remove(); }, 300);
  toast(cats.length ? '\u201c' + w + '\u201d now finds ' + cats[0] : 'Ignored');
}
ACT.sxteach = function(a){ var c = a.closest('.sxm'), v = c.querySelector('select').value; if (!v) return toast('Pick a business type first', true); sxSaveWord(c, [v]); };
ACT.sxignore = function(a){ sxSaveWord(a.closest('.sxm'), []); };

/* ---------- the faint example that types itself, and voice ---------- */
var SXE = ['nail salons in Mandeville', 'plumbers with no website', 'hot verified', 'restaurants good to call now', 'boutiques in Covington with an email', 'callbacks', 'roofers near me', 'manicure'];
var SXT = null;
function sxType(){
  clearInterval(SXT); var i = $('lq'); if (!i) return;
  var base = 'Search leads';
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) { i.placeholder = 'Try: ' + SXE[0]; return; }
  var k = 0, c = 0, dir = 1, wait = 0;
  SXT = setInterval(function(){
    var el = $('lq'); if (!el) return clearInterval(SXT);
    if (SXV) return;
    if (document.activeElement === el || el.value) { el.placeholder = base; return; }
    if (wait > 0) { wait--; return; }
    var s = SXE[k % SXE.length]; c += dir;
    if (c > s.length) { dir = -1; wait = 28; c = s.length; }
    else if (c <= 0) { dir = 1; k++; c = 0; wait = 4; }
    el.placeholder = 'Try: ' + s.slice(0, c);
  }, 60);
}
var SXV = null;
function sxVoiceOk(){
  // iPhone home-screen apps hand speech to a recognizer that often never answers; the keyboard's own mic works there, so the button stays hidden
  var ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var standalone = navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
  if (ios && standalone) return false;
  return !!(window.SpeechRecognition || window.webkitSpeechRecognition);
}
var SXVT = { stop: 0, kill: 0, live: 0, prev: '' };
function sxVoiceEnd(keep){
  clearTimeout(SXVT.stop); clearTimeout(SXVT.kill); clearTimeout(SXVT.live);
  var r = SXV; SXV = null;
  if (r) { r.onresult = r.onerror = r.onend = null; try { r.abort(); } catch (e) {} }
  var el = $('lq'), fm = $('lSearch'); if (fm) fm.classList.remove('listening');
  if (!el) return;
  el.placeholder = 'Search leads';
  if (!keep && !el.value && SXVT.prev) { el.value = SXVT.prev; }
  var v = el.value.trim(); if (v !== (LV.q || '').trim()) rqSet(v);
  if (v && keep) { sxRemember(v); sxLog(v, 'voice'); }
  SXF.focus = false; sxPaint();
}
ACT.sxvoice = function(){
  if (SXV) return sxVoiceEnd(true);   // second tap always stops, even if the recognizer stopped answering
  var R = window.SpeechRecognition || window.webkitSpeechRecognition; if (!R) return toast('Voice search isn\u2019t available here. Use the mic on your keyboard.', true);
  var r; try { r = new R(); } catch (e) { return toast('Voice search isn\u2019t available here. Use the mic on your keyboard.', true); }
  r.lang = 'en-US'; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1; SXV = r;
  var i = $('lq'), f = $('lSearch'), heard = false; SXVT.prev = i ? i.value : '';
  if (f) f.classList.add('listening'); if (i) { i.value = ''; i.placeholder = 'Listening\u2026'; }
  r.onresult = function(e){ if (SXV !== r) return; heard = true; var t = '', fin = false;
    for (var k = 0; k < e.results.length; k++) { t += e.results[k][0].transcript; if (e.results[k].isFinal) fin = true; }
    var el = $('lq'); if (el) el.value = t;
    clearTimeout(SXVT.live); SXVT.live = setTimeout(function(){ if (SXV === r) rqSet(t.trim()); }, 300);   // search a beat after the words settle, not on every word
    if (fin) sxVoiceEnd(true); };
  r.onerror = function(e){ if (SXV !== r) return; var w = e && e.error;
    if (w === 'not-allowed' || w === 'service-not-allowed') toast('Voice search is blocked here. Use the mic on your keyboard.', true);
    else if (w === 'no-speech') toast('Didn\u2019t catch that. Tap the mic and try again.');
    else if (w === 'network') toast('Voice search needs a connection', true);
    else if (w && w !== 'aborted') toast('Voice search stopped. Use the mic on your keyboard.', true);
    sxVoiceEnd(heard); };
  r.onend = function(){ if (SXV === r) sxVoiceEnd(heard); };
  // never stay stuck listening: stop after 8 seconds, and clean up ourselves if the recognizer doesn't answer
  SXVT.stop = setTimeout(function(){ if (SXV !== r) return; try { r.stop(); } catch (e) {} SXVT.kill = setTimeout(function(){ if (SXV === r) sxVoiceEnd(heard); }, 1500); }, 8000);
  try { r.start(); } catch (e) { sxVoiceEnd(false); toast('Voice search isn\u2019t available here. Use the mic on your keyboard.', true); }
};
// wire the bar after the Leads page draws
var sxAfterLeads = AFTER.leads;
AFTER.leads = function(){
  if (SXV) sxVoiceEnd(false);
  sxAfterLeads && sxAfterLeads();
  var i = $('lq'); if (!i) return; var lt;
  i.addEventListener('focus', function(){ SXF.focus = true; sxBuild(); sxPaint(); });
  i.addEventListener('blur', function(){ setTimeout(function(){ if (document.activeElement !== $('lq')) { SXF.focus = false; sxPaint(); } }, 220); if (i.value.trim()) sxRemember(i.value); });
  i.addEventListener('input', function(){ clearTimeout(SXF.t); SXF.t = setTimeout(sxPaint, 240); clearTimeout(lt); var v = i.value; lt = setTimeout(function(){ sxLog(v, 'type'); }, 1800); });
  $('lSearch').addEventListener('submit', function(){ sxRemember(i.value); sxLog(i.value, 'type'); SXF.focus = false; sxPaint(); });
  sxType();
};
;(function(){

/* ============================== Liftopedia: cinematic episodes ==============================
   Built from learning research: hook in the first seconds, open loops, short learner-paced steps (segmenting),
   one signal colour (signaling), a story per lesson, learn by doing, and picture quizzes for recall (testing effect).
   Every episode explains WHY a service matters, never HOW we do it. */
var K = { ink: '#0E0C0B', ash: '#1C1917', dusk: '#2B2623', smoke: '#3A3430', stone: '#5D5650', fog: '#8E867C', mist: '#B9B1A6', bone: '#E9E2D6', paper: '#F4EFE7', skin: '#CDC4B7', sig: '#FF6600' };
var FONT_D = 'Anton, Impact, sans-serif', FONT_S = 'Sora, system-ui, sans-serif';
var DEFS = '<defs>' +
  '<linearGradient id="kDay" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3D3834"/><stop offset="1" stop-color="#25211F"/></linearGradient>' +
  '<linearGradient id="kNight" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0C0E13"/><stop offset="1" stop-color="#1C1C21"/></linearGradient>' +
  '<linearGradient id="kDusk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#17161A"/><stop offset=".75" stop-color="#38302B"/><stop offset="1" stop-color="#4A3F37"/></linearGradient>' +
  '<radialGradient id="kPool" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#E9E2D6" stop-opacity=".2"/><stop offset="1" stop-color="#E9E2D6" stop-opacity="0"/></radialGradient>' +
  '<radialGradient id="kSpot" cx=".5" cy=".4" r=".75"><stop offset="0" stop-color="#302B28"/><stop offset="1" stop-color="#0A0908"/></radialGradient>' +
  '<radialGradient id="kVig" cx=".5" cy=".45" r=".78"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".72"/></radialGradient>' +
  '<radialGradient id="kGlow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#F4EFE7" stop-opacity=".6"/><stop offset="1" stop-color="#F4EFE7" stop-opacity="0"/></radialGradient>' +
  '<radialGradient id="kSigG" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#FF6600" stop-opacity=".5"/><stop offset="1" stop-color="#FF6600" stop-opacity="0"/></radialGradient>' +
  '<filter id="kBlur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3"/></filter>' +
  '<filter id="kMush" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="5"/></filter>' +
  '<pattern id="kHatch" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="12" fill="#6E665E"/><rect x="6" width="6" height="12" fill="#3A3430"/></pattern>' +
  '</defs>';

/* ---------- tiny icon set (24 grid) ---------- */
var GL = {
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>',
  phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
  cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  calok: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="m9 15 2 2 4-4"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  plug: '<path d="M9 3v5M15 3v5"/><path d="M6.5 8h11v3a5.5 5.5 0 0 1-11 0z"/><path d="M12 16.5V21"/>',
  house: '<path d="M4 11 12 4l8 7"/><path d="M6 10v10h12V10"/><path d="M10 20v-5h4v5"/>',
  pin: '<path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/>',
  camera: '<rect x="3" y="7" width="18" height="13" rx="3"/><path d="M8.5 7 10 4.5h4L15.5 7"/><circle cx="12" cy="13.5" r="3.6"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
  chat: '<path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 3.5V17A2.5 2.5 0 0 1 4 14.5z"/>',
  coin: '<circle cx="12" cy="12" r="8.5"/><path d="M14.5 9.2c-.6-.8-1.5-1.2-2.6-1.2-1.5 0-2.6.8-2.6 2s1.1 1.7 2.6 2 2.7.8 2.7 2.1-1.2 2-2.7 2c-1.2 0-2.2-.5-2.8-1.3M12 6.5V8M12 16v1.5"/>',
  robot: '<rect x="5" y="8" width="14" height="11" rx="3.5"/><path d="M12 4v4"/><circle cx="12" cy="3.5" r="1"/><path d="M9.5 13.2h0M14.5 13.2h0" stroke-width="2.8"/>',
  ear: '<path d="M7 9a5 5 0 0 1 10 0c0 3-2.5 4-3 6.5S12 21 9.5 20"/><path d="M10 9.5a2 2 0 0 1 4 0c0 1.2-1 1.6-1.5 2.4"/>',
  sprout: '<path d="M12 21v-9"/><path d="M12 13c-4 0-6-2.5-6-6 4 0 6 2.5 6 6z"/><path d="M12 11c0-3 2-5 5.5-5 0 3-2 5-5.5 5z"/>',
  people: '<circle cx="9" cy="8" r="3"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0"/><circle cx="17" cy="9" r="2.4"/><path d="M15 14.2a4.5 4.5 0 0 1 6 4.3"/>',
  door: '<path d="M6 21V4h12v17"/><path d="M3 21h18"/><circle cx="14.5" cy="12.5" r=".9"/>',
  eye: '<path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  news: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M7 9h6M7 12h10M7 15h10"/>',
  board: '<rect x="3" y="4" width="18" height="10" rx="1.5"/><path d="M8 14v7M16 14v7M6 8h8"/>',
  gallery: '<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="m4 17 5-4.5 4 3 3-2 4 3"/>',
  form: '<rect x="4" y="3.5" width="16" height="17" rx="2.5"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  tag: '<path d="M3.5 12.5V5A1.5 1.5 0 0 1 5 3.5h7.5l8 8-8 8z"/><circle cx="8" cy="8" r="1.5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5V5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/>',
  moon: '<path d="M19 14.5A7.5 7.5 0 1 1 9.5 5a6 6 0 0 0 9.5 9.5z"/>',
  smile: '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 14a4.5 4.5 0 0 0 7 0"/><path d="M9 9.5h0M15 9.5h0" stroke-width="2.6"/>',
  mad: '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 16.5a4.5 4.5 0 0 1 7 0"/><path d="m8 8.5 2.5 1.2M16 8.5l-2.5 1.2"/>',
  cake: '<path d="M4 20h16v-7H4z"/><path d="M4 15.5c2 1.4 4-1.4 6 0s4-1.4 6 0 4 0 4 0"/><path d="M12 13V8.5"/><path d="M12 4.5c1 1.2 1 2.2 0 3-1-.8-1-1.8 0-3z"/>',
  polish: '<rect x="7" y="10" width="10" height="11" rx="2"/><path d="M10 10V4h4v6"/>',
  crab: '<ellipse cx="12" cy="14" rx="6" ry="4"/><path d="M6 13 3 10M18 13l3-3M7 17l-3 2M17 17l3 2M9.5 10.5 8.5 7M14.5 10.5l1-3.5"/><path d="M6.5 6.5 8.5 7 8 4.8M17.5 6.5l-2 .5.5-2.2"/>',
  cup: '<path d="M5 9h12v6a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5z"/><path d="M17 11h1.5a2.5 2.5 0 0 1 0 5H17"/><path d="M9 3c-1 1.5 1 2 0 4M13 3c-1 1.5 1 2 0 4"/>',
  wrench: '<path d="M14.5 5.5a4 4 0 0 0 4.9 5L11 19a2 2 0 1 1-3-3l8.5-8.4a4 4 0 0 0-2-2.1z"/>',
  hanger: '<path d="M12 7.5a2 2 0 1 1 2-2"/><path d="M12 7.5V9L3 15.5h18L12 9"/>',
  scissors: '<circle cx="6" cy="18" r="2.6"/><circle cx="18" cy="18" r="2.6"/><path d="M7.8 16 17 4M16.2 16 7 4"/>',
  taco: '<path d="M3 17a9 9 0 0 1 18 0z"/><path d="M6 14c1-1 2 0 3-1s2 0 3-1 2 0 3-1 2 0 3 0"/>',
  dress: '<path d="M9.5 3h5l-1 4.5L18 20H6l4.5-12.5z"/>',
  star: '<path d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3L2.9 9.5l6.3-.9z"/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/>',
  play: '<path d="M8 5.5v13l10.5-6.5z"/>'
};
var GLF = { star: 1, heart: 1, play: 1 };
function gl(n, x, y, s, c, w){ var f = GLF[n]; return '<g transform="translate(' + x + ' ' + y + ') scale(' + (s || 1) + ')" fill="' + (f ? c : 'none') + '" stroke="' + (f ? 'none' : c) + '" stroke-width="' + (w || 1.8) + '" stroke-linecap="round" stroke-linejoin="round">' + GL[n] + '</g>'; }
function T(x, y, txt, sz, c, o){ o = o || {}; return '<text x="' + x + '" y="' + y + '" font-family="' + (o.d ? FONT_D : FONT_S) + '" font-size="' + sz + '" font-weight="' + (o.w || (o.d ? 400 : 700)) + '" fill="' + c + '"' + (o.a ? ' text-anchor="' + o.a + '"' : '') + (o.ls ? ' letter-spacing="' + o.ls + '"' : '') + '>' + txt + '</text>'; }
function starPath(cx, cy, r, c, cls){ return '<g class="' + (cls || '') + '">' + gl('star', cx - r, cy - r, r / 12, c) + '</g>'; }
function starsRow(x, y, n, sz, c){ var h = ''; for (var i = 0; i < 5; i++) h += gl('star', x + i * (sz + 2), y, sz / 24, i < n ? (c || K.ink) : '#CFC6BA'); return h; }
function ring(x, y, r){ return '<g class="pring" pointer-events="none"><circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="none" stroke="' + K.paper + '" stroke-width="2.4"/><circle class="r2" cx="' + x + '" cy="' + y + '" r="' + r + '" fill="none" stroke="' + K.paper + '" stroke-width="1.6"/></g>'; }

/* ---------- sets ---------- */
function skyline(c, lit){
  var B = [[0, 58, 120], [54, 46, 86], [96, 72, 150], [164, 42, 104], [202, 66, 136], [264, 40, 94], [300, 64, 126]], h = '';
  B.forEach(function(b, i){ var t = 470 - b[2]; h += '<rect x="' + b[0] + '" y="' + t + '" width="' + b[1] + '" height="' + b[2] + '" fill="' + c + '"/>';
    if (lit) for (var r = t + 14; r < 452; r += 22) for (var q = b[0] + 8; q < b[0] + b[1] - 8; q += 14) if ((r * 7 + q * 3 + i) % 5 === 0) h += '<rect x="' + q + '" y="' + r + '" width="6" height="9" fill="#E9E2D6" opacity=".34"/>'; });
  return h;
}
function ground(c){ return '<rect y="470" width="360" height="170" fill="' + c + '"/><path d="M0 470.5h360" stroke="#E9E2D6" stroke-opacity=".12"/><path d="M0 560h360" stroke="#E9E2D6" stroke-opacity=".06" stroke-dasharray="20 16"/>'; }
function pool(x, y, w){ return '<ellipse cx="' + x + '" cy="' + y + '" rx="' + w + '" ry="' + (w * .24) + '" fill="url(#kPool)"/>'; }
function bg(k){
  if (k === 'night') { var st = ''; [[30, 60], [80, 110], [120, 40], [170, 90], [214, 50], [60, 190], [150, 160], [330, 70], [250, 200], [20, 250], [196, 230]].forEach(function(p, i){ st += '<circle class="tw" cx="' + p[0] + '" cy="' + p[1] + '" r="' + (i % 3 ? 1 : 1.5) + '" fill="#F4EFE7" style="animation-delay:' + (i * .41 % 3).toFixed(2) + 's"/>'; });
    return '<rect width="360" height="640" fill="url(#kNight)"/>' + st + '<circle cx="286" cy="118" r="44" fill="#F4EFE7" opacity=".06"/><path d="M296 96a24 24 0 1 0 0 44 19 19 0 1 1 0-44z" fill="#E9E2D6"/>' + skyline('#111217', 1) + ground('#0A0A0C'); }
  if (k === 'dusk') return '<rect width="360" height="640" fill="url(#kDusk)"/><circle cx="250" cy="452" r="70" fill="#E9E2D6" opacity=".07"/>' + skyline('#1D1A19', 1) + ground('#121110');
  if (k === 'room') return '<rect width="360" height="640" fill="#221E1B"/><rect y="470" width="360" height="170" fill="#141210"/><path d="M0 470.5h360" stroke="#E9E2D6" stroke-opacity=".1"/>' +
    '<rect x="222" y="110" width="104" height="150" rx="4" fill="#0D0F14" stroke="#3A3430" stroke-width="6"/><path d="M274 110v150M222 185h104" stroke="#3A3430" stroke-width="4"/><path d="M304 132a12 12 0 1 0 0 22 9.5 9.5 0 1 1 0-22z" fill="#E9E2D6" opacity=".8"/>' +
    '<ellipse cx="80" cy="150" rx="90" ry="70" fill="url(#kGlow)" opacity=".12"/><path d="M80 60v40" stroke="#3A3430" stroke-width="2"/><path d="M64 100h32l-6 18H70z" fill="#5D5650"/>';
  if (k === 'map') { var m = '<rect width="360" height="640" fill="#171513"/>';
    for (var i = 0; i < 7; i++) for (var j = 0; j < 11; j++) m += '<rect x="' + (i * 56 - 10) + '" y="' + (j * 64 - 10) + '" width="40" height="46" rx="4" fill="' + ((i * 3 + j) % 7 === 0 ? '#1D211C' : '#211E1B') + '"/>';
    return m + '<path d="M-10 300 C 90 280, 140 360, 380 330" stroke="#2C2825" stroke-width="22" fill="none"/><path d="M-10 300 C 90 280, 140 360, 380 330" stroke="#E9E2D6" stroke-opacity=".12" stroke-width="1.5" stroke-dasharray="8 10" fill="none"/>'; }
  if (k === 'plain') return '<rect width="360" height="640" fill="url(#kSpot)"/>';
  return '<rect width="360" height="640" fill="url(#kDay)"/><circle cx="278" cy="150" r="44" fill="#E9E2D6" opacity=".1"/><circle cx="278" cy="150" r="92" fill="#E9E2D6" opacity=".04"/>' + skyline('#2C2826', 0) + ground('#161412');
}
function S(k, body, cam){ var Y = k === 'plain' || k === 'map' ? 300 : 470; return '<svg class="lv-svg" viewBox="0 0 360 640" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' + DEFS + '<g class="cam ' + (cam || 'push') + '">' + bg(k) + '<g transform="translate(180 ' + Y + ') scale(.86) translate(-180 -' + Y + ')">' + body + '</g></g><rect width="360" height="640" fill="url(#kVig)" pointer-events="none"/></svg>'; }

/* ---------- cast ---------- */
function who(x, y, o){
  o = o || {}; var s = o.s || 1, t = o.tone || K.fog, hd = o.head || K.skin, hc = o.hair || K.ink, leg = o.leg || K.smoke, mood = o.mood || 'happy';
  var arm = function(d){ return '<path d="' + d + '" fill="none" stroke="' + t + '" stroke-width="11" stroke-linecap="round"/>'; };
  var A = { stand: arm('M-23 -108Q-31 -86 -28 -64') + arm('M23 -108Q31 -86 28 -64'),
    phone: arm('M-22 -108Q-30 -82 -6 -86') + arm('M22 -108Q30 -82 6 -86') + '<rect x="-10" y="-104" width="20" height="30" rx="4" fill="#090808" stroke="#5D5650" stroke-width="1.5"/><rect x="-7" y="-101" width="14" height="22" rx="2" fill="#F4EFE7"/>',
    wave: arm('M-23 -108Q-31 -86 -28 -64') + arm('M23 -108Q42 -124 38 -152'),
    busy: arm('M-22 -106Q-10 -84 16 -90') + arm('M22 -106Q38 -96 36 -86'),
    point: arm('M-23 -108Q-31 -86 -28 -64') + arm('M22 -108Q44 -104 60 -112'),
    cross: arm('M-22 -106Q-4 -86 20 -96') + arm('M22 -106Q4 -90 -20 -94'),
    shrug: arm('M-22 -106Q-46 -100 -42 -124') + arm('M22 -106Q46 -100 42 -124') };
  var mouth = { happy: 'M-7 -133Q0 -126 7 -133', sad: 'M-7 -128Q0 -134 7 -128', meh: 'M-6 -130H6', mad: 'M-6 -128Q0 -133 6 -128' };
  var top = o.top || 'short', back = top === 'long' ? '<path d="M-25 -142Q-27 -171 0 -171Q27 -171 25 -142L27 -104Q14 -110 12 -122H-12Q-14 -110 -27 -104Z" fill="' + hc + '"/>' : '';
  var TOP = { short: '<path d="M-21 -142Q-23 -167 0 -167Q23 -167 21 -142Q14 -158 -2 -157Q-15 -156 -21 -142Z" fill="' + hc + '"/>',
    long: '<path d="M-21 -144Q-20 -165 0 -165Q20 -165 21 -144Q8 -157 -10 -152Z" fill="' + hc + '"/>',
    bun: '<path d="M-21 -140Q-23 -166 0 -166Q23 -166 21 -140Q16 -156 0 -156Q-16 -156 -21 -140Z" fill="' + hc + '"/><circle cx="0" cy="-171" r="9" fill="' + hc + '"/>',
    chef: '<rect x="-18" y="-165" width="36" height="9" rx="3" fill="#F4EFE7"/><path d="M-18 -161Q-28 -179 -10 -182Q-2 -197 10 -184Q29 -183 18 -161Z" fill="#F4EFE7"/>',
    cap: '<path d="M-21 -148Q-21 -168 0 -168Q21 -168 21 -148Z" fill="' + hc + '"/><path d="M12 -150H35Q37 -146 31 -145H12Z" fill="' + hc + '"/>',
    bald: '' };
  var face = '<circle cx="-7.5" cy="-143" r="2.4" fill="#0E0C0B"/><circle cx="7.5" cy="-143" r="2.4" fill="#0E0C0B"/>' +
    (mood === 'wow' ? '<ellipse cx="0" cy="-130" rx="3.4" ry="4" fill="#0E0C0B"/>' : '<path d="' + mouth[mood] + '" fill="none" stroke="#0E0C0B" stroke-width="2.4" stroke-linecap="round"/>') +
    (mood === 'mad' ? '<path d="M-12 -152 -4 -149M12 -152 4 -149" stroke="#0E0C0B" stroke-width="2.4" stroke-linecap="round"/>' : '') +
    (mood === 'sad' ? '<path d="M-12 -149 -4 -152M12 -149 4 -152" stroke="#0E0C0B" stroke-width="2.2" stroke-linecap="round"/>' : '');
  return '<g transform="translate(' + x + ' ' + y + ') scale(' + (o.flip ? -s : s) + ' ' + s + ')">' +
    '<ellipse cx="0" cy="0" rx="34" ry="6" fill="#000" opacity=".45"/>' +
    '<rect x="-15" y="-62" width="12" height="62" rx="6" fill="' + leg + '"/><rect x="3" y="-62" width="12" height="62" rx="6" fill="' + leg + '"/>' + back +
    '<path d="M-26 -58-24 -104Q-24 -120 -8 -120H8Q24 -120 24 -104L26 -58Z" fill="' + t + '"/>' +
    (o.apron ? '<path d="M-15 -100H15V-60H-15Z" fill="#F4EFE7" opacity=".92"/>' : '') + (o.tool ? '' : '') +
    A[o.pose || 'stand'] + (o.pose === 'phone' ? '<circle cx="0" cy="-128" r="34" fill="url(#kGlow)" opacity=".3"/>' : '') +
    '<circle cx="0" cy="-142" r="21" fill="' + hd + '"/>' + TOP[top] +
    (o.beard ? '<path d="M-16 -140Q-15 -116 0 -115Q15 -116 16 -140Q9 -127 0 -127Q-9 -127 -16 -140Z" fill="' + hc + '"/>' : '') + face + '</g>';
}
function bubble(x, y, w, txt, o){ o = o || {}; var h = o.h || 46, dark = o.dark;
  return '<g class="pop ' + (o.cls || '') + '" style="animation-delay:' + (o.d || .2) + 's"><rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="16" fill="' + (dark ? K.ink : K.paper) + '"' + (dark ? ' stroke="#5D5650"' : '') + '/>' +
    '<path d="M' + (x + (o.tail || 26)) + ' ' + (y + h - 1) + 'l' + (o.tl || -6) + ' 16 18-16z" fill="' + (dark ? K.ink : K.paper) + '"/>' +
    (o.glyph ? gl(o.glyph, x + w / 2 - 14 + (txt ? -w / 2 + 26 : 0), y + h / 2 - 14, 1.15, o.gc || K.ink) : '') +
    (txt ? T(x + (o.glyph ? 52 : w / 2), y + h / 2 + 5.5, txt, o.fs || 15, dark ? K.paper : K.ink, { a: o.glyph ? null : 'middle' }) : '') + '</g>'; }
function think(x, y, inner){ return '<g class="pop" style="animation-delay:.35s"><circle cx="' + (x - 34) + '" cy="' + (y + 66) + '" r="5" fill="#F4EFE7"/><circle cx="' + (x - 22) + '" cy="' + (y + 52) + '" r="8" fill="#F4EFE7"/><ellipse cx="' + x + '" cy="' + y + '" rx="44" ry="36" fill="#F4EFE7"/>' + inner + '</g>'; }

/* ---------- props ---------- */
function store(x, y, o){
  o = o || {}; var w = o.w || 220, h = o.h || 250, L = -w / 2, n = 8, sw = w / n, aw = '', lit = !o.closed;
  for (var i = 0; i < n; i++) aw += '<path d="M' + (L + i * sw) + ' ' + (-h + 68) + 'h' + sw + 'v20q' + (-sw / 2) + ' 13 ' + (-sw) + ' 0z" fill="' + (i % 2 ? (o.aw2 || K.stone) : (o.aw1 || K.mist)) + '"/>';
  return '<g transform="translate(' + x + ' ' + y + ')"' + (o.fade ? ' opacity="' + o.fade + '"' : '') + '><ellipse cx="0" cy="3" rx="' + (w * .56) + '" ry="10" fill="#000" opacity=".4"/>' +
    '<rect x="' + L + '" y="' + (-h) + '" width="' + w + '" height="' + h + '" fill="' + (o.wall || '#2E2926') + '"/><rect x="' + L + '" y="' + (-h) + '" width="' + w + '" height="2" fill="#E9E2D6" opacity=".2"/>' +
    '<rect x="' + (L + 16) + '" y="' + (-h + 14) + '" width="' + (w - 32) + '" height="42" rx="4" fill="#0E0C0B"/>' + T(0, -h + 45, o.name || '', o.fs || 22, K.bone, { d: 1, a: 'middle', ls: 1.4 }) + aw +
    '<rect x="' + (L + 16) + '" y="' + (-h + 108) + '" width="' + (w * .5) + '" height="96" rx="3" fill="' + (lit ? '#3E3631' : '#141312') + '"/>' +
    (lit ? '<rect x="' + (L + 16) + '" y="' + (-h + 108) + '" width="' + (w * .5) + '" height="96" rx="3" fill="url(#kGlow)" opacity=".45"/>' : '') +
    (o.glyph ? gl(o.glyph, L + 16 + w * .25 - 22, -h + 134, 1.85, lit ? K.paper : '#3A3430', 1.6) : '') +
    '<rect x="' + (w / 2 - 72) + '" y="-118" width="52" height="118" fill="#151312"/><circle cx="' + (w / 2 - 28) + '" cy="-58" r="2.6" fill="#8E867C"/>' +
    (o.closed ? '<g class="swing"><path d="M' + (w / 2 - 54) + ' -100l8-10 8 10" stroke="#8E867C" fill="none"/><rect x="' + (w / 2 - 68) + '" y="-100" width="44" height="20" rx="2" fill="#F4EFE7"/>' + T(w / 2 - 46, -86, 'CLOSED', 9, K.ink, { a: 'middle' }) + '</g>' : '') +
    (o.pole ? '<rect x="' + (L - 14) + '" y="-150" width="12" height="74" rx="6" fill="url(#kHatch)"/>' : '') + '</g>';
}
function truck(x, y, o){
  o = o || {}; var open = !o.closed;
  return '<g transform="translate(' + x + ' ' + y + ')"' + (o.fade ? ' opacity="' + o.fade + '"' : '') + '><ellipse cx="14" cy="2" rx="140" ry="10" fill="#000" opacity=".45"/>' +
    '<rect x="-112" y="-154" width="196" height="128" rx="12" fill="#D9D1C4"/><rect x="-112" y="-60" width="196" height="14" fill="#8E867C"/>' +
    '<path d="M84 -132H118Q128 -132 132 -120L142 -80V-26H84Z" fill="#B9B1A6"/><path d="M92 -124H116Q121 -124 124 -116L130 -92H92Z" fill="#1C1917"/>' +
    '<rect x="-94" y="-130" width="118" height="58" rx="3" fill="' + (open ? '#2B2421' : '#5D5650') + '"/>' + (open ? '<rect x="-94" y="-130" width="118" height="58" rx="3" fill="url(#kGlow)" opacity=".35"/>' + gl('taco', -50, -116, 1.3, K.paper, 1.6) : '') +
    '<path d="M-100 -134H30L20 -152H-90Z" fill="#5D5650"/>' +
    '<rect x="-74" y="-184" width="120" height="30" rx="4" fill="#0E0C0B"/>' + T(-14, -162, o.name || 'TACOS', 18, K.bone, { d: 1, a: 'middle', ls: 1.4 }) +
    '<circle cx="-64" cy="-26" r="22" fill="#0E0C0B" stroke="#3A3430" stroke-width="6"/><circle cx="-64" cy="-26" r="6" fill="#8E867C"/><circle cx="100" cy="-26" r="22" fill="#0E0C0B" stroke="#3A3430" stroke-width="6"/><circle cx="100" cy="-26" r="6" fill="#8E867C"/>' +
    (open ? '<g class="steam" stroke="#F4EFE7" stroke-width="3" fill="none" stroke-linecap="round" opacity=".5"><path d="M-62 -196q-8-12 0-24t0-24"/><path d="M-36 -200q-8-12 0-24t0-24"/><path d="M-10 -196q-8-12 0-24t0-24"/></g>' : '') + '</g>';
}
function car(x, y, smoke){
  return '<g transform="translate(' + x + ' ' + y + ')"><ellipse cx="0" cy="2" rx="118" ry="9" fill="#000" opacity=".45"/>' +
    '<path d="M-108 -28V-56Q-108 -66 -96 -68L-62 -74-36 -108Q-30 -114 -20 -114H40Q50 -114 56 -106L82 -74 100 -70Q110 -67 110 -56V-28Z" fill="#8E867C"/>' +
    '<path d="M-28 -102H8V-76H-50ZM16 -102H44L64 -76H16Z" fill="#1C1917"/>' +
    (smoke ? '<path d="M64 -74 100 -100" stroke="#5D5650" stroke-width="5" stroke-linecap="round"/>' : '') +
    '<circle cx="-62" cy="-28" r="22" fill="#0E0C0B" stroke="#3A3430" stroke-width="6"/><circle cx="66" cy="-28" r="22" fill="#0E0C0B" stroke="#3A3430" stroke-width="6"/><circle cx="-62" cy="-28" r="6" fill="#B9B1A6"/><circle cx="66" cy="-28" r="6" fill="#B9B1A6"/>' +
    (smoke ? '<g class="smoke" fill="#B9B1A6"><circle cx="82" cy="-108" r="12" opacity=".5"/><circle cx="96" cy="-132" r="16" opacity=".35"/><circle cx="84" cy="-160" r="20" opacity=".22"/></g>' : '') + '</g>';
}
function robot(x, y, awake){
  return '<g transform="translate(' + x + ' ' + y + ')"><ellipse cx="0" cy="2" rx="42" ry="7" fill="#000" opacity=".45"/>' +
    '<rect x="-34" y="-74" width="68" height="62" rx="18" fill="#B9B1A6"/><rect x="-22" y="-12" width="14" height="12" rx="4" fill="#5D5650"/><rect x="8" y="-12" width="14" height="12" rx="4" fill="#5D5650"/>' +
    '<path d="M0 -146V-168" stroke="#8E867C" stroke-width="4"/><circle cx="0" cy="-172" r="7" fill="' + (awake ? K.sig : '#5D5650') + '"' + (awake ? ' class="blinkon"' : '') + '/>' +
    '<rect x="-44" y="-148" width="88" height="72" rx="22" fill="#E9E2D6"/><rect x="-32" y="-136" width="64" height="44" rx="14" fill="#0E0C0B"/>' +
    (awake ? '<circle class="blink" cx="-13" cy="-114" r="6" fill="#F4EFE7"/><circle class="blink" cx="13" cy="-114" r="6" fill="#F4EFE7"/><path d="M-9 -101Q0 -95 9 -101" stroke="#F4EFE7" stroke-width="2.4" fill="none" stroke-linecap="round"/>'
      : '<path d="M-19 -114h12M7 -114h12" stroke="#8E867C" stroke-width="3" stroke-linecap="round"/>' + T(40, -156, 'z', 16, K.mist, { d: 1 }) + T(52, -172, 'z', 12, K.fog, { d: 1 })) +
    '<path d="M-34 -56Q-52 -50 -52 -30M34 -56Q52 -50 52 -30" stroke="#B9B1A6" stroke-width="10" stroke-linecap="round" fill="none"/></g>';
}
function cal(x, y, s, o){ o = o || {}; var h = '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><rect width="120" height="110" rx="12" fill="#F4EFE7"/><rect width="120" height="30" rx="12" fill="#5D5650"/><rect y="18" width="120" height="12" fill="#5D5650"/><path d="M30 -8v20M90 -8v20" stroke="#B9B1A6" stroke-width="6" stroke-linecap="round"/>';
  for (var i = 0; i < 12; i++) { var cx = 18 + (i % 4) * 28, cy = 48 + Math.floor(i / 4) * 22, on = (o.marks || []).indexOf(i) > -1;
    h += on ? '<circle cx="' + cx + '" cy="' + cy + '" r="9" fill="' + (o.sig ? K.sig : K.ink) + '"/>' : '<circle cx="' + cx + '" cy="' + cy + '" r="3" fill="#B9B1A6"/>'; }
  return h + '</g>'; }
function photo(x, y, w, h, good){
  var cx = x + w / 2, cy = y + h * .56;
  var food = '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + (good ? '#4A403A' : '#201C1A') + '"/>' +
    '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + (w * .36) + '" ry="' + (h * .2) + '" fill="' + (good ? '#F4EFE7' : '#5D5650') + '"/>' +
    gl('crab', cx - w * .18, cy - h * .2, w * .015, good ? K.sig : '#3A3430', 2) +
    (good ? '<circle cx="' + (x + w * .78) + '" cy="' + (y + h * .2) + '" r="' + (w * .12) + '" fill="url(#kGlow)" opacity=".8"/><path d="M' + (x + w * .24) + ' ' + (cy + h * .14) + 'q' + (w * .06) + ' ' + (-h * .05) + ' ' + (w * .12) + ' 0" stroke="#5D5650" stroke-width="3" fill="none"/>' : '');
  return '<g><rect x="' + (x - 8) + '" y="' + (y - 8) + '" width="' + (w + 16) + '" height="' + (h + 16) + '" rx="6" fill="#F4EFE7"/>' + (good ? food : '<g filter="url(#kMush)">' + food + '</g><rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="#000" opacity=".35"/>') + '</g>';
}
function lever(x, y, on, hot){
  return '<g transform="translate(' + x + ' ' + y + ')"' + (hot ? ' class="hot"' : '') + '><rect x="-46" y="-26" width="92" height="52" rx="26" fill="' + (on ? '#F4EFE7' : '#2B2623') + '" stroke="#5D5650" stroke-width="2"/><circle cx="' + (on ? 20 : -20) + '" cy="0" r="20" fill="' + (on ? K.sig : '#8E867C') + '"/>' + gl('plug', (on ? 20 : -20) - 12, -12, 1, on ? K.ink : K.ink) + '</g>' + (hot ? ring(x - 20, y, 30) : '');
}
function easel(x, y, covered, hot){
  return '<g transform="translate(' + x + ' ' + y + ')"><path d="M-60 0-30 -230M60 0 30 -230M0 -230V0" stroke="#5D5650" stroke-width="7" stroke-linecap="round"/>' +
    '<g transform="translate(-100 -272)">' + win(0, 0, 200, 156, 'new', { glyph: 'polish', url: 'ninasnails.com', btn: 'Book' }) + '</g>' +
    (covered ? '<g class="' + (hot ? 'hot' : '') + '"><path d="M-108 -284Q0 -302 108 -284L114 -104Q56 -90 0 -102Q-56 -90 -114 -104Z" fill="#8E867C"/><path d="M-66 -276Q-56 -196 -70 -104M-10 -290Q-2 -200 -14 -100M48 -280Q56 -190 44 -100" stroke="#5D5650" stroke-width="2" fill="none"/></g>' + (hot ? ring(0, -192, 40) : '') : '') + '</g>';
}
/* a website window */
function win(x, y, w, h, mode, o){
  o = o || {}; var dark = mode === 'dark', old = mode === 'old', r = '<g transform="translate(' + x + ' ' + y + ')">';
  r += '<rect width="' + w + '" height="' + h + '" rx="12" fill="' + (dark ? '#0E0D0C' : old ? '#B5AC9F' : '#F4EFE7') + '" stroke="#5D5650" stroke-width="2"/>';
  r += '<path d="M0 12A12 12 0 0 1 12 0H' + (w - 12) + 'A12 12 0 0 1 ' + w + ' 12V24H0Z" fill="' + (dark ? '#1C1917' : '#D6CDBF') + '"/><circle cx="14" cy="12" r="3.2" fill="#8E867C"/><circle cx="24" cy="12" r="3.2" fill="#8E867C"/><circle cx="34" cy="12" r="3.2" fill="#8E867C"/>';
  if (o.url != null) r += '<g class="' + (o.urlCls || '') + '"><rect x="46" y="5" width="' + (w - 58) + '" height="14" rx="7" fill="' + (o.url ? '#F4EFE7' : 'none') + '"' + (o.url ? '' : ' stroke="#8E867C" stroke-dasharray="4 3"') + '/>' + (o.url ? T(54, 15.5, o.url, 9, K.ink, { w: 600 }) : '') + '</g>';
  var p = 12, W = w - 2 * p, hy = 34;
  if (dark) return r + T(w / 2, h / 2 + 18, '?', 46, '#3A3430', { d: 1, a: 'middle' }) + '</g>';
  if (old) { r += '<g transform="rotate(-2 ' + (w / 2) + ' ' + (h / 2) + ')"><rect x="' + (p + 6) + '" y="' + (hy + 4) + '" width="' + (W * .7) + '" height="' + (h * .22) + '" fill="url(#kHatch)" opacity=".7"/>' +
      '<rect x="' + (p + 2) + '" y="' + (hy + h * .3) + '" width="' + (W * .34) + '" height="7" fill="#8E867C"/><rect x="' + (p + W * .5) + '" y="' + (hy + h * .33) + '" width="' + (W * .3) + '" height="5" fill="#8E867C"/>' +
      '<rect x="' + (p + 10) + '" y="' + (hy + h * .44) + '" width="' + (W * .25) + '" height="' + (h * .16) + '" fill="#8E867C" opacity=".6"/><rect x="' + (p + W * .45) + '" y="' + (hy + h * .47) + '" width="' + (W * .42) + '" height="4" fill="#8E867C"/><rect x="' + (p + W * .45) + '" y="' + (hy + h * .52) + '" width="' + (W * .3) + '" height="4" fill="#8E867C"/></g>' +
      '<path d="M' + (w - 2) + ' 26l-34 0M' + (w - 2) + ' 26l-26 22M' + (w - 2) + ' 26l-2 36M' + (w - 26) + ' 26q-8 14 -22 6M' + (w - 14) + ' 38q-12 6 -18 -4" stroke="#F4EFE7" stroke-opacity=".7" stroke-width="1" fill="none"/>' +
      [[.2, .7], [.5, .8], [.8, .6], [.35, .9], [.65, .4]].map(function(d){ return '<circle cx="' + (w * d[0]) + '" cy="' + (h * d[1]) + '" r="1.6" fill="#5D5650"/>'; }).join('') + '</g>';
    return r; }
  var heroH = h * .34;
  r += '<rect x="' + p + '" y="' + hy + '" width="' + W + '" height="' + heroH + '" rx="8" fill="#5D5650"/>' + (o.glyph ? gl(o.glyph, w / 2 - 20, hy + heroH / 2 - 20, 1.7, K.paper, 1.6) : '');
  var ly = hy + heroH + 12;
  r += '<rect x="' + p + '" y="' + ly + '" width="' + (W * .62) + '" height="10" rx="3" fill="#0E0C0B"/>' + (h < 200 ? '' : '<rect x="' + p + '" y="' + (ly + 18) + '" width="' + (W * .85) + '" height="6" rx="3" fill="#B9B1A6"/><rect x="' + p + '" y="' + (ly + 30) + '" width="' + (W * .7) + '" height="6" rx="3" fill="#B9B1A6"/>');
  if (mode === 'slots') { var sy = ly + 46, sw2 = (W - 16) / 3;
    ['gallery', 'form', 'cal'].forEach(function(g, i){ var sx = p + i * (sw2 + 8);
      r += '<rect x="' + sx + '" y="' + sy + '" width="' + sw2 + '" height="' + (h - sy - 14) + '" rx="8" fill="none" stroke="#8E867C" stroke-dasharray="5 4"/>' +
        '<g class="ong" data-i="' + i + '"><rect x="' + sx + '" y="' + sy + '" width="' + sw2 + '" height="' + (h - sy - 14) + '" rx="8" fill="' + (i === 2 ? K.sig : '#0E0C0B') + '"/>' + gl(g, sx + sw2 / 2 - 14, sy + (h - sy - 14) / 2 - 14, 1.15, i === 2 ? K.ink : K.paper) + '</g>'; });
    return r + '</g>'; }
  r += '<rect x="' + p + '" y="' + (h - 44) + '" width="' + (W * .46) + '" height="30" rx="15" fill="' + (o.btnSig ? K.sig : '#0E0C0B') + '"/>' + T(p + W * .23, h - 24, o.btn || 'Call', 12, o.btnSig ? K.ink : K.paper, { a: 'middle' });
  if (mode === 'broken') [[w * .22, hy + heroH * .5], [w * .76, ly + 10], [p + W * .23, h - 30]].forEach(function(c, i){
    r += '<g class="tgt offg" data-i="' + i + '"><circle cx="' + c[0] + '" cy="' + c[1] + '" r="22" fill="#000" opacity=".01"/><path d="M' + (c[0] - 16) + ' ' + (c[1] - 12) + 'l10 8-6 6 12 6-4 8 10 4" stroke="#0E0C0B" stroke-width="3" fill="none" stroke-linejoin="round"/><path d="M' + (c[0] - 16) + ' ' + (c[1] - 12) + 'l10 8-6 6 12 6-4 8 10 4" stroke="#F4EFE7" stroke-width="1" fill="none"/>' + ring(c[0], c[1], 24) + '</g>'; });
  if (mode === 'busy') [[.08, .12, .5, .3], [.5, .2, .46, .26], [.2, .5, .62, .2], [.04, .7, .4, .22], [.52, .62, .44, .3], [.3, .32, .4, .18]].forEach(function(b, i){
    r += '<g class="pop" style="animation-delay:' + (i * .12) + 's"><rect x="' + (w * b[0]) + '" y="' + (h * b[1]) + '" width="' + (w * b[2]) + '" height="' + (h * b[3]) + '" rx="6" fill="' + (i % 2 ? '#0E0C0B' : '#8E867C') + '" stroke="#F4EFE7" stroke-width="1.5"/>' + gl(['gallery', 'form', 'cal', 'chat', 'bell', 'star'][i], w * (b[0] + b[2] / 2) - 10, h * (b[1] + b[3] / 2) - 10, .85, '#F4EFE7') + '</g>'; });
  return r + '</g>';
}
/* a phone, held up close */
var SCR = {
  bar: function(sw){ return T(18, 18, '9:41', 10, K.ink) + '<rect x="' + (sw - 34) + '" y="9" width="18" height="9" rx="2" fill="none" stroke="#0E0C0B"/><rect x="' + (sw - 32) + '" y="11" width="11" height="5" fill="#0E0C0B"/>'; },
  search: function(sw, sh, o){ var r = SCR.bar(sw) + '<g class="' + (o.hot ? 'hot' : '') + '"><rect x="10" y="34" width="' + (sw - 20) + '" height="36" rx="18" fill="#E2D9CC"/>' + gl('search', 20, 40, 1, K.stone) + T(46, 57, o.q || '', 13, K.ink, { w: 600 }) + '</g>' + (o.hot ? ring(sw / 2, 52, 30) : '');
    (o.rows || []).forEach(function(rw, i){ var yy = 88 + i * 68; r += '<g class="rowin" style="animation-delay:' + (i * .14) + 's"><rect x="10" y="' + yy + '" width="46" height="46" rx="9" fill="' + (rw[3] ? K.sig : '#B9B1A6') + '"/>' + gl(rw[2] || 'pin', 21, yy + 11, 1, rw[3] ? K.ink : K.paper) + T(66, yy + 18, rw[0], 13, K.ink) + starsRow(66, yy + 26, rw[1], 10) + T(66, yy + 50, rw[4] || 'Open now', 10, K.stone, { w: 500 }) + '<path d="M10 ' + (yy + 60) + 'h' + (sw - 20) + '" stroke="#DED6CA"/></g>'; });
    return r; },
  site: function(sw, sh, o){ return SCR.bar(sw) + T(14, 52, o.name || '', 20, K.ink, { d: 1 }) + '<rect x="12" y="64" width="' + (sw - 24) + '" height="' + (sh * .32) + '" rx="10" fill="#5D5650"/>' + gl(o.glyph || 'cake', sw / 2 - 24, 64 + sh * .16 - 24, 2, K.paper, 1.5) +
      '<rect x="14" y="' + (80 + sh * .32) + '" width="' + (sw * .6) + '" height="9" rx="3" fill="#0E0C0B"/><rect x="14" y="' + (96 + sh * .32) + '" width="' + (sw * .75) + '" height="6" rx="3" fill="#B9B1A6"/>' +
      gl('clock', 14, 112 + sh * .32, .75, K.stone) + T(34, 125 + sh * .32, o.hours || 'Order anytime', 11, K.stone, { w: 600 }) +
      '<rect x="14" y="' + (sh - 62) + '" width="' + (sw - 28) + '" height="42" rx="21" fill="' + K.sig + '"/>' + T(sw / 2, sh - 36, o.btn || 'Order', 14, K.ink, { a: 'middle' }); },
  ring: function(sw, sh, o){ return '<rect width="' + sw + '" height="' + sh + '" rx="18" fill="#141210"/>' + T(sw / 2, 70, o.name || 'New customer', 15, K.paper, { a: 'middle' }) + T(sw / 2, 90, 'calling...', 11, K.fog, { a: 'middle', w: 500 }) +
      '<g class="ringwave"><circle cx="' + (sw / 2) + '" cy="' + (sh * .42) + '" r="40" fill="none" stroke="#F4EFE7" stroke-opacity=".3"/><circle cx="' + (sw / 2) + '" cy="' + (sh * .42) + '" r="56" fill="none" stroke="#F4EFE7" stroke-opacity=".15"/></g><circle cx="' + (sw / 2) + '" cy="' + (sh * .42) + '" r="30" fill="#5D5650"/>' + gl('people', sw / 2 - 14, sh * .42 - 14, 1.15, K.paper) +
      '<circle cx="' + (sw * .28) + '" cy="' + (sh - 54) + '" r="22" fill="#5D5650"/>' + gl('x', sw * .28 - 11, sh - 65, .9, K.paper, 2.4) + '<circle cx="' + (sw * .72) + '" cy="' + (sh - 54) + '" r="22" fill="' + K.sig + '"/>' + gl('phone', sw * .72 - 11, sh - 65, .9, K.ink, 2.2); },
  missed: function(sw, sh){ var r = SCR.bar(sw) + T(14, 54, 'Recents', 18, K.ink, { d: 1 });
    ['New customer', 'New customer', 'Unknown'].forEach(function(n, i){ var yy = 76 + i * 56; r += '<g class="rowin" style="animation-delay:' + (i * .2) + 's"><circle cx="30" cy="' + (yy + 18) + '" r="16" fill="' + K.sig + '"/>' + gl('phone', 21, yy + 9, .75, K.ink, 2.2) + T(56, yy + 16, n, 12, K.ink) + T(56, yy + 32, 'Missed call', 10, K.stone, { w: 600 }) + '<path d="M14 ' + (yy + 46) + 'h' + (sw - 28) + '" stroke="#DED6CA"/></g>'; });
    return r; },
  chat: function(sw, sh, o){ var r = SCR.bar(sw) + T(sw / 2, 48, o.name || '', 13, K.ink, { a: 'middle' }) + '<path d="M10 60h' + (sw - 20) + '" stroke="#DED6CA"/>', yy = 74;
    (o.msgs || []).forEach(function(m, i){ var me = m[0] === 'r', lines = m[1].split('|'), bh = 16 + lines.length * 16, bw = Math.min(sw - 24, 20 + Math.max.apply(null, lines.map(function(l){ return l.length; })) * 6.7), bx = me ? sw - 12 - bw : 12;
      r += '<g class="pop" style="animation-delay:' + (.2 + i * .45) + 's"><rect x="' + bx + '" y="' + yy + '" width="' + bw + '" height="' + bh + '" rx="12" fill="' + (me ? '#0E0C0B' : '#DED6CA') + '"/>' + lines.map(function(l, j){ return T(bx + 10, yy + 21 + j * 16, l, 11.5, me ? K.paper : K.ink, { w: 500 }); }).join('') + '</g>'; yy += bh + 10; });
    return r; },
  feed: function(sw, sh, o){ var r = SCR.bar(sw) + '<g class="' + (o.roll ? 'feedroll' : '') + '">';
    for (var i = 0; i < 5; i++) { var yy = 34 + i * 150, vid = o.vid && i === 1;
      r += '<rect x="10" y="' + yy + '" width="' + (sw - 20) + '" height="138" rx="10" fill="' + (vid ? '#3A3430' : '#B9B1A6') + '"/>' + (vid ? '' : gl(['dress', 'cup', 'cake', 'hanger', 'taco'][i], sw / 2 - 18, yy + 50, 1.5, '#F4EFE7', 1.5));
      if (vid) r += photo(22, yy + 12, sw - 44, 114, true).replace('<g>', '<g opacity=".9">') + (o.playing ? '<rect x="22" y="' + (yy + 120) + '" width="' + (sw - 44) + '" height="4" rx="2" fill="#5D5650"/><rect class="vbar" x="22" y="' + (yy + 120) + '" width="' + (sw - 44) + '" height="4" rx="2" fill="' + K.sig + '"/>' : '<g class="' + (o.hot ? 'hot' : '') + '"><circle cx="' + (sw / 2) + '" cy="' + (yy + 69) + '" r="24" fill="#0E0C0B" opacity=".75"/>' + gl('play', sw / 2 - 11, yy + 58, .95, K.paper) + '</g>') + (o.hot ? ring(sw / 2, yy + 69, 30) : ''); }
    return r + '</g>'; },
  grid: function(sw, sh, o){ var r = SCR.bar(sw) + '<circle cx="34" cy="58" r="18" fill="#5D5650"/>' + gl('hanger', 22, 46, 1, K.paper) + T(62, 54, o.name || '', 13, K.ink) + T(62, 70, (o.n || 0) * 120 + 42 + ' followers', 10, K.stone, { w: 600 });
    for (var i = 0; i < 6; i++) { var gx = 10 + (i % 3) * ((sw - 20) / 3), gy = 92 + Math.floor(i / 3) * ((sw - 20) / 3), gs = (sw - 20) / 3 - 4;
      r += '<rect x="' + gx + '" y="' + gy + '" width="' + gs + '" height="' + gs + '" rx="4" fill="#E2D9CC"/>' + (i < 3 ? '' : '<rect x="' + gx + '" y="' + gy + '" width="' + gs + '" height="' + gs + '" rx="4" fill="#B9B1A6"/>' + gl(['dress', 'hanger', 'dress'][i - 3], gx + gs / 2 - 12, gy + gs / 2 - 12, 1, '#F4EFE7'));
      if (i < 3) r += '<g class="ong" data-i="' + i + '"><rect x="' + gx + '" y="' + gy + '" width="' + gs + '" height="' + gs + '" rx="4" fill="#5D5650"/>' + gl(['dress', 'hanger', 'dress'][i], gx + gs / 2 - 12, gy + gs / 2 - 12, 1, '#F4EFE7') + '<g class="hearts">' + gl('heart', gx + gs - 22, gy + 6, .7, K.sig) + '</g></g>'; }
    return r; }
};
function phone(x, y, w, scr, o){ var h = w * 2, sw = w - 14, sh = h - 14;
  return '<g transform="translate(' + x + ' ' + y + ')"><ellipse cx="' + (w / 2) + '" cy="' + (h / 2) + '" rx="' + w + '" ry="' + (h * .62) + '" fill="url(#kGlow)" opacity=".16"/>' +
    '<rect width="' + w + '" height="' + h + '" rx="' + (w * .15) + '" fill="#090808" stroke="#3B3531" stroke-width="2.5"/><g transform="translate(7 7)"><rect width="' + sw + '" height="' + sh + '" rx="' + (w * .11) + '" fill="#F4EFE7"/>' +
    '<clipPath id="kScr' + Math.round(w) + '"><rect width="' + sw + '" height="' + sh + '" rx="' + (w * .11) + '"/></clipPath><g clip-path="url(#kScr' + Math.round(w) + ')">' + SCR[scr](sw, sh, o || {}) + '</g></g>' +
    '<rect x="' + (w / 2 - 16) + '" y="12" width="32" height="7" rx="3.5" fill="#090808"/></g>'; }
function pinP(x, y, s, c, cls){ return '<g class="' + (cls || '') + '"><g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><path d="M0 0C-4 -10 -16 -18 -16 -30A16 16 0 0 1 16 -30C16 -18 4 -10 0 0Z" fill="' + c + '"/><circle cx="0" cy="-30" r="6" fill="#0E0C0B"/></g></g>'; }
/* branding items */
function mark(k, x, y){
  if (k === 'brand') return '<circle cx="' + x + '" cy="' + y + '" r="15" fill="#0E0C0B" stroke="' + K.sig + '" stroke-width="2"/>' + gl('cup', x - 9, y - 9, .75, K.paper, 2);
  if (k === 'a') return '<circle cx="' + x + '" cy="' + y + '" r="12" fill="none" stroke="#8E867C" stroke-width="4"/>';
  if (k === 'b') return '<path d="M' + x + ' ' + (y - 13) + 'l13 22h-26z" fill="#5D5650"/>';
  if (k === 'c') return '<path d="M' + (x - 14) + ' ' + y + 'q7 -12 14 0t14 0" stroke="#0E0C0B" stroke-width="4" fill="none"/>';
  return '<rect x="' + (x - 11) + '" y="' + (y - 11) + '" width="22" height="22" fill="#B9B1A6" transform="rotate(12 ' + x + ' ' + y + ')"/>';
}
function brandItem(kind, x, y, mk, i, tap){
  var body = { sign: '<rect x="-46" y="-40" width="92" height="56" rx="6" fill="#D9D1C4"/><path d="M-30 16v30M30 16v30" stroke="#5D5650" stroke-width="6"/>',
    cup: '<path d="M-26 -44h52l-6 66q-1 10-11 10h-18q-10 0-11-10z" fill="#F4EFE7"/><rect x="-30" y="-52" width="60" height="10" rx="4" fill="#B9B1A6"/>',
    shirt: '<path d="M-20 -46l-28 14 10 22 12-6v48h52v-48l12 6 10-22-28-14q-10 10-20 10t-20-10z" fill="#B9B1A6"/>',
    bag: '<path d="M-34 -34h68l-6 66h-56z" fill="#8E867C"/><path d="M-16 -34v-10a16 16 0 0 1 32 0v10" stroke="#5D5650" stroke-width="5" fill="none"/>' }[kind];
  var my = kind === 'sign' ? -12 : kind === 'cup' ? -8 : kind === 'shirt' ? -6 : 0;
  return '<g transform="translate(' + x + ' ' + y + ')"><g class="' + (tap ? 'tgt' : '') + '" data-i="' + i + '"><ellipse cx="0" cy="48" rx="40" ry="6" fill="#000" opacity=".4"/>' + body +
    '<g class="' + (tap ? 'offg' : '') + '" data-i="' + i + '">' + mark(mk, 0, my) + '</g>' + (tap ? '<g class="ong" data-i="' + i + '">' + mark('brand', 0, my) + '</g>' + ring(0, my, 26) : '') + '</g></g>';
}

/* ---------- the season: a different local business every episode ---------- */
var EPS = [
  { id: 'e1', biz: 'Rosa’s Tacos', title: 'Nobody can find Rosa', hook: 'Best tacos in town. Empty street. Why?', svc: 'Why being online matters',
    poster: function(){ return S('day', pool(180, 472, 150) + truck(178, 470, { name: 'ROSA’S' }) + who(64, 474, { tone: K.bone, apron: 1, top: 'chef', mood: 'happy', hair: '#3A3430' })); },
    take: [['search', 'People look on phones'], ['x', 'Not found, not picked'], ['pin', 'Be easy to find']],
    beats: [
      { t: 'scene', c: 'Rosa makes the best tacos in town.', s: function(){ return EPS[0].poster(); } },
      { t: 'scene', c: 'But almost nobody comes. Why?', s: function(){ return S('day', truck(178, 470, { name: 'ROSA’S' }) + who(64, 474, { tone: K.bone, apron: 1, top: 'chef', mood: 'sad', hair: '#3A3430' }) + '<g class="roll"><circle cx="0" cy="500" r="16" fill="none" stroke="#5D5650" stroke-width="2" stroke-dasharray="5 4"/><circle cx="0" cy="500" r="9" fill="none" stroke="#5D5650" stroke-width="2"/></g>', 'pan'); } },
      { t: 'title' },
      { t: 'scene', c: 'Max is hungry. He grabs his phone.', s: function(){ return S('day', pool(180, 472, 110) + who(180, 474, { pose: 'phone', mood: 'meh', s: 1.15 }) + think(262, 250, gl('taco', 240, 228, 1.8, K.stone, 2))); } },
      { t: 'tap', cue: 'Tap the search bar', s: function(){ return S('plain', phone(80, 70, 200, 'search', { q: 'tacos near me', hot: 1 }), 'still'); },
        after: function(){ return S('plain', phone(80, 70, 200, 'search', { q: 'tacos near me', rows: [['Taco Town', 5, 'taco'], ['Big Burrito', 4, 'taco'], ['Taco Hut', 4, 'taco']] }), 'still'); }, c2: 'Three taco places. Rosa isn’t one of them.' },
      { t: 'scene', c: 'So Max goes somewhere else.', s: function(){ return S('day', truck(70, 470, { name: 'ROSA’S', fade: .5 }) + store(262, 470, { name: 'TACO TOWN', w: 180, h: 230, glyph: 'taco' }) + '<g class="walkR">' + who(150, 476, { flip: 1, mood: 'happy' }) + '</g>', 'pan'); } },
      { t: 'scene', c: 'If people can’t find you, they can’t pick you.', s: function(){ return S('plain', '<g opacity=".28">' + truck(178, 430, { name: 'ROSA’S' }) + '</g><g class="sweep">' + gl('search', 120, 250, 4.2, K.paper, 1.4) + '</g>'); } },
      { t: 'scene', c: 'We help people find businesses like Rosa’s.', s: function(){ return S('day', pool(178, 472, 160) + truck(178, 470, { name: 'ROSA’S' }) + pinP(140, 230, 2.2, K.sig, 'pindrop') + who(40, 476, { s: .8, tone: K.stone, flip: 1 }) + who(300, 476, { s: .85, mood: 'happy' }) + who(336, 478, { s: .78, tone: K.mist, top: 'bun' })); } },
      { t: 'pick', q: 'Where did Max look first?', s: function(){ return S('day', who(180, 474, { pose: 'phone', mood: 'meh', s: 1.15 })); }, o: [['phone', 'His phone'], ['news', 'A newspaper'], ['board', 'A billboard']], a: 0 },
      { t: 'end' }
    ] },
  { id: 'e2', biz: 'Bea’s Bakery', title: 'Open all night', hook: 'How does a closed bakery sell a cake at midnight?', svc: 'Website · Web address · Hosting and care',
    poster: function(){ return S('night', store(180, 470, { name: 'BEA’S BAKERY', glyph: 'cake', closed: 1, aw1: '#8E867C', aw2: '#3A3430' })); },
    take: [['house', 'Website = home online'], ['tag', 'Address = the door'], ['plug', 'Hosting = lights on'], ['wrench', 'Care fixes little things']],
    beats: [
      { t: 'scene', c: 'It’s 10 at night. Bea’s Bakery is closed.', s: function(){ return EPS[1].poster(); } },
      { t: 'scene', c: 'Ana needs a birthday cake by tomorrow.', s: function(){ return S('room', who(130, 474, { pose: 'phone', mood: 'sad', top: 'bun', tone: K.fog, hair: '#3A3430', s: 1.1 }) + think(230, 250, gl('cake', 208, 226, 1.9, K.stone, 2))); } },
      { t: 'title' },
      { t: 'tap', cue: 'Tap Bea’s Bakery', s: function(){ return S('plain', phone(80, 70, 200, 'search', { q: 'cake near me', rows: [['Bea’s Bakery', 5, 'cake', 1, 'Website open 24/7']], hot: 0 }).replace('class="rowin"', 'class="rowin hot"') + ring(180, 192, 40), 'still'); },
        after: function(){ return S('plain', phone(80, 70, 200, 'site', { name: 'BEA’S BAKERY', glyph: 'cake', btn: 'Order a cake' }), 'still'); }, c2: 'A website never sleeps. It’s open all night.' },
      { t: 'drag', cue: 'Drag the address onto the website', s: function(){ return S('plain', '<g class="drop" data-x="190" data-y="157" data-r="60">' + win(40, 150, 280, 220, 'new', { glyph: 'cake', url: '', btn: 'Order' }) + '</g>' +
          '<g class="drag" data-x="180" data-y="470"><rect x="100" y="452" width="160" height="38" rx="19" fill="' + K.paper + '"/>' + gl('tag', 112, 459, 1, K.ink) + T(140, 476, 'beasbakery.com', 13, K.ink) + ring(180, 471, 26) + '</g>', 'still'); },
        after: function(){ return S('plain', win(40, 150, 280, 220, 'new', { glyph: 'cake', url: 'beasbakery.com', btn: 'Order' }) + '<g class="arrive">' + who(60, 520, { s: .55, flip: 1 }) + who(110, 524, { s: .5, tone: K.stone }) + who(300, 520, { s: .55, tone: K.mist, top: 'bun' }) + '</g>', 'still'); }, c2: 'The web address is how people find the door.' },
      { t: 'tap', cue: 'Flip the power on', s: function(){ return S('plain', win(40, 120, 280, 220, 'dark') + lever(180, 420, 0, 1), 'still'); },
        after: function(){ return S('plain', '<ellipse cx="180" cy="230" rx="190" ry="150" fill="url(#kGlow)" opacity=".18"/>' + win(40, 120, 280, 220, 'new', { glyph: 'cake', url: 'beasbakery.com', btn: 'Order' }) + lever(180, 420, 1, 0), 'still'); }, c2: 'Hosting keeps the website turned on.' },
      { t: 'tapn', cue: 'Fix all 3 cracks', s: function(){ return S('plain', win(30, 150, 300, 260, 'broken', { glyph: 'cake', url: 'beasbakery.com', btn: 'Order' }), 'still'); },
        after: function(){ return S('plain', win(30, 150, 300, 260, 'new', { glyph: 'cake', url: 'beasbakery.com', btn: 'Order' }) + gl('check', 300, 120, 1.6, K.paper, 2.4), 'still'); }, c2: 'Care fixes small problems before they grow.' },
      { t: 'scene', heads: 1, c: 'Forget to renew the address, and the door disappears.', s: function(){ return S('plain', cal(40, 140, 1.1, { marks: [10], sig: 1 }) + '<g class="fadeout">' + win(190, 180, 150, 120, 'new', { glyph: 'cake', url: 'beasbakery.com' }) + '</g>', 'still'); } },
      { t: 'pick', q: 'What keeps a website turned on?', s: function(){ return S('plain', win(40, 120, 280, 220, 'dark'), 'still'); }, o: [['plug', 'Hosting'], ['cake', 'A cake'], ['star', 'A review']], a: 0 },
      { t: 'end' }
    ] },
  { id: 'e3', biz: 'Nina’s Nails', title: 'A fresh coat', hook: 'Why does Nina’s salon look closed when it isn’t?', svc: 'Website spiff up · Add-ons · Free preview',
    poster: function(){ return S('plain', win(40, 130, 280, 230, 'old') + who(70, 560, { tone: K.bone, top: 'long', hair: '#3A3430', mood: 'meh', s: .9 })); },
    take: [['eye', 'Fresh look = trust'], ['calok', 'Extras: book and ask'], ['gallery', 'Free peek first']],
    beats: [
      { t: 'scene', c: 'Nina’s website is old and dusty.', s: function(){ return EPS[2].poster(); } },
      { t: 'scene', c: 'Joy can’t tell if the salon is even open.', s: function(){ return S('room', who(150, 474, { pose: 'phone', mood: 'meh', top: 'bun', hair: '#5D5650', s: 1.1 }) + think(250, 240, T(250, 254, '?', 40, K.stone, { d: 1, a: 'middle' }))); } },
      { t: 'title' },
      { t: 'slider', cue: 'Drag to spiff it up', a: function(){ return S('plain', win(40, 150, 280, 230, 'old'), 'still'); }, b: function(){ return S('plain', win(40, 150, 280, 230, 'new', { glyph: 'polish', url: 'ninasnails.com', btn: 'Book' }), 'still'); }, c2: 'A spiff up makes it look new again.' },
      { t: 'tapn', cue: 'Add the 3 extras', s: function(){ return S('plain', win(30, 110, 300, 290, 'slots', { glyph: 'polish', url: 'ninasnails.com' }) +
          [['gallery', 'Photos'], ['form', 'Questions'], ['cal', 'Booking']].map(function(g, i){ var x = 36 + i * 100; return '<g class="tgt offg" data-i="' + i + '"><rect x="' + x + '" y="440" width="88" height="70" rx="14" fill="' + (i === 2 ? K.sig : '#2B2623') + '" stroke="#5D5650"/>' + gl(g[0], x + 32, 450, 1, i === 2 ? K.ink : K.paper) + T(x + 44, 498, g[1], 11, i === 2 ? K.ink : K.paper, { a: 'middle' }) + ring(x + 44, 475, 30) + '</g>'; }).join(''), 'still'); },
        after: function(){ return S('plain', win(30, 110, 300, 290, 'slots', { glyph: 'polish', url: 'ninasnails.com' }).replace(/class="ong"/g, 'class="ong got"') + cal(250, 430, .7, { marks: [5], sig: 1 }) + who(140, 560, { s: .8, top: 'bun', hair: '#5D5650' }), 'still'); }, c2: 'Extras let people book and ask by themselves.' },
      { t: 'scene', heads: 1, c: 'Heads up: too many extras make it messy.', s: function(){ return S('plain', win(40, 120, 280, 260, 'busy', { glyph: 'polish', url: 'ninasnails.com' }) + who(180, 560, { s: .85, mood: 'wow', top: 'bun', hair: '#5D5650' }), 'still'); } },
      { t: 'tap', cue: 'Pull the cloth off', s: function(){ return S('plain', easel(200, 480, 1, 1) + who(70, 520, { tone: K.bone, top: 'long', hair: '#3A3430', mood: 'meh', s: .9 }), 'still'); },
        after: function(){ return S('plain', '<ellipse cx="200" cy="300" rx="150" ry="120" fill="url(#kGlow)" opacity=".2"/>' + easel(200, 480, 0) + who(70, 520, { tone: K.bone, top: 'long', hair: '#3A3430', mood: 'wow', s: .9 }), 'still'); }, c2: 'A free preview lets owners see it first.' },
      { t: 'pick', q: 'What lets Joy pick a time by herself?', s: function(){ return S('room', who(150, 474, { pose: 'phone', mood: 'meh', top: 'bun', hair: '#5D5650', s: 1.1 })); }, o: [['calok', 'A booking button'], ['eye', 'A new logo'], ['star', 'A review']], a: 0 },
      { t: 'end' }
    ] },
  { id: 'e4', biz: 'Sam’s Seafood', title: 'Eat with your eyes', hook: 'Same crab. Why does one photo sell more?', svc: 'Photography · Promo videos',
    poster: function(){ return S('plain', photo(60, 170, 240, 190, false) + T(180, 430, 'SAM’S SEAFOOD', 22, K.mist, { d: 1, a: 'middle', ls: 2 })); },
    take: [['camera', 'Real photos win'], ['play', 'Videos stop the scroll'], ['cal', 'Keep them fresh']],
    beats: [
      { t: 'scene', c: 'Sam’s crab is amazing. His photos are not.', s: function(){ return EPS[3].poster(); } },
      { t: 'scene', c: 'People decide with their eyes first.', s: function(){ return S('day', who(180, 474, { pose: 'phone', mood: 'meh', s: 1.15, top: 'short', hair: '#5D5650' }) + think(262, 250, gl('x', 244, 232, 1.5, K.stone, 3))); } },
      { t: 'title' },
      { t: 'tap', cue: 'Tap the button to take the photo', s: function(){ return S('plain', '<ellipse cx="180" cy="420" rx="110" ry="26" fill="#F4EFE7"/>' + gl('crab', 140, 362, 3.4, K.sig, 1.6) +
          '<g transform="translate(70 120)"><rect width="220" height="140" rx="22" fill="#2B2623" stroke="#5D5650" stroke-width="2"/><circle cx="110" cy="74" r="46" fill="#0E0C0B" stroke="#8E867C" stroke-width="6"/><circle cx="110" cy="74" r="22" fill="#3A3430"/><circle cx="98" cy="62" r="6" fill="#F4EFE7" opacity=".6"/><g class="hot"><rect x="160" y="-14" width="40" height="20" rx="6" fill="#F4EFE7"/></g>' + ring(180, -4, 22) + '</g>', 'still'); },
        after: function(){ return S('plain', '<rect width="360" height="640" fill="#fff" class="flash"/>' + photo(50, 170, 260, 210, true), 'still'); }, c2: 'Real, bright photos make people hungry.' },
      { t: 'slider', cue: 'Drag to compare', a: function(){ return S('plain', photo(50, 170, 260, 210, false), 'still'); }, b: function(){ return S('plain', photo(50, 170, 260, 210, true), 'still'); }, c2: 'Same crab. Better photo.' },
      { t: 'tap', cue: 'Tap the video', s: function(){ return S('plain', phone(80, 70, 200, 'feed', { vid: 1, hot: 1 }), 'still'); },
        after: function(){ return S('plain', phone(80, 70, 200, 'feed', { vid: 1, playing: 1 }) + '<g class="steam" stroke="#F4EFE7" stroke-width="3" fill="none" stroke-linecap="round" opacity=".6"><path d="M160 236q-8-12 0-24t0-24"/><path d="M200 236q-8-12 0-24t0-24"/></g>', 'still'); }, c2: 'Short videos stop people mid-scroll.' },
      { t: 'scene', heads: 1, c: 'Heads up: photos get old when the menu changes.', s: function(){ return S('plain', '<g opacity=".55">' + photo(40, 170, 150, 120, true) + '</g>' + gl('x', 82, 196, 3, K.sig, 2.6) + cal(220, 190, .9, {}), 'still'); } },
      { t: 'pick', q: 'Which makes you want to visit?', s: function(){ return S('plain', ''); }, o: [['ph0', 'Dark and blurry'], ['ph1', 'Bright and real'], ['x', 'No photo']], a: 1 },
      { t: 'end' }
    ] },
  { id: 'e5', biz: 'Moe’s Coffee', title: 'Known in one second', hook: 'Why can’t people tell Moe’s cups are Moe’s?', svc: 'Branding',
    poster: function(){ return S('plain', brandItem('sign', 90, 250, 'a', 0) + brandItem('cup', 260, 250, 'b', 1) + brandItem('shirt', 90, 440, 'c', 2) + brandItem('bag', 260, 440, 'd', 3)); },
    take: [['eye', 'Match everywhere'], ['check', 'Known in 1 second'], ['x', 'Don’t change it often']],
    beats: [
      { t: 'scene', c: 'Moe’s sign, cups and shirts all look different.', s: function(){ return EPS[4].poster(); } },
      { t: 'scene', c: 'People don’t know it’s the same place.', s: function(){ return S('day', store(250, 470, { name: 'MOE’S', w: 190, h: 220, glyph: 'cup' }) + who(90, 474, { s: 1.05, mood: 'meh', top: 'bun', hair: '#3A3430' }) + think(110, 210, T(110, 224, '?', 40, K.stone, { d: 1, a: 'middle' }))); } },
      { t: 'title' },
      { t: 'tapn', cue: 'Tap each one to match', s: function(){ return S('plain', brandItem('sign', 90, 250, 'a', 0, 1) + brandItem('cup', 260, 250, 'b', 1, 1) + brandItem('shirt', 90, 440, 'c', 2, 1) + brandItem('bag', 260, 440, 'd', 3, 1), 'still'); },
        after: function(){ return S('plain', brandItem('sign', 90, 250, 'brand', 0) + brandItem('cup', 260, 250, 'brand', 1) + brandItem('shirt', 90, 440, 'brand', 2) + brandItem('bag', 260, 440, 'brand', 3), 'still'); }, c2: 'Now people know it’s Moe’s in one second.' },
      { t: 'scene', heads: 1, c: 'Heads up: change the look too often and people get confused.', s: function(){ return S('plain', '<g class="cyc a">' + brandItem('cup', 180, 330, 'a', 0) + '</g><g class="cyc b">' + brandItem('cup', 180, 330, 'b', 0) + '</g><g class="cyc c">' + brandItem('cup', 180, 330, 'brand', 0) + '</g>', 'still'); } },
      { t: 'pick', q: 'Which looks like one business?', s: function(){ return S('plain', ''); }, o: [['set1', 'This one'], ['set0', 'This one']], a: 0 },
      { t: 'end' }
    ] },
  { id: 'e6', biz: 'Ray’s Auto', title: 'On the map', hook: 'Kim’s car just broke down. Who does she call?', svc: 'Google Business Profile · Reviews',
    poster: function(){ return S('dusk', pool(170, 472, 140) + car(190, 470, 1) + who(54, 474, { pose: 'phone', mood: 'sad', top: 'long', hair: '#5D5650' })); },
    take: [['pin', 'Be on the map'], ['clock', 'Keep hours right'], ['star', 'Real stars only']],
    beats: [
      { t: 'scene', c: 'Uh oh. Kim’s car breaks down.', s: function(){ return EPS[5].poster(); } },
      { t: 'scene', c: 'She looks for help nearby, on the map.', s: function(){ return S('map', pinP(70, 200, 1.2, '#5D5650') + pinP(300, 150, 1.2, '#5D5650') + pinP(290, 520, 1.2, '#5D5650') + '<circle cx="120" cy="360" r="11" fill="#F4EFE7"/><circle class="ping" cx="120" cy="360" r="11" fill="none" stroke="#F4EFE7" stroke-width="2"/>'); } },
      { t: 'title' },
      { t: 'drag', cue: 'Drag Ray’s pin onto the map', s: function(){ return S('map', pinP(70, 200, 1.2, '#5D5650') + pinP(300, 150, 1.2, '#5D5650') + '<circle cx="120" cy="360" r="11" fill="#F4EFE7"/>' +
          '<g class="drop" data-x="226" data-y="300" data-r="56"><circle cx="226" cy="300" r="30" fill="none" stroke="#F4EFE7" stroke-width="2" stroke-dasharray="6 6"/></g>' +
          '<g class="drag" data-x="180" data-y="520"><circle cx="180" cy="505" r="40" fill="#000" opacity=".01"/>' + pinP(180, 530, 1.6, K.sig) + T(180, 560, 'RAY’S AUTO', 13, K.paper, { d: 1, a: 'middle', ls: 1 }) + ring(180, 482, 30) + '</g>', 'still'); },
        after: function(){ return S('map', pinP(70, 200, 1.2, '#5D5650') + pinP(300, 150, 1.2, '#5D5650') + '<circle cx="120" cy="360" r="11" fill="#F4EFE7"/><path class="route" d="M120 360C150 340 190 330 226 300" stroke="#F4EFE7" stroke-width="3" stroke-dasharray="6 7" fill="none"/>' + pinP(226, 300, 1.6, K.sig, 'pindrop') +
          '<g class="pop" style="animation-delay:.5s"><rect x="180" y="160" width="160" height="84" rx="14" fill="#F4EFE7"/>' + T(196, 186, 'Ray’s Auto', 14, K.ink) + starsRow(196, 196, 5, 12) + gl('clock', 196, 214, .75, K.stone) + T(216, 227, 'Open now', 10.5, K.stone) + gl('phone', 290, 210, .9, K.ink) + '</g>', 'still'); }, c2: 'The Google profile is Ray’s sign on the map.' },
      { t: 'tap', cue: 'Fix the hours', s: function(){ return S('plain', '<rect x="50" y="150" width="260" height="230" rx="22" fill="#F4EFE7"/>' + T(74, 196, 'Ray’s Auto', 22, K.ink, { d: 1 }) + starsRow(74, 208, 5, 16) +
          '<g class="hot"><rect x="68" y="248" width="224" height="52" rx="12" fill="#E2D9CC"/>' + gl('moon', 80, 262, 1, K.ink) + T(112, 280, 'Closed', 15, K.ink) + '</g>' + ring(180, 274, 40) + gl('phone', 74, 320, 1.1, K.stone) + T(110, 340, '(985) 555 0144', 13, K.stone, { w: 600 }), 'still'); },
        after: function(){ return S('plain', '<rect x="50" y="150" width="260" height="230" rx="22" fill="#F4EFE7"/>' + T(74, 196, 'Ray’s Auto', 22, K.ink, { d: 1 }) + starsRow(74, 208, 5, 16) +
          '<rect x="68" y="248" width="224" height="52" rx="12" fill="#0E0C0B"/>' + gl('sun', 80, 262, 1, K.paper) + T(112, 280, 'Open now', 15, K.paper) + gl('phone', 74, 320, 1.1, K.stone) + T(110, 340, '(985) 555 0144', 13, K.stone, { w: 600 }), 'still'); }, c2: 'Wrong hours send people away.' },
      { t: 'tapn', cue: 'Collect 5 stars', s: function(){ var h = '<g>'; for (var i = 0; i < 5; i++) h += '<g class="ong" data-i="' + i + '">' + gl('star', 70 + i * 46, 120, 1.5, K.sig) + '</g><g class="offg" data-i="' + i + '">' + gl('star', 70 + i * 46, 120, 1.5, '#3A3430') + '</g>';
          h += '</g>'; for (var j = 0; j < 5; j++) { var x = 44 + j * 68, y = 474 - (j % 2) * 14; h += who(x, y, { s: .62, mood: 'happy', tone: [K.fog, K.mist, K.stone, K.fog, K.mist][j], top: ['short', 'bun', 'cap', 'long', 'short'][j], hair: '#3A3430' }) + '<g class="tgt offg" data-i="' + j + '"><circle cx="' + x + '" cy="' + (y - 150) + '" r="24" fill="#000" opacity=".01"/>' + starPath(x, y - 150, 16, K.paper) + ring(x, y - 150, 22) + '</g>'; }
          return S('day', h, 'still'); },
        after: function(){ var h = ''; for (var i = 0; i < 5; i++) h += gl('star', 70 + i * 46, 120, 1.5, K.sig); for (var j = 0; j < 5; j++) h += who(44 + j * 68, 474 - (j % 2) * 14, { s: .62, mood: 'happy', tone: [K.fog, K.mist, K.stone, K.fog, K.mist][j], top: ['short', 'bun', 'cap', 'long', 'short'][j], hair: '#3A3430' }); return S('day', h, 'still'); }, c2: 'Happy customers leave gold stars.' },
      { t: 'pick', q: 'A grumpy review. How should Ray answer?', s: function(){ return S('plain', bubble(60, 170, 240, 'Too slow!', { glyph: 'star', gc: K.ink, h: 56, fs: 18 })); }, o: [['smile', 'Kind and calm'], ['mad', 'Angry']], a: 0 },
      { t: 'scene', heads: 1, c: 'Stars must be real. Nobody can buy them.', s: function(){ return S('plain', gl('star', 110, 190, 6, '#3A3430') + gl('coin', 210, 330, 2.6, K.mist, 1.6) + '<path d="M196 316l84 84" stroke="' + K.sig + '" stroke-width="7" stroke-linecap="round"/>', 'still'); } },
      { t: 'end' }
    ] },
  { id: 'e7', biz: 'Lily’s Boutique', title: 'Stay on their minds', hook: 'Lily has new clothes. Why does nobody know?', svc: 'Social media care',
    poster: function(){ return S('day', pool(180, 472, 150) + who(60, 476, { pose: 'phone', s: .9, mood: 'meh' }) + who(140, 478, { pose: 'phone', s: .95, tone: K.mist, top: 'bun', hair: '#3A3430' }) + who(220, 476, { pose: 'phone', s: .9, tone: K.stone, top: 'cap', hair: '#0E0C0B' }) + who(300, 478, { pose: 'phone', s: .92, top: 'long', hair: '#5D5650' })); },
    take: [['people', 'Neighbors scroll daily'], ['cal', 'Post often'], ['sprout', 'It grows slowly']],
    beats: [
      { t: 'scene', c: 'Every day, neighbors scroll their phones.', s: function(){ return EPS[6].poster(); } },
      { t: 'scene', c: 'Lily has new clothes. Nobody knows.', s: function(){ return S('day', store(200, 470, { name: 'LILY’S', w: 200, glyph: 'dress' }) + who(60, 476, { tone: K.bone, top: 'long', hair: '#3A3430', mood: 'sad' })); } },
      { t: 'title' },
      { t: 'tapn', cue: 'Post on 3 different days', s: function(){ return S('plain', phone(90, 40, 180, 'grid', { name: 'lilysboutique', n: 0 }) + ['Mon', 'Wed', 'Fri'].map(function(d, i){ var x = 52 + i * 92; return '<g class="tgt offg" data-i="' + i + '"><rect x="' + x + '" y="432" width="72" height="72" rx="16" fill="#2B2623" stroke="#5D5650"/>' + gl('cal', x + 24, 444, 1, K.paper) + T(x + 36, 492, d, 12, K.paper, { a: 'middle' }) + ring(x + 36, 468, 30) + '</g>'; }).join(''), 'still'); },
        after: function(){ return S('plain', phone(90, 40, 180, 'grid', { name: 'lilysboutique', n: 9 }).replace(/class="ong"/g, 'class="ong got"') + '<g class="floatup">' + gl('heart', 60, 300, 1.2, K.sig) + gl('heart', 290, 260, 1, K.sig) + gl('heart', 300, 380, .9, K.paper) + '</g>', 'still'); }, c2: 'Posting often keeps Lily remembered.' },
      { t: 'scene', c: 'Next time Mia shops, she thinks of Lily.', s: function(){ return S('day', who(140, 474, { s: 1.1, top: 'bun', hair: '#5D5650', mood: 'happy' }) + think(250, 230, gl('dress', 230, 208, 1.7, K.stone, 2))); } },
      { t: 'scene', heads: 1, c: 'Heads up: it grows slowly, like a plant.', s: function(){ return S('plain', '<path d="M140 470h80l-10 44h-60z" fill="#5D5650"/><g class="grow">' + gl('sprout', 130, 330, 4.2, K.paper, 1.4) + '</g>', 'still'); } },
      { t: 'pick', q: 'What helps people remember Lily?', s: function(){ return S('plain', ''); }, o: [['cal3', 'Posting often'], ['cal1', 'Once a year']], a: 0 },
      { t: 'end' }
    ] },
  { id: 'e8', biz: 'Pete’s Plumbing', title: 'Hands full', hook: 'Pete’s hands are full. Who answers the phone?', svc: 'Helper robots (automations)',
    poster: function(){ return S('room', who(150, 474, { tone: K.bone, top: 'cap', hair: '#5D5650', pose: 'busy', mood: 'meh', s: 1.05 }) + '<g transform="translate(232 400)"><rect x="0" y="0" width="110" height="70" fill="#5D5650"/><rect x="-6" y="-8" width="122" height="12" rx="3" fill="#8E867C"/></g>' + gl('wrench', 150, 330, 1.4, K.mist) + phone(258, 480, 34, 'ring', {}).replace('<g transform', '<g class="buzz"><g transform') + '</g>'); },
    take: [['robot', 'Texts back for you'], ['bell', 'Reminds people'], ['star', 'Asks for stars']],
    beats: [
      { t: 'scene', c: 'Pete is fixing a sink. His phone rings.', s: function(){ return EPS[7].poster(); } },
      { t: 'tap', cue: 'Quick, answer it!', s: function(){ return S('plain', phone(100, 90, 160, 'ring', { name: 'New customer' }) + '<rect x="184" y="321" width="56" height="56" fill="#000" opacity=".01" class="hot"/>' + ring(212, 349, 26), 'still'); },
        after: function(){ return S('plain', phone(100, 90, 160, 'missed', {}), 'still'); }, c2: 'Too late. Pete’s hands were busy. Missed calls are missed jobs.' },
      { t: 'title' },
      { t: 'tap', cue: 'Wake up the helper', s: function(){ return S('room', robot(180, 474, 0) + '<rect x="130" y="290" width="100" height="190" fill="#000" opacity=".01" class="hot"/>' + ring(180, 360, 50)); },
        after: function(){ return S('room', robot(90, 474, 1) + phone(140, 100, 190, 'chat', { name: 'Pete’s Plumbing', msgs: [['l', 'Hi! Do you fix leaks?'], ['r', 'Pete is on a job.|Can he call you|at 3pm?'], ['l', 'Yes please!']] }), 'still'); }, c2: 'A helper robot texts back when Pete can’t.' },
      { t: 'scene', c: 'It reminds people, so nobody forgets.', s: function(){ return S('plain', cal(60, 180, 1.1, { marks: [6], sig: 1 }) + '<g class="buzz">' + gl('bell', 220, 190, 3.2, K.paper, 1.5) + '</g>', 'still'); } },
      { t: 'scene', c: 'It asks happy customers for stars.', s: function(){ return S('plain', phone(80, 70, 200, 'chat', { name: 'Pete’s Plumbing', msgs: [['r', 'Thanks for choosing|Pete! How did we do?'], ['l', 'Great job! ★★★★★']] }), 'still'); } },
      { t: 'scene', heads: 1, c: 'Heads up: too many texts bug people.', s: function(){ return S('room', who(180, 474, { mood: 'mad', top: 'long', hair: '#3A3430', s: 1.1 }) + [[40, 150], [210, 120], [60, 250], [230, 230], [150, 190]].map(function(p, i){ return bubble(p[0], p[1], 90, '', { glyph: 'chat', h: 40, d: i * .15, dark: i % 2 }); }).join('')); } },
      { t: 'pick', q: 'What can a helper robot do?', s: function(){ return S('room', robot(180, 474, 1)); }, o: [['chat', 'Text back'], ['wrench', 'Fix the sink'], ['cake', 'Bake a cake']], a: 0 },
      { t: 'end' }
    ] },
  { id: 'e9', biz: 'Dre’s Barbershop', title: 'The talk', hook: 'Dre says no. What do you say?', svc: 'Talking with owners',
    poster: function(){ return S('day', store(214, 470, { name: 'DRE’S CUTS', w: 210, glyph: 'scissors', pole: 1 }) + who(70, 476, { tone: K.bone, top: 'bald', beard: 1, hair: '#3A3430', pose: 'cross', mood: 'meh', head: '#B9AE9F' })); },
    take: [['heart', 'Be kind'], ['ear', 'Listen first'], ['chat', 'Keep it simple']],
    beats: [
      { t: 'scene', c: 'This is Dre. He’s busy, and proud of his shop.', s: function(){ return EPS[8].poster(); } },
      { t: 'title' },
      { t: 'pick', q: 'Dre says: “Word of mouth is enough.” You say…', s: function(){ return S('day', who(110, 476, { tone: K.bone, top: 'bald', beard: 1, hair: '#3A3430', pose: 'cross', mood: 'meh', head: '#B9AE9F' }) + bubble(150, 210, 190, 'Word of mouth', { fs: 15 })); }, o: [['star', 'Reviews are word of mouth, online'], ['mad', 'You’re wrong']], a: 0 },
      { t: 'pick', q: 'Dre says: “I have a Facebook page.” You say…', s: function(){ return S('day', who(110, 476, { tone: K.bone, top: 'bald', beard: 1, hair: '#3A3430', pose: 'shrug', mood: 'meh', head: '#B9AE9F' }) + bubble(150, 210, 190, 'I have a page', { fs: 15 })); }, o: [['people', 'Not everyone is on it'], ['x', 'That’s bad']], a: 0 },
      { t: 'pick', q: 'Dre says: “It costs too much.” You say…', s: function(){ return S('day', who(110, 476, { tone: K.bone, top: 'bald', beard: 1, hair: '#3A3430', pose: 'cross', mood: 'mad', head: '#B9AE9F' }) + bubble(150, 210, 190, 'Too much', { fs: 15 })); }, o: [['coin', 'One new customer can help pay for it'], ['door', 'Okay, bye']], a: 0 },
      { t: 'scene', c: 'Listen first. Ask about his shop.', s: function(){ return S('day', who(240, 476, { tone: K.bone, top: 'bald', beard: 1, hair: '#3A3430', pose: 'wave', mood: 'happy', head: '#B9AE9F', flip: 1 }) + who(100, 476, { tone: K.stone, top: 'short', hair: '#0E0C0B', mood: 'happy' }) + bubble(170, 180, 150, '', { glyph: 'scissors', h: 52, tail: 90 })); } },
      { t: 'end' }
    ] }
];
/* picture answers that are mini scenes, not icons */
function pickArt(k){
  var w = function(inner){ return '<svg viewBox="0 0 120 90" aria-hidden="true">' + DEFS + inner + '</svg>'; };
  if (k === 'ph0' || k === 'ph1') return w(photo(18, 12, 84, 66, k === 'ph1'));
  if (k === 'set1') return w('<g transform="translate(-48 -20) scale(.55)">' + brandItem('cup', 120, 120, 'brand', 0) + brandItem('bag', 210, 120, 'brand', 1) + brandItem('shirt', 300, 120, 'brand', 2) + '</g>');
  if (k === 'set0') return w('<g transform="translate(-48 -20) scale(.55)">' + brandItem('cup', 120, 120, 'a', 0) + brandItem('bag', 210, 120, 'c', 1) + brandItem('shirt', 300, 120, 'b', 2) + '</g>');
  if (k === 'cal3') return w(cal(30, 14, .52, { marks: [1, 5, 9], sig: 1 }));
  if (k === 'cal1') return w(cal(30, 14, .52, { marks: [10] }));
  return '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true">' + gl(k, 0, 0, 1, 'currentColor') + '</svg>';
}
var LPW = [['site', 'Website', 'A business’s home on the internet.'], ['tag', 'Web address', 'The name you type to find a website.'], ['plug', 'Hosting', 'Keeps a website turned on.'],
  ['pin', 'Google profile', 'A business’s sign on the map.'], ['star', 'Review', 'Stars and a note from a customer.'], ['people', 'Social media', 'Apps where people share pictures.'],
  ['chat', 'Post', 'One picture or video shared online.'], ['play', 'Reel', 'A short video people swipe through.'], ['eye', 'Preview', 'A first look before it’s finished.'],
  ['robot', 'Automation', 'A computer helper that does a job by itself.'], ['heart', 'Brand', 'How a business looks and feels.'], ['search', 'Lead', 'A business that might want our help.'], ['check', 'Client', 'A business that works with us.']];
GL.site = '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3 9.5h18"/>';

/* ---------- progress ---------- */
function lpKey(){ return 'llw_lv_' + (ME && ME.id || 'me'); }
function lpProg(){ try { return JSON.parse(localStorage.getItem(lpKey()) || '{}'); } catch (e) { return {}; } }
function lpSave(p){ try { localStorage.setItem(lpKey(), JSON.stringify(p)); } catch (e) { } }
function epDone(p, id){ return !!(p.done && p.done[id]); }
function nextEp(p){ return EPS.filter(function(e){ return !epDone(p, e.id); })[0] || null; }

/* ---------- home: the season ---------- */
function thumb(e, cls){ return '<div class="lvthumb ' + (cls || '') + '">' + e.poster().replace('class="lv-svg"', 'class="lv-svg still"') + '</div>'; }
function lvHome(){
  var p = lpProg(), n = EPS.filter(function(e){ return epDone(p, e.id); }).length, nx = nextEp(p) || EPS[0], idx = EPS.indexOf(nx);
  var h = '<div class="lvhead"><div class="eyebrow">Liftopedia</div><h1 class="display uh1">Episodes</h1><p>' + EPS.length + ' short episodes. Watch, tap, drag.</p></div>';
  h += '<button type="button" class="lvhero" data-act="lvplay" data-id="' + nx.id + '">' + thumb(nx, 'big') + '<span class="sh"></span><span class="tx"><small>Episode ' + pad2(idx + 1) + ' · ' + esc(nx.biz) + '</small><b>' + esc(nx.title) + '</b><em>' + esc(nx.hook) + '</em>' +
    '<span class="btn flame lvplaybtn">' + ic('play', 2.2) + (p.at && p.at[nx.id] ? 'Keep watching' : n === EPS.length ? 'Watch again' : 'Play') + '</span></span></button>';
  h += '<div class="lvprog"><span>' + n + ' of ' + EPS.length + ' watched</span><i><b style="width:' + Math.round(n / EPS.length * 100) + '%"></b></i></div>';
  if (n >= 2) { var last = p.rewound || 0, due = Date.now() - last > 2 * 864e5;
    h += '<button type="button" class="lvrew' + (due ? ' due' : '') + '" data-act="lvrewind">' + ic('refresh', 2) + '<span><b>Rewind</b><small>5 quick picture questions from what you watched' + (due ? ' · ready' : '') + '</small></span>' + ic('chev', 2) + '</button>'; }
  h += '<div class="lab lvlab">The season</div><ol class="lvpath">' + EPS.map(function(e, i){ var d = epDone(p, e.id), now = e === nx;
    return '<li class="' + (d ? 'done' : '') + (now ? ' now' : '') + '"><button type="button" data-act="lvplay" data-id="' + e.id + '"><span class="no">' + pad2(i + 1) + '</span>' + thumb(e) +
      '<span class="t"><b>' + esc(e.title) + '</b><small>' + esc(e.biz) + '</small><em>' + esc(e.svc) + '</em></span>' + (d ? '<span class="ok">' + ic('check', 2.6) + '</span>' : '') + '</button></li>'; }).join('') + '</ol>';
  h += '<div class="lab lvlab">Field guide <span>tap to flip</span></div><div class="lvflip">' + LPW.map(function(w, i){
    return '<button type="button" class="fc" data-act="lvflip" style="--i:' + i + '"><span class="f"><svg viewBox="0 0 24 24" aria-hidden="true">' + gl(w[0], 0, 0, 1, 'currentColor', 1.5) + '</svg><b>' + esc(w[1]) + '</b></span><span class="bk">' + esc(w[2]) + '</span></button>'; }).join('') + '</div>';
  return h;
};
function pad2(n){ return (n < 10 ? '0' : '') + n; }
IC.play = '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none"/>';
IC.learn = '<path d="M4 6.5C7 5 10 5 12 7c2-2 5-2 8-.5v12c-3-1.5-6-1.5-8 .5-2-2-5-2-8-.5z"/><path d="M12 7v12"/>';
IC.x = IC.x || '<path d="M6 6l12 12M18 6L6 18"/>';
IC.voice = '<path d="M4 10v4h4l5 4V6L8 10z"/><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11"/>';
IC.mute = '<path d="M4 10v4h4l5 4V6L8 10z"/><path d="m17 10 4 4m0-4-4 4"/>';
ACT.lvflip = function(a){ a.classList.toggle('on'); };
ACT.lvplay = function(a){ lvOpen(a.getAttribute('data-id')); };
ACT.lvrewind = function(){ lvOpen('rewind'); };

/* ---------- the player ---------- */
var LV = null;
function lvRewind(){
  var p = lpProg(), pool = [];
  EPS.forEach(function(e){ if (epDone(p, e.id)) e.beats.forEach(function(b){ if (b.t === 'pick') pool.push(b); }); });
  var seed = Math.floor(Date.now() / 864e5); pool.sort(function(a, b){ return ((pool.indexOf(a) * 7 + seed) % 11) - ((pool.indexOf(b) * 7 + seed) % 11); });
  return { id: 'rewind', biz: 'Quick recall', title: 'Rewind', hook: '', take: [['refresh2', '']], poster: function(){ return S('plain', gl('cal', 120, 220, 5, '#3A3430', 1.4)); }, beats: [{ t: 'title' }].concat(pool.slice(0, 5)).concat([{ t: 'end' }]) };
}
function lvOpen(id){
  var ep = id === 'rewind' ? lvRewind() : EPS.filter(function(e){ return e.id === id; })[0]; if (!ep) return;
  var p = lpProg(), start = (id !== 'rewind' && p.at && p.at[id]) || 0;
  LV = { ep: ep, i: -1, ready: false, got: 0, asked: 0, voice: localStorage.getItem('llw_lv_voice') === '1' };
  var el = document.createElement('div'); el.id = 'lv'; el.className = 'lv'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', ep.title);
  el.innerHTML = '<div class="lv-frame"><div class="lv-stage" id="lvStage"></div><div class="lv-bars" aria-hidden="true"><i></i><i></i></div>' +
    '<div class="lv-top"><div class="lv-seg">' + ep.beats.map(function(){ return '<i></i>'; }).join('') + '</div><button type="button" class="lv-ib" id="lvVoice" aria-label="Read aloud">' + ic(LV.voice ? 'voice' : 'mute', 2) + '</button><button type="button" class="lv-ib" id="lvClose" aria-label="Close">' + ic('x', 2.4) + '</button></div>' +
    '<div class="lv-cap" id="lvCap" aria-live="polite"></div><div class="lv-ui" id="lvUI"></div><div class="lv-next" id="lvNext" aria-hidden="true">' + ic('chev', 2.4) + '</div></div>';
  document.body.appendChild(el); document.documentElement.classList.add('lv-on');
  requestAnimationFrame(function(){ el.classList.add('in'); });
  $('lvClose').onclick = lvClose;
  $('lvVoice').onclick = function(){ LV.voice = !LV.voice; localStorage.setItem('llw_lv_voice', LV.voice ? '1' : '0'); this.innerHTML = ic(LV.voice ? 'voice' : 'mute', 2); if (!LV.voice && window.speechSynthesis) speechSynthesis.cancel(); else lvSay(LV.said || ''); };
  $('lvStage').addEventListener('click', lvStageTap);
  $('lvStage').addEventListener('pointerdown', lvDown);
  document.addEventListener('keydown', lvKey);
  lvGo(Math.min(start, ep.beats.length - 1));
}
function lvClose(){
  if (!LV) return; var el = $('lv'); if (window.speechSynthesis) speechSynthesis.cancel();
  document.removeEventListener('keydown', lvKey); document.documentElement.classList.remove('lv-on');
  if (el) { el.classList.remove('in'); setTimeout(function(){ el.remove(); }, 320); }
  LV = null; if (typeof view !== 'undefined' && view === 'learn') rerender();
}
function lvKey(e){ if (!LV) return; if (e.key === 'Escape') lvClose(); else if ((e.key === 'ArrowRight' || e.key === ' ') && LV.ready) { e.preventDefault(); lvGo(LV.i + 1); } else if (e.key === 'ArrowLeft' && LV.i > 0) lvGo(LV.i - 1); }
function lvSay(t){ LV.said = t; if (!LV.voice || !window.speechSynthesis || !t) return; try { speechSynthesis.cancel(); var u = new SpeechSynthesisUtterance(t.replace(/[★]/g, '')); u.rate = .96; u.pitch = 1; speechSynthesis.speak(u); } catch (e) { } }
function lvCap(t, cue){
  var c = $('lvCap'); if (!c) return;
  c.className = 'lv-cap' + (cue ? ' cue' : '');
  c.innerHTML = (cue ? '<span class="hand">' + IC_HAND + '</span>' : '') + '<span class="w">' + esc(t || '').split(' ').map(function(w, i){ return '<span style="--i:' + i + '">' + w + '</span>'; }).join(' ') + '</span>';
  lvSay(t);
}
var IC_HAND = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V10m0-.5V4.5a1.5 1.5 0 0 1 3 0V10m0-1a1.5 1.5 0 0 1 3 0v4.5a6.5 6.5 0 0 1-6.5 6.5h-.6a6 6 0 0 1-4.6-2.2L4 14.5a1.6 1.6 0 0 1 2.4-2L9 15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function lvLayer(html, mode){
  var st = $('lvStage'), old = st.querySelectorAll('.lv-layer'), l = document.createElement('div');
  l.className = 'lv-layer ' + (mode || 'cut'); l.innerHTML = html; st.appendChild(l);
  requestAnimationFrame(function(){ requestAnimationFrame(function(){ l.classList.add('on'); }); });
  old.forEach(function(o){ o.classList.add('off'); setTimeout(function(){ o.remove(); }, 600); });
  return l;
}
function lvSeg(){ var s = document.querySelectorAll('#lv .lv-seg i'); s.forEach(function(x, k){ x.className = k < LV.i ? 'on' : k === LV.i ? 'now' : ''; }); }
function lvReady(on){ LV.ready = on; var n = $('lvNext'); if (n) n.classList.toggle('show', !!on); }
function lvGo(i){
  if (!LV) return; var ep = LV.ep, b = ep.beats[i]; if (!b) return;
  var back = i < LV.i; LV.i = i; LV.b = b; LV.done = false; lvReady(false); lvSeg();
  var fr = document.querySelector('#lv .lv-frame'); fr.classList.toggle('lb', b.t === 'title' || b.t === 'end'); fr.classList.toggle('heads', !!b.heads);
  $('lvUI').innerHTML = ''; $('lvUI').className = 'lv-ui';
  if (ep.id !== 'rewind' && b.t !== 'end') { var p = lpProg(); p.at = p.at || {}; p.at[ep.id] = i; lpSave(p); }
  if (b.t === 'title') return lvTitle(ep);
  if (b.t === 'end') return lvEnd(ep);
  if (b.t === 'scene') { lvLayer(b.s(), back ? 'back' : 'cut'); lvCap((b.heads ? '' : '') + b.c); setTimeout(function(){ if (LV && LV.b === b) lvReady(true); }, 450); return; }
  if (b.t === 'pick') return lvPick(b);
  if (b.t === 'slider') return lvSlider(b);
  var l = lvLayer(b.s(), 'cut'); lvCap(b.cue, true);
  if (b.t === 'tapn') LV.left = l.querySelectorAll('.tgt').length;
  if (b.t === 'drag') lvArm(l);
}
function lvWin(b){
  if (!LV || LV.done) return; LV.done = true; if (navigator.vibrate) try { navigator.vibrate(12); } catch (e) { }
  setTimeout(function(){ if (!LV || LV.b !== b) return; if (b.after) lvLayer(b.after(), 'dis'); lvCap(b.c2); setTimeout(function(){ if (LV && LV.b === b) lvReady(true); }, 500); }, b.t === 'tapn' ? 450 : 160);
}
function lvStageTap(e){
  if (!LV) return; var b = LV.b, t = e.target;
  if (b.t === 'end' || t.closest('[data-next]')) return;
  if (LV.dragged) { LV.dragged = false; return; }
  if (!LV.done && b.t === 'tap' && t.closest('.hot')) return lvWin(b);
  if (!LV.done && b.t === 'tapn') { var g = t.closest('.tgt'); if (g && !g.classList.contains('got')) { var k = g.getAttribute('data-i'), l = g.closest('.lv-layer');
      l.querySelectorAll('[data-i="' + k + '"]').forEach(function(x){ x.classList.add('got'); }); if (navigator.vibrate) try { navigator.vibrate(6); } catch (er) { }
      if (--LV.left <= 0) lvWin(b); } return; }
  if (t.closest('.lv-ui button') || (t.closest('.lv-slide') && !LV.ready)) return;
  var r = e.currentTarget.getBoundingClientRect(), x = (e.clientX - r.left) / r.width;
  if (x < .28 && LV.i > 0) return lvGo(LV.i - 1);
  if (LV.ready) lvGo(LV.i + 1);
  else if (!LV.done && (b.t === 'tap' || b.t === 'tapn' || b.t === 'drag')) { var c = $('lvCap'); c.classList.remove('nudge'); void c.offsetWidth; c.classList.add('nudge'); }
}
/* drag: move a piece onto its spot */
function lvPt(el, x, y){ var p = LV.drag.svg.createSVGPoint(); p.x = x; p.y = y; return p.matrixTransform(el.parentNode.getScreenCTM().inverse()); }
function lvArm(l){ LV.drag = { g: l.querySelector('.drag'), d: l.querySelector('.drop'), svg: l.querySelector('svg') }; }
function lvDown(e){
  if (!LV || LV.done || !LV.drag || LV.b.t !== 'drag') return; var D = LV.drag, g = e.target.closest('.drag'); if (!g || g !== D.g) return;
  e.preventDefault(); var p0 = lvPt(g, e.clientX, e.clientY), moved = 0;
  g.classList.add('held'); try { e.target.setPointerCapture(e.pointerId); } catch (er) { }
  var mv = function(ev){ var p = lvPt(g, ev.clientX, ev.clientY), dx = p.x - p0.x, dy = p.y - p0.y; moved = Math.max(moved, Math.abs(dx) + Math.abs(dy)); g.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; LV.dd = [dx, dy]; };
  var up = function(){ document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up); g.classList.remove('held'); if (moved > 6) LV.dragged = true;
    var dd = LV.dd || [0, 0], gr = g.getBoundingClientRect(), dr = D.d.getBoundingClientRect(), gx = gr.left + gr.width / 2, gy = gr.top + gr.height / 2, dx2 = dr.left + dr.width / 2, dy2 = dr.top + dr.height / 2;
    if (Math.hypot(gx - dx2, gy - dy2) < Math.max(dr.width, dr.height) / 2 + 40) { var a = lvPt(g, gx, gy), z = lvPt(g, dx2, dy2); g.style.transition = 'transform .3s cubic-bezier(.22,1,.36,1)'; g.style.transform = 'translate(' + (dd[0] + z.x - a.x) + 'px,' + (dd[1] + z.y - a.y) + 'px)'; lvWin(LV.b); }
    else { g.style.transition = 'transform .35s cubic-bezier(.22,1,.36,1)'; g.style.transform = ''; setTimeout(function(){ g.style.transition = ''; }, 360); } LV.dd = null; };
  document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up);
}
/* before and after */
function lvSlider(b){
  var l = lvLayer('<div class="lv-slide" style="--p:10%"><div class="sa">' + b.a() + '</div><div class="sb">' + b.b() + '</div><div class="hd"><i></i><span>' + ic('chev', 2.4) + '</span></div></div>', 'cut');
  lvCap(b.cue, true);
  var sl = l.querySelector('.lv-slide'), go = false, set = function(e){ var r = sl.getBoundingClientRect(), p = Math.max(4, Math.min(96, (e.clientX - r.left) / r.width * 100)); sl.style.setProperty('--p', p + '%'); if (p > 80 && !LV.done) lvWin(b); };
  sl.addEventListener('pointerdown', function(e){ go = true; set(e); try { sl.setPointerCapture(e.pointerId); } catch (er) { } });
  sl.addEventListener('pointermove', function(e){ if (go) set(e); });
  sl.addEventListener('pointerup', function(){ go = false; });
}
/* picture quiz */
function lvPick(b){
  lvLayer(b.s(), 'dis'); LV.asked++;
  var ui = $('lvUI'); ui.className = 'lv-ui pick n' + b.o.length;
  ui.innerHTML = '<h3>' + esc(b.q) + '</h3><div class="opts">' + b.o.map(function(o, i){ return '<button type="button" class="opt" data-i="' + i + '" style="--i:' + i + '"><span class="art">' + pickArt(o[0]) + '</span><span class="lb">' + esc(o[1]) + '</span></button>'; }).join('') + '</div><div class="fb" id="lvFb"></div>';
  $('lvCap').innerHTML = ''; lvSay(b.q);
  ui.querySelectorAll('.opt').forEach(function(btn){ btn.onclick = function(){
    if (LV.done) return; LV.done = true; var k = +btn.getAttribute('data-i'), ok = k === b.a; if (ok) LV.got++;
    ui.querySelectorAll('.opt').forEach(function(x, j){ x.classList.add(j === b.a ? 'right' : j === k ? 'wrong' : 'dim'); x.disabled = true; });
    $('lvFb').innerHTML = (ok ? '<b>Yes!</b>' : '<b>Not quite.</b> It’s: ' + esc(b.o[b.a][1])) + '<button type="button" class="btn lvgo">Next ' + ic('chev', 2.4) + '</button>';
    $('lvFb').className = 'fb show ' + (ok ? 'ok' : 'no'); lvSay(ok ? 'Yes!' : 'Not quite. It is ' + b.o[b.a][1]);
    ui.querySelector('.lvgo').onclick = function(){ lvGo(LV.i + 1); }; lvReady(true);
    if (navigator.vibrate) try { navigator.vibrate(ok ? 12 : [8, 40, 8]); } catch (e) { }
  }; });
}
/* title card: dip to black, letterbox, the episode name rises */
function lvTitle(ep){
  var n = EPS.indexOf(ep), words = ep.title.split(' '), half = Math.ceil(words.length / 2);
  var lines = words.length > 2 ? [words.slice(0, half).join(' '), words.slice(half).join(' ')] : [ep.title];
  lvLayer('<div class="lv-title"><div class="bgp">' + ep.poster() + '</div><div class="tt"><small>' + (n > -1 ? 'Episode ' + pad2(n + 1) : 'Quick recall') + '</small><em>' + esc(ep.biz) + '</em><h2>' + lines.map(function(t, i){ return '<span><span style="--i:' + i + '">' + esc(t) + '</span></span>'; }).join('') + '</h2></div></div>', 'dip');
  $('lvCap').innerHTML = ''; lvSay(ep.title);
  setTimeout(function(){ if (LV && LV.b && LV.b.t === 'title') lvReady(true); }, 900);
}
/* end card: recap pictures, score, and an open loop into the next episode */
function lvEnd(ep){
  var p = lpProg(), n = EPS.indexOf(ep), nx = n > -1 ? EPS[n + 1] : null;
  if (ep.id === 'rewind') { p.rewound = Date.now(); p.rw = { got: LV.got, of: LV.asked }; }
  else { p.done = p.done || {}; var prev = p.done[ep.id] || {}; p.done[ep.id] = { at: Date.now(), best: Math.max(prev.best || 0, LV.got), of: LV.asked }; if (p.at) delete p.at[ep.id]; }
  lpSave(p); $('lvCap').innerHTML = '';
  lvLayer('<div class="lv-end"><small>' + (n > -1 ? 'Episode ' + pad2(n + 1) + ' · done' : 'Rewind · done') + '</small><h2>That’s a wrap.</h2>' +
    (LV.asked ? '<div class="score">' + Array.apply(null, Array(LV.asked)).map(function(_, i){ return '<i class="' + (i < LV.got ? 'on' : '') + '"></i>'; }).join('') + '<span>' + LV.got + ' of ' + LV.asked + ' right</span></div>' : '') +
    (n > -1 ? '<div class="take">' + ep.take.map(function(t, i){ return '<div style="--i:' + i + '"><svg viewBox="0 0 24 24" aria-hidden="true">' + gl(t[0], 0, 0, 1, 'currentColor', 1.6) + '</svg><span>' + esc(t[1]) + '</span></div>'; }).join('') + '</div>' : '') +
    (nx ? '<div class="up"><small>Up next · Episode ' + pad2(n + 2) + '</small><button type="button" class="nxcard" data-next="' + nx.id + '">' + thumb(nx) + '<span><b>' + esc(nx.title) + '</b><em>' + esc(nx.hook) + '</em></span></button></div>' : '') + '</div>', 'dip');
  var ui = $('lvUI'); ui.className = 'lv-ui endb';
  ui.innerHTML = (nx ? '<button type="button" class="btn flame block" data-next="' + nx.id + '">' + ic('play', 2.2) + 'Play next</button>' : '') + '<button type="button" class="btn ghost block" id="lvDone">Back to episodes</button>';
  document.querySelectorAll('#lv [data-next]').forEach(function(x){ x.onclick = function(){ var id = x.getAttribute('data-next'); var el = $('lv'); if (el) el.remove(); LV = null; lvOpen(id); }; });
  $('lvDone').onclick = lvClose; lvSay('That’s a wrap.' + (nx ? ' Up next: ' + nx.title + '. ' + nx.hook : ''));
}

/* the Learn tab sits between Calendar and Me */
(function(){ var at = 0; NAV.forEach(function(n, i){ if (n.v === 'calendar') at = i + 1; }); NAV.splice(at, 0, { v: 'learn', label: 'Learn', ic: 'learn' }); })();

function lvCard(id){ var p = lpProg(), n = EPS.filter(function(e){ return epDone(p, e.id); }).length, e = id ? EPS.filter(function(x){ return x.id === id; })[0] : (nextEp(p) || EPS[0]); if (!e) return ''; var idx = EPS.indexOf(e);
  return '<button type="button" class="lvhero" data-act="lvplay" data-id="' + e.id + '">' + thumb(e, 'big') + '<span class="sh"></span><span class="tx"><small>Episode ' + pad2(idx + 1) + ' · ' + esc(e.biz) + '</small><b>' + esc(e.title) + '</b><em>' + esc(e.hook) + '</em>' +
    '<span class="btn flame lvplaybtn">' + ic('play', 2.2) + (p.at && p.at[e.id] ? 'Keep watching' : epDone(p, e.id) ? 'Watch again' : 'Play') + '</span></span></button>'; }
function lvStats(){ var p = lpProg(); return { done: EPS.filter(function(e){ return epDone(p, e.id); }).length, total: EPS.length }; }
window.lvHome = lvHome; window.lvCard = lvCard; window.lvStats = lvStats;
window.lvOpen = lvOpen; window.lvClose = lvClose; window.lpProg = lpProg; window.lvS = function(){ return LV; };
})();
;(function(){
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

/* courses are gone: the episodes teach now. Each service points to the episode that tells its story. */
var EP_FOR = { search: 'e1', sad: 'e1', site: 'e2', address: 'e2', host: 'e2', spiff: 'e3', addons: 'e3', peek: 'e3', camera: 'e4', video: 'e4', brand: 'e5', google: 'e6', stars: 'e6', social: 'e7', mega: 'e7', robot: 'e8', phone: 'e8', chat: 'e9' };
var LP = { page: 'home', id: null, stack: [], q: '' };
function lpSvc(id){ return LPS.filter(function(s){ return s.id === id; })[0]; }
function lpTo(page, id){ LP.stack.push([LP.page, LP.id]); LP.page = page; LP.id = id || null; rerender(); window.scrollTo(0, 0); }
ACT.lpto = function(a){ lpTo(a.getAttribute('data-p'), a.getAttribute('data-id')); };
ACT.lpback = function(){ var b = LP.stack.pop() || ['home', null]; LP.page = b[0]; LP.id = b[1]; rerender(); window.scrollTo(0, 0); };
function lpBack(label){ return '<button class="backlink" type="button" data-act="lpback">' + ic('back', 2.2) + esc(label || 'Back') + '</button>'; }
function lpRow(page, id, k, title, sub){ return '<button type="button" class="lprow" data-act="lpto" data-p="' + page + '" data-id="' + id + '"><span class="lpi">' + art(k) + '</span><span class="t"><b>' + esc(title) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span>' + ic('chev', 2) + '</button>'; }

VIEWS.learn = function(){
  if (LP.page === 'svc') return lpEntry(lpSvc(LP.id));
  if (LP.page === 'type') return lpType(LPT.filter(function(t){ return t.id === LP.id; })[0]);
  if (LP.page === 'eps') return lpBack('Liftopedia') + window.lvHome();
  if (LP.page === 'list') return lpList(LP.id);
  return lpHome();
};
function lpHome(){
  var st = window.lvStats();
  var h = '<div class="lphero">' + art('book', 'big') + '<div><div class="eyebrow">Local Lift Web</div><h1 class="display uh1" style="margin:2px 0 4px">Liftopedia</h1><p>Everything we do, explained with pictures.</p></div></div>';
  h += '<form class="usearch" id="lpSearch" role="search">' + ic('search', 2) + '<input class="txt" id="lpq" type="search" placeholder="Look something up" value="' + esc(LP.q) + '" aria-label="Search Liftopedia" autocomplete="off"></form><div id="lpres"></div>';
  h += '<div class="lpgrid">' + [['list', 'services', 'site', 'Services', LPS.length + ' things we do'], ['eps', '', 'video', 'Episodes', st.done + ' of ' + st.total + ' watched'], ['list', 'words', 'chat', 'Words to know', LPW.length + ' words'], ['list', 'types', 'people', 'Who we help', LPT.length + ' kinds of businesses']].map(function(c, i){
    return '<button type="button" class="lptile" style="--i:' + i + '" data-act="lpto" data-p="' + c[0] + '" data-id="' + c[1] + '">' + art(c[2]) + '<b>' + c[3] + '</b><small>' + c[4] + '</small></button>'; }).join('') + '</div>';
  h += '<div class="ucard lpstory">' + art('shop') + '<div><b>Who we are</b><small>Local Lift Web helps local businesses on the Northshore and in Florida get found, look great, and get more customers.</small></div></div>';
  h += '<div class="lab" style="margin:16px 4px 8px">' + (st.done === st.total ? 'Watch again' : st.done ? 'Up next' : 'Start here') + '</div>' + window.lvCard();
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
  var h = lpBack('Liftopedia');
  if (id === 'services') return h + '<h1 class="display uh1">Services</h1><p class="lplead">Everything Local Lift Web does. Tap one to learn why it matters.</p><div class="lpcards">' + LPS.map(function(s, i){
    return '<button type="button" class="lpcard" style="--i:' + Math.min(i, 8) + '" data-act="lpto" data-p="svc" data-id="' + s.id + '">' + art(s.art) + '<b>' + esc(s.name) + '</b><small>' + esc(s.one) + '</small></button>'; }).join('') + '</div>';
  if (id === 'words') return h + '<h1 class="display uh1">Words to know</h1><div class="lpwords">' + LPW.map(function(w, i){
    return '<button type="button" class="lpword" style="--i:' + Math.min(i, 8) + '" data-act="lpto" data-p="svc" data-id="' + w[0] + '">' + art(w[2]) + '<span><b>' + esc(w[1]) + '</b><small>' + esc(w[3]) + '</small><em>' + esc(w[4]) + '</em></span></button>'; }).join('') + '</div>';
  return h + '<h1 class="display uh1">Who we help</h1><p class="lplead">Different businesses have different worries.</p><div class="lpcards">' + LPT.map(function(t, i){
    return '<button type="button" class="lpcard" style="--i:' + i + '" data-act="lpto" data-p="type" data-id="' + t.id + '">' + art(t.art) + '<b>' + esc(t.name) + '</b></button>'; }).join('') + '</div>';
}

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
  var ep = EP_FOR[s.art] || (s.need && s.need[0] && EP_FOR[s.need[0][0]]);
  if (ep) h += '<div class="lab lpsec">Watch the story</div>' + window.lvCard(ep);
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
})();
