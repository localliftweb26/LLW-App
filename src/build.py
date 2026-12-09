#!/usr/bin/env python3
"""Builds the live LLW app (static files for GitHub Pages) from the approved prototype screens + live.js."""
import re, os, shutil, json, hashlib
P = '/home/claude/llw/proto/'; A = '/home/claude/llw/app/'; OUT = A + 'site/'
def rd(p): return open(p, encoding='utf-8').read()
def rep(s, a, b, n=1):
    c = s.count(a)
    assert c == n, f'expected {n} of {a[:70]!r}, found {c}'
    return s.replace(a, b)
def rex(s, pat, b):
    s2, k = re.subn(pat, lambda m: b, s, count=1, flags=re.S)
    assert k == 1, 'regex miss: ' + pat[:70]
    return s2

# ---------------- body ----------------
body = rd(P + 'body.html')
body = rex(body, r'<div class="proto" id="proto">.*?</div>\n</div>\n', '')
body = rep(body, '<p class="auth-sub">Use the email and password from your invite.</p>', '<p class="auth-sub" id="loginSub">Use the email and password Robert gave you.</p>')
body = rep(body, '      <label class="check"><input type="checkbox" checked><i></i>Keep me signed in on this device</label>\n', '')
body = rep(body, '    <div class="auth-foot">In this prototype any email and password works.</div>', '    <div class="auth-foot">Forgot your password? Robert can reset it from the Team page.</div>')
body = rep(body, '    </form>\n    <div class="or">or</div>', '    </form>\n' + '''    <form id="setupBox" hidden novalidate>
      <label class="field"><span>Setup code</span><input class="txt" id="suCode" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>
      <label class="field"><span>Your name</span><input class="txt" id="suName" autocomplete="name" placeholder="Robert Wallace"></label>
      <label class="field"><span>Email</span><input class="txt" id="suEmail" type="email" autocomplete="username" autocapitalize="none" spellcheck="false"></label>
      <label class="field"><span>Password (10+ characters)</span><div class="pw"><input class="txt" id="suPass" type="password" autocomplete="new-password"><button type="button" class="pwShow" aria-label="Show password" aria-pressed="false">Show</button></div></label>
      <button class="btn flame block" type="submit">Create owner account <i>→</i></button>
      <div class="err" id="setupErr" role="alert"></div>
    </form>\n''' + '    <div class="or">or</div>')
body = rep(body, '<!-- ============================== GUEST', '''<!-- ============================== LOADING ============================== -->
<section id="v-load" class="screen" aria-live="polite"><div class="loadwrap"><i class="logo loadlogo" aria-hidden="true"></i><div class="spinbig" aria-hidden="true"></div><p id="loadMsg">Loading</p></div></section>

<!-- ============================== GUEST''')

# ---------------- app1 ----------------
a1 = rd(P + 'app1.js')
a1 = rep(a1, "function B(id){ return byId(D.biz, id); }", "function B(id){ return (id && D.idx[id]) || NOBIZ; }")
a1 = rep(a1, "function P(id){ return byId(D.TEAM, id); }", "function P(id){ return byId(D.TEAM, id) || NOONE; }")
a1 = rep(a1, "var ROLE = 'owner', ME = P('robert'), view = 'home', screen = '';\nvar ROLE_USER = { owner: 'robert', staff: 'jamie', viewer: 'tasha' };", "var ROLE = 'viewer', ME = NOONE, view = 'home', screen = '';")
a1 = rep(a1, "function can(p){ if (ROLE === 'owner') return true; if (ROLE === 'guest') return false; return !!(ME.perms && ME.perms[p]); }",
  "function can(p){ if (ROLE === 'guest') return false; if (ROLE === 'owner' && p !== 'clock' && p !== 'book') return true; return !!(ME.perms && ME.perms[p]); }")
a1 = rep(a1, "['v-login', 'v-guest', 'app'].forEach", "['v-login', 'v-load', 'v-guest', 'app'].forEach")
a1 = rex(a1, r"function setRole\(r, quiet\)\{.*?\n\}\n", "function setRole(r){ if (r === 'guest') { try { history.replaceState(null, '', '#guest'); } catch (e) { } openGuest(); } }\n")
a1 = rex(a1, r"\$\('loginForm'\)\.addEventListener\('submit', function\(e\)\{.*?\n\}\);\n", r"""$('loginForm').addEventListener('submit', async function(e){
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
""")
a1 = rep(a1, "$('gSignin').addEventListener('click', function(){ showScreen('v-login'); buildRadar(); });", "$('gSignin').addEventListener('click', function(){ try { history.replaceState(null, '', location.pathname); } catch (e) { } boot(); });")
a1 = rep(a1, "$('mOut').addEventListener('click', function(){ $('meMenu').classList.remove('on'); showScreen('v-login'); buildRadar(); toast('Signed out'); });", "$('mOut').addEventListener('click', signOut);\nasync function signOut(){ $('meMenu').classList.remove('on'); closeAll(); await sb.auth.signOut(); location.replace(location.pathname); }")
a1 = rep(a1, "each($('roleSeg').querySelectorAll('button'), function(b){ b.addEventListener('click', function(){ setRole(b.getAttribute('data-r')); }); });\n", '')
a1 = rex(a1, r"function renderGuest\(\)\{.*?\n\}\nfunction catRows\(\)\{.*?\n\}\n", r"""function renderGuest(G){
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
""")
a1 = rep(a1, "function funnelHtml(){\n  var st = [['Found', D.biz.length], ['No website', D.biz.filter(function(b){ return b.ws === 'none'; }).length], ['Contacted', D.biz.filter(function(b){ return b.status; }).length],\n    ['Replied', D.ALERTS.filter(function(a){ return a.status === 'Replied'; }).length + 2], ['Clients', D.CLIENTS.length]];",
  "function funnelHtml(){\n  var L = locals(), st = [['Found', L.length], ['No website', L.filter(function(b){ return b.ws === 'none'; }).length], ['Contacted', D.biz.filter(function(b){ return b.status; }).length],\n    ['Replied', D.biz.filter(function(b){ return b.pipe === 'replied' || b.pipe === 'client'; }).length], ['Clients', D.CLIENTS.length]];")
a1 = rep(a1, "var max = st[0][1];\n  return st.map", "var max = Math.max(1, st[0][1]);\n  return st.map")
a1 = rep(a1, "noweb = D.biz.filter(function(b){ return b.ws === 'none' && !b.status; }).length;", "noweb = D.biz.filter(function(b){ return b.lead === 'local' && b.ws === 'none' && !b.status; }).length, ck = checker();")
a1 = rep(a1, "mini('Revenue this month', mtd(), '$', '<b>+18%</b> vs last month', 3)", "mini('Revenue this month', mtd(), '$', revDelta(), 3)")
a1 = rep(a1, "mini('Drafts ready', D.drafts, '', '<a href=\"#\" data-act=\"gmail\">Open Gmail drafts →</a>', 5)", "mini('Drafts ready', D.camp ? D.camp.drafts || 0 : 0, '', D.camp ? '<a href=\"#\" data-act=\"gmail\">Open Gmail drafts →</a>' : 'Gmail engine not linked yet', 5)")
a1 = rex(a1, r"'<div class=\"card rv\" style=\"--i:11\"><div class=\"card-h\"><div class=\"eyebrow\">Finder</div>.*?Open finder <i>→</i></button></div></div>';",
  "'<div class=\"card rv\" style=\"--i:11\"><div class=\"card-h\"><div class=\"eyebrow\">Finder</div><span class=\"faint small\">Chains and franchises filtered out</span></div><div class=\"stat3\"><div><b data-count=\"' + noweb + '\">0</b>no website, not contacted</div><div><b data-count=\"' + D.biz.filter(function(b){ return b.lead === 'local' && b.ws === 'check'; }).length + '\">0</b>need a check</div><div><b data-count=\"' + ck.total + '\">0</b>genuine local leads</div></div>' +\n      '<div class=\"meter\" style=\"margin-top:1rem\"><i style=\"--w:' + Math.round(ck.done / Math.max(1, ck.total) * 100) + '\"></i></div><div class=\"note\" style=\"margin-top:.4rem\">Website checker: ' + fmtN(ck.done) + ' of ' + fmtN(ck.total) + ' checked. ' + (ck.done < ck.total ? 'It keeps going on its own.' : 'All done; new businesses get checked as they arrive.') + '</div>' +\n      '<button class=\"btn sm flame\" data-go=\"finder\" style=\"margin-top:1rem\" type=\"button\">Open finder <i>→</i></button></div></div>';")
