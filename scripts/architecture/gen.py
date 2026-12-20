# -*- coding: utf-8 -*-
"""Génère architecture.drawio (5 pages, XML natif modifiable) à partir de model.py.
Option --preview DIR : écrit des aperçus SVG de contrôle (réservés à la vérification de mise en page ;
ce ne sont PAS des exports diagrams.net)."""
import sys, os, html, math
import xml.etree.ElementTree as ET
from model import C, EXT

P1S, P1F = "#1F4E79", "#DAE8FC"
P2S, P2F = "#B45F06", "#FFF2CC"
RED = "#C00000"
GREEN = "#2E7D32"
EDGE_P1, EDGE_P2 = "#1F3864", "#B45F06"


class Page:
    def __init__(self, name, w, h):
        self.name, self.w, self.h = name, w, h
        self.cells = []      # dicts
        self.nodes = {}      # id -> geom
        self.n = 0

    def _id(self, p):
        self.n += 1
        return f"{p}{self.n}"

    # ---- zones / textes / notes
    def zone(self, label, x, y, w, h, trust=True):
        if trust:
            st = (f"rounded=0;whiteSpace=wrap;html=1;fillColor=none;strokeColor={RED};dashed=1;dashPattern=1 4;"
                  f"strokeWidth=2;verticalAlign=top;align=left;spacingLeft=8;spacingTop=2;fontColor={RED};fontStyle=1;fontSize=12;")
        else:
            st = ("rounded=0;whiteSpace=wrap;html=1;fillColor=#F7F7F7;strokeColor=#BBBBBB;strokeWidth=1;"
                  "verticalAlign=top;align=left;spacingLeft=8;spacingTop=2;fontColor=#555555;fontStyle=1;fontSize=12;")
        self.cells.append(dict(t="v", id=self._id("z"), label=html.escape(label), style=st, g=(x, y, w, h), kind="zone", z=0))

    def text(self, label, x, y, w, h, size=12, color="#333333", bold=False, italic=False, align="left", raw=False):
        st = (f"text;html=1;whiteSpace=wrap;align={align};verticalAlign=top;fontSize={size};fontColor={color};"
              f"fontStyle={(1 if bold else 0) + (2 if italic else 0)};")
        self.cells.append(dict(t="v", id=self._id("t"), label=label if raw else html.escape(label), style=st,
                               g=(x, y, w, h), kind="text", z=3))

    def note(self, label_html, x, y, w, h, fill="#EEEEEE", stroke="#888888", size=11):
        st = (f"rounded=0;whiteSpace=wrap;html=1;fillColor={fill};strokeColor={stroke};strokeWidth=1;"
              f"fontSize={size};align=left;verticalAlign=top;spacing=6;")
        self.cells.append(dict(t="v", id=self._id("n"), label=label_html, style=st, g=(x, y, w, h), kind="note", z=1))

    # ---- composants
    def node(self, nid, cid, x, y, w, h, label=None, tech=True, store=False, size=12, tsize=10, ph=None, stt=None):
        c = C[cid]
        phase = ph or c["phase"]
        state = stt or c["state"]
        if label is None:
            label = c["name"]
        pre = "[P2] " if phase == "P2" else ""
        body = f"<b>{html.escape(pre + label)}</b>"
        if tech:
            body += f'<br><font style="font-size:{tsize}px">{html.escape(c["tech"])}</font>' if tech is True else \
                    f'<br><font style="font-size:{tsize}px">{html.escape(tech)}</font>'
        fill, stroke = (P2F, P2S) if phase == "P2" else (P1F, P1S)
        dash = "dashed=1;dashPattern=8 4;" if phase == "P2" else ""
        shape = "shape=cylinder3;boundedLbl=1;backgroundOutline=1;size=10;" if store else "rounded=1;arcSize=8;"
        st = (f"{shape}whiteSpace=wrap;html=1;fillColor={fill};strokeColor={stroke};strokeWidth=2;{dash}"
              f"fontSize={size};fontColor=#1A1A1A;verticalAlign=middle;")
        self.cells.append(dict(t="v", id=nid, label=body, style=st, g=(x, y, w, h), kind="comp", z=2,
                               attrs=dict(compId=cid, phase=phase, etat=state)))
        self.nodes[nid] = (x, y, w, h)
        self.badge(x + w - 40 if state == "EC" else x + w - 30, y - 9, state)

    def ext(self, nid, key, x, y, w, h, extra=None):
        name, tech = EXT[key]
        body = f"<b>{html.escape(name)}</b><br><font style=\"font-size:10px\">{html.escape(extra or tech)}</font>"
        st = ("rounded=1;arcSize=8;whiteSpace=wrap;html=1;fillColor=#EDEDED;strokeColor=#555555;strokeWidth=2;"
              "fontSize=12;fontColor=#1A1A1A;")
        self.cells.append(dict(t="v", id=nid, label=body, style=st, g=(x, y, w, h), kind="ext", z=2,
                               attrs=dict(extId=key)))
        self.nodes[nid] = (x, y, w, h)

    def box(self, nid, label_html, x, y, w, h, phase="P1", store=False, size=11, kind="box"):
        fill, stroke = (P2F, P2S) if phase == "P2" else (P1F, P1S)
        dash = "dashed=1;dashPattern=8 4;" if phase == "P2" else ""
        shape = "shape=cylinder3;boundedLbl=1;backgroundOutline=1;size=10;" if store else "rounded=1;arcSize=8;"
        st = (f"{shape}whiteSpace=wrap;html=1;fillColor={fill};strokeColor={stroke};strokeWidth=2;{dash}"
              f"fontSize={size};fontColor=#1A1A1A;")
        self.cells.append(dict(t="v", id=nid, label=label_html, style=st, g=(x, y, w, h), kind=kind, z=2))
        self.nodes[nid] = (x, y, w, h)

    def badge(self, x, y, state):
        txt = {"E": "E", "C": "C", "EC": "E→C"}[state]
        w = 38 if state == "EC" else 28
        if state == "E":
            st = f"rounded=1;html=1;fillColor={GREEN};strokeColor={GREEN};fontColor=#FFFFFF;fontSize=9;fontStyle=1;"
        elif state == "C":
            st = f"rounded=1;html=1;fillColor=#FFFFFF;strokeColor={GREEN};strokeWidth=2;fontColor={GREEN};fontSize=9;fontStyle=1;"
        else:
            st = f"rounded=1;html=1;fillColor=#FFE082;strokeColor={GREEN};strokeWidth=2;fontColor=#1A1A1A;fontSize=9;fontStyle=1;"
        self.cells.append(dict(t="v", id=self._id("b"), label=txt, style=st, g=(x, y, w, 16), kind="badge", z=4))

    # ---- arêtes
    def edge(self, a, b, label="", phase="P1", mode="sync", s=("b", .5), t=("t", .5), via=None,
             bidir=False, color=None, lf=.5, ldx=0, ldy=0, width=2):
        pa, pb = self.nodes[a], self.nodes[b]
        P0 = self._port(pa, *s)
        P1 = self._port(pb, *t)
        if via is None:
            via = self._auto(P0, P1, s[0], t[0])
        col = color or (EDGE_P2 if phase == "P2" else EDGE_P1)
        st = (f"html=1;rounded=0;endArrow=block;endFill=1;strokeWidth={width};strokeColor={col};fontSize=11;"
              f"fontColor={col};labelBackgroundColor=#FFFFFF;"
              f"exitX={self._fx(pa, P0)};exitY={self._fy(pa, P0)};entryX={self._fx(pb, P1)};entryY={self._fy(pb, P1)};"
              f"exitDx=0;exitDy=0;entryDx=0;entryDy=0;")
        if mode == "async":
            st += "dashed=1;dashPattern=2 4;"
        if bidir:
            st += "startArrow=block;startFill=1;"
        self.cells.append(dict(t="e", id=self._id("e"), label=html.escape(label), style=st, src=a, tgt=b,
                               pts=list(via), P0=P0, P1=P1, lf=lf, ldx=ldx, ldy=ldy, col=col, mode=mode,
                               kind="edge", z=5, attrs=dict(phase=phase, mode=mode)))

    @staticmethod
    def _port(g, side, f):
        x, y, w, h = g
        return {"t": (x + f * w, y), "b": (x + f * w, y + h), "l": (x, y + f * h), "r": (x + w, y + f * h)}[side]

    @staticmethod
    def _fx(g, p): return round((p[0] - g[0]) / g[2], 4)

    @staticmethod
    def _fy(g, p): return round((p[1] - g[1]) / g[3], 4)

    @staticmethod
    def _auto(P0, P1, s, t):
        if s in "bt" and t in "bt" and s != t:
            if abs(P0[0] - P1[0]) < 1: return []
            ym = (P0[1] + P1[1]) / 2
            return [(P0[0], ym), (P1[0], ym)]
        if s in "lr" and t in "lr" and s != t:
            if abs(P0[1] - P1[1]) < 1: return []
            xm = (P0[0] + P1[0]) / 2
            return [(xm, P0[1]), (xm, P1[1])]
        if s in "bt":
            return [(P0[0], P1[1])]
        return [(P1[0], P0[1])]

    # ---- légende
    def legend(self, x, y, w=350):
        self.note("", x, y, w, 365, fill="#FFFFFF", stroke="#999999")
        self.text("Légende", x + 8, y + 4, 200, 20, size=13, bold=True)
        yy = y + 30
        # phases
        self.box(self._id("lg"), "<b>Phase 1</b> — trait plein, bleu", x + 10, yy, 160, 34, "P1", size=10, kind="legend")
        self.box(self._id("lg"), "<b>[P2] Phase 2</b> — pointillé, ambre", x + 180, yy, 160, 34, "P2", size=10, kind="legend")
        yy += 46
        st = ("rounded=1;arcSize=8;whiteSpace=wrap;html=1;fillColor=#EDEDED;strokeColor=#555555;strokeWidth=2;fontSize=10;")
        self.cells.append(dict(t="v", id=self._id("lg"), label="<b>Système externe</b> — gris", style=st,
                               g=(x + 10, yy, 160, 34), kind="legend", z=2))
        st2 = (f"rounded=0;html=1;fillColor=none;strokeColor={RED};dashed=1;dashPattern=1 4;strokeWidth=2;fontSize=10;fontColor={RED};")
        self.cells.append(dict(t="v", id=self._id("lg"), label="Frontière de confiance", style=st2,
                               g=(x + 180, yy, 160, 34), kind="legend", z=2))
        yy += 48
        # badges
        self.badge(x + 10, yy, "E"); self.text("existant, vérifié dans le dépôt", x + 44, yy - 3, 290, 18, size=10)
        yy += 22
        self.badge(x + 10, yy, "C"); self.text("cible, proposé (n'existe pas)", x + 44, yy - 3, 290, 18, size=10)
        yy += 22
        self.badge(x + 10, yy, "EC"); self.text("existant à faire évoluer", x + 54, yy - 3, 280, 18, size=10)
        yy += 14
        self.text("Les badges E / C ne dépendent pas de la phase.", x + 10, yy + 6, 330, 18, size=10, italic=True)
        yy += 34
        # arêtes
        def sample(label, col, dashed, dy):
            a = self._id("ls"); b = self._id("ls")
            self.cells.append(dict(t="v", id=a, label="", style="ellipse;fillColor=none;strokeColor=none;", g=(x + 12, y + dy, 1, 1), kind="legend", z=0))
            self.cells.append(dict(t="v", id=b, label="", style="ellipse;fillColor=none;strokeColor=none;", g=(x + 62, y + dy, 1, 1), kind="legend", z=0))
            d = "dashed=1;dashPattern=2 4;" if dashed else ""
            self.cells.append(dict(t="e", id=self._id("le"), label="", style=f"html=1;endArrow=block;endFill=1;strokeWidth=2;strokeColor={col};{d}",
                                   src=a, tgt=b, pts=[], P0=(x + 12, y + dy), P1=(x + 62, y + dy), lf=.5, ldx=0, ldy=0, col=col,
                                   mode="async" if dashed else "sync", kind="legend", z=5))
            self.text(label, x + 72, y + dy - 9, 270, 18, size=10)
        sample("synchrone (requête/réponse), phase 1", EDGE_P1, False, yy - y)
        sample("asynchrone (événement, file), phase 1", EDGE_P1, True, yy - y + 22)
        sample("synchrone, phase 2 (couleur ambre)", EDGE_P2, False, yy - y + 44)
        sample("asynchrone, phase 2", EDGE_P2, True, yy - y + 66)
        sample("écart à corriger (sécurité)", RED, False, yy - y + 88)

    # ---- sorties
    def to_xml_diagram(self, did):
        d = ET.Element("diagram", id=did, name=self.name)
        m = ET.SubElement(d, "mxGraphModel", dx="1400", dy="900", grid="1", gridSize="10", guides="1", tooltips="1",
                          connect="1", arrows="1", fold="1", page="1", pageScale="1", pageWidth=str(self.w),
                          pageHeight=str(self.h), math="0", shadow="0")
        root = ET.SubElement(m, "root")
        ET.SubElement(root, "mxCell", id="0")
        ET.SubElement(root, "mxCell", id="1", parent="0")
        for c in sorted(self.cells, key=lambda c: c["z"]):
            cid = f"{did}-{c['id']}"
            attrs = c.get("attrs")
            if attrs:
                o = ET.SubElement(root, "object", id=cid, label=c["label"], **{k: str(v) for k, v in attrs.items()})
                cell = ET.SubElement(o, "mxCell", style=c["style"], parent="1")
            else:
                cell = ET.SubElement(root, "mxCell", id=cid, value=c["label"], style=c["style"], parent="1")
            if c["t"] == "v":
                cell.set("vertex", "1")
                x, y, w, h = c["g"]
                ET.SubElement(cell, "mxGeometry", x=f"{x:g}", y=f"{y:g}", width=f"{w:g}", height=f"{h:g}", **{"as": "geometry"})
            else:
                cell.set("edge", "1")
                cell.set("source", f"{did}-{c['src']}")
                cell.set("target", f"{did}-{c['tgt']}")
                g = ET.SubElement(cell, "mxGeometry", relative="1", **{"as": "geometry"})
                g.set("x", f"{(c['lf'] * 2 - 1):g}")
                if c["ldy"]:
                    g.set("y", f"{c['ldy']:g}")
                if c["pts"]:
                    arr = ET.SubElement(g, "Array", **{"as": "points"})
                    for px, py in c["pts"]:
                        ET.SubElement(arr, "mxPoint", x=f"{px:g}", y=f"{py:g}")
        return d

    # aperçu SVG (vérification seulement)
    def preview_svg(self):
        o = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{self.w}" height="{self.h}" viewBox="0 0 {self.w} {self.h}" font-family="Helvetica,Arial,sans-serif">',
             f'<rect width="100%" height="100%" fill="white"/>',
             '<defs>' + ''.join(f'<marker id="a{i}" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8z" fill="{c}"/></marker>'
                                for i, c in enumerate([EDGE_P1, EDGE_P2, RED])) + '</defs>']
        for c in sorted(self.cells, key=lambda c: c["z"]):
            if c["t"] == "v":
                x, y, w, h = c["g"]
                st = dict(kv.split("=", 1) for kv in c["style"].split(";") if "=" in kv)
                fill = st.get("fillColor", "none"); stroke = st.get("strokeColor", "none")
                sw = st.get("strokeWidth", "1")
                dash = ""
                if st.get("dashed") == "1":
                    dash = f' stroke-dasharray="{st.get("dashPattern", "6 4").replace(" ", ",")}"'
                if st.get("shape") == "cylinder3":
                    o.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="14" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"{dash}/>')
                elif c["kind"] != "text" and (fill != "none" or stroke != "none"):
                    rx = 6 if st.get("rounded") == "1" else 0
                    o.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"{dash}/>')
                o.extend(self._svg_text(c, st))
            else:
                pts = [c["P0"]] + c["pts"] + [c["P1"]]
                d = "M" + " L".join(f"{px:.1f},{py:.1f}" for px, py in pts)
                dash = ' stroke-dasharray="2,5"' if c["mode"] == "async" else ""
                mi = 2 if c["col"] == RED else (1 if c["col"] == EDGE_P2 else 0)
                o.append(f'<path d="{d}" fill="none" stroke="{c["col"]}" stroke-width="2"{dash} marker-end="url(#a{mi})"/>')
                if c["label"]:
                    px, py = self._at(pts, c["lf"])
                    lab = html.unescape(c["label"])
                    wlab = len(lab) * 5.6 + 6
                    o.append(f'<rect x="{px + c["ldx"] - wlab / 2:.1f}" y="{py + c["ldy"] - 8:.1f}" width="{wlab:.1f}" height="15" fill="white" opacity="0.92"/>')
                    o.append(f'<text x="{px + c["ldx"]:.1f}" y="{py + c["ldy"] + 4:.1f}" font-size="10.5" fill="{c["col"]}" text-anchor="middle">{html.escape(lab)}</text>')
        o.append('</svg>')
        return "\n".join(o)

    @staticmethod
    def _at(pts, f):
        segs = [(pts[i], pts[i + 1]) for i in range(len(pts) - 1)]
        L = [math.dist(a, b) for a, b in segs]
        tot = sum(L) or 1
        target = f * tot
        for (a, b), l in zip(segs, L):
            if target <= l or (a, b) == segs[-1]:
                k = 0 if l == 0 else target / l
                return (a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k)
            target -= l
        return pts[0]

    def _svg_text(self, c, st):
        raw = c["label"]
        if not raw:
            return []
        x, y, w, h = c["g"]
        fs = float(st.get("fontSize", 12))
        # sépare gras / reste
        parts = []
        txt = raw.replace("<br>", "\n").replace("<br/>", "\n")
        import re
        bold_ranges = re.findall(r"<b>(.*?)</b>", txt, flags=re.S)
        txt_plain = re.sub(r"<[^>]+>", "", txt)
        txt_plain = html.unescape(txt_plain)
        lines_src = txt_plain.split("\n")
        out = []
        align = st.get("align", "center")
        anchor = {"left": "start", "center": "middle", "right": "end"}.get(align, "middle")
        tx = x + (st.get("spacingLeft") and float(st["spacingLeft"]) or (6 if align == "left" else w / 2)) if align == "left" else x + w / 2
        lines = []
        for i, ln in enumerate(lines_src):
            size = fs if i == 0 else max(8.5, fs - 2)
            cw = size * 0.52
            maxc = max(8, int((w - 12) / cw))
            wrapped = []
            cur = ""
            for wd in ln.split(" "):
                if len(cur) + len(wd) + 1 <= maxc:
                    cur = (cur + " " + wd).strip()
                else:
                    wrapped.append(cur); cur = wd
            wrapped.append(cur)
            for wl in wrapped:
                lines.append((wl, size, c["kind"] in ("comp", "ext", "box", "legend") and i == 0 and bool(bold_ranges) or st.get("fontStyle") == "1"))
        lh = [s * 1.2 for _, s, _ in lines]
        total = sum(lh)
        valign = st.get("verticalAlign", "middle")
        cy = y + 14 if valign == "top" else y + (h - total) / 2 + 2
        color = st.get("fontColor", "#1A1A1A")
        res = []
        for (wl, s, b), l in zip(lines, lh):
            cy += l
            res.append(f'<text x="{tx:.1f}" y="{cy - 3:.1f}" font-size="{s}" fill="{color}" text-anchor="{anchor}"'
                       f'{" font-weight=\"bold\"" if b else ""}>{html.escape(wl)}</text>')
        return res


