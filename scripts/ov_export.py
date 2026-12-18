"""Monthly export of Overture Maps places for the Northshore box.
Writes out/ov.json.gz and out/release.txt. The app pulls them from the repo's data branch.
Overture data: CDLA Permissive 2.0 / ODbL (see overturemaps.org/attribution)."""
import duckdb, gzip, json, os, re, urllib.request

BOX = (-90.30, 30.15, -89.55, 30.72)  # xmin, ymin, xmax, ymax
xml = urllib.request.urlopen('https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/?list-type=2&prefix=release/&delimiter=/', timeout=60).read().decode()
rel = sorted(re.findall(r'<Prefix>release/([^<]+)/</Prefix>', xml))[-1]
con = duckdb.connect()
con.sql("INSTALL httpfs; LOAD httpfs; SET s3_region='us-west-2';")
x0, y0, x1, y1 = BOX
cur = con.execute(f"""select id, names."primary" as name, basic_category as cat, round(confidence, 3) as conf, operating_status as status,
  round((bbox.ymin + bbox.ymax) / 2, 6) as lat, round((bbox.xmin + bbox.xmax) / 2, 6) as lon,
  websites, socials, emails, phones,
  addresses[1].freeform as street, addresses[1].locality as city, addresses[1].postcode as zip, brand.names."primary" as brand
from read_parquet('s3://overturemaps-us-west-2/release/{rel}/theme=places/type=place/*.parquet', hive_partitioning=1)
where bbox.xmin > {x0} and bbox.xmax < {x1} and bbox.ymin > {y0} and bbox.ymax < {y1} and names."primary" is not null""")
cols = [d[0] for d in cur.description]
rows = [dict(zip(cols, r)) for r in cur.fetchall()]
if len(rows) < 15000:
    raise SystemExit(f'Only {len(rows)} places in {rel}; something is off, not publishing.')
os.makedirs('out', exist_ok=True)
with gzip.open('out/ov.json.gz', 'wt', encoding='utf-8') as f:
    json.dump(rows, f, separators=(',', ':'))
open('out/release.txt', 'w').write(f'{rel} {len(rows)}\n')
print(rel, len(rows))
