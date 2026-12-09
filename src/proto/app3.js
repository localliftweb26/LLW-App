
/* ============================== leads / my work ============================== */
var LF = { f: 'all', q: '' };
VIEWS.leads = function(){
  var own = isOwner(), chips = own ? [['all', 'All'], ['assigned', 'Assigned'], ['unassigned', 'Unassigned'], ['outreach', 'In outreach'], ['replied', 'Replied'], ['client', 'Clients']]
    : [['all', ROLE === 'staff' ? 'Mine' : 'All'], ['replied', 'Replied'], ['outreach', 'In outreach']];
  var base = D.biz.filter(function(b){ return ROLE === 'staff' ? b.assignee === ME.id : (b.status || b.assignee); });
  var list = base.filter(function(b){
    if (LF.q && (b.name + ' ' + b.town + ' ' + b.cat).toLowerCase().indexOf(LF.q.toLowerCase()) < 0) return false;
    return LF.f === 'all' || (LF.f === 'assigned' ? b.assignee : LF.f === 'unassigned' ? !b.assignee && b.status !== 'client' : LF.f === 'replied' ? b.replied : b.status === LF.f);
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
  h += '<div class="g2 w"><div>' + D.ALERTS.map(function(a, i){ var b = B(a.biz), hot = a.status === 'Replied';
    return '<div class="card note rv' + (a.seen ? '' : ' unread') + '" style="--i:' + (i + 1) + '"><div class="nhead"><div class="mono' + (hot ? ' hot' : '') + '">' + initials(b.name) + '</div><div class="t"><b>' + esc(b.name) + '</b><span class="faint small">' + esc(b.town) + ' · after email ' + b.step + '</span></div><span class="ago">' + ago(a.at) + '</span></div>' +
      '<div class="meta"><span class="badge ' + (hot ? 'Replied' : a.status.replace(/\s/g, '')) + '">' + esc(a.status) + '</span></div><div class="quote">' + esc(a.text) + '</div>' +
      '<div class="row">' + (can('outreach') ? '<button class="btn sm flame" data-act="openmail" type="button">Reply in Gmail <i>↗</i></button>' : '') + '<button class="btn sm ghost" data-act="biz" data-id="' + b.id + '" type="button">Business details</button>' + (a.seen ? '' : '<button class="btn sm ghost" data-act="seen" data-id="' + a.id + '" type="button">Mark read</button>') + '</div></div>';
  }).join('') + '</div><div class="card rv" style="--i:7"><div class="card-h"><div class="eyebrow">Team activity</div><span class="live"><i></i>Live</span></div><div class="feed" id="feed">' + feedHtml() + '</div></div></div>';
  return h;
};
ACT.seen = function(a){ byId(D.ALERTS, a.getAttribute('data-id')).seen = true; buildNav(); rerender(); };
ACT.readall = function(){ D.ALERTS.forEach(function(x){ x.seen = true; }); buildNav(); rerender(); toast('All read'); };
ACT.openmail = function(){ toast('Opens this thread in Gmail in the real app'); };

/* ============================== campaign ============================== */
VIEWS.campaign = function(){
  var h = '<div class="pane-h rv"><div><div class="eyebrow">Cold email</div><h1 class="display">Campaign</h1></div></div>';
  if (ROLE === 'viewer') h += lockMsg('Read-only.');
  if (ROLE === 'staff') h += '<div class="card rv" style="--i:1;margin-bottom:12px"><div class="card-h"><div class="eyebrow">Your outreach</div><span class="tag dash">Gmail not connected</span></div><p class="muted small">Your emails go out from your own Gmail, using the same tested versions. Setup takes about 2 minutes.</p>' +
    '<div class="steps"><div>Open the setup link Robert sends you, signed in to your work Gmail.</div><div>Click Allow when Google asks.</div><div>Come back here. Your drafts start the next weekday at 7am.</div></div><button class="btn flame" data-act="gmailsetup" type="button" style="margin-top:1rem">Start setup</button></div>';
  var own = isOwner();
  h += '<div class="card runcard rv" style="--i:2"><div class="eq' + (D.campaignOn ? '' : ' off') + '"><i></i><i></i><i></i><i></i></div><div class="grow"><div class="state">' + (D.campaignOn ? 'Running' : 'Paused') + '</div><div class="muted small">' + (D.campaignOn ? 'New drafts every weekday at 7am · replies tracked live' : 'No new drafts. Replies are still tracked.') + '</div></div>' +
    (own ? '<label class="switch"><input type="checkbox" data-act="camp"' + (D.campaignOn ? ' checked' : '') + ' aria-label="Campaign running"><span></span></label>' : '') + '</div>';
  h += '<div class="g2" style="margin-top:12px"><div class="card rv" style="--i:3"><div class="card-h"><div class="eyebrow">AI writer</div><span class="pill"><b></b><span>On</span></span></div><div class="row" style="flex-wrap:nowrap;gap:1rem"><div class="orb"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/></svg></div>' +
    '<div class="grow"><div class="state" style="font-size:1.25rem">Writing emails</div><div class="muted small">' + D.ai.used + ' of ' + D.ai.cap + ' written today · reads each business website first</div><div class="meter"><i style="--w:' + Math.round(D.ai.used / D.ai.cap * 100) + '"></i></div></div></div></div>' +
    '<div class="card rv" style="--i:4"><div class="card-h"><div class="eyebrow">Limits</div>' + (own ? '<button class="btn sm ghost" data-act="limits" type="button">Edit</button>' : '') + '</div><div class="qrows" style="margin:0">' +
    [['New emails per day', D.limits.newPerDay], ['Total drafts per day', D.limits.maxPerDay], ['Follow-up 1 after', D.limits.f1 + ' days'], ['Follow-up 2 after', D.limits.f2 + ' days'], ['AI emails per day', D.limits.ai]].map(function(r){ return '<div><span class="muted">' + r[0] + '</span><span class="amt" style="font-size:1.1rem">' + r[1] + '</span></div>'; }).join('') + '</div></div></div>';
  [1, 2, 3].forEach(function(s){
    var vs = D.VARIANTS.filter(function(v){ return v.step === s; }), rate = function(v){ return v.sent ? v.positive / v.sent : 0; }, best = Math.max.apply(null, vs.map(rate).concat([.0001])), lead = vs.slice().sort(function(a, b){ return rate(b) - rate(a); })[0];
    h += '<div class="stephead rv" style="--i:5"><div><div class="eyebrow">' + ['First touch', 'Follow-up', 'Final note'][s - 1] + '</div><div class="h2" style="margin-top:.5rem">Email ' + s + '</div></div>' + (own ? '<button class="btn sm ghost" data-act="soon" type="button">+ Add version</button>' : '') + '</div><div class="g2">' +
      vs.map(function(v, i){ var learn = v.sent < 50, w = learn ? Math.round(v.sent / 50 * 100) : Math.round(rate(v) / best * 100);
        return '<div class="card ver lift rv" style="--i:' + (6 + i) + '"><div class="sheen"></div><div class="top"><span class="vid">' + v.id + '</span>' + (lead === v && v.positive ? '<span class="leader">Leading</span>' : '') + '<span class="grow"></span></div>' +
          '<div class="offer"><b>Offer</b>' + esc(v.offer) + '</div>' + (v.subject ? '<div class="subj">' + esc(v.subject) + '</div>' : '') +
          '<div class="vstats"><div><b>' + v.sent + '</b>sent</div><div><b>' + v.replies + '</b>replies</div><div><b>' + (v.sent ? Math.round(v.positive / v.sent * 100) + '%' : '–') + '</b>positive</div><div><b>' + (s === 1 ? 6 : 2) + '</b>in drafts</div></div>' +
          '<div class="perf' + (learn ? ' learn' : '') + '"><i style="--w:' + Math.max(2, w) + ';--i:' + i + '"></i></div><div class="perfcap">' + (learn ? 'Learning · ' + v.sent + ' of 50 sends before it can win' : lead === v ? 'Best positive rate in this step' : w + '% of the leader') + '</div></div>'; }).join('') + '</div>';
  });
  return h;
};
ACT.camp = function(a){ D.campaignOn = a.checked; toast(D.campaignOn ? 'Campaign resumed' : 'Campaign paused'); rerender(); };
ACT.limits = ACT.soon = function(){ toast('Editing works the same as your current dashboard. Wired up in the backend phase.'); };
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
  var pre = a.getAttribute('data-id'), opts = D.biz.slice().sort(function(x, y){ return x.name < y.name ? -1 : 1; });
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
ACT.savebook = function(){
  var kind = $('bkSeg').querySelector('button.on').getAttribute('data-s'), dt = $('bkDate').value.split('-'), tm = $('bkTime').value.match(/(\d+):(\d+) (AM|PM)/);
  var hr = Number(tm[1]) % 12 + (tm[3] === 'PM' ? 12 : 0), at = new Date(Number(dt[0]), Number(dt[1]) - 1, Number(dt[2]), hr, Number(tm[2])).getTime();
  var who = $('bkWho') ? $('bkWho').value : ME.id, b = B($('bkBiz').value);
  D.BOOK.push({ id: 'k' + Date.now(), at: at, kind: kind, biz: b.id, who: who, mins: kind === 'Photoshoot' ? 120 : 30 }); D.BOOK.sort(function(x, y){ return x.at - y.at; });
  pushFeed({ who: ME.id, kind: 'booking', text: 'booked a ' + kind.toLowerCase() + ' with', biz: b.id });
  closeAll(); toast(kind + ' booked for ' + day(at) + ', ' + hm(at)); CAL.day = dayStart(at); if (view === 'calendar' || view === 'home') rerender();
};

/* ============================== clients ============================== */
VIEWS.clients = function(){
  var act = D.CLIENTS.filter(function(c){ return c.state !== 'Paused'; }), avg = D.CLIENTS.reduce(function(s, c){ return s + c.setup + c.monthly; }, 0) / Math.max(1, D.CLIENTS.length);
  var off = {}; D.CLIENTS.forEach(function(c){ off[c.offer] = (off[c.offer] || 0) + 1; }); var offs = Object.keys(off).map(function(k){ return [k, off[k]]; }).sort(function(a, b){ return b[1] - a[1]; });
  var h = '<div class="pane-h rv"><div><div class="eyebrow">Money in</div><h1 class="display">Clients</h1></div><button class="btn sm flame" data-act="addclient" type="button">+ Add client</button></div>';
  h += '<div class="g3" style="margin-bottom:12px">' + mini('Revenue this month', mtd(), '$', '<b>+18%</b> vs last month', 1) + mini('Monthly recurring', mrr(), '$', 'from ' + act.filter(function(c){ return c.monthly; }).length + ' clients', 2) + mini('Active clients', act.length, '', D.CLIENTS.filter(function(c){ return c.state === 'Building'; }).length + ' being built', 3) + mini('Average first month', avg, '$', 'setup + first month', 4) + '</div>';
  h += '<div class="g2 w"><div class="card rv" style="--i:5"><div class="card-h"><div class="eyebrow">Revenue by month</div><span class="faint small">Last 12 months</span></div>' + bars(D.REV, 'v', true) + '</div>' +
    '<div class="card rv" style="--i:6"><div class="card-h"><div class="eyebrow">What closed them</div></div><div class="cats">' + offs.map(function(o, i){ return '<div class="c"><span>' + esc(o[0]) + '</span><span class="n">' + o[1] + '</span><div class="bar"><i style="--w:' + Math.round(o[1] / offs[0][1] * 100) + ';--i:' + i + '"></i></div></div>'; }).join('') + '</div></div></div>';
  h += '<div class="card rv" style="--i:7;margin-top:12px"><div class="card-h"><div class="eyebrow">All clients</div></div><div class="scroll"><table class="t stack"><thead><tr><th>Client</th><th>Plan</th><th class="n">Setup</th><th class="n">Monthly</th><th>Closed by</th><th>Offer</th><th>Since</th><th>Status</th></tr></thead><tbody>' +
    D.CLIENTS.map(function(c){ var b = B(c.biz); return '<tr><td data-l="Client"><b>' + esc(b.name) + '</b></td><td data-l="Plan">' + esc(c.plan) + '</td><td class="n" data-l="Setup">' + money(c.setup) + '</td><td class="n" data-l="Monthly">' + (c.monthly ? money(c.monthly) : '–') + '</td><td data-l="Closed by">' + esc(first(P(c.by).name)) + '</td><td data-l="Offer">' + esc(c.offer) + '</td><td data-l="Since">' + new Date(c.since).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) + '</td><td data-l="Status"><span class="tag' + (c.state === 'Active' ? ' wh' : c.state === 'Building' ? ' fl' : '') + '">' + c.state + '</span></td></tr>'; }).join('') + '</tbody></table></div></div>';
  return h;
};
ACT.addclient = function(){
  var pipe = D.biz.filter(function(b){ return b.status && b.status !== 'client'; });
  openSheet('<h2>Add client</h2><label class="lb" for="clB">Business</label><select class="sel" id="clB" style="width:100%">' + pipe.map(function(b){ return '<option value="' + b.id + '">' + esc(b.name) + '</option>'; }).join('') + '</select>' +
    '<label class="lb" for="clP">Plan</label><select class="sel" id="clP" style="width:100%"><option>Website + photoshoot</option><option>Website build</option><option>Website management</option><option>Photoshoot</option><option>Instagram management</option></select>' +
    '<div class="row" style="flex-wrap:nowrap"><div class="grow"><label class="lb" for="clS">Setup $</label><input class="txt" id="clS" inputmode="numeric" value="1200"></div><div class="grow"><label class="lb" for="clM">Monthly $</label><input class="txt" id="clM" inputmode="numeric" value="79"></div></div>' +
    '<label class="lb" for="clBy">Closed by</label><select class="sel" id="clBy" style="width:100%">' + D.TEAM.filter(function(p){ return p.status === 'active'; }).map(function(p){ return '<option value="' + p.id + '">' + esc(p.name) + '</option>'; }).join('') + '</select>' +
    '<label class="lb" for="clO">What closed it</label><select class="sel" id="clO" style="width:100%"><option>Free homepage mockup</option><option>Photoshoot included</option><option>Free 3-point review</option><option>Referral</option><option>Walk-in</option></select>' +
    '<div class="row" style="margin-top:1rem;flex-wrap:nowrap"><button class="btn ghost" data-act="close" style="flex:1" type="button">Cancel</button><button class="btn flame" data-act="saveclient" style="flex:2" type="button">Add client</button></div>');
};
ACT.saveclient = function(){ var b = B($('clB').value), c = { id: 'c' + Date.now(), biz: b.id, plan: $('clP').value, setup: Number($('clS').value) || 0, monthly: Number($('clM').value) || 0, by: $('clBy').value, offer: $('clO').value, since: Date.now(), state: 'Building' };
  D.CLIENTS.unshift(c); b.status = 'client'; pushFeed({ who: c.by, kind: 'deal', text: 'closed a deal with', biz: b.id, amt: c.setup + c.monthly }); closeAll(); toast(b.name + ' added as a client'); rerender(); };

/* ============================== pay ============================== */
var HOURS = { jamie: [52.5, 61], marcus: [38.25, 70.5] }, PAID = {};
function periodBounds(off){ var d = new Date(), idx = d.getFullYear() * 24 + d.getMonth() * 2 + (d.getDate() <= 15 ? 0 : 1) - off, y = Math.floor(idx / 24), m = Math.floor((idx % 24) / 2), half = idx % 2;
  return [new Date(y, m, half ? 16 : 1).getTime(), new Date(y, half ? m + 1 : m, half ? 1 : 16).getTime()]; }
function periodLabel(off){ var b = periodBounds(off), f = function(t){ return new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); }; return f(b[0]) + ' – ' + f(b[1] - 1); }
function activity(pid, off){ var b = periodBounds(off);
  var deals = D.CLIENTS.filter(function(c){ return c.by === pid && c.since >= b[0] && c.since < b[1]; });
  return { deals: deals.length, dealVal: deals.reduce(function(s, c){ return s + c.setup + c.monthly; }, 0), books: D.BOOK.filter(function(k){ return k.who === pid && k.at >= b[0] && k.at < Math.min(b[1], Date.now()); }).length,
    hours: ((HOURS[pid] || [0, 0])[off] || 0) + (off === 0 && P(pid).clockIn ? (Date.now() - P(pid).clockIn) / 3600e3 : 0) + (off === 0 ? (P(pid).hours || 0) : 0) }; }