# ============================================================ PAGES
def page1():
    p = Page("1 - Vue d'ensemble", 1760, 1050)
    p.text("NexusCare — Vue d'ensemble de l'architecture (phase 1 existante/évoluée + phase 2 prévue)", 20, 8, 1500, 30, size=16, bold=True)
    p.zone("ZONE NON FIABLE — navigateurs et appareils des utilisateurs (Internet)", 20, 50, 1320, 130)
    p.zone("PÉRIMÈTRE EXPOSÉ — reverse proxy, relais TURN, identité", 20, 205, 1320, 130)
    p.zone("RÉSEAU PRIVÉ (oncocollab-network)", 20, 360, 1320, 470)
    p.zone("FOURNISSEURS TIERS — hors de notre périmètre, les données sortent", 1390, 50, 350, 520)
    # clients
    p.node("mobile", "mobile", 60, 90, 240, 75, label="Application mobile", tech="React Native + Expo (à valider)")
    p.node("web", "web", 340, 90, 240, 75, tech="React 19 + Vite 7 (+ visionneuse OncoVision)")
    # accès
    p.node("traefik", "traefik", 60, 240, 520, 70, tech="HTTPS, TLS Let's Encrypt (compose de production)")
    p.node("keycloak", "keycloak", 640, 240, 240, 70, tech="OIDC, rôles, SSO")
    p.node("coturn", "coturn", 900, 240, 240, 70, tech="relais média WebRTC")
    # back-end P1
    p.node("ws", "ws", 60, 410, 230, 90, tech="Socket.IO : visio, chat")
    p.node("api", "api", 320, 410, 230, 90, tech="NestJS 11 + Prisma 7")
    p.node("onco", "onco", 620, 410, 230, 90, tech="FastAPI : lames, DeepZoom")
    p.node("olga", "olga", 880, 410, 180, 90, label="OLGA formulaires", tech="référentiel de formulaires")
    # famille IA (composite, sans id du catalogue)
    p.cells.append(dict(t="v", id="ia", label="<b>Services IA (FastAPI)</b><br><font style=\"font-size:10px\">generation_rapport, completion-formulaire, transcription-api + Ollama</font>",
                        style=f"rounded=1;arcSize=8;whiteSpace=wrap;html=1;fillColor={P1F};strokeColor={P1S};strokeWidth=2;fontSize=12;",
                        g=(1090, 410, 230, 90), kind="comp", z=2, attrs=dict(compId="ia-famille", phase="P1", etat="E",
                                                                             membres="rep,form,trans,ollama")))
    p.nodes["ia"] = (1090, 410, 230, 90); p.badge(1090 + 200, 401, "E")
    # données
    p.node("valkey", "bus", 60, 560, 170, 85, label="Valkey", tech="cache + Streams (Redis 7 aujourd'hui)", store=True, tsize=9)
    p.node("pg", "pg", 300, 560, 170, 85, tech="source de vérité", store=True)
    p.node("pgv", "pgv", 485, 560, 140, 85, label="pgvector", tech="extension de PostgreSQL", store=True, tsize=9)
    p.node("mongo", "mongo", 640, 560, 130, 85, label="MongoDB 7", tech="OncoVision", store=True, tsize=9)
    p.node("s3", "s3", 785, 560, 130, 85, label="Stockage S3", tech="MinIO → à remplacer", store=True, tsize=9)
    p.node("olgadb", "olgadb", 940, 560, 140, 85, label="MySQL OLGA", tech="propre à OLGA", store=True, tsize=9)
    p.node("orthanc", "orthanc", 1100, 560, 140, 85, label="Orthanc", tech="DICOMweb (si confirmé)", store=True, tsize=9)
    # bande phase 2
    p.text("Phase 2 — composants prévus, non opérationnels (modules de rest-api : API sync, règles, planification)", 60, 668, 1100, 18, size=11, color=P2S, bold=True, italic=True)
    p.node("policy", "policy", 60, 715, 210, 80, label="Règles et politiques RBAC/ABAC", tech="module de rest-api", tsize=9)
    p.node("sync", "sync", 300, 715, 170, 80, tech="module de rest-api", tsize=9)
    p.node("agent", "agent", 485, 715, 170, 80, label="Agent conversationnel (RAG)", tech="FastAPI", tsize=9)
    p.node("llmgw", "llmgw", 695, 715, 170, 80, label="Passerelle LLM", tech="choix du fournisseur", tsize=9)
    p.node("plan", "plan", 880, 715, 170, 80, label="Planification RCP", tech="si confirmé", tsize=9)
    # externes
    p.ext("gemini", "gemini", 1420, 90, 300, 60)
    p.ext("groq", "groq", 1420, 170, 300, 60)
    p.ext("gladia", "gladia", 1420, 250, 300, 60)
    p.ext("metered", "metered", 1420, 350, 300, 55, extra="alternative à coturn (config web)")
    p.ext("le", "le", 1420, 425, 300, 55, extra="certificats du reverse proxy")
    p.ext("firebase", "firebase", 1420, 500, 300, 55, extra="requis par OLGA")
    p.note("<b>Non retenus</b> (justifiés au §M) : agents de scraping / couche Bronze, orchestrateur de workflow, base de graphe, RabbitMQ/MQTT, Qdrant.",
           1390, 590, 350, 80, size=11)
    p.legend(1390, 685)
    # flux
    p.edge("web", "traefik", "HTTPS : REST + WSS (JWT)", s=("b", .5), t=("t", .78), lf=.5)
    p.edge("mobile", "traefik", "HTTPS : sync push/pull", phase="P2", s=("b", .5), t=("t", .22))
    p.edge("web", "coturn", "STUN/TURN (média)", s=("r", .5), t=("t", .5), via=[(1020, 127)], lf=.7)
    p.edge("traefik", "keycloak", "OIDC", phase="P2", s=("r", .5), t=("l", .5), lf=.5, ldy=-14)
    p.edge("traefik", "ws", "WSS Socket.IO", s=("b", .22), t=("t", .5), via=[], lf=.5)
    p.edge("traefik", "api", "REST + JWT", s=("b", .67), t=("t", .38), via=[], lf=.55, ldx=0)
    p.edge("api", "ia", "REST /ai, /forms", s=("t", .74), t=("t", .5), via=[(490, 380), (1205, 380)], lf=.8, ldy=-9)
    p.edge("api", "olga", "REST (formulaires)", s=("t", .83), t=("t", .5), via=[(510, 388), (970, 388)], lf=.78, ldy=-1)
    p.edge("api", "onco", "REST (upload DICOM)", s=("t", .91), t=("t", .5), via=[(530, 396), (735, 396)], lf=.5, ldy=-1)
    p.edge("ws", "valkey", "XADD / cache (async)", mode="async", s=("b", .15), t=("t", .5), via=[(94, 535)], lf=.5, ldx=75)
    p.cells[-1]["pts"] = [(94, 535), (145, 535)]
    p.edge("valkey", "api", "consommateur (async)", mode="async", s=("r", .35), t=("b", .11),
           via=[(262, 591), (262, 530), (345, 530)], lf=.6, ldy=14)
    p.edge("api", "pg", "SQL (Prisma)", s=("b", .28), t=("t", .5), via=[(385, 500)] if False else [], lf=.5)
    p.edge("onco", "mongo", "Mongo wire", s=("b", .37), t=("t", .5), via=[], lf=.5, ldx=-5)
    p.edge("onco", "s3", "API S3", s=("b", .93), t=("t", .5), via=[(834, 530), (850, 530)], lf=.55)
    p.edge("olga", "olgadb", "SQL", s=("b", .72), t=("t", .5), via=[], lf=.5)
    p.edge("ia", "gemini", "HTTPS + clé API", s=("r", .17), t=("l", .5), via=[(1345, 425), (1345, 120)], lf=.85, ldy=-9)
    p.edge("ia", "groq", "HTTPS + clé API", s=("r", .5), t=("l", .5), via=[(1360, 455), (1360, 200)], lf=.85, ldy=-9)
    p.edge("ia", "gladia", "HTTPS (optionnel)", s=("r", .83), t=("l", .5), via=[(1375, 485), (1375, 280)], lf=.85, ldy=-9)
    p.edge("sync", "pg", "lit/écrit (P2)", phase="P2", s=("t", .5), t=("b", .5), via=[], lf=.5, ldx=40)
    p.edge("agent", "pgv", "recherche vectorielle", phase="P2", s=("t", .5), t=("b", .5), via=[], lf=.5, ldx=60)
    p.edge("agent", "llmgw", "prompts", phase="P2", s=("r", .5), t=("l", .5), via=[], lf=.5, ldy=-14)
    p.edge("orthanc", "onco", "DICOMweb (async)", phase="P2", mode="async", s=("t", .5), t=("b", .8),
           via=[(1170, 530), (804, 530)], lf=.35, ldy=-9)
    return p


