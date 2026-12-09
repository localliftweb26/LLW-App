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
function B(id){ return byId(D.biz, id); }
function P(id){ return byId(D.TEAM, id); }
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
var ROLE = 'owner', ME = P('robert'), view = 'home', screen = '';
var ROLE_USER = { owner: 'robert', staff: 'jamie', viewer: 'tasha' };
function can(p){ if (ROLE === 'owner') return true; if (ROLE === 'guest') return false; return !!(ME.perms && ME.perms[p]); }
function isOwner(){ return ROLE === 'owner'; }
var NAV = [
  { v: 'home', label: 'Home', ic: 'pulse' }, { v: 'finder', label: 'Finder', ic: 'pin' },
  { v: 'leads', label: function(){ return ROLE === 'staff' ? 'My work' : 'Leads'; }, ic: function(){ return ROLE === 'staff' ? 'work' : 'users'; } },
  { v: 'alerts', label: 'Alerts', ic: 'bell', count: true }, { v: 'more', label: 'More', ic: 'grid', phone: true },
  { grp: 'Work' }, { v: 'campaign', label: 'Campaign', ic: 'sliders', desk: true }, { v: 'calendar', label: 'Calendar', ic: 'cal', desk: true },
  { grp: 'Owner', owner: true }, { v: 'clients', label: 'Clients', ic: 'money', desk: true, owner: true }, { v: 'team', label: 'Team', ic: 'team', desk: true, owner: true },
  { v: 'payouts', label: 'Payouts', ic: 'wallet', desk: true, owner: true }, { v: 'controls', label: 'Settings', ic: 'gear', desk: true }
];
function val(x){ return typeof x === 'function' ? x() : x; }
function unread(){ return D.ALERTS.filter(function(a){ return !a.seen; }).length; }
function buildNav(){
  var h = '<div class="railbrand"><i class="logo"></i></div><i class="ind" aria-hidden="true" id="ind"></i>';
  NAV.forEach(function(n){
    if (n.owner && !isOwner()) return;
    if (n.grp) { h += '<div class="grp">' + n.grp + '</div>'; return; }
    var cls = n.phone ? 'phone' : n.desk ? 'desk' : '';
    var c = n.count && unread() ? '<span class="count">' + unread() + '</span>' : '';
    h += '<button type="button" class="' + cls + '" data-v="' + n.v + '">' + ic(val(n.ic)) + esc(val(n.label)) + c + '</button>';
  });
  $('tabs').innerHTML = h;
  markNav();
}
function markNav(){
  var more = ['campaign', 'calendar', 'clients', 'team', 'payouts', 'controls'].indexOf(view) >= 0;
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
  ['v-login', 'v-guest', 'app'].forEach(function(x){ $(x).classList.toggle('on', x === id); });
  document.body.classList.toggle('app', id === 'app'); document.body.classList.toggle('out', id !== 'app');
  window.scrollTo(0, 0);
}
function setRole(r, quiet){
  ROLE = r;
  each($('roleSeg').querySelectorAll('button'), function(b){ b.classList.toggle('on', b.getAttribute('data-r') === r); });
  segKnob($('roleSeg'));
  if (r === 'guest') { showScreen('v-guest'); renderGuest(); return; }
  ME = P(ROLE_USER[r]);
  $('meBtn').textContent = initials(ME.name); $('meName').textContent = ME.name;
  $('meRole').textContent = r === 'owner' ? 'owner' : r === 'staff' ? 'employee' : 'view-only'; $('meRole').className = 'role ' + (r === 'owner' ? 'owner' : '');
  $('meHow').textContent = ME.email; $('barSub').textContent = r === 'owner' ? 'Owner' : ME.title;
  showScreen('app'); buildNav();
  var allowed = allowedView(view); go(allowed ? view : 'home', true);
  if (!quiet) toast('Viewing as ' + first(ME.name) + (r === 'viewer' ? ' (view-only)' : r === 'staff' ? ' (employee)' : ''));
}
function allowedView(v){ if (['clients', 'team', 'payouts'].indexOf(v) >= 0) return isOwner(); return true; }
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
$('loginForm').addEventListener('submit', function(e){
  e.preventDefault();
  var u = $('loginUser').value.trim(), p = $('loginPass').value;
  if (!u || !p) { $('loginErr').textContent = !u ? 'Enter your email.' : 'Enter your password.'; $('loginErr').classList.remove('shake'); void $('loginErr').offsetWidth; $('loginErr').classList.add('shake'); return; }
  $('loginErr').textContent = ''; setRole(ROLE === 'guest' ? 'owner' : ROLE);
});
each(document.querySelectorAll('.pwShow'), function(b){ b.addEventListener('click', function(){ var i = b.parentNode.querySelector('input'), s = i.type === 'password'; i.type = s ? 'text' : 'password'; b.textContent = s ? 'Hide' : 'Show'; b.setAttribute('aria-pressed', s ? 'true' : 'false'); }); });
$('guestBtn').addEventListener('click', function(){ setRole('guest'); });
$('gSignin').addEventListener('click', function(){ showScreen('v-login'); buildRadar(); });
$('mOut').addEventListener('click', function(){ $('meMenu').classList.remove('on'); showScreen('v-login'); buildRadar(); toast('Signed out'); });
$('mGuest').addEventListener('click', function(){ $('meMenu').classList.remove('on'); setRole('guest'); });
$('mInstall').addEventListener('click', function(){ $('meMenu').classList.remove('on'); openInstall(); });
$('meBtn').addEventListener('click', function(e){ e.stopPropagation(); var m = $('meMenu'), on = !m.classList.contains('on'); m.classList.toggle('on', on); this.setAttribute('aria-expanded', on ? 'true' : 'false'); });
$('bellBtn').addEventListener('click', function(){ go('alerts'); });
each($('roleSeg').querySelectorAll('button'), function(b){ b.addEventListener('click', function(){ setRole(b.getAttribute('data-r')); }); });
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
function renderGuest(){
  var found = D.biz.length, contacted = D.biz.filter(function(b){ return b.status; }).length, rep = D.ALERTS.length;
  $('gBody').innerHTML = '<div class="ghero"><div class="eyebrow">Live · Northshore outreach</div><h1 class="display" id="gHead">&nbsp;</h1>' +
    '<p>Every morning our engine scans St. Tammany Parish for local businesses, checks each one, and writes a short personal note. A person reads and sends every email. Here is how it is going.</p></div>' +
    '<div class="gstats">' + [[found, 'Businesses found'], [D.TOWNS.length, 'Towns covered'], [contacted, 'Businesses emailed'], [Math.round(rep / contacted * 100), 'Reply rate', '%']].map(function(s, i){
      return '<div class="card gstat lift rv" style="--i:' + (i + 1) + '"><div class="sheen"></div><div class="v"><span data-count="' + s[0] + '">0</span>' + (s[2] ? '<sup>%</sup>' : '') + '</div><div class="lab">' + s[1] + '</div></div>';
    }).join('') + '</div>' +
    '<div class="g2" style="margin-top:12px"><div class="card rv" style="--i:5"><div class="card-h"><div class="eyebrow">14 days</div><span class="faint small">Emails sent per day</span></div>' + bars(D.SERIES, 'sent', true) + '</div>' +
    '<div class="card rv" style="--i:6"><div class="card-h"><div class="eyebrow">What we are finding</div></div><div class="cats">' + catRows() + '</div></div></div>' +
    '<div class="gcta rv" style="--i:7;margin-top:14px"><a class="btn flame" href="https://localliftwebmarketing.com/booking.html" target="_blank" rel="noopener">Book a free call <i>→</i></a></div>' +
    '<div class="gfoot">Totals only. No business names, emails or messages are shown here.</div>';
  counts($('gBody')); play($('v-guest'));
  var head = 'We have found ' + found + ' local businesses.', el = $('gHead');
  if (RM) { el.textContent = head; return; }
  el.innerHTML = '<span></span><i class="caret"></i>'; var sp = el.firstChild, i = 0;
  (function tick(){ sp.textContent = head.slice(0, ++i); if (i < head.length) setTimeout(tick, 32); })();
}
function catRows(){
  var c = {}; D.biz.forEach(function(b){ c[b.cat] = (c[b.cat] || 0) + 1; });
  var a = Object.keys(c).map(function(k){ return [k, c[k]]; }).sort(function(x, y){ return y[1] - x[1]; }).slice(0, 6), max = a[0][1];
  return a.map(function(x, i){ return '<div class="c"><span>' + esc(x[0]) + '</span><span class="n">' + x[1] + '</span><div class="bar"><i style="--w:' + Math.round(x[1] / max * 100) + ';--i:' + i + '"></i></div></div>'; }).join('');
}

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
  return '<div class="' + (isNew ? 'new' : '') + '"><div class="av sm">' + initials(p.name) + '</div><div><b>' + esc(first(p.name)) + '</b> ' + esc(f.text) + ' <b>' + esc(b.name) + '</b>' + (f.amt ? ' · <span class="up">' + money(f.amt) + '</span>' : '') + '</div><time>' + esc(ago(f.at)) + '</time></div>'; }
