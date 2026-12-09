import duckdb, json
REL = '2026-11-18.0'
S, N, W, E = 30.15, 30.72, -90.26, -89.52
con = duckdb.connect()
con.execute("INSTALL httpfs; LOAD httpfs; SET s3_region='us-west-2';")
q = f"""
SELECT id, names.primary AS name, basic_category AS cat, taxonomy.primary AS tax, confidence, operating_status,
       websites, socials, emails, phones, addresses, bbox.xmin AS lon, bbox.ymin AS lat, brand.names.primary AS brand
FROM read_parquet('s3://overturemaps-us-west-2/release/{REL}/theme=places/type=place/*', hive_partitioning=1)
WHERE bbox.xmin BETWEEN {W} AND {E} AND bbox.ymin BETWEEN {S} AND {N}
"""
rows = con.execute(q).fetchall()
cols = [d[0] for d in con.description]
out = [dict(zip(cols, r)) for r in rows]
json.dump(out, open('overture_raw.json', 'w'), default=str)
print(len(out))
