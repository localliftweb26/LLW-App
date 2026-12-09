/* ============================== LLW APP LINK ==============================
   Connects this Gmail engine to the LLW app (app.localliftwebmarketing.com).
   - appPull (5am daily): takes genuine local leads with an email from the app into the Leads tab
   - appWrite (hourly): AI writes first emails, using the newest free Gemini models
   - appPush (every 15 min): sends draft, sent and reply status back to the app; replies alert your phone
   - appSummary (7:15am daily): emails you the daily summary
   Run linkApp() once from the editor. The engine keeps working in Gmail exactly as before. */
const APP_LINK = {
  URL: 'https://hyxqxmdmwcqbaojjwldd.supabase.co/functions/v1/engine',
  KEY: 'sb_publishable_ZXbSQEr2ijiAVJyW4D_cSg_LvSgvYDc',   // public app key (safe to share)
};

function appGuard_(e) { if (typeof guardJob_ === 'function') guardJob_(e); }
function appCall_(action, body) {
  const secret = PropertiesService.getScriptProperties().getProperty('APP_SECRET') || '';
  const res = UrlFetchApp.fetch(APP_LINK.URL, {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { apikey: APP_LINK.KEY, authorization: 'Bearer ' + APP_LINK.KEY, 'x-engine-secret': secret },
    payload: JSON.stringify(Object.assign({ action: action }, body || {})),
  });
  const code = res.getResponseCode(), txt = res.getContentText();
  if (code >= 300) throw new Error('App ' + action + ' failed (' + code + '): ' + txt.slice(0, 200));
  return JSON.parse(txt);
}