a1 = rep(a1, "mini('Businesses found', D.biz.length, '', 'St. Tammany', 3)", "mini('Local leads', locals().length, '', 'St. Tammany, chains filtered out', 3)")
a1 = rex(a1, r"ACT\.clock = function\(\)\{.*?rerender\(\); \};\n", r"""ACT.clock = async function(a){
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
""")
a1 = rep(a1, "ACT.gmail = function(a, e){ e.preventDefault(); toast('Opens your Gmail drafts in the real app'); };", "ACT.gmail = function(a, e){ e.preventDefault(); window.open('https://mail.google.com/mail/?authuser=localliftwebsm@gmail.com#drafts', '_blank', 'noopener'); };")

# ---------------- app2 ----------------
a2 = rd(P + 'app2.js')
a2 = rep(a2, "var F = { q: '', ws: 'all', cat: '', rating: 0, hideOut: false, mine: false,", "var F = { q: '', ws: 'all', cat: '', rating: 0, hideOut: false, mine: false, chains: false,")
a2 = rep(a2, "var WSL = { none: 'No website', has: 'Has website', check: 'Needs check' };", "var WSL = { none: 'No website', has: 'Has website', check: 'Needs check', wait: 'Not checked yet' };")
a2 = rep(a2, "function stars(b){ var f", "function stars(b){ if (!b.rating) return ''; var f")
a2 = rep(a2, "  if (b.assignee) t += '<span class=\"tag\">' + esc(first(P(b.assignee).name)) + '</span>';",
  "  if (b.assignee) t += '<span class=\"tag\">' + esc(first(P(b.assignee).name)) + '</span>';\n  if (b.lead && b.lead !== 'local') t += '<span class=\"tag dash\">' + (b.lead === 'chain' ? 'Chain or franchise' : 'Not a lead') + '</span>';")
a2 = rep(a2, "    if (b.dist > F.r) return false;", "    if (b.dist > F.r) return false;\n    if (F.chains ? b.lead === 'local' : b.lead !== 'local') return false;")
a2 = rep(a2, "if (!(b.ws === 'has' && b.q.score < 60)) return false;", "if (!(b.ws === 'has' && b.q && b.q.score < 60)) return false;")
a2 = rep(a2, "F.sort === 'score' ? (a.ws === 'has' ? a.q.score : -1) - (b.ws === 'has' ? b.q.score : -1)", "F.sort === 'score' ? (a.ws === 'has' && a.q ? a.q.score : -1) - (b.ws === 'has' && b.q ? b.q.score : -1)")
a2 = rep(a2, "n = { none: 0, check: 0, has: 0 };", "n = { none: 0, check: 0, has: 0, wait: 0 }, ck = checker();")
a2 = rep(a2, "'<div class=\"note fmeter\" style=\"text-align:right\">Google searches: ' + D.google.used + ' of ' + fmtN(D.google.cap) + ' free<div class=\"meter\" style=\"width:180px;margin-left:auto\"><i style=\"--w:' + Math.round(D.google.used / D.google.cap * 100) + '\"></i></div></div></div>'",
  "'<div class=\"note fmeter\" style=\"text-align:right\">Websites checked: ' + fmtN(ck.done) + ' of ' + fmtN(ck.total) + '<div class=\"meter\" style=\"width:180px;margin-left:auto\"><i style=\"--w:' + Math.round(ck.done / Math.max(1, ck.total) * 100) + '\"></i></div></div></div>'")
a2 = rep(a2, "'<button class=\"chip' + (F.hideOut ? ' on' : '') + '\" data-act=\"fhide\" type=\"button\">Not contacted yet</button></div>'",
  "'<button class=\"chip' + (F.hideOut ? ' on' : '') + '\" data-act=\"fhide\" type=\"button\">Not contacted yet</button>' + (isOwner() ? '<button class=\"chip' + (F.chains ? ' on' : '') + '\" data-act=\"fchains\" type=\"button\">Chains &amp; franchises</button>' : '') + '</div>'")
a2 = rep(a2, '<span><i class="lg-has"></i>Has website</span></div>', '<span><i class="lg-has"></i>Has website</span><span><i class="lg-wait"></i>Not checked yet</span></div>')
a2 = rep(a2, "<option value=\"dist\">Closest</option><option value=\"rating\">Best rated</option><option value=\"reviews\">Most reviews</option><option value=\"score\">Weakest website first</option>", "<option value=\"dist\">Closest</option><option value=\"score\">Weakest website first</option>")
a2 = rex(a2, r"\s*'<select class=\"sel\" id=\"frate\".*?</select></div>' \+", "\n    '</div>' +")
a2 = rep(a2, "  $('frate').addEventListener('change', function(){ F.rating = Number(this.value); refreshFinder(); });\n", '')
a2 = rep(a2, "(b.ws === 'has' ? qring(b.q.score) :", "(b.ws === 'has' && b.q ? qring(b.q.score) :")
a2 = rep(a2, "$('fSearch').addEventListener('submit', function(e){ e.preventDefault(); F.q = $('fq').value; googleSearch(); });", "$('fSearch').addEventListener('submit', function(e){ e.preventDefault(); F.q = $('fq').value; refreshList(); });")
a2 = rex(a2, r"function googleSearch\(\)\{.*?\n\}\n", "function googleSearch(){ refreshList(); toast(filtered().length + ' businesses in this area'); }\n")
a2 = rep(a2, "ACT.fmine = function(){ F.mine = !F.mine; refreshFinder(); };", "ACT.fmine = function(){ F.mine = !F.mine; refreshFinder(); };\nACT.fchains = function(){ F.chains = !F.chains; refreshFinder(); };")
a2 = rep(a2, "  var list = filtered(), on = {}; list.forEach(function(b){ on[b.id] = 1; });", "  var list = filtered(), on = {}; list.slice(0, 1500).forEach(function(b){ on[b.id] = 1; });")
a2 = rep(a2, "toast('Location isn’t available in this preview, so it’s showing Covington. The installed app asks for your location.');", "toast('Couldn’t get your location, so it’s showing Covington.');")
a2 = rep(a2, "toast('You’re outside the sample area, so it’s showing Covington.');", "toast('You’re outside St. Tammany, so it’s showing Covington.');")
a2 = rep(a2, "function evRows(b){ return b.ev.map(", "function evRows(b){ if (!(b.ev || []).length) return '<div><span class=\"q\">' + ic('q', 2.4) + '</span><span>' + (b.ws === 'wait' ? 'The website checker hasn’t reached this business yet. Tap Re-check to run it now.' : 'Loading the evidence…') + '</span></div>'; return b.ev.map(")
a2 = rep(a2, "  if (b.ws === 'check') return 'Confirm the website first. Don’t pitch until the check is settled.';",
  "  if (b.ws === 'check') return 'Confirm the website first. Don’t pitch until the check is settled.';\n  if (b.ws === 'wait') return 'Run the website check first. Tap Re-check above.';\n  if (!b.q) return 'They have a website that blocks automated checks. Open it and judge it yourself before pitching.';")
a2 = rep(a2, "'<div class=\"row\" style=\"margin-top:.5rem;gap:.5rem\">' + stars(b) + '<span class=\"faint small\">' + esc(b.hours) + '</span></div>",
  "'<div class=\"row\" style=\"margin-top:.5rem;gap:.5rem\"><a class=\"small\" style=\"color:var(--ember)\" href=\"https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(b.name + ' ' + b.address) + '\" target=\"_blank\" rel=\"noopener\">See Google reviews ↗</a></div>")
a2 = rep(a2, "    '<button class=\"iconbtn\" data-act=\"close\" aria-label=\"Close\" type=\"button\">' + ic('x') + '</button></div>';\n  h += '<div class=\"verdict ",
  "    '<button class=\"iconbtn\" data-act=\"close\" aria-label=\"Close\" type=\"button\">' + ic('x') + '</button></div>';\n  if (b.lead && b.lead !== 'local') h += '<div class=\"lockmsg\" style=\"margin-top:1rem\">' + ic('lock') + '<span><b>' + (b.lead === 'chain' ? 'Chain or franchise.' : 'Not a business we pitch.') + '</b> ' + esc(b.leadNote || '') + (isOwner() ? ' Wrong? Tap “Make it a local lead” below.' : '') + '</span></div>';\n  h += '<div class=\"verdict ")
a2 = rep(a2, "(b.site ? '<div class=\"small muted\" style=\"margin-top:.2rem\">' + esc(b.site) + '</div>' : '')",
  "(b.site ? '<div class=\"small muted\" style=\"margin-top:.2rem\">' + (b.ws === 'has' ? '<a href=\"https://' + esc(b.site) + '\" target=\"_blank\" rel=\"noopener\" style=\"color:inherit\">' + esc(b.site) + ' ↗</a>' : esc(b.site)) + '</div>' : '')")
