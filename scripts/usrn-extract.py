"""
Pull the OS Open USRN street lines that fall in each area's British National Grid box
out of the GB GeoPackage (DATA-46). Called by scripts/build-usrn.ts:

    python3 scripts/usrn-extract.py '{"zip": "...", "boxes": {"area": [minE, minN, maxE, maxN]}, "out": "..."}'

Writes {"area": [[usrn, street_type, [[e, n], ...]], ...]} with one entry per line part.
"""
import json
import os
import sqlite3
import struct
import sys
import zipfile

cfg = json.loads(sys.argv[1])
boxes = cfg["boxes"]
z = zipfile.ZipFile(cfg["zip"])
name = next(n for n in z.namelist() if n.endswith(".gpkg"))
gpkg = os.path.join(os.path.dirname(cfg["zip"]), os.path.basename(name))
if not os.path.exists(gpkg) or os.path.getsize(gpkg) != z.getinfo(name).file_size:
    with z.open(name) as src, open(gpkg, "wb") as dst:
        while chunk := src.read(1 << 20):
            dst.write(chunk)

db = sqlite3.connect(f"file:{gpkg}?mode=ro", uri=True)
table, = db.execute("select table_name from gpkg_contents where data_type = 'features' limit 1").fetchone()
geom_col, = db.execute("select column_name from gpkg_geometry_columns where table_name = ?", (table,)).fetchone()
cols = [r[1] for r in db.execute(f'pragma table_info("{table}")')]
usrn_col = next(c for c in cols if c.lower() == "usrn")
type_col = next((c for c in cols if c.lower() == "street_type"), None)
rtree = f"rtree_{table}_{geom_col}"
# The R-tree is keyed by the table's integer primary key, which is its rowid whatever the column is called
# (OS names it usrn, not fid).
has_rtree = db.execute("select 1 from sqlite_master where name = ?", (rtree,)).fetchone() is not None


def wkb_lines(b: bytes, o: int = 0):
    """LineString and MultiLineString, with or without Z or M, as lists of (e, n)."""
    le = b[o] == 1
    f = "<" if le else ">"
    t, = struct.unpack_from(f + "I", b, o + 1)
    o += 5
    dims = 2
    if t > 1000:
        dims = 3 if t // 1000 in (1, 2) else 4
        t %= 1000
    elif t & 0x80000000 or t & 0x40000000:
        dims = 2 + bool(t & 0x80000000) + bool(t & 0x40000000)
        t &= 0xFF
    if t == 2:
        n, = struct.unpack_from(f + "I", b, o)
        o += 4
        pts = []
        for _ in range(n):
            e, nn = struct.unpack_from(f + "dd", b, o)
            pts.append([round(e, 1), round(nn, 1)])
            o += 8 * dims
        return [pts], o
    if t == 5:
        n, = struct.unpack_from(f + "I", b, o)
        o += 4
        out = []
        for _ in range(n):
            parts, o = wkb_lines(b, o)
            out += parts
        return out, o
    return [], o


def geom(blob: bytes):
    # GeoPackage header: "GP", version, flags, srs id, then an envelope sized by the flags.
    flags = blob[3]
    env = (flags >> 1) & 7
    size = {0: 0, 1: 32, 2: 48, 3: 48, 4: 64}.get(env, 0)
    return wkb_lines(blob, 8 + size)[0]


out = {}
for area, (e0, n0, e1, n1) in boxes.items():
    if has_rtree:
        q = f'select t."{usrn_col}", {f"t.{type_col}" if type_col else "null"}, t."{geom_col}" from "{table}" t join "{rtree}" r on t.rowid = r.id where r.maxx >= ? and r.minx <= ? and r.maxy >= ? and r.miny <= ?'
        rows = db.execute(q, (e0, e1, n0, n1))
    else:
        rows = db.execute(f'select "{usrn_col}", {type_col or "null"}, "{geom_col}" from "{table}"')
    items = []
    for usrn, stype, blob in rows:
        for part in geom(blob):
            if any(e0 <= e <= e1 and n0 <= n <= n1 for e, n in part):
                items.append([int(usrn), stype, part])
    out[area] = items
    print(f"{area}: {len(items)} USRN line parts", file=sys.stderr)

with open(cfg["out"], "w") as fh:
    json.dump(out, fh)
