# Pull the Gulf South rows that share a name or a website with one of our prospects, for chain scoring.
import duckdb, json, re
REL = '2026-11-18.0'; W, E, S, N = -95.5, -84.0, 28.8, 33.2
ours = json.load(open('stt_places.json'))
def norm(n): return re.sub(r'\s+', ' ', re.sub(r'[^a-z0-9]+', ' ', (n or '').lower().replace('&', ' and ').replace("'", '').replace('’',''))).strip()
def dom(u):
    m = re.match(r'^(?:https?://)?(?:www\.)?([^/:?#]+)', (u or '').lower()); return m.group(1) if m else ''
con = duckdb.connect(); con.execute("INSTALL httpfs; LOAD httpfs; SET s3_region='us-west-2';")
con.execute("CREATE TABLE ournames(n VARCHAR)"); con.executemany("INSERT INTO ournames VALUES (?)", [[x] for x in {norm(b['name']).replace(' ', '') for b in ours}])
con.execute("CREATE TABLE ourdoms(d VARCHAR)"); con.executemany("INSERT INTO ourdoms VALUES (?)", [[x] for x in {dom(u) for b in ours for u in (b['source_websites'] or []) if dom(u)}])
con.execute(f"""CREATE TABLE region AS
SELECT trim(regexp_replace(regexp_replace(replace(replace(replace(lower(names.primary),'&',' and '),'''',''),'’',''), '[^a-z0-9]+', ' ', 'g'), '\\s+', ' ', 'g')) AS n,
  brand.names.primary AS brand, list_transform(coalesce(websites, []), lambda w: regexp_extract(lower(w), '^(?:https?://)?(?:www\\.)?([^/:?#]+)', 1)) AS doms,
  addresses[1].region AS st, addresses[1].locality AS city
FROM read_parquet('s3://overturemaps-us-west-2/release/{REL}/theme=places/type=place/*', hive_partitioning=1)
WHERE bbox.xmin BETWEEN {W} AND {E} AND bbox.ymin BETWEEN {S} AND {N}""")
by_name = con.execute("SELECT replace(r.n, ' ', '') AS n, r.brand, r.doms, r.st, r.city FROM region r JOIN ournames o ON o.n = replace(r.n, ' ', '')").fetchall()
by_dom = con.execute("SELECT DISTINCT o.d, r.n, r.st, r.city FROM region r, unnest(r.doms) AS t(d) JOIN ourdoms o ON o.d = t.d").fetchall()
json.dump({'by_name': by_name, 'by_dom': by_dom}, open('chain_rows.json', 'w'))
print(len(by_name), len(by_dom))
