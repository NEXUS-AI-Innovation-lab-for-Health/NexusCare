# -*- coding: utf-8 -*-
"""Génère le catalogue (§D) du dossier à partir de model.py."""
import sys
from model import C, REF
PH = {"P1": "P1", "P2": "P2"}
ST = {"E": "E (existant)", "C": "C (cible)", "EC": "E→C (à faire évoluer)"}
def esc(s): return str(s).replace("|", "\\|")
def catalogue():
    out = []
    layer = None
    for c in C.values():
        if c["layer"] != layer:
            layer = c["layer"]
            out += ["", f"### D — {layer}", "",
                    "| Composant | Responsabilité | Technologie | Entrées / sorties | Dépendances | Phase | État actuel |",
                    "|---|---|---|---|---|---|---|"]
        name = ("[P2] " if c["phase"] == "P2" else "") + c["name"]
        etat = ST[c["state"]] + (f" — {c['note']}" if c["note"] else "")
        out.append("| " + " | ".join(esc(x) for x in [name, c["resp"], c["tech"], c["io"], c["deps"], PH[c["phase"]], etat]) + " |")
    return "\n".join(out)
tpl = open(sys.argv[1], encoding="utf-8").read()
open(sys.argv[2], "w", encoding="utf-8").write(tpl.replace("<!--CATALOGUE-->", catalogue()))