// Run once. Makes this engine's own secret, registers it with the app, and swaps in the app-linked jobs.
function linkApp() {
  const p = PropertiesService.getScriptProperties();
  const secret = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  p.setProperty('APP_SECRET', secret);
  appCall_('register', { secret: secret });
  appCall_('ping');
  const swap = ['findLeads', 'writePitches', 'appPull', 'appWrite', 'appPush', 'appSummary', 'appModels'];
  ScriptApp.getProjectTriggers().forEach(t => { if (swap.indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('appPull').timeBased().everyDays(1).atHour(5).inTimezone(CFG.TZ).create();
  ScriptApp.newTrigger('appWrite').timeBased().everyHours(1).create();
  ScriptApp.newTrigger('appPush').timeBased().everyMinutes(15).create();
  ScriptApp.newTrigger('appSummary').timeBased().everyDays(1).atHour(7).nearMinute(15).inTimezone(CFG.TZ).create();
  ScriptApp.newTrigger('appModels').timeBased().everyWeeks(1).onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(4).inTimezone(CFG.TZ).create();
  addMissingCols_('Leads', ['AppId', 'AppSync']);
  const a = appModels(), b = appPull(), c = appPush();
  log_('linkApp', 'Linked to the LLW app. ' + [a, b, c].join(' · '));
  return [a, b, c].join(' · ');
}

// Picks the newest free Gemini models this key can use (Google retires model names over time).
function appModels() {
  const p = PropertiesService.getScriptProperties(), key = p.getProperty('GEMINI_API_KEY');
  if (!key) return 'AI key not set yet';
  const res = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=300&key=' + encodeURIComponent(key), { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) return 'Could not list AI models (' + res.getResponseCode() + ')';
  const names = (JSON.parse(res.getContentText()).models || [])
    .filter(m => (m.supportedGenerationMethods || []).indexOf('generateContent') >= 0)
    .map(m => String(m.name).replace('models/', ''))
    .filter(n => /^gemini-/.test(n) && /flash/.test(n) && !/image|tts|audio|live|thinking|exp|embed|native|computer|robotics/.test(n));
  const ver = n => parseFloat((n.match(/gemini-(\d+(?:\.\d+)?)/) || [])[1]) || 0;
  const rank = n => (n === 'gemini-2.5-flash-lite' ? -100 : n === 'gemini-2.5-flash' ? -90 : 0) + (/lite/.test(n) ? 0 : 20) + (/preview|latest/.test(n) ? 40 : 0) - ver(n);
  const pick = names.sort((x, y) => rank(x) - rank(y)).slice(0, 4);
  if (!pick.length) return 'No usable AI models found';
  p.setProperty('ai_models', JSON.stringify(pick));
  return 'AI models: ' + pick.join(', ');
}
function useModels_() {
  try { const m = JSON.parse(PropertiesService.getScriptProperties().getProperty('ai_models') || '[]'); if (m.length) CFG.AI_MODELS.splice(0, CFG.AI_MODELS.length, ...m); } catch (e) { }
}
function appWrite(e) { appGuard_(e); useModels_(); return writePitches_(); }

// Brings in genuine local leads (chains already filtered out by the app) that have an email.
function appPull(e) {
  appGuard_(e);
  return withLock_(() => {
    addMissingCols_('Leads', ['AppId', 'AppSync']);
    const t = readTable_('Leads'), I = t.idx;
    const have = t.rows.map(r => String(r[I.AppId] || '')).filter(x => x && x !== '-');
    const seen = new Set(t.rows.map(r => keyFor_(r[I.Website], r[I.Business], r[I.Phone])));
    const want = Math.min(200, Math.max(20, S_().newPerDay * 2));
    const got = appCall_('pull', { limit: want, have: have.slice(-3000) });
    const now = new Date(), rows = [];
    (got.leads || []).forEach(l => {
      const k = keyFor_(l.website, l.name, l.phone);
      if (seen.has(k)) return; seen.add(k);
      const o = { ID: 'L' + Utilities.getUuid().slice(0, 8), Source: 'LLW App', Business: l.name, Category: l.category, Town: l.town, Address: l.address,
        Phone: l.phone, Website: l.website || '', Email: l.email || '', Status: 'New', Step: 0, AddedAt: now, AppId: l.id };
      rows.push(t.header.map(h => o[h] !== undefined ? o[h] : ''));
    });
    appendRows_('Leads', rows);
    const msg = rows.length + ' leads from the app';
    log_('appPull', msg);
    return msg;
  });
}

// Sends status changes (drafted, sent, replied, unsubscribed...) and campaign numbers to the app.
function appPush(e) {
  appGuard_(e);
  return withLock_(() => {
    addMissingCols_('Leads', ['AppId', 'AppSync']);
    const t = readTable_('Leads'), I = t.idx;
    const iso = d => d instanceof Date && !isNaN(d) ? d.toISOString() : (d ? String(d) : null);
    // link older engine leads to the same businesses in the app (by phone or website)
    const unlinked = t.rows.filter(r => !r[I.AppId]).slice(0, 400);
    if (unlinked.length) {
      const m = appCall_('match', { rows: unlinked.map(r => ({ key: r[I.ID], name: r[I.Business], phone: r[I.Phone], website: r[I.Website] })) });
      const by = {}; (m.matches || []).forEach(x => by[x.key] = x.app_id);
      unlinked.forEach(r => { r[I.AppId] = by[r[I.ID]] || '-'; });
      writeCols_(t, ['AppId']);
    }
    const changed = [];
    t.rows.forEach(r => {
      if (!r[I.AppId] || r[I.AppId] === '-') return;
      const fp = [r[I.Status], r[I.Step], iso(r[I.LastSentAt]), iso(r[I.RepliedAt]), r[I.Interested]].join('|');
      if (fp === String(r[I.AppSync] || '')) return;
      changed.push({ r: r, fp: fp, row: { app_id: r[I.AppId], status: String(r[I.Status] || ''), step: Number(r[I.Step] || 0), last_sent_at: iso(r[I.LastSentAt]),
        replied_at: iso(r[I.RepliedAt]), reply: String(r[I.Reply] || '').slice(0, 280), interested: String(r[I.Interested] || '') } });
    });
    const out = appCall_('sync', { rows: changed.slice(0, 1500).map(c => c.row), campaign: campaign_(t) });
    changed.slice(0, 1500).forEach(c => { c.r[I.AppSync] = c.fp; });
    writeCols_(t, ['AppSync']);
    if (out.cmd && typeof out.cmd.paused === 'boolean') {
      PropertiesService.getScriptProperties().setProperty('set_paused', String(out.cmd.paused));
      log_('app', out.cmd.paused ? 'Campaign paused from the app' : 'Campaign resumed from the app');
    }
    return (out.changed || 0) + ' updates sent to the app';
  });
}

function campaign_(t) {
  const p = PropertiesService.getScriptProperties(), set = S_(), vt = readVariants_(), st = computeStats_(t, vt), I = t.idx;
  const day = Utilities.formatDate(new Date(), 'America/Los_Angeles', 'yyyy-MM-dd');
  return {
    on: !set.paused, drafts: t.rows.filter(r => r[I.DraftId]).length,
    ai: { on: !!p.getProperty('GEMINI_API_KEY'), used: p.getProperty('ai_day') === day ? Number(p.getProperty('ai_used') || 0) : 0, cap: set.aiPerDay, status: p.getProperty('ai_status') || '' },
    limits: { newPerDay: set.newPerDay, maxPerDay: set.maxPerDay, f1: set.followup1, f2: set.followup2, ai: set.aiPerDay },
    variants: vt.list.map(v => { const s = st[v.id] || {}; return { id: v.id, step: Number(v.step), on: v.status === 'Active' ? 1 : 0, offer: v.notes || v.brief || '', subject: v.subject || '',
      sent: s.sent || 0, replies: s.replies || 0, positive: s.positive || 0, pending: s.pending || 0 }; }),
    updated: new Date().toISOString(),
  };
}

// Daily summary email to the owner (turn it off in the app: Settings › Daily email summary).
function appSummary(e) {
  appGuard_(e);
  const s = appCall_('summary');
  if (!s.send || !(s.to || []).length) return 'Summary is off';
  const from = Session.getEffectiveUser().getEmail();
  Gmail.Users.Messages.send({ raw: mime_(from, s.to.join(', '), s.subject, s.text) }, 'me');
  log_('appSummary', 'sent to ' + s.to.join(', '));
  return 'Summary sent to ' + s.to.join(', ');
}

// Once AI is on: swaps unsent first-email drafts that used template text for fresh AI-written ones.
function redoDraftsWithAi() {
  return withLock_(() => {
    const t = readTable_('Leads'), I = t.idx; let n = 0;
    t.rows.forEach(r => {
      if (r[I.Status] === 'Drafted' && Number(r[I.Step] || 0) === 0 && r[I.DraftId] && (!r[I.Pitch] || r[I.Pitch] === '#backup')) {
        removeDraft_(r[I.DraftId]); r[I.DraftId] = ''; r[I.Status] = 'Ready'; r[I.Pitch] = ''; r[I.PitchSubject] = ''; n++;
      }
    });
    writeCols_(t, ['DraftId', 'Status', 'Pitch', 'PitchSubject']);
    log_('redoDraftsWithAi', n + ' template drafts removed; AI rewrites them, then new drafts are made');
    return n + ' drafts queued for AI';
  });
}