a2 = rep(a2, "'<div class=\"src\" style=\"margin-top:.7rem\" id=\"evWhen\">Checked ' + esc(ago(b.checkedAt)) + '. We only say “No website” when every check agrees.</div></div>';",
  "'<div class=\"src\" style=\"margin-top:.7rem\" id=\"evWhen\">' + (b.ws !== 'wait' && b.checkedAt ? 'Checked ' + esc(ago(b.checkedAt)) + '.' : 'Not checked yet.') + ' We only say “No website” when every check agrees.</div></div>';")
a2 = rep(a2, "  if (b.ws === 'has') {\n    var q = b.q;", "  if (b.ws === 'has' && b.q) {\n    var q = b.q;")
a2 = rep(a2, "['Recently updated', q.year >= 2022, '©' + q.year]", "['Recently updated', q.year >= 2022, q.year ? '©' + q.year : 'no date']")
a2 = rep(a2, "esc(b.phone) + ' <span class=\"src\">· Google</span>", "(b.phone ? '<a href=\"tel:' + esc(b.phone.replace(/[^0-9+]/g, '')) + '\" style=\"color:inherit\">' + esc(b.phone) + '</a> <span class=\"src\">· business listing</span>' : '<span class=\"faint\">None listed</span>') + '")
a2 = rex(a2, r"  h \+= '<div class=\"dsec\"><span class=\"lab\">Social</span>.*?</dl></div>';\n",
  "  h += '<div class=\"dsec\"><span class=\"lab\">Social</span><dl class=\"kv2\"><dt>Instagram</dt><dd>' + (b.ig ? '<a href=\"' + esc(b.ig.url) + '\" target=\"_blank\" rel=\"noopener\" style=\"color:inherit\">' + esc(b.ig.handle) + ' ↗</a>' : '<span class=\"faint\">None found</span>') + '</dd>' +\n    '<dt>Facebook</dt><dd>' + (b.fb ? '<a href=\"' + esc(b.fb) + '\" target=\"_blank\" rel=\"noopener\" style=\"color:inherit\">Page ↗</a>' : '<span class=\"faint\">None found</span>') + '</dd></dl></div>';\n")
a2 = rep(a2, "  acts += '<button class=\"btn sm ghost\" data-act=\"copybiz\"",
  "  if (can('outreach') && b.email) acts += '<a class=\"btn sm ghost\" data-act=\"mailed\" data-id=\"' + b.id + '\" href=\"' + esc(gmailCompose(b)) + '\" target=\"_blank\" rel=\"noopener\">Email in Gmail ↗</a>';\n  if (isOwner()) acts += '<button class=\"btn sm ghost\" data-act=\"leadtype\" data-id=\"' + b.id + '\" type=\"button\">' + (b.lead === 'local' ? 'Not a lead (chain)' : 'Make it a local lead') + '</button>';\n  acts += '<button class=\"btn sm ghost\" data-act=\"copybiz\"")
a2 = rep(a2, "  openSheet(bizHtml(b), 'bizSheet');\n};", "  openSheet(bizHtml(b), 'bizSheet');\n  if (!b.evAt) loadDetail(b);\n};\nasync function loadDetail(b){\n  var r = await sb.from('businesses').select('website_evidence').eq('id', b.id).single(); if (r.error) return;\n  b.ev = (r.data.website_evidence || []).map(function(e){ return [e.k, e.t, e.d]; }); b.evAt = Date.now();\n  var box = $('evList'); if (box && F.sel === b.id && $('bizSheet').classList.contains('on')) box.innerHTML = evRows(b);\n}")
a2 = rex(a2, r"ACT\.recheck = function\(a\)\{.*?\n\};\nACT\.addout = function\(a\)\{.*?\n", r"""ACT.recheck = async function(a){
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
""")
a2 = rep(a2, "ACT.doassign = function(a){ var b = B(a.getAttribute('data-id')), p = P(a.getAttribute('data-p')); b.assignee = p.id; pushFeed({ who: 'robert', kind: 'assign', text: 'assigned ' + first(p.name), biz: b.id }); closeSheet('sheet'); toast(b.name + ' assigned to ' + first(p.name));",
  "ACT.doassign = async function(a){ var b = B(a.getAttribute('data-id')), p = P(a.getAttribute('data-p')); closeSheet('sheet'); if (!(await saveBiz(b, { assignee: p.id }, b.name + ' assigned to ' + first(p.name)))) return;")
a2 = rep(a2, "ACT.savelog = function(a){ var b = B(a.getAttribute('data-id')), k = $('logSeg').querySelector('button.on').getAttribute('data-s'); pushFeed({ who: ME.id, kind: 'call', text: k + ' (' + $('logRes').value.toLowerCase() + ')', biz: b.id }); closeSheet('sheet'); toast('Logged'); };",
  "ACT.savelog = function(a){ var b = B(a.getAttribute('data-id')), k = $('logSeg').querySelector('button.on').getAttribute('data-s'); pushFeed({ kind: { called: 'call', visited: 'visit', emailed: 'email' }[k], text: k + ' (' + $('logRes').value.toLowerCase() + ')', biz: b.id, meta: { result: $('logRes').value, note: $('logNote').value.trim() } }); closeSheet('sheet'); toast('Logged'); };")

# ---------------- app3 ----------------
a3 = rd(P + 'app3.js')
a3 = rep(a3, "<span class=\"faint small\">' + esc(b.town) + ' · after email ' + b.step + '</span>", "<span class=\"faint small\">' + esc([b.town, a.kind === 'reply' && b.step ? 'after email ' + b.step : ''].filter(Boolean).join(' · ')) + '</span>")
a3 = rep(a3, "<div class=\"mono' + (hot ? ' hot' : '') + '\">' + initials(b.name) + '</div><div class=\"t\"><b>' + esc(b.name) + '</b>", "<div class=\"mono' + (hot ? ' hot' : '') + '\">' + initials(b.name || a.status) + '</div><div class=\"t\"><b>' + esc(b.name || a.status) + '</b>")
a3 = rep(a3, "'<div class=\"row\">' + (can('outreach') ? '<button class=\"btn sm flame\" data-act=\"openmail\" type=\"button\">Reply in Gmail <i>↗</i></button>' : '') + '<button class=\"btn sm ghost\" data-act=\"biz\" data-id=\"' + b.id + '\" type=\"button\">Business details</button>'",
  "'<div class=\"row\">' + (can('outreach') && a.kind === 'reply' ? '<button class=\"btn sm flame\" data-act=\"openmail\" data-id=\"' + b.id + '\" type=\"button\">Reply in Gmail <i>↗</i></button>' : '') + (b.id ? '<button class=\"btn sm ghost\" data-act=\"biz\" data-id=\"' + b.id + '\" type=\"button\">Business details</button>' : '')")
a3 = rep(a3, "  h += '<div class=\"g2 w\"><div>' + D.ALERTS.map(", "  h += '<div class=\"g2 w\"><div>' + (D.ALERTS.length ? '' : '<div class=\"card empty rv\">No alerts yet. Replies, assignments and bookings show up here.</div>') + D.ALERTS.map(")
a3 = rep(a3, "ACT.seen = function(a){ byId(D.ALERTS, a.getAttribute('data-id')).seen = true; buildNav(); rerender(); };\nACT.readall = function(){ D.ALERTS.forEach(function(x){ x.seen = true; }); buildNav(); rerender(); toast('All read'); };\nACT.openmail = function(){ toast('Opens this thread in Gmail in the real app'); };",
  """function markRead(list){ var rows = list.map(function(x){ x.seen = true; D.READ[x.id] = 1; return { notification_id: x.id, profile_id: ME.id }; }); if (rows.length) sb.from('notification_reads').upsert(rows).then(function(r){ if (r.error) console.warn(r.error.message); }); buildNav(); rerender(); }
ACT.seen = function(a){ var x = byId(D.ALERTS, Number(a.getAttribute('data-id'))); if (x) markRead([x]); };
ACT.readall = function(){ markRead(D.ALERTS.filter(function(x){ return !x.seen; })); toast('All read'); };
ACT.openmail = function(a){ window.open('https://mail.google.com/mail/?authuser=localliftwebsm@gmail.com#search/' + encodeURIComponent('"' + B(a.getAttribute('data-id')).name + '"'), '_blank', 'noopener'); };""")
a3 = rep(a3, "VIEWS.campaign = function(){\n  var h = '<div class=\"pane-h rv\"><div><div class=\"eyebrow\">Cold email</div><h1 class=\"display\">Campaign</h1></div></div>';",
  """VIEWS.campaign = function(){
  var h = '<div class="pane-h rv"><div><div class="eyebrow">Cold email</div><h1 class="display">Campaign</h1></div></div>';
  if (!D.camp) return h + '<div class="card rv" style="--i:1"><div class="card-h"><div class="eyebrow">Gmail engine</div><span class="tag dash">Not linked yet</span></div><p class="muted">Your Gmail engine keeps writing drafts in Gmail as it does today. Its numbers (drafts, replies, which email versions win) show up here once it’s linked to the app.</p>' +
    (can('outreach') ? '<div class="steps"><div>Open any business that has an email.</div><div>Tap <b>Email in Gmail</b>. A ready email opens in your own Gmail.</div><div>Read it, change anything, press Send. The app logs it.</div></div>' : '') + '</div>';""")