function earnings(pid, off, pay){
  var p = P(pid); pay = pay || p.pay; var a = activity(pid, off), lines = [];
  if (pay.pct && pay.pct.on) lines.push([pay.pct.v + '% of ' + money(a.dealVal) + ' in deals', a.dealVal * pay.pct.v / 100]);
  if (pay.flat && pay.flat.on) lines.push([money(pay.flat.v) + ' × ' + a.deals + ' deals', a.deals * pay.flat.v]);
  if (pay.book && pay.book.on) lines.push([money(pay.book.v) + ' × ' + a.books + ' bookings', a.books * pay.book.v]);
  if (pay.hour && pay.hour.on && p.perms.clock) lines.push([a.hours.toFixed(1) + ' hrs × ' + money(pay.hour.v), a.hours * pay.hour.v]);
  if (!lines.length) lines.push(['No pay set up yet', 0]);
  return { a: a, lines: lines, total: lines.reduce(function(s, l){ return s + l[1]; }, 0) };
}
var PO = { off: 0, who: 'jamie' };
VIEWS.payouts = function(){
  var staff = D.TEAM.filter(function(p){ return p.role !== 'owner'; }), tot = staff.reduce(function(s, p){ return s + earnings(p.id, PO.off).total; }, 0);
  var h = '<div class="pane-h rv"><div><div class="eyebrow">Pay periods: 1st–15th and 16th–end</div><h1 class="display">Payouts</h1><p><span class="amt" data-count="' + Math.round(tot) + '" data-fmt="$">0</span> owed for ' + esc(periodLabel(PO.off)) + '</p></div>' +
    '<div class="seg" id="poSeg"><i class="knob"></i><button data-act="poff" data-o="0" class="' + (PO.off === 0 ? 'on' : '') + '" type="button">This period</button><button data-act="poff" data-o="1" class="' + (PO.off === 1 ? 'on' : '') + '" type="button">Last period</button></div></div>';
  h += '<div class="card rv" style="--i:1"><div class="scroll"><table class="t stack"><thead><tr><th>Person</th><th class="n">Hours</th><th class="n">Bookings</th><th class="n">Deals</th><th class="n">Owed</th><th></th></tr></thead><tbody>' +
    staff.map(function(p){ var e = earnings(p.id, PO.off), paid = PAID[p.id + PO.off];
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
AFTER.payouts = function(){ segKnob($('poSeg')); calcOut(); $('calcRates').addEventListener('input', calcOut); $('calcRates').addEventListener('change', calcOut); $('calcWho').addEventListener('change', function(){ PO.who = this.value; rerender(); }); };
ACT.poff = function(a){ PO.off = Number(a.getAttribute('data-o')); rerender(); };
ACT.paid = function(a){ var k = a.getAttribute('data-p') + PO.off; PAID[k] = !PAID[k]; rerender(); toast(PAID[k] ? 'Marked paid' : 'Marked unpaid'); };
ACT.savepay = function(){ P(PO.who).pay = readPay(); toast(first(P(PO.who).name) + '’s pay setup saved'); rerender(); };
ACT.pobreak = function(a){ var p = P(a.getAttribute('data-p')), e = earnings(p.id, PO.off);
  openSheet('<h2>' + esc(p.name) + '</h2><p class="muted small">' + esc(periodLabel(PO.off)) + '</p><div class="qrows">' + e.lines.map(function(l){ return '<div><span>' + esc(l[0]) + '</span><span class="amt" style="font-size:1.1rem">' + money(l[1], true) + '</span></div>'; }).join('') +
    '<div><b>Total</b><span class="amt">' + money(e.total, true) + '</span></div></div><button class="btn ghost block" data-act="close" type="button" style="margin-top:1.2rem">Close</button>'); };

/* ============================== team ============================== */
var PERMS = [['work', 'Work assigned leads', 'Call, visit and log notes on businesses you assign'], ['outreach', 'Send outreach from their own Gmail', 'Runs the email campaign from their inbox'], ['book', 'Book shoots and meetings', 'Adds to the shared calendar'], ['clock', 'Hourly time clock', 'Clock in and out; hours feed their pay']];
function stats30(pid){ var since = Date.now() - 30 * 864e5, f = D.FEED.filter(function(x){ return x.who === pid && x.at >= since; });
  return { calls: f.filter(function(x){ return /call|visit|email/.test(x.kind); }).length, books: D.BOOK.filter(function(k){ return k.who === pid && k.at >= since && k.at < Date.now(); }).length,
    deals: D.CLIENTS.filter(function(c){ return c.by === pid && c.since >= since; }).length, rev: D.CLIENTS.filter(function(c){ return c.by === pid && c.since >= since; }).reduce(function(s, c){ return s + c.setup + c.monthly; }, 0) }; }
VIEWS.team = function(){
  var h = '<div class="pane-h rv"><div><div class="eyebrow">People and permissions</div><h1 class="display">Team</h1><p>New people start view-only. You turn on the rest.</p></div><button class="btn sm flame" data-act="invite" type="button">+ Invite</button></div>';
  h += '<div class="card rv" style="--i:1"><div class="card-h"><div class="eyebrow">Last 30 days</div></div><div class="scroll"><table class="t stack"><thead><tr><th>Person</th><th class="n">Calls, visits, emails</th><th class="n">Bookings</th><th class="n">Deals</th><th class="n">Revenue</th></tr></thead><tbody>' +
    D.TEAM.filter(function(p){ return p.status === 'active'; }).map(function(p){ var s = stats30(p.id); return '<tr><td data-l="Person"><div class="row" style="flex-wrap:nowrap"><div class="av sm' + (p.clockIn ? ' on' : '') + '">' + initials(p.name) + '</div><b>' + esc(p.name) + '</b></div></td><td class="n" data-l="Calls, visits">' + s.calls + '</td><td class="n" data-l="Bookings">' + s.books + '</td><td class="n" data-l="Deals">' + s.deals + '</td><td class="n" data-l="Revenue"><span class="amt">' + money(s.rev) + '</span></td></tr>'; }).join('') + '</tbody></table></div></div>';
  h += '<div class="g2" style="margin-top:12px">' + D.TEAM.filter(function(p){ return p.role !== 'owner'; }).map(function(p, i){
    var tags = '<span class="tag">View</span>' + PERMS.filter(function(x){ return p.perms[x[0]]; }).map(function(x){ return '<span class="tag wh">' + ({ work: 'Leads', outreach: 'Outreach', book: 'Booking', clock: 'Hourly' })[x[0]] + '</span>'; }).join('');
    var st = p.status === 'invited' ? 'Invite sent ' + ago(p.last) : p.clockIn ? '<span class="up">On the clock · ' + dur(p.clockIn) + '</span>' : 'Active ' + ago(p.last);
    return '<div class="card lift rv" style="--i:' + (2 + i) + '"><div class="sheen"></div><div class="row" style="flex-wrap:nowrap;gap:.9rem"><div class="av' + (p.clockIn ? ' on' : '') + '" style="width:48px;height:48px;font-size:1.2rem">' + initials(p.name) + '</div><div class="grow"><b class="h3">' + esc(p.name) + '</b><div class="faint small">' + esc(p.title) + ' · ' + st + '</div></div><button class="btn sm ghost" data-act="emp" data-p="' + p.id + '" type="button">Manage</button></div>' +
      '<div class="row" style="margin-top:.9rem;gap:.35rem">' + tags + '</div><div class="note" style="margin-top:.7rem">' + (p.towns.length ? 'Territory: ' + esc(p.towns.join(', ')) + (p.cats.length ? ' · ' + esc(p.cats.join(', ')) : '') : 'No territory set') + '</div></div>';
  }).join('') + '</div>';
  return h;
};
var EMP = { tab: 'access' };
function empHtml(p){
  var h = '<div class="row" style="flex-wrap:nowrap;gap:.9rem"><div class="av" style="width:52px;height:52px;font-size:1.3rem">' + initials(p.name) + '</div><div class="grow"><h2 style="margin:0">' + esc(p.name) + '</h2><div class="faint small">' + esc(p.title + ' · ' + p.email) + '</div></div><button class="iconbtn" data-act="close" aria-label="Close" type="button">' + ic('x') + '</button></div>';
  h += '<div class="tabsx">' + [['access', 'Access'], ['terr', 'Territory'], ['pay', 'Pay'], ['act', 'Activity']].map(function(t){ return '<button type="button" data-act="etab" data-t="' + t[0] + '" data-p="' + p.id + '" class="' + (EMP.tab === t[0] ? 'on' : '') + '">' + t[1] + '</button>'; }).join('') + '</div>';
  if (EMP.tab === 'access') {
    h += '<div class="perm lock"><div class="t"><b>View the app</b><small>Everyone can see stats, leads and the calendar</small></div><span class="tag">Always on</span></div>' +
      PERMS.map(function(x){ return '<div class="perm"><div class="t"><b>' + x[1] + '</b><small>' + x[2] + '</small></div><label class="switch"><input type="checkbox" data-act="perm" data-p="' + p.id + '" data-k="' + x[0] + '"' + (p.perms[x[0]] ? ' checked' : '') + ' aria-label="' + x[1] + '"><span></span></label></div>'; }).join('') +
      '<button class="btn sm danger" data-act="remove" data-p="' + p.id + '" type="button" style="margin-top:1.2rem">Remove from team</button>';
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
ACT.perm = function(a){ var p = P(a.getAttribute('data-p')), k = a.getAttribute('data-k'); p.perms[k] = a.checked ? 1 : 0; if (k === 'clock' && p.pay.hour) p.pay.hour.on = a.checked ? 1 : 0;
  p.role = PERMS.some(function(x){ return p.perms[x[0]]; }) ? 'staff' : 'viewer'; toast(first(p.name) + ': ' + PERMS.filter(function(x){ return x[0] === k; })[0][1].toLowerCase() + (a.checked ? ' on' : ' off')); if (view === 'team') rerender(); };
ACT.terr = function(a){ var p = P(a.getAttribute('data-p')), k = a.getAttribute('data-k'), v = a.getAttribute('data-v'), i = p[k].indexOf(v); if (i >= 0) p[k].splice(i, 1); else p[k].push(v); a.classList.toggle('on', i < 0); if (view === 'team') rerender(); };
ACT.topay = function(a){ PO.who = a.getAttribute('data-p'); closeAll(); go('payouts'); };
ACT.remove = function(a){ var p = P(a.getAttribute('data-p')); confirmBox('Remove ' + p.name + '?', 'They are signed out everywhere. Their history and pay records stay.', 'Remove', function(){ D.TEAM.splice(D.TEAM.indexOf(p), 1); closeAll(); toast(p.name + ' removed'); rerender(); }); };
ACT.invite = function(){
  openSheet('<h2>Invite someone</h2><p class="muted small">They get an email with a link to set their password. They start view-only.</p>' +
    '<label class="lb" for="ivN">Name</label><input class="txt" id="ivN" placeholder="Jordan Price"><label class="lb" for="ivE">Email</label><input class="txt" id="ivE" type="email" placeholder="jordan@email.com"><label class="lb" for="ivT">Job title</label><input class="txt" id="ivT" placeholder="Sales">' +
    '<div class="err" id="ivErr"></div><div class="row" style="margin-top:.6rem;flex-wrap:nowrap"><button class="btn ghost" data-act="close" style="flex:1" type="button">Cancel</button><button class="btn flame" data-act="sendinvite" style="flex:2" type="button">Send invite</button></div>');
};
ACT.sendinvite = function(){ var n = $('ivN').value.trim(), e = $('ivE').value.trim(); if (!n || !/.+@.+\..+/.test(e)) { $('ivErr').textContent = !n ? 'Add their name.' : 'Add a valid email.'; return; }
  D.TEAM.push({ id: 'p' + Date.now(), name: n, title: $('ivT').value.trim() || 'Team member', role: 'viewer', email: e, status: 'invited', last: Date.now(), perms: { work: 0, outreach: 0, book: 0, clock: 0 }, towns: [], cats: [], pay: { pct: { on: 0, v: 10 }, flat: { on: 0, v: 100 }, book: { on: 0, v: 25 }, hour: { on: 0, v: 15 } } });
  closeAll(); toast('Invite ready for ' + e + '. Sending happens in the real app.'); rerender(); };

/* ============================== settings ============================== */
VIEWS.controls = function(){
  var h = '<div class="pane-h rv"><div><div class="eyebrow">' + esc(ME.name) + '</div><h1 class="display">Settings</h1></div></div><div class="g2">';
  h += '<div><div class="card rv" style="--i:1"><div class="card-h"><div class="eyebrow">Notifications</div></div>' +
    '<div class="perm"><div class="t"><b>Phone notifications</b><small>Replies, bookings, deals. Works once the app is installed.</small></div><label class="switch"><input type="checkbox" data-act="push"' + (D.notif.push ? ' checked' : '') + ' aria-label="Phone notifications"><span></span></label></div>' +
    '<div class="perm"><div class="t"><b>Daily email summary</b><small>One short email each morning</small></div><select class="sel" data-act="none" id="emAt" aria-label="Summary time"><option>6:00 AM</option><option selected>7:00 AM</option><option>8:00 AM</option></select><label class="switch"><input type="checkbox" data-act="emsum"' + (D.notif.email ? ' checked' : '') + ' aria-label="Daily email summary"><span></span></label></div></div>' +
    '<div class="card rv" style="--i:2"><div class="card-h"><div class="eyebrow">App</div></div><div class="perm"><div class="t"><b>Install on this device</b><small>Home screen icon, full screen, notifications</small></div><button class="btn sm flame" data-act="install" type="button">How</button></div>' +
    '<div class="perm"><div class="t"><b>Password</b><small>Signed in as ' + esc(ME.email) + '</small></div><button class="btn sm ghost" data-act="soonpw" type="button">Change</button></div></div>';
  if (isOwner()) h += '<div class="card rv" style="--i:3"><div class="card-h"><div class="eyebrow">Guest view</div><label class="switch"><input type="checkbox" data-act="guest"' + (D.guestOn ? ' checked' : '') + ' aria-label="Guest view on"><span></span></label></div><p class="muted small">Anyone with the link sees totals and trends only.</p>' +
    '<div class="linkbox" style="margin-top:.8rem"><code>app.localliftwebmarketing.com/guest</code><button class="btn sm ghost" data-act="copyg" type="button">Copy</button></div></div>';
  h += '</div>';
  if (isOwner()) {
    h += '<div><div class="card rv" style="--i:4"><div class="card-h"><div class="eyebrow">Connections</div></div>' +
      [['Gmail engine', 'Writes drafts and tracks replies · localliftwebsm@gmail.com', '<span class="tag wh">Connected</span>'],
       ['Google business search', D.google.used + ' of ' + fmtN(D.google.cap) + ' free searches this month. Hard limit, never charges.', '<span class="tag wh">Connected</span>'],
       ['AI writer (Gemini)', D.ai.used + ' of ' + D.ai.cap + ' emails written today', '<span class="tag wh">Connected</span>'],
       ['Database (Supabase)', 'Live updates and logins', '<span class="tag dash">Backend phase</span>'],
       ['Phone notifications', 'Push service', '<span class="tag dash">Backend phase</span>']].map(function(r){ return '<div class="perm"><div class="t"><b>' + r[0] + '</b><small>' + r[1] + '</small></div>' + r[2] + '</div>'; }).join('') + '</div>' +
      '<div class="card rv" style="--i:5"><div class="card-h"><div class="eyebrow">Business info in emails</div></div><dl class="kv2"><dt>Name</dt><dd>Robert Wallace</dd><dt>Business</dt><dd>Local Lift Web</dd><dt>Phone</dt><dd>(985) 400-7595</dd><dt>Email</dt><dd>localliftweb@gmail.com</dd><dt>Website</dt><dd>localliftwebmarketing.com</dd><dt>Instagram</dt><dd>@localliftweb</dd><dt>Address</dt><dd>Covington, LA (full address in every email, as the law requires)</dd></dl></div>' +
      '<div class="card rv" style="--i:6"><div class="card-h"><div class="eyebrow">Data</div></div><div class="perm"><div class="t"><b>Copy all businesses</b><small>As CSV, ready for a spreadsheet</small></div><button class="btn sm ghost" data-act="csv" type="button">Copy CSV</button></div></div></div>';
  }
  return h + '</div>';
};
ACT.push = function(a){ if (!a.checked) { D.notif.push = false; toast('Phone notifications off'); return; } a.checked = false;
  openSheet('<h2>Turn on phone notifications</h2><p class="muted">On iPhone, notifications only work after the app is on your home screen.</p><div class="steps"><div>Install the app (Settings › Install).</div><div>Open it from the home screen icon.</div><div>Tap Allow when it asks to send notifications.</div></div>' +
    '<div class="row" style="margin-top:1.2rem;flex-wrap:nowrap"><button class="btn ghost" data-act="close" style="flex:1" type="button">Later</button><button class="btn flame" data-act="pushok" style="flex:2" type="button">I’ve installed it</button></div>'); };
ACT.pushok = function(){ D.notif.push = true; closeAll(); toast('Phone notifications on (the real prompt comes from your phone)'); rerender(); };
ACT.emsum = function(a){ D.notif.email = a.checked; toast(a.checked ? 'Daily summary on' : 'Daily summary off'); };
ACT.guest = function(a){ D.guestOn = a.checked; toast(a.checked ? 'Guest view on' : 'Guest view off'); };
ACT.copyg = function(){ copyText('https://app.localliftwebmarketing.com/guest').then(function(ok){ toast(ok ? 'Guest link copied' : 'Could not copy', !ok); }); };
ACT.soonpw = function(){ toast('Password changes go through the login system in the backend phase'); };
ACT.csv = function(){ var rows = [['Business', 'Type', 'Town', 'Phone', 'Website status', 'Website', 'Rating', 'Reviews']].concat(D.biz.map(function(b){ return [b.name, b.cat, b.town, b.phone, WSL[b.ws], b.site || '', b.rating, b.reviews]; }));
  copyText(rows.map(function(r){ return r.map(function(c){ c = String(c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(','); }).join('\n')).then(function(ok){ toast(ok ? D.biz.length + ' businesses copied as CSV' : 'Could not copy', !ok); }); };
function openInstall(){
  openSheet('<h2>Install LLW</h2><p class="muted small">Free. No app store. Updates on its own.</p><div class="tabsx" id="instTabs"><button class="on" type="button" data-i="ios">iPhone</button><button type="button" data-i="and">Android</button><button type="button" data-i="pc">Computer</button></div><div id="instBody"></div><button class="btn ghost block" data-act="close" type="button" style="margin-top:1.2rem">Done</button>');
  var S = { ios: ['Open app.localliftwebmarketing.com in Safari.', 'Tap the Share button.', 'Tap Add to Home Screen, then Add.'], and: ['Open the app link in Chrome.', 'Tap Install app when it pops up, or the ⋮ menu › Install app.', 'Open LLW from your home screen.'], pc: ['Open the app link in Chrome or Edge.', 'Click the install icon at the right end of the address bar.', 'LLW opens in its own window, with a dock or taskbar icon.'] };
  function show(k){ $('instBody').innerHTML = '<div class="steps">' + S[k].map(function(s){ return '<div>' + esc(s) + '</div>'; }).join('') + '</div>'; each($('instTabs').querySelectorAll('button'), function(b){ b.classList.toggle('on', b.getAttribute('data-i') === k); }); }
  $('instTabs').addEventListener('click', function(e){ var b = e.target.closest('button[data-i]'); if (b) show(b.getAttribute('data-i')); }); show(/Android/i.test(navigator.userAgent) ? 'and' : /iPhone|iPad/i.test(navigator.userAgent) ? 'ios' : 'pc');
}
function openMore(){
  var items = [['campaign', 'Campaign', 'sliders'], ['calendar', 'Calendar', 'cal']].concat(isOwner() ? [['clients', 'Clients', 'money'], ['team', 'Team', 'team'], ['payouts', 'Payouts', 'wallet']] : []).concat([['controls', 'Settings', 'gear']]);
  openSheet('<h2>More</h2><div class="moregrid">' + items.map(function(i){ return '<button type="button" data-go="' + i[0] + '" class="' + (view === i[0] ? 'on' : '') + '">' + ic(i[2]) + i[1] + '</button>'; }).join('') +
    '<button type="button" data-act="install">' + ic('dl') + 'Install</button><button type="button" data-act="moreguest">' + ic('eye') + 'Guest view</button><button type="button" data-act="moreout">' + ic('out') + 'Sign out</button></div>');
}
ACT.moreguest = function(){ closeAll(); setRole('guest'); };
ACT.moreout = function(){ closeAll(); showScreen('v-login'); buildRadar(); };

/* ============================== live updates ============================== */
function pushFeed(f){ f.at = Date.now(); D.FEED.unshift(f); var el = $('feed'); if (el && (!el.closest('#v-home') || isOwner() || ROLE === 'viewer' || f.who === ME.id)) { var tmp = document.createElement('div'); tmp.innerHTML = feedRow(f, true); el.insertBefore(tmp.firstChild, el.firstChild); while (el.children.length > FEEDN) el.removeChild(el.lastChild); }
  var ld = $('liveDot'); if (ld) { ld.classList.remove('flash'); void ld.offsetWidth; ld.classList.add('flash'); } }
var POOL = [function(){ var b = D.pick(D.biz.filter(function(x){ return x.assignee === 'jamie'; }).concat(D.biz.slice(0, 3))); pushFeed({ who: 'jamie', kind: 'call', text: D.pick(['called', 'visited', 'emailed']), biz: b.id }); },
  function(){ var b = D.pick(D.biz); pushFeed({ who: 'marcus', kind: 'booking', text: D.pick(['uploaded photos for', 'finished a photoshoot at', 'is on the way to']), biz: b.id }); },
  function(){ var b = D.pick(D.biz.filter(function(x){ return x.status === 'outreach' && !x.replied; })); if (!b) return; b.replied = 'Replied';
    D.ALERTS.unshift({ id: 'a' + Date.now(), biz: b.id, status: 'Replied', text: D.pick(['Yes, I’d love to see a mockup. When can you send it?', 'Interesting. What would this cost us?', 'Can you call me tomorrow afternoon?']), at: Date.now(), seen: false });
    buildNav(); if (isOwner() || can('outreach')) toast('New reply from ' + b.name); pushFeed({ who: 'robert', kind: 'email', text: 'got a reply from', biz: b.id }); if (view === 'alerts') rerender(); }];
setInterval(function(){ if (document.hidden || screen !== 'app' || document.querySelector('.sheet.on')) return; D.pick(POOL)(); }, 11000);
setInterval(function(){ var c = $('clockT'); if (c && ME.clockIn) c.textContent = dur(ME.clockIn); }, 20000);

/* ============================== start ============================== */
buildRadar();
var startV = (location.hash || '').slice(1);
setRole('owner', true);
if (VIEWS[startV]) go(startV);
window.addEventListener('hashchange', function(){ var v = location.hash.slice(1); if (VIEWS[v] && v !== view && screen === 'app') go(v); });
setTimeout(function(){ segKnob($('roleSeg')); markNav(); }, 60);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(function(){ segKnob($('roleSeg')); markNav(); });
}