function feedHtml(who){ return D.FEED.filter(function(f){ return !who || f.who === who; }).slice(0, FEEDN).map(function(f, i){ return feedRow(f, false); }).join(''); }
function mini(label, n, fmt, d, i){ return '<div class="card mini lift rv" style="--i:' + i + '"><div class="sheen"></div><div><div class="lab">' + label + '</div><div class="v" data-count="' + n + '"' + (fmt ? ' data-fmt="' + fmt + '"' : '') + '>0</div></div><div class="d">' + d + '</div></div>'; }
function funnelHtml(){
  var st = [['Found', D.biz.length], ['No website', D.biz.filter(function(b){ return b.ws === 'none'; }).length], ['Contacted', D.biz.filter(function(b){ return b.status; }).length],
    ['Replied', D.ALERTS.filter(function(a){ return a.status === 'Replied'; }).length + 2], ['Clients', D.CLIENTS.length]];
  var max = st[0][1];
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
    var unr = unread(), noweb = D.biz.filter(function(b){ return b.ws === 'none' && !b.status; }).length;
    h += '<div class="g3" style="margin-bottom:12px">' + mini('Revenue this month', mtd(), '$', '<b>+18%</b> vs last month', 3) + mini('Monthly recurring', mrr(), '$', '<b>' + D.CLIENTS.filter(function(c){ return c.monthly && c.state !== 'Paused'; }).length + '</b> paying monthly', 4) +
      mini('Drafts ready', D.drafts, '', '<a href="#" data-act="gmail">Open Gmail drafts →</a>', 5) + mini('New replies', unr, '', '<b>' + D.ALERTS.filter(function(a){ return a.status === 'Replied'; }).length + '</b> interested', 6) + '</div>';
    h += '<div class="g2 w"><div class="card rv" style="--i:7"><div class="card-h"><div class="eyebrow">Team, live</div><span class="live"><i></i>Live</span></div><div class="feed" id="feed">' + feedHtml() + '</div></div>' +
      '<div><div class="card rv" style="--i:8"><div class="card-h"><div class="eyebrow">Today</div><button class="btn sm ghost" data-go="calendar" type="button">Calendar</button></div>' + agenda(todays()) + '</div>' +
      '<div class="card rv" style="--i:9;margin-top:12px"><div class="card-h"><div class="eyebrow">On the clock</div></div>' + clockList() + '</div></div></div>';
    h += '<div class="g2" style="margin-top:12px"><div class="card funnel rv" style="--i:10"><div class="card-h"><div class="eyebrow">Pipeline</div></div>' + funnelHtml() + '</div>' +
      '<div class="card rv" style="--i:11"><div class="card-h"><div class="eyebrow">Finder</div><span class="faint small">Google, capped at free</span></div><div class="stat3"><div><b data-count="' + noweb + '">0</b>no website, not contacted</div><div><b data-count="' + D.biz.filter(function(b){ return b.ws === 'check'; }).length + '">0</b>need a check</div><div><b data-count="' + D.google.used + '">0</b>searches this month</div></div>' +
      '<div class="meter" style="margin-top:1rem"><i style="--w:' + Math.round(D.google.used / D.google.cap * 100) + '"></i></div><div class="note" style="margin-top:.4rem">' + D.google.used + ' of ' + fmtN(D.google.cap) + ' free searches used. It stops at the limit, so it never charges.</div>' +
      '<button class="btn sm flame" data-go="finder" style="margin-top:1rem" type="button">Open finder <i>→</i></button></div></div>';
    return h;
  }
  if (ROLE === 'viewer') {
    h += lockMsg('You can view everything, but changes are off for your account.');
    h += '<div class="g3" style="margin-bottom:12px">' + mini('Businesses found', D.biz.length, '', 'St. Tammany', 3) + mini('Contacted', D.biz.filter(function(b){ return b.status; }).length, '', 'all time', 4) + mini('Replies', D.ALERTS.length, '', 'this month', 5) + mini('Clients', D.CLIENTS.length, '', 'active and building', 6) + '</div>';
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
ACT.clock = function(){ if (ME.clockIn) { var h = (Date.now() - ME.clockIn) / 3600e3; ME.hours = (ME.hours || 0) + h; ME.clockIn = null; toast('Clocked out'); } else { ME.clockIn = Date.now(); toast('Clocked in at ' + hm(ME.clockIn)); } rerender(); };
ACT.gmail = function(a, e){ e.preventDefault(); toast('Opens your Gmail drafts in the real app'); };
function nextStep(b){ return b.status === 'outreach' ? (b.replied ? 'Reply waiting' : 'Follow up') : b.ws === 'none' ? 'Call: no website' : 'Visit'; }
