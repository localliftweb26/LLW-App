// Website checker: decides Has website / No website / Needs check for one business, with evidence.
// Plain JS so it runs in Supabase Edge (Deno) and in Node tests.
// Rule: "No website" only when no listing anywhere shows one AND every likely address was checked and isn't theirs.
// Anything we can't settle is "Needs check"; we never guess.

const BOT_UA = 'Mozilla/5.0 (compatible; LLWSiteCheck/1.1; +https://localliftwebmarketing.com)';
const BROWSER_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
// Profiles on other platforms: not a site of their own
const SOCIAL = /(^|\.)(facebook\.com|fb\.com|fb\.me|instagram\.com|twitter\.com|x\.com|tiktok\.com|youtube\.com|linkedin\.com|pinterest\.com|linktr\.ee|linkin\.bio|beacons\.ai|yelp\.com|nextdoor\.com|yellowpages\.com|superpages\.com|mapquest\.com|google\.com|goo\.gl|g\.page|business\.site|bbb\.org|angi\.com|angieslist\.com|homeadvisor\.com|thumbtack\.com|houzz\.com|porch\.com|buildzoom\.com|tripadvisor\.com|opentable\.com|resy\.com|doordash\.com|ubereats\.com|grubhub\.com|toasttab\.com|zillow\.com|realtor\.com|homes\.com|trulia\.com|apartments\.com|booksy\.com|vagaro\.com|styleseat\.com|schedulicity\.com|fresha\.com|groupon\.com|alignable\.com|manta\.com|chamberofcommerce\.com|loopnet\.com|zocdoc\.com|healthgrades\.com|vitals\.com|webmd\.com|sharecare\.com|psychologytoday\.com|kareo\.com|tebra\.com|ratemds\.com|wellness\.com|avvo\.com|justia\.com|findlaw\.com|lawyers\.com|martindale\.com|birdeye\.com|hotfrog\.com|merchantcircle\.com|citysearch\.com|carfax\.com|cars\.com|cargurus\.com|indeed\.com)$/i;
// A page on a franchise, brokerage or hospital-system site: not a site of their own
const CORP = /(^|\.)(statefarm\.com|allstate\.com|allstateinsurance\.com|farmersagent\.com|farmers\.com|edwardjones\.com|nationwide\.com|amfam\.com|libertymutual\.com|progressive\.com|geico\.com|kw\.com|kwrealty\.com|remax\.com|coldwellbanker\.com|coldwellbankerhomes\.com|century21\.com|exprealty\.com|bhhs\.com|bhhs-preferred\.com|compass\.com|sothebysrealty\.com|latterblum\.com|primerica\.com|ameriprise\.com|raymondjames\.com|wellsfargoadvisors\.com|morganstanley\.com|hrblock\.com|jacksonhewitt\.com|libertytax\.com|servpro\.com|servicemaster\.com|mollymaid\.com|mrrooter\.com|twomenandatruck\.com|sportclips\.com|greatclips\.com|supercuts\.com|heartlanddental\.com|aspendental\.com|ochsner\.org|lcmchealth\.org|sttammany\.health)$/i;
const PARKED = /(this domain (is|may be) for sale|buy this domain|domain is parked|parked free|parkingcrew|sedoparking|hugedomains|afternic|dan\.com\/|godaddy\.com\/domainsearch|account (has been )?suspended|this account has been suspended|default web site page|welcome to nginx|apache2 (ubuntu|debian) default page|it works!<\/h1>|index of \/<\/title>|website coming soon|site is under construction|future home of|domain has expired|this domain has expired)/i;
// Bot-check pages (Cloudflare etc.): the site is live but won't show itself to a robot
const CHALLENGE = /(<title>\s*just a moment\.\.\.|cf-browser-verification|challenge-platform|_cf_chl_|attention required! \| cloudflare|ddos-guard|sucuri website firewall|incapsula incident)/i;
// Franchise agents and brokerage members: their web page lives on the company site
const CORP_NAME = /\b(allstate|state farm|farmers insurance|edward jones|keller williams|re\/?max|coldwell banker|century 21|exp realty|berkshire hathaway|latter (&|and) blum|primerica|h ?& ?r block|jackson hewitt|liberty tax|servpro|sport clips|great clips|supercuts|nationwide insurance|american family insurance|shelter insurance|farm bureau|country financial|northwestern mutual|new york life|massmutual)\b/i;
const TOWN_WORDS = /\b(covington|mandeville|slidell|madisonville|pearl river|lacombe|abita springs|abita|folsom|bush|sun|talisheek|goodbee|la|louisiana)\b/gi;
const FREE_MAIL = /^(gmail|yahoo|ymail|hotmail|outlook|live|msn|aol|icloud|me|mac|att|bellsouth|charter|cox|comcast|earthlink|protonmail|proton|zoho|gmx|mail|yandex)\./i;
const STOP = new Set(['llc', 'inc', 'co', 'corp', 'company', 'the', 'and', 'of', 'ltd', 'pllc', 'pc', 'dba', 'la', 'louisiana', 'services', 'service', 'group']);
const SOURCE_NAMES = { meta: 'Facebook', Microsoft: 'Bing', Foursquare: 'Foursquare', BrightQuery: 'business registry', OpenStreetMap: 'OpenStreetMap' };

