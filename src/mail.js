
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