def page2():
    p = Page("2 - Services back-end et échanges", 1800, 1240)
    p.text("Services back-end, protocoles et événements", 20, 8, 1200, 30, size=16, bold=True)
    p.zone("ZONE NON FIABLE — utilisateurs", 20, 50, 310, 150)
    p.zone("PÉRIMÈTRE EXPOSÉ", 20, 240, 310, 160)
    p.zone("RÉSEAU PRIVÉ (oncocollab-network)", 340, 50, 1110, 960)
    p.zone("FOURNISSEURS TIERS", 1460, 250, 310, 450)
    p.node("web", "web", 40, 90, 270, 90, tech="React 19 + Socket.IO client + WebRTC", tsize=10)
    p.node("coturn", "coturn", 40, 300, 270, 80, tech="UDP 3478, 50000-50020", tsize=10)
    p.node("traefik", "traefik", 400, 80, 630, 60, tech="TLS, routage rest-api / websocket / visio-app", tsize=10)
    p.node("keycloak", "keycloak", 1130, 80, 250, 60, tech="valide les JWT (JWKS)", tsize=9)
    p.node("ws", "ws", 400, 230, 250, 120, tech="Socket.IO : join-room, offer/answer/ice-candidate, chat", tsize=10)
    p.node("valkey", "bus", 400, 500, 250, 90, label="Valkey", tech="stream:chat:message_sent ; cache chat:room:<id>:messages (50 msg, TTL 3600 s)", store=True, tsize=9)
    p.node("api", "api", 730, 230, 300, 250, tech="modules : auth, meetings, rcp, patient-records, messages, groups, forms, ai (proxy), events", tsize=10)
    p.node("policy", "policy", 740, 395, 90, 65, label="Règles RBAC/ABAC", tech=False, size=9)
    p.node("sync", "sync", 836, 395, 90, 65, label="API sync", tech=False, size=9)
    p.node("plan", "plan", 932, 395, 90, 65, label="Planif. RCP", tech=False, size=9)
    p.node("pg", "pg", 400, 640, 630, 70, tech="Prisma 7 (@prisma/adapter-pg) ; requêtes pg pour la présence", store=True, tsize=9)
    p.node("onco", "onco", 730, 770, 300, 85, tech="REST + WebSocket collaboration, s3fs, MongoDB", tsize=10)
    p.node("seg", "seg", 730, 900, 300, 70, tech="PyTorch CPU", tsize=10)
    p.node("olga", "olga", 1130, 210, 250, 75, label="OLGA (olga-api)", tech="formulaires JSON, MySQL, clé Firebase", tsize=9)
    p.node("rep", "rep", 1130, 310, 250, 75, tech="Groq Whisper + Gemini + PDF", tsize=10)
    p.node("form", "form", 1130, 410, 250, 75, tech="LLM_PROVIDER = gemini ou ollama", tsize=10)
    p.node("ollama", "ollama", 1130, 510, 250, 75, tech="modèle mistral", tsize=10)
    p.node("trans", "trans", 1130, 610, 250, 75, tech="Whisper, Vosk, Gladia, Groq", tsize=10)
    p.node("llmgw", "llmgw", 1130, 720, 250, 70, tech=False)
    p.node("agent", "agent", 1130, 820, 250, 70, tech="FastAPI", tsize=10)
    p.node("rag", "rag", 1130, 920, 250, 70, tech="worker Python", tsize=10)
    p.ext("gemini", "gemini", 1490, 350, 260, 110)
    p.ext("groq", "groq", 1490, 285, 260, 55)
    p.ext("gladia", "gladia", 1490, 625, 260, 50)
    p.note("<b>Aussi</b> : le navigateur ouvre un WebSocket audio vers transcription-api (voir page 4). "
           "rest-api et websocket partagent le même secret JWT (HS256). Le consommateur Valkey de rest-api journalise seulement aujourd'hui.",
           1470, 730, 300, 120, size=11)
    p.legend(1440, 870)
    p.edge("web", "traefik", "HTTPS", s=("r", .17), t=("l", .75), lf=.5, ldy=-12)
    p.edge("web", "coturn", "STUN/TURN : média WebRTC", s=("b", .5), t=("t", .5), via=[], lf=.5, ldx=95)
    p.edge("traefik", "ws", "WSS", s=("b", .08), t=("t", .2), via=[], lf=.5)
    p.edge("traefik", "api", "REST + JWT", s=("b", .762), t=("t", .5), via=[], lf=.5)
    p.edge("keycloak", "api", "JWKS (P2)", phase="P2", s=("b", .2), t=("t", .9), via=[(1180, 185), (1000, 185)], lf=.5, ldy=-9)
    p.edge("ws", "valkey", "XADD + cache (async)", mode="async", s=("b", .5), t=("t", .5), via=[], lf=.5, ldx=-5)
    p.edge("valkey", "api", "XREADGROUP nestjs-api (async)", mode="async", s=("r", .45), t=("l", .7), via=[(690, 540), (690, 405)], lf=.5, ldx=-70, ldy=0)
    p.edge("api", "pg", "SQL Prisma (source de vérité)", s=("b", .5), t=("t", .762), via=[], lf=.5, ldx=95)
    p.edge("ws", "pg", "SQL : présence, messages", s=("l", .5), t=("l", .5), via=[(370, 290), (370, 675)], lf=.5, ldx=0, ldy=0)
    p.edge("api", "olga", "GET /forms/:id", s=("r", .08), t=("l", .533), via=[], lf=.45, ldy=-10)
    p.edge("api", "rep", "POST /ai/generate-report, /analyze", s=("r", .45), t=("l", .4333), via=[], lf=.5, ldy=-10)
    p.edge("api", "form", "POST /forms/extract", s=("r", .74), t=("l", .0667), via=[], lf=.5, ldy=-10)
    p.edge("api", "onco", "multipart upload DICOM", s=("r", .96), t=("r", .5), via=[(1070, 470), (1070, 812)], lf=.72, ldx=-60)
    p.edge("onco", "seg", "HTTP segmentation", s=("b", .5), t=("t", .5), via=[], lf=.5)
    p.edge("form", "ollama", "si provider = ollama", s=("b", .5), t=("t", .5), via=[], lf=.5, ldx=60)
    p.edge("trans", "ollama", "/extract", s=("t", .5), t=("b", .5), via=[], lf=.5, ldx=30)
    p.edge("rep", "gemini", "HTTPS", s=("r", .8), t=("l", .18), via=[], lf=.5)
    p.edge("rep", "groq", "HTTPS (Whisper)", s=("r", .2), t=("l", .727), via=[], lf=.5, ldy=-10)
    p.edge("form", "gemini", "HTTPS", s=("r", .45), t=("l", .852), via=[], lf=.5)
    p.edge("trans", "gladia", "HTTPS (optionnel)", s=("r", .55), t=("l", .52), via=[], lf=.5)
    p.edge("trans", "groq", "HTTPS (moteur groq)", s=("r", .15), t=("l", .909), via=[(1420, 625), (1420, 335)], lf=.35, ldx=0)
    p.edge("llmgw", "ollama", "LLM (P2)", phase="P2", s=("l", .5), t=("l", .5), via=[(1105, 755), (1105, 547)], lf=.5, ldx=-5)
    p.edge("agent", "llmgw", "prompts", phase="P2", s=("t", .5), t=("b", .5), via=[], lf=.5, ldx=30)
    p.edge("rag", "llmgw", "embeddings", phase="P2", s=("r", .5), t=("r", .5), via=[(1410, 955), (1410, 755)], lf=.5, ldx=0)
    return p


