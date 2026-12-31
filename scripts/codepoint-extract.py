"""
Postcode centroids from OS Code-Point Open (OGL v3; DATA-57), cut to British National Grid boxes.

Code-Point Open gives every live postcode unit in Great Britain one point: the mean of its
delivery addresses, snapped to the nearest of them. Rows with no position (quality 90) are left out.

    python3 scripts/codepoint-extract.py '{"zip": "codepo_gb.zip", "boxes": [[minE, minN, maxE, maxN], ...], "out": "..."}'

Writes JSON rows [postcode, easting, northing].
"""
import csv
import io
import json
import sys
import zipfile

cfg = json.loads(sys.argv[1])
boxes = cfg["boxes"]
out = []
files = 0
z = zipfile.ZipFile(cfg["zip"])
for name in z.namelist():
    if not (name.lower().endswith(".csv") and "data/csv/" in name.lower()):
        continue
    files += 1
    for r in csv.reader(io.TextIOWrapper(z.open(name), "utf-8-sig")):
        if len(r) < 4 or r[1].strip() == "90":
            continue
        try:
            e, n = int(r[2]), int(r[3])
        except ValueError:
            continue
        if any(b[0] <= e <= b[2] and b[1] <= n <= b[3] for b in boxes):
            pc = " ".join(r[0].split())
            # Stored as outward code padded to four characters plus inward code: "G2  1DY" becomes "G2 1DY".
            out.append([pc, e, n])
json.dump(out, open(cfg["out"], "w"))
print(f"{len(out)} Code-Point Open postcodes from {files} files ({len(z.namelist())} in the zip)")
if not files:
    print("zip holds: " + ", ".join(z.namelist()[:20]))
