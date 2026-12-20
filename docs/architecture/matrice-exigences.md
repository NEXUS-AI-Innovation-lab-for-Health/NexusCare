# Matrice des exigences — réunion d'architecture NexusCare

Statuts : **Couvert** (traité dans les fichiers), **Partiel** (traité avec réserve), **À valider** (dépend d'une décision de l'enseignant).

## 1. Livrables et consignes

| Exigence | Réponse apportée | Fichier / page | Statut | Justification |
|---|---|---|---|---|
| Schéma draw.io natif modifiable, 5 pages | Fichier .drawio en XML natif (uncompressed), 5 pages ; aucune image intégrée | architecture.drawio (p.1–5) | Couvert | XML validé (xmllint) ; ouverture dans diagrams.net non testée ici |
| Composants par couche, technologies, responsabilités | Zones par couche, technologie sous chaque nom | architecture.drawio p.1–2 ; §D | Couvert | Catalogue généré du même modèle que le schéma |
| Flèches orientées, échanges nommés, sync/async | Plein = sync, pointillé = async, libellés de protocole | architecture.drawio p.1–4 ; §E | Couvert | Légende présente sur chaque page |
| Systèmes externes et frontières de confiance | Boîtes grises, rectangles rouges pointillés | architecture.drawio p.1–2, 5 | Couvert |  |
| Légende | Légende sur chaque page | architecture.drawio | Couvert |  |
| Phase 1 / phase 2 distinctes | Bleu plein vs ambre pointillé + préfixe [P2] | architecture.drawio | Couvert | Distinction lisible en noir et blanc grâce au pointillé et au préfixe |
| Existant / cible indépendant des phases | Pastilles E, C, E→C | architecture.drawio ; §D | Couvert |  |
| Web et mobile visibles | Web (existant), mobile (P2) page 1 et page 4 | architecture.drawio p.1, 4 | Couvert | Mobile = proposition, n'existe pas dans le dépôt |
| Phase 2 visible mais non opérationnelle | Pointillé ambre, « [P2] », badge C | architecture.drawio | Couvert |  |
| Peu de croisements d'arêtes | Waypoints manuels | architecture.drawio | Partiel | Quelques croisements restent (pages 1 et 3) ; contrôle visuel par moteur SVG maison seulement |
| Export SVG/PDF sans faux fichier | Aucun export produit | — | Non fourni | Outil draw.io indisponible dans l'environnement ; export à faire depuis diagrams.net (Fichier > Exporter) |
| Dossier sections A à O | Toutes présentes | dossier-architecture.md | Couvert |  |
| Fiche orale 5–7 min + questions probables | Fiche avec minutage | presentation-reunion.md | Couvert |  |
| Mode hors ligne (C.5) | Table décisionnelle complète | dossier §C.5 ; archi p.4 | Couvert | Hors ligne limité, pas de promesse totale |
| Flux RAG complet (C.6) en CIBLE | 8 étapes | dossier §C.6 ; archi p.3 | Couvert | Marqué cible : n'existe pas |
| Médaillon Bronze/Silver/Gold expliqué ou absence justifiée | Absence justifiée + analogie RAG | dossier §C.7 | Couvert |  |
| Répartition des données et services écrivains | Tableau + règles de suppression | dossier §F | Couvert |  |
| ≥ 3 parcours de bout en bout | 5 parcours | dossier §G | Couvert |  |
| Alternatives et licences vérifiées | Tableau avec licences et sources | dossier §H, §O | Partiel | Licences de React Native, OPA, Drools, json-rules-engine, RustFS non vérifiées (indiqué) |
| Déploiement dev / démo / cible ; compose local ≠ production | Tableau trois colonnes | dossier §I ; archi p.5 | Couvert |  |
| Sécurité sans conformité non démontrée | Minimum phase 1 ; aucune conformité revendiquée | dossier §J | Couvert |  |
| Répartition du travail sans inventer de membres | « membre à attribuer » | dossier §K | À valider | Noms réels à fournir par l'équipe |
| Découpage phase 1/2 avec critères | Tableau | dossier §L | Couvert |  |
| Composants non retenus justifiés | Tableau | dossier §M | Couvert |  |
| Risques classés avec mesure | Tableau | dossier §N | Couvert |  |
| Solutions open source uniquement pour données/stockage | Valkey, pgvector, PostgreSQL, SeaweedFS retenus ; MongoDB (SSPL) et MinIO (AGPL, archivé) signalés | dossier §H | À valider | Décision de l'enseignant sur MongoDB et MinIO |
| Ne pas modifier l'application, ni migrer, ni déployer | Seuls des documents et un générateur sont créés dans docs/architecture | — | Couvert | Aucun code applicatif touché |