a3 = rep(a3, "  if (ROLE === 'staff') h += '<div class=\"card rv\" style=\"--i:1;margin-bottom:12px\"><div class=\"card-h\"><div class=\"eyebrow\">Your outreach</div><span class=\"tag dash\">Gmail not connected</span></div><p class=\"muted small\">Your emails go out from your own Gmail, using the same tested versions. Setup takes about 2 minutes.</p>' +\n    '<div class=\"steps\"><div>Open the setup link Robert sends you, signed in to your work Gmail.</div><div>Click Allow when Google asks.</div><div>Come back here. Your drafts start the next weekday at 7am.</div></div><button class=\"btn flame\" data-act=\"gmailsetup\" type=\"button\" style=\"margin-top:1rem\">Start setup</button></div>';",
  "  if (ROLE === 'staff' && can('outreach')) h += '<div class=\"card rv\" style=\"--i:1;margin-bottom:12px\"><div class=\"card-h\"><div class=\"eyebrow\">Your outreach</div></div><p class=\"muted small\">Open any business with an email and tap <b>Email in Gmail</b>. A ready email opens in your own Gmail; you read it and press Send.</p></div>';")
for a, b in [('D.campaignOn', 'D.camp.on'), ('D.ai.used', 'D.camp.ai.used'), ('D.ai.cap', 'D.camp.ai.cap'), ('D.limits.', 'D.camp.limits.'), ('D.VARIANTS', 'D.camp.variants')]:
    seg_start = a3.index('VIEWS.campaign = function(){'); seg_end = a3.index('ACT.camp = function')
    a3 = a3[:seg_start] + a3[seg_start:seg_end].replace(a, b) + a3[seg_end:]
a3 = rep(a3, "ACT.camp = function(a){ D.campaignOn = a.checked; toast(D.campaignOn ? 'Campaign resumed' : 'Campaign paused'); rerender(); };",
  "ACT.camp = async function(a){ D.camp.on = a.checked; var r = await sb.from('settings').upsert({ key: 'campaign', value: D.camp }); if (r.error) return toast(niceErr(r.error), true); toast(D.camp.on ? 'Campaign resumed' : 'Campaign paused'); rerender(); };")
a3 = rep(a3, "ACT.limits = ACT.soon = function(){ toast('Editing works the same as your current dashboard. Wired up in the backend phase.'); };", "ACT.limits = ACT.soon = function(){ toast('Edit limits and versions in your Gmail engine dashboard for now.'); };")
a3 = rep(a3, "  var pre = a.getAttribute('data-id'), opts = D.biz.slice().sort(", "  var pre = a.getAttribute('data-id'), opts = D.biz.filter(function(x){ return x.status || x.assignee || x.id === pre; }).sort(")
a3 = rep(a3, "  var dflt = new Date(Date.now() + 864e5)", "  if (!opts.length) { toast('Open a business in the Finder, then tap Book.'); return; }\n  var dflt = new Date(Date.now() + 864e5)")
a3 = rex(a3, r"ACT\.savebook = function\(\)\{.*?\n\};\n", r"""ACT.savebook = async function(a){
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
""")
a3 = rep(a3, "mini('Revenue this month', mtd(), '$', '<b>+18%</b> vs last month', 1)", "mini('Revenue this month', mtd(), '$', revDelta(), 1)")
a3 = rep(a3, "D.CLIENTS.map(function(c){ var b = B(c.biz); return '<tr><td data-l=\"Client\"><b>' + esc(b.name) + '</b></td>", "(D.CLIENTS.length ? '' : '<tr><td colspan=\"8\" class=\"faint\">No clients yet. Tap + Add client when you close one.</td></tr>') + D.CLIENTS.map(function(c){ var b = B(c.biz); return '<tr><td data-l=\"Client\"><b>' + esc(b.name || c.name) + '</b></td>")
a3 = rep(a3, "  var pipe = D.biz.filter(function(b){ return b.status && b.status !== 'client'; });", "  var pipe = D.biz.filter(function(b){ return (b.status || b.assignee) && b.status !== 'client'; });\n  if (!pipe.length) { toast('Add the business to outreach or assign it first, then add it here.'); return; }")
a3 = rex(a3, r"ACT\.saveclient = function\(\)\{.*?rerender\(\); \};\n", r"""ACT.saveclient = async function(a){ var b = B($('clB').value); a.disabled = true;
  var row = { business_id: b.id, name: b.name, plan: $('clP').value, setup_fee: Number($('clS').value) || 0, monthly: Number($('clM').value) || 0, closed_by: $('clBy').value, offer: $('clO').value, since: ymd(Date.now()), status: 'building' };
  var r = await sb.from('clients').insert(row).select().single();
  if (r.error) { a.disabled = false; return toast(niceErr(r.error), true); }
  if (!D.CLIENTS.some(function(c){ return c.id === r.data.id; })) D.CLIENTS.unshift(mapClient(r.data)); buildRev();
  await saveBiz(b, { pipeline: 'client' });
  pushFeed({ kind: 'deal', text: 'closed a deal with', biz: b.id, amt: row.setup_fee + row.monthly }); closeAll(); toast(b.name + ' added as a client'); rerender(); };
""")
a3 = rep(a3, "var HOURS = { jamie: [52.5, 61], marcus: [38.25, 70.5] }, PAID = {};", "function paidRow(pid, off){ var s = ymd(periodBounds(off)[0]); return D.PAYOUTS.filter(function(x){ return x.profile_id === pid && x.period_start === s; })[0] || null; }")
a3 = rep(a3, "    hours: ((HOURS[pid] || [0, 0])[off] || 0) + (off === 0 && P(pid).clockIn ? (Date.now() - P(pid).clockIn) / 3600e3 : 0) + (off === 0 ? (P(pid).hours || 0) : 0) }; }", "    hours: hoursIn(pid, b[0], b[1]) }; }")
a3 = rep(a3, "var PO = { off: 0, who: 'jamie' };", "var PO = { off: 0, who: null };")
a3 = rep(a3, "  var staff = D.TEAM.filter(function(p){ return p.role !== 'owner'; }), tot = staff.reduce(function(s, p){ return s + earnings(p.id, PO.off).total; }, 0);",
  "  var staff = D.TEAM.filter(function(p){ return p.role !== 'owner'; }), tot = staff.reduce(function(s, p){ return s + earnings(p.id, PO.off).total; }, 0);\n  if (!staff.length) return '<div class=\"pane-h rv\"><div><div class=\"eyebrow\">Pay periods: 1st–15th and 16th–end</div><h1 class=\"display\">Payouts</h1><p>No team members yet. Add someone from Team first.</p></div></div>';\n  if (!byId(staff, PO.who)) PO.who = staff[0].id;")