def page3():
    p = Page("3 - Stockage et flux de données", 1920, 1120)
    p.text("Répartition des données, écritures et flux (source de vérité = SoT)", 20, 8, 1400, 30, size=16, bold=True)
    p.zone("PRODUCTEURS DE DONNÉES (services)", 20, 50, 1500, 150, trust=False)
    p.zone("STOCKAGES — réseau applicatif privé", 20, 260, 1500, 330)
    p.zone("PHASE 2 — chaîne RAG (analogie Bronze → Silver → Gold, voir §C.6)", 20, 640, 1500, 330, trust=False)
    for i, (cid, lab, tech) in enumerate([("api", None, "SQL, fichiers"), ("ws", None, "messages, présence"),
                                           ("onco", None, "images, dessins"), ("rep", None, "PDF de CR"), ("olga", "OLGA", "MySQL")]):
        p.node(f"s_{cid}", cid, 40 + i * 295, 90, 270, 85, label=lab, tech=tech, tsize=10)
    # stockages
    p.node("pg", "pg", 40, 310, 250, 120, tech="User, Profession, Meeting, MeetingParticipant, MeetingCase, MeetingReport, PatientRecord, Message, Group, GroupMember, Attachment", store=True, tsize=9)
    p.node("valkey", "bus", 320, 310, 220, 120, label="Valkey", tech="cache chat (50 msg, TTL 1 h) + stream d'événements", store=True, tsize=9)
    p.node("mongo", "mongo", 570, 310, 200, 120, label="MongoDB 7", tech="registre d'images + collection drawings", store=True, tsize=9)
    p.node("s3", "s3", 800, 310, 220, 120, label="Stockage objet S3", tech="images de lames, DICOM (MinIO aujourd'hui)", store=True, tsize=9)
    p.node("vol", "vol", 1050, 310, 220, 120, tech="uploads_data : /app/uploads/prive", store=True, tsize=9)
    p.node("olgadb", "olgadb", 1300, 310, 200, 120, label="MySQL OLGA", tech="formulaires", store=True, tsize=9)
    p.node("pgv", "pgv", 40, 470, 250, 90, tech="table de segments + vecteurs", store=True, tsize=9)
    p.node("orthanc", "orthanc", 570, 470, 200, 90, label="Orthanc", tech="DICOMweb (si confirmé)", store=True, tsize=9)
    p.node("backup", "backup", 800, 470, 470, 90, label="Sauvegardes", tech="pg_dump planifié + copie des volumes vers un support séparé", store=False, tsize=10)
    # RAG
    p.box("r1", "<b>1. Documents bruts (analogue Bronze)</b><br>PDF, CR, pièces jointes déposés tels quels dans le stockage S3 ; jamais modifiés", 40, 700, 330, 110, "P2")
    p.box("r2", "<b>2. Texte extrait et découpé (analogue Silver)</b><br>extraction, découpage en segments avec métadonnées (réunion, cas, droits)", 410, 700, 330, 110, "P2")
    p.box("r3", "<b>3. Index sémantique (analogue Gold)</b><br>embeddings via la passerelle LLM, stockés dans pgvector", 780, 700, 330, 110, "P2")
    p.box("r4", "<b>4. Recherche + réponse</b><br>filtre de droits (moteur de règles) → top-k → LLM → réponse avec références", 1150, 700, 340, 110, "P2")
    p.text("Le RAG est une CIBLE : rien de tel n'existe dans le dépôt (aucun pgvector, aucune base vectorielle, aucun LangChain).", 40, 818, 1450, 20, size=11, color=P2S, bold=True, italic=True)
    p.node("rag", "rag", 40, 870, 330, 70, tech="worker Python", tsize=10)
    p.node("agent", "agent", 410, 870, 330, 70, tech="FastAPI", tsize=10)
    p.node("llmgw", "llmgw", 780, 870, 330, 70, tech=False)
    p.node("policy", "policy", 1150, 870, 340, 70, tech=False)
    p.legend(1540, 60)
    # arêtes
    p.edge("s_api", "pg", "SoT : réunions, RCP", s=("b", .2), t=("t", .3), via=[], lf=.45, ldx=-30, ldy=-6)
    p.edge("s_api", "vol", "pièces jointes RCP", s=("b", .9), t=("t", .5), via=[(255, 218), (1160, 218)], lf=.62, ldy=-9)
    p.edge("s_ws", "valkey", "XADD + cache (async)", mode="async", s=("b", .4), t=("t", .5), via=[], lf=.6, ldx=60)
    p.edge("s_ws", "pg", "présence, messages (SoT)", s=("b", .15), t=("t", .8), via=[(375, 240), (240, 240)], lf=.5, ldy=-9, ldx=60)
    p.edge("s_onco", "mongo", "registre, dessins", s=("b", .3), t=("t", .5), via=[], lf=.5)
    p.edge("s_onco", "s3", "images (s3fs)", s=("b", .7), t=("t", .3), via=[], lf=.5)
    p.edge("s_olga", "olgadb", "SQL", s=("b", .6), t=("t", .5), via=[], lf=.5)
    p.edge("s_rep", "vol", "PDF généré", s=("b", .5), t=("t", .5), via=[], lf=.5, ldy=-9)
    p.edge("vol", "s3", "cible P2 : migrer", phase="P2", mode="async", s=("l", .5), t=("r", .5), via=[], lf=.5, ldy=-14)
    p.edge("pgv", "pg", "même instance PostgreSQL", phase="P2", s=("t", .5), t=("b", .5), via=[], lf=.5, ldx=75)
    p.edge("orthanc", "s3", "objets DICOM (P2)", phase="P2", mode="async", s=("r", .3), t=("b", .3), via=[], lf=.5)
    p.edge("r1", "r2", "extraction", phase="P2", mode="async", s=("r", .5), t=("l", .5), via=[], lf=.5, ldy=-14)
    p.edge("r2", "r3", "embeddings", phase="P2", mode="async", s=("r", .5), t=("l", .5), via=[], lf=.5, ldy=-14)
    p.edge("r3", "r4", "requête", phase="P2", s=("r", .5), t=("l", .5), via=[], lf=.5, ldy=-14)
    p.edge("rag", "r1", "", phase="P2", s=("t", .5), t=("b", .5), via=[], lf=.5)
    p.edge("agent", "r4", "", phase="P2", s=("t", .5), t=("b", .5), via=[(575, 850), (1320, 850)], lf=.5)
    return p