export function host(u) { try { return new URL(/^https?:/i.test(u) ? u : 'http://' + u).hostname.replace(/^www\./, '').toLowerCase(); } catch (e) { return ''; } }
const isProfile = h => SOCIAL.test(h);
const isCorp = h => CORP.test(h);
function digits(s) { return String(s || '').replace(/\D/g, ''); }
function phone10(p) { const d = digits(p); return d.length === 11 && d[0] === '1' ? d.slice(1) : d.length === 10 ? d : ''; }
export function words(name) { return String(name || '').toLowerCase().replace(/&/g, ' and ').replace(/['’]/g, '').split(/[^a-z0-9]+/).filter(w => w.length >= 3 && !STOP.has(w)); }
function slug(s) { return String(s || '').toLowerCase().replace(/&/g, 'and').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ''); }
function textOf(html) { return html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#?\w+;/g, ' ').replace(/\s+/g, ' ').toLowerCase(); }
const secs = ms => Math.round(ms / 100) / 10;
function list(a, n) { return a.slice(0, n).join(', ') + (a.length > n ? ' and ' + (a.length - n) + ' more' : ''); }

async function fetchOnce(url, ua, ms) {
  const t0 = Date.now(), ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { redirect: 'follow', signal: ctl.signal, headers: { 'user-agent': ua, accept: 'text/html,application/xhtml+xml,*/*;q=0.8', 'accept-language': 'en-US,en;q=0.9' } });
    const ct = r.headers.get('content-type') || '';
    let html = '';
    if (/html|text/i.test(ct) || !ct) html = (await r.text()).slice(0, 300000);
    return { ok: r.status < 400, status: r.status, url: r.url || url, ms: Date.now() - t0, html };
  } catch (e) {
    return { ok: false, status: 0, url, ms: Date.now() - t0, html: '', error: e && e.name === 'AbortError' ? 'timed out' : 'could not connect' };
  } finally { clearTimeout(tm); }
}
// Many small-business hosts block robots; if refused, ask again the way a normal browser would.
export async function load(url, ms = 9000) {
  let r = await fetchOnce(url, BOT_UA, ms);
  if (!r.ok && [401, 403, 406, 429, 503].indexOf(r.status) >= 0) { const r2 = await fetchOnce(url, BROWSER_UA, ms); if (r2.ok || r2.status !== r.status) r = r2; }
  return r;
}
// true = has an address, false = domain doesn't exist, null = couldn't tell
export async function resolves(h) {
  const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 5000);
  try {
    const r = await fetch('https://cloudflare-dns.com/dns-query?name=' + encodeURIComponent(h) + '&type=A', { headers: { accept: 'application/dns-json' }, signal: ctl.signal });
    if (!r.ok) return null;
    const j = await r.json();
    if (j.Status === 3) return false;  // NXDOMAIN
    return (j.Answer || []).some(a => a.type === 1 || a.type === 5);
  } catch (e) { return null; } finally { clearTimeout(tm); }
}