a3 = rep(a3, "paid = PAID[p.id + PO.off];", "paid = paidRow(p.id, PO.off);")
a3 = rep(a3, "AFTER.payouts = function(){ segKnob", "AFTER.payouts = function(){ if (!$('calcRates')) return; segKnob")
a3 = rep(a3, "ACT.paid = function(a){ var k = a.getAttribute('data-p') + PO.off; PAID[k] = !PAID[k]; rerender(); toast(PAID[k] ? 'Marked paid' : 'Marked unpaid'); };\nACT.savepay = function(){ P(PO.who).pay = readPay(); toast(first(P(PO.who).name) + '’s pay setup saved'); rerender(); };",
  """ACT.paid = async function(a){ var pid = a.getAttribute('data-p'), row = paidRow(pid, PO.off), pb = periodBounds(PO.off); a.disabled = true;
  if (row) { var r = await sb.from('payouts').delete().eq('id', row.id); if (r.error) { a.disabled = false; return toast(niceErr(r.error), true); } D.PAYOUTS = D.PAYOUTS.filter(function(x){ return x.id !== row.id; }); toast('Marked unpaid'); }
  else { var e = earnings(pid, PO.off), r2 = await sb.from('payouts').insert({ profile_id: pid, period_start: ymd(pb[0]), period_end: ymd(pb[1] - 1), amount: Math.round(e.total * 100) / 100, lines: e.lines, marked_by: ME.id }).select().single();
    if (r2.error) { a.disabled = false; return toast(niceErr(r2.error), true); } D.PAYOUTS.push(r2.data); toast('Marked paid'); }
  rerender(); };
ACT.savepay = async function(){ var p = P(PO.who), pay = readPay();
  var r = await sb.from('pay_rates').upsert({ profile_id: p.id, pct_on: !!pay.pct.on, pct: pay.pct.v, flat_on: !!pay.flat.on, flat: pay.flat.v, book_on: !!pay.book.on, book: pay.book.v, hour_on: !!pay.hour.on, hour: pay.hour.v, updated_at: new Date().toISOString() });
  if (r.error) return toast(niceErr(r.error), true); p.pay = pay; toast(first(p.name) + '’s pay setup saved'); rerender(); };""")
a3 = rep(a3, "<button class=\"btn sm flame\" data-act=\"invite\" type=\"button\">+ Invite</button>", "<button class=\"btn sm flame\" data-act=\"invite\" type=\"button\">+ Add person</button>")
a3 = rep(a3, "  return h;\n};\nvar EMP = { tab: 'access' };", "  if (D.TEAM.length < 2) h += '<div class=\"card empty rv\" style=\"margin-top:12px\">No one else on the team yet. Tap + Add person to give someone a login.</div>';\n  return h;\n};\nvar EMP = { tab: 'access' };")
a3 = rep(a3, "'<button class=\"btn sm danger\" data-act=\"remove\" data-p=\"' + p.id + '\" type=\"button\" style=\"margin-top:1.2rem\">Remove from team</button>';",
  "'<div class=\"row\" style=\"margin-top:1.2rem\"><button class=\"btn sm ghost\" data-act=\"resetpw\" data-p=\"' + p.id + '\" type=\"button\">Reset password</button><button class=\"btn sm danger\" data-act=\"remove\" data-p=\"' + p.id + '\" type=\"button\">Remove from team</button></div>';")
a3 = rex(a3, r"ACT\.perm = function\(a\)\{.*?\nACT\.terr = function\(a\)\{.*?\n", r"""ACT.perm = async function(a){ var p = P(a.getAttribute('data-p')), k = a.getAttribute('data-k'), out = {};
  ['work', 'outreach', 'book', 'clock'].forEach(function(x){ out[x] = x === k ? a.checked : !!p.perms[x]; });
  var r = await sb.from('profiles').update({ perms: out }).eq('id', p.id).select().single();
  if (r.error) { a.checked = !a.checked; return toast(niceErr(r.error), true); }
  mapPerson(r.data, null, p);
  if (k === 'clock' && p.pay.hour) { p.pay.hour.on = a.checked ? 1 : 0; sb.from('pay_rates').update({ hour_on: a.checked }).eq('profile_id', p.id).then(function(){ }); }
  toast(first(p.name) + ': ' + PERMS.filter(function(x){ return x[0] === k; })[0][1].toLowerCase() + (a.checked ? ' on' : ' off')); if (view === 'team') rerender(); };
ACT.terr = async function(a){ var p = P(a.getAttribute('data-p')), k = a.getAttribute('data-k'), v = a.getAttribute('data-v'), list = p[k].slice(), i = list.indexOf(v); if (i >= 0) list.splice(i, 1); else list.push(v);
  var patch = {}; patch[k] = list; var r = await sb.from('profiles').update(patch).eq('id', p.id).select().single();
  if (r.error) return toast(niceErr(r.error), true); mapPerson(r.data, null, p); a.classList.toggle('on', i < 0); if (view === 'team') rerender(); };
""")
a3 = rep(a3, "ACT.remove = function(a){ var p = P(a.getAttribute('data-p')); confirmBox('Remove ' + p.name + '?', 'They are signed out everywhere. Their history and pay records stay.', 'Remove', function(){ D.TEAM.splice(D.TEAM.indexOf(p), 1); closeAll(); toast(p.name + ' removed'); rerender(); }); };",
  "ACT.remove = function(a){ var p = P(a.getAttribute('data-p')); confirmBox('Remove ' + p.name + '?', 'Their login stops working right away. Their history and pay records stay, and their assigned businesses go back to unassigned.', 'Remove', async function(){ try { await fn('team', { action: 'remove', id: p.id }); D.TEAM = D.TEAM.filter(function(x){ return x.id !== p.id; }); closeAll(); toast(p.name + ' removed'); rerender(); } catch (e) { toast(e.message, true); } }); };\nfunction tempPw(){ var c = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789', a = new Uint32Array(12), s = ''; crypto.getRandomValues(a); for (var i = 0; i < 12; i++) s += c[a[i] % c.length]; return s; }")
a3 = rex(a3, r"ACT\.invite = function\(\)\{.*?\n\};\nACT\.sendinvite = function\(\)\{.*?rerender\(\); \};\n", r"""ACT.invite = function(){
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
""")
a3 = rep(a3, "    '<div class=\"perm\"><div class=\"t\"><b>Phone notifications</b><small>Replies, bookings, deals. Works once the app is installed.</small></div><label class=\"switch\"><input type=\"checkbox\" data-act=\"push\"' + (D.notif.push ? ' checked' : '') + ' aria-label=\"Phone notifications\"><span></span></label></div>' +",
  "    '<div class=\"perm\"><div class=\"t\"><b>Phone notifications</b><small>Replies, bookings, deals. Coming in the next update.</small></div><span class=\"tag dash\">Soon</span></div>' +")
a3 = rep(a3, "'<div class=\"perm\"><div class=\"t\"><b>Daily email summary</b><small>One short email each morning</small></div><select class=\"sel\" data-act=\"none\" id=\"emAt\" aria-label=\"Summary time\"><option>6:00 AM</option><option selected>7:00 AM</option><option>8:00 AM</option></select>",
  "'<div class=\"perm\"><div class=\"t\"><b>Daily email summary</b><small>One short email each morning, once the Gmail engine is linked</small></div>")
a3 = rep(a3, "<code>app.localliftwebmarketing.com/guest</code>", "<code>' + esc(location.host + location.pathname.replace(/index\\.html$/, '')) + '#guest</code>")
a3 = rex(a3, r"      \[\['Gmail engine',.*?\]\]\.map\(function\(r\)\{", """      (function(){ var c = checker(); return [['Database (Supabase)', 'Live updates and logins', '<span class="tag wh">Connected</span>'],
       ['Website checker', fmtN(c.done) + ' of ' + fmtN(c.total) + ' local businesses checked. Runs on its own.', '<span class="tag wh">' + (c.done < c.total ? 'Running' : 'Up to date') + '</span>'],
       ['Gmail engine', 'Writes drafts in localliftwebsm@gmail.com', D.camp ? '<span class="tag wh">Linked</span>' : '<span class="tag dash">Not linked yet</span>'],
       ['AI writer (Gemini)', 'Writes each first email', D.camp && D.camp.ai ? '<span class="tag wh">On</span>' : '<span class="tag dash">Needs your free key</span>'],
       ['Phone notifications', 'Push alerts on your phone', '<span class="tag dash">Soon</span>']]; })().map(function(r){""")
a3 = rep(a3, "<dt>Address</dt><dd>Covington, LA (full address in every email, as the law requires)</dd>", "<dt>Address</dt><dd>586 Jessica Way, Covington, LA 70435 (in every email, as the law requires)</dd>")
a3 = rep(a3, "ACT.emsum = function(a){ D.notif.email = a.checked; toast(a.checked ? 'Daily summary on' : 'Daily summary off'); };\nACT.guest = function(a){ D.guestOn = a.checked; toast(a.checked ? 'Guest view on' : 'Guest view off'); };\nACT.copyg = function(){ copyText('https://app.localliftwebmarketing.com/guest')",
  "ACT.emsum = async function(a){ D.notif.email = a.checked; var r = await sb.from('settings').upsert({ key: 'notify', value: D.notif }); if (r.error) { a.checked = !a.checked; return toast(niceErr(r.error), true); } toast(a.checked ? 'Daily summary on' : 'Daily summary off'); };\nACT.guest = async function(a){ var r = await sb.from('settings').upsert({ key: 'guest_on', value: a.checked }); if (r.error) { a.checked = !a.checked; return toast(niceErr(r.error), true); } D.guestOn = a.checked; toast(a.checked ? 'Guest view on' : 'Guest view off'); };\nACT.copyg = function(){ copyText(location.origin + location.pathname.replace(/index\\.html$/, '') + '#guest')")
