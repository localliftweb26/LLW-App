import json, re, collections, random
ours = json.load(open('stt_places.json')); R = json.load(open('chain_rows.json'))
def norm(n): return re.sub(r'\s+', ' ', re.sub(r'[^a-z0-9]+', ' ', (n or '').lower().replace('&', ' and ').replace("'", '').replace('’',''))).strip()
def dom(u):
    m = re.match(r'^(?:https?://)?(?:www\.)?([^/:?#]+)', (u or '').lower()); return m.group(1) if m else ''
PLATFORM = re.compile(r'(^|\.)(facebook\.com|fb\.com|instagram\.com|linktr\.ee|yelp\.com|sites\.google\.com|google\.com|business\.site|square\.site|godaddysites\.com|wixsite\.com|youtube\.com|linkedin\.com|vagaro\.com|booksy\.com|styleseat\.com|schedulicity\.com|fresha\.com|zillow\.com|realtor\.com|nextdoor\.com|tiktok\.com|twitter\.com|x\.com|bit\.ly|goo\.gl|g\.page|amzn\.to|locality\.com|orders\.co|order\.online|toasttab\.com|clover\.com|squareup\.com|weebly\.com|wordpress\.com|blogspot\.com|homes\.com|opentable\.com|doordash\.com|ubereats\.com|grubhub\.com|menufy\.com|chownow\.com|slicelife\.com|beyondmenu\.com|mindbodyonline\.com|healthgrades\.com|zocdoc\.com|vitals\.com|yellowpages\.com|mapquest\.com|bbb\.org|manta\.com|thumbtack\.com|homeadvisor\.com|groupon\.com|blogspot\.[a-z.]+|angi\.com|houzz\.com|[a-z0-9-]+\.gov|[a-z0-9-]+\.edu|[a-z0-9-]+\.k12\.la\.us)$')
CORP_DOM = re.compile(r'(^|\.)(statefarm\.com|allstate\.com|farmersagent\.com|edwardjones\.com|nationwide\.com|amfam\.com|kw\.com|remax\.com|coldwellbanker(homes)?\.com|century21\.com|exprealty\.com|bhhs(-preferred)?\.com|latterblum\.com|primerica\.com|ameriprise\.com|raymondjames\.com|hrblock\.com|jacksonhewitt\.com|libertytax\.com|ochsner\.org|lcmchealth\.org|sttammany\.health|lakeviewregional\.com|lakeviewphysiciangroup\.com|hcahealthcare\.com|slidellmemorial\.org|smhplus\.org)$')
CORP_NAME = re.compile(r'\b(allstate|state farm|farmers insurance|edward jones|keller williams|re ?max|coldwell banker|century 21|exp realty|berkshire hathaway|latter (and )?blum|primerica|h ?and ?r block|jackson hewitt|liberty tax|ochsner|lcmc|st tammany health|sths|lakeview regional|slidell memorial|tulane health|regions bank|hancock whitney|chase bank|capital one)\b')
SKIP_CAT = re.compile(r'^(Money transfer service|Religious organization|Rental kiosk|Atm|Bank|Credit union)$', re.I)
nameRows = collections.defaultdict(list)
for n, brand, doms, st, city in R['by_name']: nameRows[n].append((brand, [d for d in doms if d and not PLATFORM.search(d)], st, city))
domRows = collections.defaultdict(list)
for d, n, st, city in R['by_dom']: domRows[d].append((n, st, city))
def nameStats(n):
    rows = nameRows.get(n.replace(' ', ''), []); dc = collections.Counter(d for r in rows for d in set(r[1]))
    return dict(c=len(rows), nb=sum(1 for r in rows if r[0]), ns=len({r[2] for r in rows if r[2]}), top=dc.most_common(1)[0] if dc else (None, 0))