// Does this page belong to this business?
export function matches(b, page) {
  const html = page.html || '', text = textOf(html);
  const p = phone10(b.phone), phones = new Set();
  (html.match(/\(?\b\d{3}\)?[\s.\- ]{0,3}\d{3}[\s.\- ]{0,3}\d{4}\b/g) || []).forEach(x => phones.add(digits(x).slice(-10)));
  (html.match(/tel:\+?1?[\d\-\s().%20]{10,24}/gi) || []).forEach(x => phones.add(digits(x.replace(/%20/g, '')).slice(-10)));
  const phoneHit = !!p && phones.has(p);
  const ws = words(b.name);
  const title = ((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '').toLowerCase();
  const found = ws.filter(w => text.includes(w));
  const nameHit = ws.length >= 2 ? found.length / ws.length >= 0.67 : ws.length === 1 ? (title.includes(ws[0]) || text.split(ws[0]).length > 3) : false;
  const titleHit = ws.length ? ws.filter(w => title.includes(w)).length >= Math.min(2, ws.length) : false;
  const town = String(b.town || '').toLowerCase();
  const street = String(b.address || '').toLowerCase().match(/^(\d{2,6})\s+([a-z]{3,})/);
  const locHit = (!!town && text.includes(town)) || (!!b.zip && text.includes(String(b.zip))) || (!!street && text.includes(street[1] + ' ' + street[2])) || /northshore|st\.? tammany/.test(text);
  return { phoneHit, nameHit, titleHit, locHit, any: phoneHit || nameHit };
}

function quality(page) {
  const html = page.html || '';
  const years = (html.match(/(?:©|&copy;|copyright)\s*(?:\d{4}\s*[-–]\s*)?(20\d\d)/gi) || []).map(s => Number(s.match(/20\d\d/g).pop()));
  const year = years.length ? Math.max.apply(null, years) : null;
  const q = { https: /^https:/i.test(page.url), mobile: /<meta[^>]+name=["']?viewport/i.test(html), speed: secs(page.ms), year: year };
  q.score = Math.max(8, 100 - (q.https ? 0 : 25) - (q.mobile ? 0 : 30) - (q.speed > 4 ? 15 : q.speed > 2.5 ? 7 : 0) - (year && year < 2020 ? 15 : year && year < 2023 ? 5 : 0));
  return q;
}
function extras(page, siteHost) {
  const html = page.html || '', out = {};
  const mails = (html.match(/mailto:([^"'?\s>]+)/gi) || []).map(m => { try { return decodeURIComponent(m.slice(7)).toLowerCase(); } catch (e) { return ''; } })
    .concat((html.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi) || []).map(m => m.toLowerCase()))
    .filter(m => m && !/\.(png|jpe?g|gif|webp|svg)$/.test(m) && !/(example|sentry|wixpress|godaddy|domain|email)\.(com|io)$/.test(m));
  const own = mails.find(m => m.endsWith('@' + siteHost)) || mails[0];
  if (own) out.email = own;
  const ig = html.match(/https?:\/\/(www\.)?instagram\.com\/([a-z0-9_.]{2,30})/i);
  if (ig && !/^(p|reel|reels|explore|accounts|stories)$/i.test(ig[2])) out.instagram = 'https://instagram.com/' + ig[2];
  const fb = html.match(/https?:\/\/(www\.)?facebook\.com\/[a-z0-9_.\-\/]{3,80}/i);
  if (fb && !/sharer|plugins|dialog|tr\?/i.test(fb[0])) out.facebook = fb[0];
  return out;
}
function guesses(b) {
  const clean = String(b.name || '').replace(/[,(].*$/, '').replace(TOWN_WORDS, ' ');
  const base = slug(clean), ws = words(clean), noStop = ws.join(''), town = slug(b.town);
  const full = slug(String(b.name || '').replace(/[,(].*$/, '')), fullNoStop = words(String(b.name || '').replace(/[,(].*$/, '')).join('');
  const names = [base, noStop, full, fullNoStop, noStop && town ? noStop + town : '', base.replace(/and/g, ''), ws.length > 2 ? ws.slice(0, 2).join('') : ''];
  const set = new Set();
  names.forEach(s => { if (s && s.length >= 4 && s.length <= 40) { set.add(s + '.com'); set.add(s + '.net'); } });
  (b.source_emails || []).forEach(e => { const d = String(e).split('@')[1]; if (d && !FREE_MAIL.test(d)) set.add(d.toLowerCase().replace(/^www\./, '')); });
  return { list: Array.from(set).slice(0, 13), exact: new Set([base, noStop, full, fullNoStop].filter(Boolean)) };
}
// Phone often sits on a contact or location page: look at up to 2 of those on the same site
async function deeper(b, page) {
  const h = host(page.url), town = String(b.town || '').toLowerCase(), seen = new Set(), out = [];
  const re = /<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]{0,120}?)<\/a>/gi; let m;
  while ((m = re.exec(page.html || '')) && out.length < 2) {
    let u; try { u = new URL(m[1], page.url).href; } catch (e) { continue; }
    if (host(u) !== h || seen.has(u) || u === page.url) continue;
    const label = (m[1] + ' ' + m[2]).toLowerCase();
    if ((town && label.includes(town)) || /contact|location|find-us|visit|about/.test(label)) { seen.add(u); out.push(u); }
  }
  for (const u of out) { const p = await load(u, 7000); if (p.ok && matches(b, p).phoneHit) return p; }
  return null;
}
function nameInHost(b, h) { const d = h.replace(/\.[a-z]+$/, '').replace(/[^a-z0-9]/g, ''); return words(b.name).some(w => w.length >= 4 && d.includes(w)); }
async function tryUrl(u) {
  const h = host(u);
  let page = await load(/^https?:/i.test(u) ? u : 'https://' + h);
  if (!page.ok) { const p2 = await load((/^https:/i.test(page.url) ? 'http://' : 'https://') + h); if (p2.ok) page = p2; }
  if (!page.ok && !/^www\./.test(h)) { const p3 = await load('https://www.' + h); if (p3.ok) page = p3; }
  return page;
}

export async function checkBusiness(b) {
  const ev = [];
  const own = b.source_websites || [];
  const all = own.concat((b.related_websites || []).filter(u => own.indexOf(u) < 0));
  const listed = all.map(u => ({ u, h: host(u), related: own.indexOf(u) < 0 })).filter(x => x.h);
  const real = listed.filter(x => !isProfile(x.h) && !isCorp(x.h));
  const corp = listed.filter(x => isCorp(x.h) && !x.related);
  let fb = (b.socials || []).find(s => /facebook\.com/i.test(s)) || null, ig = (b.socials || []).find(s => /instagram\.com/i.test(s)) || null;
  const done = (status, website, q, more) => Object.assign({ website_status: status, website: website || null, website_evidence: ev, quality: q || null, facebook: fb, instagram: ig }, more || {});
  const has = (page, how) => {
    const h = host(page.url), ex = extras(page, h);
    if (ex.facebook && !fb) fb = ex.facebook; if (ex.instagram && !ig) ig = ex.instagram;
    ev.push({ k: 'ok', t: 'Page loads', d: 'Opened in ' + secs(page.ms) + 's' });
    ev.push({ k: 'ok', t: 'Same business', d: how });
    return done('has', h, quality(page), ex.email ? { email: ex.email, email_source: 'Their website' } : {});
  };

  // 1. Websites listed for them (or for another listing with the same phone number)
  const dead = [], relatedSeen = [];
  for (const x of real.slice(0, 4)) {
    const page = await tryUrl(x.u);
    const fh = host(page.url);
    if (!page.ok && CHALLENGE.test(page.html) && !x.related && nameInHost(b, x.h)) {
      ev.push({ k: 'ok', t: 'Listed in business data', d: x.h + ' is listed for them and carries their name' });
      ev.push({ k: 'ok', t: 'Site is live', d: 'It answers behind a bot check, so we couldn’t score it' });
      return done('has', x.h, null, { reason: 'protected' });
    }
    if (!page.ok) { if (!x.related) dead.push({ h: x.h, why: CHALLENGE.test(page.html) ? 'live, but behind a bot check' : page.status ? 'error ' + page.status : page.error }); continue; }
    if (PARKED.test(page.html)) { if (!x.related) dead.push({ h: x.h, why: 'parked or placeholder page' }); continue; }
    if (isProfile(fh) || isCorp(fh)) { if (!x.related) dead.push({ h: x.h, why: 'forwards to ' + fh }); continue; }
    const m = matches(b, page);
    if (m.phoneHit || (m.nameHit && !x.related) || (m.nameHit && m.locHit)) {
      ev.push({ k: 'ok', t: x.related ? 'Listed under a related listing' : 'Listed in business data', d: x.h + (x.related ? ' is listed for another listing with their phone number' : ' is listed for them') });
      return has(page, m.phoneHit ? 'Their phone number is on the site' : 'Their name' + (m.locHit ? ' and town are' : ' is') + ' on the site');
    }
    if (!x.related && m.nameHit) { const p2 = await deeper(b, page); if (p2) { ev.push({ k: 'ok', t: 'Listed in business data', d: x.h + ' is listed for them' }); return has(p2, 'Their phone number is on ' + new URL(p2.url).pathname); } }
    if (x.related) { relatedSeen.push(fh); continue; }
    ev.push({ k: 'q', t: 'Listed site opened', d: x.h + ' opened, but it doesn’t show their name or phone number' });
    return done('check', fh, quality(page), { reason: 'unmatched' });
  }

  // 2. Likely addresses, plus the domain of a business email
  const g = guesses(b), tried = [], unsure = [];
  for (const d of g.list) {
    tried.push(d);
    const r = await resolves(d);
    if (r === false) continue;
    if (r === null) { unsure.push(d + ' (lookup failed)'); continue; }
    const page = await tryUrl(d);
    if (!page.ok) { unsure.push(d + ' (exists but ' + (page.status ? 'error ' + page.status : page.error) + ')'); continue; }
    const fh = host(page.url);
    if (PARKED.test(page.html) || isProfile(fh) || isCorp(fh)) continue;
    const m = matches(b, page), exact = g.exact.has(d.replace(/\.(com|net)$/, ''));
    if (m.phoneHit) { ev.push({ k: 'ok', t: 'Found their site', d: d + ' isn’t listed anywhere, but it’s theirs' }); return has(page, 'Their phone number is on the site'); }
    if (exact && m.titleHit && m.locHit) { ev.push({ k: 'ok', t: 'Found their site', d: d + ' matches their name exactly' }); return has(page, 'Their name is in the page title and their town is on the page'); }
    if (m.nameHit && (exact || m.titleHit)) { const p2 = await deeper(b, page); if (p2) { ev.push({ k: 'ok', t: 'Found their site', d: d + ' isn’t listed anywhere, but it’s theirs' }); return has(p2, 'Their phone number is on ' + new URL(p2.url).pathname); } }
    if (!m.nameHit && host(d) !== fh && words(b.name).some(w => w.length >= 4 && textOf(page.html).includes(w))) { unsure.push(d + ' (forwards to ' + fh + ', which mentions part of their name)'); continue; }
    if (m.nameHit) { ev.push({ k: 'q', t: 'Possible site', d: d + ' mentions their name, but not their phone number' + (m.locHit ? '' : ' or town') }); return done('check', fh, quality(page), { reason: 'possible' }); }
  }

  // 3. Verdict
  const triedTxt = tried.length ? 'Checked ' + list(tried, 3) + ': none are theirs' : 'Name too short to guess an address';
  if (dead.length) {
    ev.push({ k: 'q', t: 'Listed site not working', d: dead.map(x => x.h + ' (' + x.why + ')').join('; ') });
    ev.push({ k: 'ok', t: 'Likely addresses', d: triedTxt });
    return done('check', dead[0].h, null, { reason: 'dead' });
  }
  if (!corp.length && CORP_NAME.test(b.name)) { const brand = b.name.match(CORP_NAME)[0]; ev.push({ k: 'q', t: 'Franchise or brokerage', d: 'Their name shows they’re with ' + brand + ', so their page is probably on the company site' }); ev.push({ k: 'ok', t: 'Likely addresses', d: triedTxt }); return done('check', null, null, { reason: 'corporate' }); }
  if (corp.length) { ev.push({ k: 'q', t: 'Only a company page', d: 'They have a page on ' + corp[0].h + ', not a site of their own' }); return done('check', corp[0].h, null, { reason: 'corporate' }); }
  if (relatedSeen.length) { ev.push({ k: 'q', t: 'Linked through their phone', d: 'Another listing with their phone number links to ' + relatedSeen[0] + ', which may be a parent company' }); ev.push({ k: 'ok', t: 'Likely addresses', d: triedTxt }); return done('check', relatedSeen[0], null, { reason: 'related' }); }
  if (unsure.length) { ev.push({ k: 'q', t: 'Couldn’t confirm', d: list(unsure, 2) }); ev.push({ k: 'ok', t: 'Likely addresses', d: triedTxt }); return done('check', null, null, { reason: 'unsure' }); }
  if (!tried.length) { ev.push({ k: 'q', t: 'Likely addresses', d: triedTxt }); return done('check', null, null, { reason: 'short-name' }); }
  const srcs = Array.from(new Set((b.sources || []).map(s => SOURCE_NAMES[s]).filter(Boolean)));
  const profiles = listed.filter(x => isProfile(x.h)).map(x => x.h);
  ev.push({ k: 'ok', t: 'Business listings', d: (srcs.length ? 'Their ' + srcs.join(', ') + ' listings show no website' : 'No website in public business data') + (profiles.length ? ' (only ' + profiles.slice(0, 2).join(', ') + ')' : '') });
  ev.push({ k: 'ok', t: 'Likely addresses', d: triedTxt });
  ev.push({ k: 'ok', t: 'Social links', d: fb || ig ? 'Their only web presence is social media' : 'No social pages found either' });
  return done('none', null, null);
}
