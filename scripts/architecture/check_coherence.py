# -*- coding: utf-8 -*-
"""Contrôle de cohérence : drawio ↔ model.py ↔ dossier. Usage : python3 check_coherence.py DOSSIER"""
import sys, re, xml.etree.ElementTree as ET
from model import C, REF
d = sys.argv[1]
ok = True
def bad(m):
    global ok; ok = False; print("ÉCART :", m)
t = ET.parse(f"{d}/architecture.drawio").getroot()
pages = t.findall("diagram")
if len(pages) != 5: bad(f"{len(pages)} pages au lieu de 5")
ids = {}
for pg in pages:
    for o in pg.iter("object"):
        cid = o.get("compId")
        if cid:
            ids.setdefault(cid, set()).add(o.get("phase"))
            if cid in C and o.get("phase") and o.get("phase") != C[cid]["phase"]:
                bad(f"phase incohérente pour {cid}: {o.get('phase')} vs {C[cid]['phase']}")
    imgs = [c for c in pg.iter("mxCell") if "image=" in (c.get("style") or "") or "data:image" in (c.get("style") or "")]
    if imgs: bad(f"image intégrée sur {pg.get('name')}")
for cid in ids:
    if cid not in C and cid != "ia-famille": bad(f"{cid} absent de model.py")
dos = open(f"{d}/dossier-architecture.md", encoding="utf-8").read()
for cid, c in C.items():
    if c["name"] not in dos: bad(f"{c['name']} absent du dossier")
    if cid not in ids: print("info : composant non dessiné :", cid)
for sec in "ABCDEFGHIJKLMNO":
    if not re.search(rf"^## {sec}\. ", dos, re.M): bad(f"section {sec} manquante")
mat = open(f"{d}/matrice-exigences.md", encoding="utf-8").read()
for r in REF:
    if r[2] not in mat: bad(f"réf {r[2]} absente de la matrice")
for p in [c for c in C.values() if c["phase"] == "P2"]:
    if not any(p["id"] in k for k in ids): print("info : P2 non dessiné", p["id"])
for pg in pages:
    txt = ET.tostring(pg, encoding="unicode")
    for kw in ("dashed=1",):
        pass
allx = ET.tostring(t, encoding="unicode")
for needle in ("Application mobile", "Application web", "dashed=1", "[P2]"):
    if needle not in allx: bad(f"« {needle} » absent du drawio")
print("COHÉRENCE OK" if ok else "COHÉRENCE : écarts")
