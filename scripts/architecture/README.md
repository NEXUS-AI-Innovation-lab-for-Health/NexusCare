# Générateurs du dossier d'architecture

Regénération (Python 3) depuis ce dossier :
- `python3 gen.py sortie` → `sortie/architecture.drawio` (5 pages, depuis `model.py`)
- `python3 build_docs.py dossier_tpl.md dossier-architecture.md` → insère le catalogue §D
- `python3 check_coherence.py <dossier des livrables>` → contrôle drawio ↔ modèle ↔ dossier

`model.py` est la source unique des composants. Ces scripts ne touchent pas au code applicatif.