a3 = rep(a3, "ACT.soonpw = function(){ toast('Password changes go through the login system in the backend phase'); };",
  """ACT.soonpw = function(){ openSheet('<h2>Change your password</h2><label class="lb" for="npA">New password (10+ characters)</label><input class="txt" id="npA" type="password" autocomplete="new-password"><label class="lb" for="npB">Type it again</label><input class="txt" id="npB" type="password" autocomplete="new-password"><div class="err" id="npErr"></div>' +
  '<div class="row" style="margin-top:1rem;flex-wrap:nowrap"><button class="btn ghost" data-act="close" style="flex:1" type="button">Cancel</button><button class="btn flame" data-act="savepw" style="flex:2" type="button">Save</button></div>'); };
ACT.savepw = async function(a){ var x = $('npA').value, y = $('npB').value; if (x.length < 10) { $('npErr').textContent = 'Use at least 10 characters.'; return; } if (x !== y) { $('npErr').textContent = 'The two don’t match.'; return; }
  a.disabled = true; var r = await sb.auth.updateUser({ password: x }); a.disabled = false; if (r.error) { $('npErr').textContent = niceErr(r.error); return; } closeAll(); toast('Password changed'); };""")
a3 = rep(a3, "ACT.csv = function(){ var rows = [['Business', 'Type', 'Town', 'Phone', 'Website status', 'Website', 'Rating', 'Reviews']].concat(D.biz.map(function(b){ return [b.name, b.cat, b.town, b.phone, WSL[b.ws], b.site || '', b.rating, b.reviews]; }));",
  "ACT.csv = function(){ var rows = [['Business', 'Type', 'Town', 'Address', 'Phone', 'Email', 'Website status', 'Website', 'Lead']].concat(D.biz.map(function(b){ return [b.name, b.cat, b.town, b.address, b.phone, b.email ? b.email.addr : '', WSL[b.ws], b.site || '', b.lead === 'local' ? 'Local lead' : 'Chain or not a lead']; }));")
a3 = rep(a3, "  var S = { ios: ['Open app.localliftwebmarketing.com in Safari.',", "  var S = { ios: ['Open ' + location.host + ' in Safari.',")
a3 = rep(a3, "ACT.moreout = function(){ closeAll(); showScreen('v-login'); buildRadar(); };", "ACT.moreout = function(){ signOut(); };")
a3 = rex(a3, r"/\* =+ live updates =+ \*/.*\n\}\n?$", r"""/* ============================== start ============================== */
setInterval(function(){ var c = $('clockT'); if (c && ME.clockIn) c.textContent = dur(ME.clockIn); }, 20000);
window.addEventListener('hashchange', function(){ var v = location.hash.slice(1); if (v === 'guest') { openGuest(); return; } if (VIEWS[v] && v !== view && screen === 'app') go(v); });
if (document.fonts && document.fonts.ready) document.fonts.ready.then(function(){ markNav(); });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(function(){ });
boot();
}
""")

# ---------------- engine link, notifications ----------------
a3 = rep(a3, "<span class=\"pill\"><b></b><span>On</span></span>", "<span class=\"pill\"><b></b><span>' + (D.camp.ai && D.camp.ai.on ? 'On' : 'Off') + '</span></span>")
a3 = rep(a3, "'<div class=\"grow\"><div class=\"state\" style=\"font-size:1.25rem\">Writing emails</div>", "'<div class=\"grow\"><div class=\"state\" style=\"font-size:1.25rem\">' + (D.camp.ai && D.camp.ai.on ? 'Writing emails' : 'Needs your free key') + '</div>")
a3 = rep(a3, "<div><b>' + (s === 1 ? 6 : 2) + '</b>in drafts</div>", "<div><b>' + (v.pending || 0) + '</b>in drafts</div>")
a3 = rep(a3, "ACT.camp = async function(a){ D.camp.on = a.checked; var r = await sb.from('settings').upsert({ key: 'campaign', value: D.camp }); if (r.error) return toast(niceErr(r.error), true); toast(D.camp.on ? 'Campaign resumed' : 'Campaign paused'); rerender(); };",
  "ACT.camp = async function(a){ var r = await sb.from('settings').upsert({ key: 'campaign_cmd', value: { paused: !a.checked, at: new Date().toISOString() } }); if (r.error) { a.checked = !a.checked; return toast(niceErr(r.error), true); } D.camp.on = a.checked; toast((a.checked ? 'Campaign resumes' : 'Campaign pauses') + ' within 15 minutes'); rerender(); };")
a3 = rep(a3, "    '<div class=\"perm\"><div class=\"t\"><b>Phone notifications</b><small>Replies, bookings, deals. Coming in the next update.</small></div><span class=\"tag dash\">Soon</span></div>' +",
  "    '<div class=\"perm\"><div class=\"t\"><b>Phone notifications</b><small>Replies, assignments and bookings on this device</small></div><label class=\"switch\"><input type=\"checkbox\" data-act=\"push\" id=\"pushSw\"' + (PUSH.on ? ' checked' : '') + ' aria-label=\"Phone notifications\"><span></span></label></div>' +")
a3 = rep(a3, "<small>One short email each morning, once the Gmail engine is linked</small>", "<small>' + (D.camp ? 'One short email each morning at 7:15' : 'One short email each morning, once the Gmail engine is linked') + '</small>")
a3 = rep(a3, "       ['AI writer (Gemini)', 'Writes each first email', D.camp && D.camp.ai ? '<span class=\"tag wh\">On</span>' : '<span class=\"tag dash\">Needs your free key</span>'],\n       ['Phone notifications', 'Push alerts on your phone', '<span class=\"tag dash\">Soon</span>']]",
  "       ['AI writer (Gemini)', 'Writes each first email', D.camp && D.camp.ai && D.camp.ai.on ? '<span class=\"tag wh\">On</span>' : '<span class=\"tag dash\">Needs your free key</span>'],\n       ['Phone notifications', 'Turn on per device in Notifications', D.vapid ? '<span class=\"tag wh\">Ready</span>' : '<span class=\"tag dash\">Setting up</span>']]")
a3 = rex(a3, r"ACT\.push = function\(a\)\{.*?\nACT\.pushok = function\(\)\{.*?\};\n", r"""var PUSH = { on: false };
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
""")
js_live_fix = None
# ---------------- owner-only money, lead classification ----------------
def rp(a, b):
    """patch a string that must appear exactly once across the three screen files"""
    global a1, a2, a3
    hits = [(n, v.count(a)) for n, v in (('a1', a1), ('a2', a2), ('a3', a3))]
    assert sum(c for _, c in hits) == 1, f'expected 1 of {a[:70]!r}, found {hits}'
    if a in a1: a1 = a1.replace(a, b)
    elif a in a2: a2 = a2.replace(a, b)
    else: a3 = a3.replace(a, b)
# revenue is the owner's alone (not admins, not employees)
rp("function isOwner(){ return ROLE === 'owner'; }", "function isOwner(){ return ROLE === 'owner'; }\nfunction realOwner(){ return ROLE === 'owner' && (!ME.dbRole || ME.dbRole === 'owner'); }\nfunction seesMoney(){ return realOwner(); }")
rp("function allowedView(v){ if (['clients', 'team', 'payouts'].indexOf(v) >= 0) return isOwner(); return true; }",
   "function allowedView(v){ if (['clients', 'payouts'].indexOf(v) >= 0) return seesMoney(); if (v === 'team') return isOwner(); return true; }")
rp("{ v: 'clients', label: 'Clients', ic: 'money', desk: true, owner: true }", "{ v: 'clients', label: 'Clients', ic: 'money', desk: true, owner: true, money: true }")
rp("{ v: 'payouts', label: 'Payouts', ic: 'wallet', desk: true, owner: true }", "{ v: 'payouts', label: 'Payouts', ic: 'wallet', desk: true, owner: true, money: true }")
rp("    if (n.owner && !isOwner()) return;", "    if (n.owner && !isOwner()) return;\n    if (n.money && !seesMoney()) return;")
rp("isOwner() ? [['clients', 'Clients', 'money'], ['team', 'Team', 'team'], ['payouts', 'Payouts', 'wallet']] : []",
   "isOwner() ? (seesMoney() ? [['clients', 'Clients', 'money'], ['team', 'Team', 'team'], ['payouts', 'Payouts', 'wallet']] : [['team', 'Team', 'team']]) : []")