def page4():
    p = Page("4 - Applications web, mobile et synchronisation", 1800, 1120)
    p.text("Applications web et mobile, synchronisation et mode hors ligne", 20, 8, 1400, 30, size=16, bold=True)
    p.zone("APPLICATION WEB — navigateur (existant)", 20, 50, 560, 640, trust=False)
    p.zone("APPLICATION MOBILE — appareil (phase 2)", 1180, 50, 590, 640, trust=False)
    p.zone("SERVEURS (réseau applicatif privé)", 640, 50, 480, 640)
    p.node("web", "web", 40, 90, 520, 80, tech="SPA React 19 : /login /meetings /chat /meeting/:id/suivi /call /reports /profile /admin", tsize=10)
    p.box("w1", "<b>Cache TanStack Query</b><br>cache mémoire des réponses REST (rien n'est persisté hors ligne)", 40, 200, 250, 85, "P1")
    p.box("w2", "<b>Client Socket.IO</b><br>chat, présence, signalisation WebRTC", 310, 200, 250, 85, "P1")
    p.box("w3", "<b>Pair WebRTC</b><br>média chiffré, relais coturn si besoin", 40, 315, 250, 85, "P1")
    p.box("w4", "<b>Hook de transcription</b><br>WebSocket audio ; moteur whisper local ou groq direct (écart)", 310, 315, 250, 85, "P1")
    p.node("viewer", "viewer", 40, 430, 250, 85, tech="OncoVision lib", tsize=10)
    p.box("w5", "<b>Formulaires dynamiques</b><br>définition OLGA servie par rest-api ; pré-remplissage IA", 310, 430, 250, 85, "P1")
    p.box("w6", "<b>Ports / adaptateurs</b> (convention)<br>un module par service distant : api, ws, onco, transcription", 40, 545, 520, 70, "P1")
    p.node("api", "api", 670, 90, 420, 100, tech="REST + JWT ; modules rcp, meetings, patient-records…", tsize=10)
    p.node("sync", "sync", 670, 230, 420, 90, tech="POST /sync/push (idempotence), GET /sync/pull?since=curseur", tsize=10)
    p.node("ws", "ws", 670, 360, 420, 80, tech="Socket.IO", tsize=10)
    p.node("keycloak", "keycloak", 670, 480, 420, 70, tech="jetons OIDC pour le mobile", tsize=10)
    p.node("trans", "trans", 670, 590, 420, 70, tech="WS /ws/transcribe (audio)", tsize=10)
    p.node("mobile", "mobile", 1200, 90, 550, 80, tech="React Native + Expo : mêmes écrans clés, en lecture/saisie limitée", tsize=10)
    p.node("localdb", "localdb", 1200, 210, 260, 90, tech="SQLite : dossiers autorisés, brouillons", tsize=10)
    p.node("outbox", "outbox", 1480, 210, 270, 90, tech="actions horodatées, clé d'idempotence, états", tsize=10)
    p.note("<b>Hors ligne — autorisé</b> : lire les dossiers et ordres du jour déjà synchronisés ; saisir des brouillons de notes et de commentaires de cas ; "
           "mettre en file des actions simples (note, accusé de lecture).<br><br>"
           "<b>Hors ligne — interdit</b> : démarrer ou rejoindre une visio, valider un cas ou le quorum, envoyer un DICOM, lancer l'IA, voir un dossier non synchronisé.",
           1200, 340, 550, 150, fill="#FFF8E1", stroke=P2S)
    p.note("<b>Conflits</b> : le serveur gagne pour tout état validé (cas validé, quorum) ; "
           "pour les brouillons et notes, dernière écriture par champ avec horodatage serveur, conflit renvoyé au mobile si le cas a été validé entre-temps.<br>"
           "<b>Données sensibles</b> : base locale chiffrée, effacement à la déconnexion, démonstration avec données fictives uniquement.",
           1200, 510, 550, 170, fill="#FFF8E1", stroke=P2S)
    p.legend(20, 720)
    p.text("Le mobile n'existe pas dans le dépôt : tout ce qui est à droite est une proposition de phase 2, à valider avec l'enseignant.", 400, 760, 700, 40, size=12, color=P2S, bold=True, italic=True)
    # arêtes
    p.edge("web", "api", "REST + JWT (cache TanStack Query)", s=("r", .25), t=("l", .5), via=[(610, 110), (610, 140)], lf=.5, ldy=-12)
    p.edge("w2", "ws", "Socket.IO + JWT (handshake)", s=("r", .5), t=("l", .5), via=[(610, 242), (610, 400)], lf=.5, ldy=-5)
    p.edge("w4", "trans", "WS audio (URL configurable)", s=("r", .5), t=("l", .5), via=[(600, 357), (600, 625)], lf=.5, ldy=-5)
    p.edge("mobile", "keycloak", "OIDC (P2)", phase="P2", s=("l", .8), t=("r", .5), via=[(1150, 154), (1150, 515)], lf=.6, ldy=-9)
    p.edge("outbox", "sync", "push : lots + clés (async au retour réseau)", phase="P2", mode="async", s=("b", .9), t=("r", .7) if False else ("r", .4),
           via=[(1730, 310), (1730, 320), (1700, 320)] if False else [(1500, 330), (1130, 330), (1130, 266)], lf=.5, ldy=-9)
    p.cells[-1]["pts"] = [(1730, 330), (1130, 330), (1130, 266)] if False else [(1700, 325), (1130, 325), (1130, 266)]
    p.edge("sync", "localdb", "pull : deltas depuis le curseur", phase="P2", s=("r", .15), t=("l", .5),
           via=[(1160, 244), (1160, 255)], lf=.5, ldy=-12)
    p.edge("localdb", "outbox", "actions locales", phase="P2", s=("r", .5), t=("l", .5), via=[], lf=.5, ldy=-12)
    return p