def domStats(d):
    rows = domRows.get(d, []); tok = re.sub(r'[^a-z0-9]', '', d.rsplit('.', 1)[0].split('.')[-1])
    hit = sum(1 for n, _, _ in rows if any(len(w) >= 4 and w in tok for w in n.split()) or (len(tok) >= 4 and tok in n.replace(' ', '')))
    return dict(c=len(rows), ns=len({r[1] for r in rows if r[1]}), nc=len({r[2] for r in rows if r[2]}), share=hit / len(rows) if rows else 0, states={r[1] for r in rows if r[1]})
GENERIC = ['stores','store','locations','location','online','usa','inc','llc','co','the','shop','shops','group','services','service','home','corp','hq','official','web','site','net','my','go','get','team','realty','realestate','law','pllc','md','dds','clinic','center','centers','health','care','and','of','company']
def leftover(d, n):
    t = re.sub(r'[^a-z0-9]', '', d.rsplit('.', 1)[0].split('.')[-1])
    for w in sorted([w for w in n.split() if len(w) >= 2] + GENERIC, key=len, reverse=True): t = t.replace(w, '')
    return re.sub(r'\d', '', t)
def classify(b):
    n = norm(b['name']); cat = b['category'] or ''
    if SKIP_CAT.match(cat): return 'skip', cat + ' isn’t a business we’d pitch'
    if CORP_NAME.search(n): return 'chain', 'Name shows they’re part of ' + CORP_NAME.search(n).group(0).title()
    ds = [dom(u) for u in (b['source_websites'] or []) if dom(u)]
    for d in ds:
        if CORP_DOM.search(d): return 'chain', 'Their listed site is ' + d + ', a company-wide site'
    for d in ds:
        if PLATFORM.search(d): continue
        s = domStats(d)
        if s['c'] < 20 and len(leftover(d, n)) >= 4: continue
        if s['c'] >= 5 and (s['ns'] >= 2 or s['nc'] >= 4) and s['share'] >= 0.15 and not (s['states'] <= {'LA', 'MS'} and s['c'] < 10):
            return 'chain', f"{d} is the website for {s['c']} locations in {s['nc']} towns" + (f" across {s['ns']} states" if s['ns'] >= 2 else '')
    s = nameStats(n)
    td = s['top'][0]
    if td and (PLATFORM.search(td) or (s['top'][1] < 20 and len(leftover(td, n)) >= 4)): s['top'] = (None, 0)
    if s['c'] >= 5 and s['ns'] >= 2 and s['top'][1] >= 3: return 'chain', f"{s['c']} places in {s['ns']} states use this name and share {s['top'][0]}"
    if s['nb'] >= 3 and (s['top'][1] >= 2 or s['nb'] / s['c'] >= 0.4): return 'chain', f"{s['c']} places in the region use this name; {s['nb']} are tagged as one brand"
    return 'local', ''
res = {}; cnt = collections.Counter(); samp = collections.defaultdict(list)
for b in ours:
    k, why = classify(b); res[b['overture_id']] = (k, why); cnt[k] += 1; samp[k].append((b['name'], b['category'], why))
print(cnt)
random.seed(7)
for k in ('chain', 'skip'):
    print('==', k)
    for x in random.sample(samp[k], 40): print('  ', x[0][:40], '|', x[1], '|', x[2][:90])
chk = ['La Nails', 'Star Nails', 'Family Cuts', 'Little Tokyo', 'Artistic Nails', 'Hoffmann Chiropractic', 'ALL Accounting and Tax Consultants', 'Albasha Express', 'Reagan Crossing', 'Kikka Sushi', 'Tasty Cream Donuts', 'GARDNER, REALTORS', 'Grand Theatre 16 Slidell', 'Washateria', 'Sunshine Cleaners', 'Game Stop', 'Kangaroo Express', 'Subway', 'Pardon My Cheesesteak']
for b in ours:
    if b['name'] in chk: chk.remove(b['name']); print('CHK', b['name'], '->', res[b['overture_id']])
json.dump(res, open('chain_result.json', 'w'))