rp("(f.amt ? ' · <span class=\"up\">' + money(f.amt) + '</span>' : '')", "(f.amt && seesMoney() ? ' · <span class=\"up\">' + money(f.amt) + '</span>' : '')")
rp("mini('Revenue this month', mtd(), '$', revDelta(), 3) + mini('Monthly recurring', mrr(), '$', '<b>' + D.CLIENTS.filter(function(c){ return c.monthly && c.state !== 'Paused'; }).length + '</b> paying monthly', 4) +",
   "(seesMoney() ? mini('Revenue this month', mtd(), '$', revDelta(), 3) + mini('Monthly recurring', mrr(), '$', '<b>' + D.CLIENTS.filter(function(c){ return c.monthly && c.state !== 'Paused'; }).length + '</b> paying monthly', 4)\n      : mini('Follow-ups', D.biz.filter(function(b){ return b.status === 'followup'; }).length, '', '<a href=\"#leads\" data-act=\"lfgo\" data-f=\"followup\">Open follow-ups →</a>', 3) + mini('Flagged', D.biz.filter(function(b){ return b.flag; }).length, '', 'for deletion', 4)) +")
rp("lines.push([pay.pct.v + '% of ' + money(a.dealVal) + ' in deals', a.dealVal * pay.pct.v / 100]);",
   "lines.push([seesMoney() ? pay.pct.v + '% of ' + money(a.dealVal) + ' in deals' : pay.pct.v + '% commission on ' + a.deals + ' deal' + (a.deals === 1 ? '' : 's'), a.dealVal * pay.pct.v / 100]);")
rp("<th class=\"n\">Revenue</th>", "' + (seesMoney() ? '<th class=\"n\">Revenue</th>' : '') + '")
rp("<td class=\"n\" data-l=\"Revenue\"><span class=\"amt\">' + money(s.rev) + '</span></td>", "' + (seesMoney() ? '<td class=\"n\" data-l=\"Revenue\"><span class=\"amt\">' + money(s.rev) + '</span></td>' : '') + '")
# lead states: follow up, contacted, ignored, flagged
rp("  else if (b.status === 'queued') t += '<span class=\"tag wh\">Queued for outreach</span>';",
   "  else if (b.status === 'queued') t += '<span class=\"tag wh\">Queued for outreach</span>';\n  else if (b.status === 'followup') t += '<span class=\"tag fl\">Follow up</span>';\n  else if (b.status === 'contacted') t += '<span class=\"tag wh\">Contacted' + (b.sentAt ? ' ' + esc(ago(b.sentAt)) : '') + '</span>';\n  else if (b.pipe === 'skipped') t += '<span class=\"tag dash\">Ignored</span>';\n  if (b.flag) t += '<span class=\"tag dash\">Flagged for deletion</span>';")
rp("    if (F.chains ? b.lead === 'local' : b.lead !== 'local') return false;", "    if (F.chains ? b.lead === 'local' : b.lead !== 'local') return false;\n    if (b.pipe === 'skipped' && !F.chains) return false;")
rp("function nextStep(b){ return b.status === 'outreach'", "function nextStep(b){ if (b.status === 'followup') return 'Follow up'; if (b.status === 'contacted') return 'Contacted'; return b.status === 'outreach'")
rp("  var acts = '';\n", "  var acts = '';\n  if (canClassify(b)) acts += '<button class=\"btn sm flame\" data-act=\"classify\" data-id=\"' + b.id + '\" type=\"button\">Classify lead</button>';\n")
rp("chips = own ? [['all', 'All'], ['assigned', 'Assigned'], ['unassigned', 'Unassigned'], ['outreach', 'In outreach'], ['replied', 'Replied'], ['client', 'Clients']]\n    : [['all', ROLE === 'staff' ? 'Mine' : 'All'], ['replied', 'Replied'], ['outreach', 'In outreach']];",
   "chips = own ? [['all', 'All'], ['followup', 'Follow-ups'], ['assigned', 'Assigned'], ['unassigned', 'Unassigned'], ['outreach', 'In outreach'], ['replied', 'Replied'], ['contacted', 'Contacted'], ['client', 'Clients'], ['flag', 'Flagged'], ['ignored', 'Ignored']]\n    : [['all', ROLE === 'staff' ? 'Mine' : 'All'], ['followup', 'Follow-ups'], ['replied', 'Replied'], ['outreach', 'In outreach'], ['contacted', 'Contacted']];")
rp("  var base = D.biz.filter(function(b){ return ROLE === 'staff' ? b.assignee === ME.id : (b.status || b.assignee); });",
   "  var base = D.biz.filter(function(b){\n    if (LF.f === 'ignored') return b.pipe === 'skipped';\n    if (LF.f === 'flag') return b.flag;\n    if (b.pipe === 'skipped') return false;\n    return ROLE === 'staff' ? (b.assignee === ME.id || b.touchedBy === ME.id) : (b.status || b.assignee || b.flag);\n  });")
rp(": LF.f === 'replied' ? b.replied : b.status === LF.f);", ": LF.f === 'replied' ? b.replied : LF.f === 'flag' || LF.f === 'ignored' ? true : b.status === LF.f);")
a3 += r"""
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
"""
css_extra = """
.clopts{ display:flex; flex-direction:column; gap:.55rem; }
.clopt{ display:flex; align-items:flex-start; gap:.8rem; width:100%; text-align:left; padding:.85rem 1rem; border-radius:14px; background:var(--panel2); border:1px solid var(--line); color:var(--text); font:inherit; cursor:pointer; transition:border-color .2s var(--std), background .2s var(--std); }
.clopt:hover{ border-color:var(--line2); }
.clopt .dot{ flex:none; width:18px; height:18px; margin-top:.15rem; border-radius:50%; border:2px solid var(--line2); transition:border-color .2s var(--std), box-shadow .2s var(--std); }
.clopt .t{ display:flex; flex-direction:column; gap:.15rem; }
.clopt .t small{ color:var(--dim); font-size:.8rem; line-height:1.35; }
.clopt.on{ border-color:var(--flame); background:rgba(255,102,0,.08); }
.clopt.on .dot{ border-color:var(--flame); box-shadow:inset 0 0 0 4px var(--panel2), inset 0 0 0 9px var(--flame); }
.clopt.danger.on{ border-color:var(--red); background:rgba(255,90,78,.08); }
.clopt.danger.on .dot{ border-color:var(--red); box-shadow:inset 0 0 0 4px var(--panel2), inset 0 0 0 9px var(--red); }
.clsub{ display:flex; align-items:center; gap:.6rem; margin:-.15rem 0 .2rem 2.6rem; padding:.55rem .8rem; border-radius:10px; background:var(--field); border:1px solid var(--line); font-size:.88rem; cursor:pointer; }
.clsub input{ width:18px; height:18px; accent-color:var(--flame); margin:0; }
"""

# ---------------- outbox, sending inboxes, texts ----------------
rp("{ grp: 'Work' }, { v: 'campaign'", "{ grp: 'Work' }, { v: 'outbox', label: 'Outbox', ic: 'send', desk: true, mail: true, count: function(){ return outCount(); } }, { v: 'campaign'")
rp("    var c = n.count && unread() ? '<span class=\"count\">' + unread() + '</span>' : '';",
   "    var cn = typeof n.count === 'function' ? n.count() : n.count ? unread() : 0, c = cn ? '<span class=\"count\">' + cn + '</span>' : '';")
rp("    if (n.money && !seesMoney()) return;", "    if (n.money && !seesMoney()) return;\n    if (n.mail && !hasOutbox()) return;")
rp("var more = ['campaign', 'calendar', 'clients', 'team', 'payouts', 'controls'].indexOf(view) >= 0;", "var more = ['outbox', 'campaign', 'calendar', 'clients', 'team', 'payouts', 'controls'].indexOf(view) >= 0;")
rp("var items = [['campaign', 'Campaign', 'sliders'], ['calendar', 'Calendar', 'cal']].concat(",
   "var items = (hasOutbox() ? [['outbox', 'Outbox' + (outCount() ? ' · ' + outCount() : ''), 'send']] : []).concat([['campaign', 'Campaign', 'sliders'], ['calendar', 'Calendar', 'cal']]).concat(")
rp("if (v === 'team') return isOwner(); return true; }", "if (v === 'team') return isOwner(); if (v === 'outbox') return hasOutbox(); return true; }")
rp("mini('Drafts ready', D.camp ? D.camp.drafts || 0 : 0, '', D.camp ? '<a href=\"#\" data-act=\"gmail\">Open Gmail drafts →</a>' : 'Gmail engine not linked yet', 5)",
   "mini('Emails to review', outCount(), '', '<a href=\"#outbox\" data-act=\"goout\">Open Outbox →</a>', 5)")