def page5():
    p = Page("5 - Déploiement et conteneurisation", 1800, 1300)
    p.text("Déploiement : développement, démonstration (compose de production) et cible", 20, 8, 1500, 30, size=16, bold=True)
    p.zone("POSTE DÉVELOPPEUR — docker-compose.yml (17 services, réseau bridge oncocollab-network) — ce n'est PAS de la production", 20, 50, 560, 1080, trust=False)
    p.zone("SERVEUR DE DÉMONSTRATION — docker-compose.prod.yml (existant, usage démo avec données fictives)", 600, 50, 600, 1080)
    p.zone("CIBLE — évolutions proposées (phase 1 : sauvegardes, versions figées ; phase 2 : le reste)", 1220, 50, 560, 1080, trust=False)
    # dev
    dev = [("Front : visio-app (Vite) :5173", "E"), ("API : rest-api :3000, websocket :4000", "E"),
           ("IA : generation_rapport :8000, completion-formulaire :8001, transcription-api :8002→8000", "E"),
           ("OncoVision : oncovision-api :8003→8000 + minio :9000/9001 + mongodb :27017", "E"),
           ("Données : postgres :5432, redis :6379 (healthchecks)", "E"),
           ("OLGA : olga-mysql :3307, phpMyAdmin :81, olga-api :9091, admin :8081, designer :8080", "E"),
           ("Visio : coturn :3478 + UDP 50000-50020", "E")]
    for i, (t, s) in enumerate(dev):
        p.box(f"d{i}", f"<b>{html.escape(t)}</b>", 40, 100 + i * 80, 520, 62, "P1", size=11)
        p.badge(40 + 520 - 30, 100 + i * 80 - 9, s)
    p.note("<b>Volumes</b> : postgres_data, redis_data, olga_mysql_data, uploads_data, minio_data, mongodb_data.<br>"
           "<b>Secrets</b> : mots de passe par défaut faibles dans ce compose (ex. minioadmin, coturn admin:password) → à ne jamais exposer.<br>"
           "<b>Healthchecks</b> : postgres, redis, minio, mongodb, transcription-api, olga-mysql seulement.<br>"
           "<b>Images</b> : plusieurs tags flottants (mysql:latest, olga-backend:latest, minio/minio sans tag).",
           40, 680, 520, 150)
    p.note("<b>Lancement</b> : scripts/dev-up.bat (dev-up-dns.bat, dev-restart.bat, dev-status.bat, dev-diag.bat). Aucun déploiement ni migration n'est lancé par ce dossier.",
           40, 850, 520, 70)
    # démo
    p.node("traefik", "traefik", 620, 100, 560, 70, tech=":80/:443, Let's Encrypt HTTP-01, basic auth (dashboard + visio-app), socket Docker en lecture seule", tsize=10)
    p.box("p1", "<b>visio-app (nginx)</b><br>build avec VITE_* (⚠ VITE_GROQ_API_KEY et VITE_METERED_API_KEY visibles dans le navigateur)", 620, 210, 270, 90, "P1", size=11)
    p.box("p2", "<b>rest-api</b> + <b>websocket</b><br>routés par Traefik ; prisma db push au démarrage", 910, 210, 270, 90, "P1", size=11)
    p.box("p3", "<b>generation_rapport</b>, <b>completion-formulaire</b>, <b>transcription-api</b><br>réseau interne seulement", 620, 330, 270, 90, "P1", size=11)
    p.box("p4", "<b>ollama</b> + <b>ollama-init</b> (pull mistral)<br>volume ollama_data", 910, 330, 270, 90, "P1", size=11)
    p.box("p5", "<b>postgres 16</b> · <b>redis 7</b> (requirepass)", 620, 450, 270, 80, "P1", size=11, store=True)
    p.box("p6", "<b>olga-mysql</b> · <b>olga-api</b> · <b>olga-admin</b>", 910, 450, 270, 80, "P1", size=11)
    p.note("<b>Volumes</b> : postgres_data, redis_data, letsencrypt_data, generation_rapport_output, ollama_data, olga_mysql_data. "
           "Réseau unique oncocollab-network. Aucun port applicatif publié hormis 80/443 via Traefik (à vérifier compose en main).",
           620, 560, 560, 90)
    p.note("<b>Absents de ce compose</b> : oncovision-api, MongoDB, MinIO, coturn (commenté). La visionneuse OncoVision n'est donc pas déployable telle quelle en démo.<br>"
           "<b>Pas de sauvegarde</b> ni de supervision centralisée trouvées dans le dépôt.",
           620, 680, 560, 100, fill="#FDECEA", stroke=RED)
    p.text("Démo ≠ production réelle : données fictives uniquement, pas de conformité santé revendiquée (§J).", 620, 800, 560, 36, size=12, color=RED, bold=True)
    for i, (cid, s) in enumerate([("backup", "C"), ("obs", "EC")]):
        pass
    # cible
    p.node("backup", "backup", 1240, 100, 520, 75, tech=True, tsize=10)
    p.node("obs", "obs", 1240, 205, 520, 75, tech=True, tsize=10)
    p.box("c1", "<b>Images figées</b> : plus de :latest ; versions notées dans le compose<br>Secrets hors dépôt (.env non versionné), mots de passe générés", 1240, 310, 520, 75, "P1", size=11)
    p.box("c2", "<b>Valkey</b> remplace redis:7 ; <b>S3 de remplacement</b> (SeaweedFS à valider) remplace MinIO", 1240, 415, 520, 65, "P1", size=11)
    p.node("keycloak", "keycloak", 1240, 520, 250, 70, tech="OIDC", tsize=10)
    p.node("pgv", "pgv", 1510, 520, 250, 70, tech="image PostgreSQL avec extension", tsize=10)
    p.node("rag", "rag", 1240, 620, 250, 70, tech="conteneur worker", tsize=10)
    p.node("agent", "agent", 1510, 620, 250, 70, tech="conteneur FastAPI", tsize=10)
    p.node("onco", "onco", 1240, 720, 520, 70, label="oncovision-api + MongoDB + S3 ajoutés au compose de démo", tech=False, size=11, ph="P1", stt="EC")
    p.note("<b>Réseaux cibles</b> : réseau « public » (Traefik seul) + réseau « interne » (tout le reste), bases non publiées sur l'hôte.<br>"
           "<b>Tout est cible</b> : rien de cette colonne n'est déployé aujourd'hui.", 1240, 820, 520, 90, fill="#FFFFFF", stroke="#999999")
    p.legend(1240, 930)
    # externes
    p.ext("le", "le", 1020, 880, 160, 55, extra="ACME HTTP-01")
    p.edge("traefik", "le", "ACME", s=("r", .85), t=("r", .5), via=[(1195, 160), (1195, 907)], lf=.5, ldx=-5) if False else None
    p.edge("traefik", "p1", "HTTP", s=("b", .24), t=("t", .5), via=[], lf=.5)
    p.edge("traefik", "p2", "HTTP + WS", s=("b", .76), t=("t", .5), via=[], lf=.5)
    p.edge("p2", "p3", "HTTP interne", s=("b", .1), t=("t", .9) if False else ("r", .5), via=[(935, 375)] if False else [(935, 300), (935, 375)], lf=.5) if False else None
    p.edge("p2", "p5", "SQL / Redis", s=("b", .3), t=("t", .9), via=[(992, 305), (992, 440), (864, 440)] if False else [], lf=.5) if False else None
    return p


def build(outdir, preview=None):
    pages = [page1(), page2(), page3(), page4(), page5()]
    mx = ET.Element("mxfile", host="app.diagrams.net", agent="generate_drawio.py", version="24.7.0", type="device")
    for i, pg in enumerate(pages, 1):
        mx.append(pg.to_xml_diagram(f"page{i}"))
    ET.indent(mx, space=" ")
    path = os.path.join(outdir, "architecture.drawio")
    ET.ElementTree(mx).write(path, encoding="utf-8", xml_declaration=True)
    if preview:
        os.makedirs(preview, exist_ok=True)
        for i, pg in enumerate(pages, 1):
            with open(os.path.join(preview, f"p{i}.svg"), "w", encoding="utf-8") as f:
                f.write(pg.preview_svg())
    return pages


if __name__ == "__main__":
    out = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith("--") else "."
    prev = None
    if "--preview" in sys.argv:
        prev = sys.argv[sys.argv.index("--preview") + 1]
    build(out, prev)
    print("ok")