## 2. Composants de la liste de référence

| N° | Famille | Composant | Décision | Où dans l'architecture | Justification |
|---|---|---|---|---|---|
| 1 | Back-end | Microservices | Retenu phase 1 | api, ws, rep, form, trans, onco, olga | Granularité : un monolithe modulaire (rest-api) + services séparés seulement quand la techno ou la charge diffère (Python IA, OncoVision, temps réel) |
| 2 | Back-end | Message broker | Retenu phase 1 | bus | Valkey Streams (déjà utilisé via Redis) suffit ; RabbitMQ/MQTT non retenus (§M) |
| 3 | Back-end | Agents de scraping / couche Bronze | Non retenu | — | Aucune source externe à collecter ; données de santé : pas de collecte web (§M) |
| 4 | Back-end | Agent conversationnel | Prévu phase 2 | agent, rag | RAG sur documents de RCP, dépend de pgvector et de la passerelle LLM |
| 5 | Back-end | OAuth2 / OIDC | Prévu phase 2 | keycloak | Phase 1 : JWT HS256 existant ; Keycloak en phase 2 |
| 6 | Back-end | Orchestrateur de workflow | Non retenu | api (machine à états RCP) | Les statuts RCP sont une machine à états dans le module rcp ; Temporal ajouterait 3 services (§M) |
| 7 | Back-end | Service d'accès LLM | Prévu phase 2 | llmgw | Phase 1 : variable LLM_PROVIDER déjà présente dans completion-formulaire |
| 8 | Back-end | Moteur de règles | Prévu phase 2 | policy | Formaliser access-rules.ts et quorum.ts existants ; pas de moteur externe |
| 9 | Back-end | Moteur de planification | Prévu phase 2 (conditionnel) | plan | Concerne NexusCare seulement si la planification des RCP est confirmée |
| 10 | Données | Cache / sessions | Retenu phase 1 | bus | Valkey (BSD-3) en remplacement de Redis 7 |
| 11 | Données | Base relationnelle / documentaire | Retenu phase 1 | pg, mongo | PostgreSQL = source de vérité ; MongoDB seulement pour OncoVision (licence à trancher) |
| 12 | Données | Base vectorielle / extension | Prévu phase 2 | pgv | pgvector dans PostgreSQL existant ; Qdrant non retenu (§M) |
| 13 | Données | Stockage objet compatible S3 | Retenu phase 1 | s3 | MinIO existant, dépôt communautaire archivé : remplaçant à valider (SeaweedFS) |
| 14 | Données | Orthanc DICOMweb | Prévu phase 2 (conditionnel) | orthanc | L'imagerie est dans le périmètre ; Orthanc seulement si intégration PACS/DICOMweb confirmée |
| 15 | Données | Base de graphe | Non retenu | — | Pas de requête de type graphe ; Apache AGE sur PostgreSQL si le besoin apparaît (§M) |
| 16 | Front | Applications web et mobile | Web phase 1, mobile phase 2 | web, mobile | Web existant ; mobile à créer |
| 17 | Front | Base locale embarquée | Prévu phase 2 | localdb | SQLite sur mobile |
| 18 | Front | Synchronisation / offline-first | Prévu phase 2 | sync, outbox | Mode hors ligne limité défini au §C.5 |
| 19 | Front | Orchestration locale de workflow | Prévu phase 2 (réduit) | outbox | Réduite à la file d'actions et à ses états |
| 20 | Front | RBAC / ABAC | Prévu phase 2 | policy, keycloak | Phase 1 : règles d'accès existantes (access-rules.ts) |
| 21 | Front | Formulaires dynamiques | Retenu phase 1 | olga, form, api | OLGA sert les formulaires, completion-formulaire les pré-remplit |
| 22 | Front | Ports / adaptateurs | Retenu phase 1 | api | Convention aux frontières (OLGA, OncoVision, fournisseurs IA) |
| 23 | Front | Mapping (objets/DTO) | Retenu phase 1 (limité) | api | DTO et StripSensitiveInterceptor existants ; pas de bibliothèque de mapping dédiée |
| 24 | Front | Fonctionnalités propres au projet | Retenu phase 1 | web, viewer, ws, trans, rep | Visio WebRTC, OncoVision, transcription, quorum RCP, compte rendu PDF |