rp("['clock', 'Hourly time clock', 'Clock in and out; hours feed their pay']];", "['clock', 'Hourly time clock', 'Clock in and out; hours feed their pay'], ['autosend', 'Automatic sending', 'Their emails go out without review']];")
rp("['work', 'outreach', 'book', 'clock'].forEach(function(x){ out[x] = x === k ? a.checked : !!p.perms[x]; });", "['work', 'outreach', 'book', 'clock', 'autosend'].forEach(function(x){ out[x] = x === k ? a.checked : !!p.perms[x]; });")
rp("({ work: 'Leads', outreach: 'Outreach', book: 'Booking', clock: 'Hourly' })[x[0]] + '</span>'; }).join('');",
   "({ work: 'Leads', outreach: 'Outreach', book: 'Booking', clock: 'Hourly', autosend: 'Auto email' })[x[0]] + '</span>'; }).join('') + inboxTag(p);")
rp("  if (isOwner()) h += '<div class=\"card rv\" style=\"--i:3\"><div class=\"card-h\"><div class=\"eyebrow\">Guest view</div>",
   "  h += inboxCard();\n  if (isOwner()) h += '<div class=\"card rv\" style=\"--i:3\"><div class=\"card-h\"><div class=\"eyebrow\">Guest view</div>")
rp("      '<div class=\"card rv\" style=\"--i:6\"><div class=\"card-h\"><div class=\"eyebrow\">Data</div>", "      textsCard() + '<div class=\"card rv\" style=\"--i:6\"><div class=\"card-h\"><div class=\"eyebrow\">Data</div>")
rp("['Gmail engine', 'Writes drafts in localliftwebsm@gmail.com',", "['Gmail engine', 'Writes every email; sends yours from localliftwebsm@gmail.com',")
rp("data-act=\"classify\" data-id=\"' + b.id + '\" type=\"button\">Classify lead</button>';\n",
   "data-act=\"classify\" data-id=\"' + b.id + '\" type=\"button\">Classify lead</button>';\n  if (b.phone && ROLE !== 'viewer' && ROLE !== 'guest') acts += '<button class=\"btn sm ghost\" data-act=\"texts\" data-id=\"' + b.id + '\" type=\"button\">Text</button>';\n")
a3 += rd(A + 'src/mail.js')
css_extra += """
.obrow{ padding:1rem 0; border-bottom:1px solid var(--line); }
.obrow:first-child{ padding-top:.2rem; }
.obrow:last-child{ border-bottom:0; padding-bottom:.2rem; }
.obtop{ display:flex; flex-wrap:wrap; gap:.15rem .7rem; align-items:baseline; }
.obsub{ margin-top:.4rem; font-weight:600; }
.obbody{ margin-top:.25rem; color:var(--dim); font-size:.88rem; line-height:1.5; white-space:pre-line; display:-webkit-box; -webkit-line-clamp:4; -webkit-box-orient:vertical; overflow:hidden; }
.paircode{ font-family:var(--bebas); font-size:3.2rem; letter-spacing:.2em; text-align:center; color:var(--flame); margin:1.2rem 0 .1rem; }
.steps{ margin:1rem 0 1.2rem; padding-left:1.2rem; display:flex; flex-direction:column; gap:.55rem; color:var(--dim); font-size:.92rem; line-height:1.45; }
.steps b{ color:var(--text); } .steps a{ color:var(--ember); }
a.clopt{ text-decoration:none; }
.clopt small{ word-break:break-word; }
button.tag{ font:inherit; }
"""

# ---------------- css ----------------
b64 = rd('/home/claude/llw/logo-white-112.b64').strip()
css = (rd(P + 'base.css') + rd(P + 'app.css')).replace('__LOGO__', b64) + """
[hidden]{ display:none !important; }
#v-load .loadwrap{ min-height:100vh; min-height:100dvh; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:1.3rem; color:rgba(255,255,255,.6); }
#v-load .loadlogo{ width:64px; height:64px; }
.spinbig{ width:34px; height:34px; border-radius:50%; border:3px solid rgba(255,255,255,.18); border-top-color:var(--flame); animation:spin .8s linear infinite; }
.wsicon.ws-wait{ background:transparent; color:rgba(255,255,255,.45); border:1.5px dotted rgba(255,255,255,.35); }
.pin .wait{ fill:#4d4d4d; stroke:#0d0d0d; stroke-width:1.5; }
.lg-wait{ background:#4d4d4d; }
.verdict.wait{ border-style:dotted; }
.live.off i{ background:#777 !important; animation:none !important; }
#setupBox .field{ margin-bottom:.9rem; }
.verdict.check, .verdict.wait{ display:block; }
""" + css_extra

# ---------------- assemble ----------------
js = rd(A + 'src/live.js') + '\n' + a1 + a2 + a3
for bad in ['D.google', 'D.VARIANTS', 'D.drafts', 'D.pick', "'robert'", 'roleSeg', 'HOURS[']:
    assert bad not in js, 'leftover prototype reference: ' + bad
ver = hashlib.sha1((css + body + js).encode()).hexdigest()[:10]
os.makedirs(OUT + 'icons', exist_ok=True)
open(OUT + 'app.css', 'w', encoding='utf-8').write(css)
open(OUT + 'app.js', 'w', encoding='utf-8').write(js)
html = '''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>LLW App</title>
<meta name="description" content="Local Lift Web's business app: local lead finder, outreach, calendar, clients and team.">
<meta name="theme-color" content="#0d0d0d">
<meta name="robots" content="noindex">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icons/icon-192.png" type="image/png">
<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="LLW">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Anton&family=Bebas+Neue&family=Sora:wght@300;400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="app.css?v=''' + ver + '''">
</head>
<body>
''' + body + '''
<script src="supabase.js?v=2.120.0"></script>
<script src="app.js?v=''' + ver + '''"></script>
</body>
</html>
'''
open(OUT + 'index.html', 'w', encoding='utf-8').write(html)
json.dump({ 'name': 'Local Lift Web', 'short_name': 'LLW', 'start_url': './', 'scope': './', 'display': 'standalone', 'background_color': '#0d0d0d', 'theme_color': '#0d0d0d',
  'description': 'Local leads, outreach, calendar and team for Local Lift Web.',
  'icons': [{ 'src': 'icons/icon-192.png', 'sizes': '192x192', 'type': 'image/png' }, { 'src': 'icons/icon-512.png', 'sizes': '512x512', 'type': 'image/png' },
            { 'src': 'icons/icon-512-maskable.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'maskable' }] }, open(OUT + 'manifest.webmanifest', 'w'), indent=1)
open(OUT + 'sw.js', 'w').write('''// Keeps the app shell available offline; live data always comes from the network.
var CACHE = 'llw-''' + ver + '''';
var SHELL = ['./', 'index.html', 'app.css?v=''' + ver + '''', 'app.js?v=''' + ver + '''', 'supabase.js?v=2.120.0', 'manifest.webmanifest', 'icons/icon-192.png'];
self.addEventListener('install', function(e){ e.waitUntil(caches.open(CACHE).then(function(c){ return c.addAll(SHELL); }).then(function(){ return self.skipWaiting(); })); });
self.addEventListener('activate', function(e){ e.waitUntil(caches.keys().then(function(k){ return Promise.all(k.filter(function(n){ return n !== CACHE; }).map(function(n){ return caches.delete(n); })); }).then(function(){ return self.clients.claim(); })); });
self.addEventListener('fetch', function(e){
  var u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (e.request.mode === 'navigate') { e.respondWith(fetch(e.request).catch(function(){ return caches.match('index.html'); })); return; }
  e.respondWith(caches.match(e.request).then(function(r){ return r || fetch(e.request); }));
});
self.addEventListener('push', function(e){
  var d = {}; try { d = e.data.json(); } catch (x) { d = { title: 'LLW', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'LLW', { body: d.body || '', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: d.tag || undefined, data: { url: d.url || '#alerts' } }));
});
self.addEventListener('notificationclick', function(e){
  e.notification.close();
  var url = new URL('./' + ((e.notification.data && e.notification.data.url) || ''), self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function(list){
    for (var i = 0; i < list.length; i++) { var c = list[i]; if ('focus' in c) { if ('navigate' in c) c.navigate(url).catch(function(){ }); return c.focus(); } }
    return self.clients.openWindow(url);
  }));
});
''')
open(OUT + 'CNAME', 'w').write('app.localliftwebmarketing.com\n')
open(OUT + '.nojekyll', 'w').write('')
print('built', ver, 'js', len(js), 'css', len(css), 'html', len(html))
