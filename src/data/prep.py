import json, re, collections
d = json.load(open('overture_raw.json'))
TOWNS = {'covington':'Covington','mandeville':'Mandeville','slidell':'Slidell','madisonville':'Madisonville','pearl river':'Pearl River','lacombe':'Lacombe',
         'abita springs':'Abita Springs','folsom':'Folsom','bush':'Bush','sun':'Sun','talisheek':'Talisheek','goodbee':'Goodbee'}
SKIP = re.compile(r'(atm|gas_station|government|park$|park_|historic|bridge|hospital|bank_or_credit|post_office|school|college|university|place_of_worship|church|cemetery|library|fire_station|police|airport|transit|bus_station|parking|highway|landmark|public_|military|courthouse|city_hall|social_or_community|charity|non_profit|political|utility|lake|river|beach|trail|playground|natural|structure|road|ev_charging)')
def fmt_phone(p):
    if not p: return None
    x = re.sub(r'\D', '', p[0])
    if len(x) == 11 and x[0] == '1': x = x[1:]
    return f'({x[:3]}) {x[3:6]}-{x[6:]}' if len(x) == 10 else p[0]
def label(r):
    t = r['tax'] or r['cat'] or ''
    return t.replace('_', ' ').capitalize() if t else None
out, why = [], collections.Counter()
for r in d:
    a = (r['addresses'] or [{}])[0]
    town = TOWNS.get((a.get('locality') or '').strip().lower())
    reg = (a.get('region') or '')
    if not town or reg not in ('US-LA', 'LA'): why['outside parish'] += 1; continue
    if r['operating_status'] == 'permanently_closed': why['closed'] += 1; continue
    if (r['confidence'] or 0) < 0.5: why['low confidence'] += 1; continue
    if r['brand']: why['chain'] += 1; continue
    c = (r['tax'] or '') + ' ' + (r['cat'] or '')
    if SKIP.search(c): why['not a prospect type'] += 1; continue
    if not r['name']: why['no name'] += 1; continue
    out.append({'overture_id': r['id'], 'name': r['name'].strip()[:200], 'category': label(r), 'town': town,
                'address': ', '.join(x for x in [a.get('freeform'), town] if x)[:250], 'phone': fmt_phone(r['phones']),
                'lat': round(r['lat'], 6), 'lon': round(r['lon'], 6), 'source_websites': (r['websites'] or [])[:5],
                'socials': (r['socials'] or [])[:5], 'source_emails': (r['emails'] or [])[:3],
                'operating_status': r['operating_status'] or 'open', 'confidence': round(r['confidence'], 3)})
print(len(out), dict(why))
print(collections.Counter(o['town'] for o in out).most_common())
print('listed website', sum(1 for o in out if o['source_websites']), 'none listed', sum(1 for o in out if not o['source_websites']))
print(collections.Counter(o['category'] for o in out).most_common(25))
json.dump(out, open('stt_places.json', 'w'))
