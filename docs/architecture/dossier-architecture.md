# Dossier d'architecture logicielle — NexusCare / OncoCollab

> Document préparé pour la réunion d'évaluation d'architecture de la SAÉ (BUT Informatique, UPEC).
> Schéma associé : [`architecture.drawio`](architecture.drawio) (5 pages, modifiable dans diagrams.net).
> Conventions : **E** = existant vérifié dans le dépôt, **C** = cible proposée, **E→C** = existant à faire évoluer. **P1** = phase 1 (trait plein bleu), **P2** = phase 2 (pointillé ambre, préfixe « [P2] »). Les badges E/C et les phases sont deux axes indépendants.
> Règle de lecture : ce qui est écrit « existant » a été constaté dans le code ou les fichiers de configuration ; ce qui est « cible » est une proposition ; ce qui est « hypothèse » est listé au §N.

---

## A. Présentation

### A.1 Besoin et utilisateurs
NexusCare (module central « OncoCollab ») est une plateforme web de **réunions de concertation pluridisciplinaires (RCP) en oncologie** : visioconférence, dossiers patients, chat, transcription audio, compte rendu généré par IA, visionneuse de lames numériques (OncoVision) et formulaires dynamiques (OLGA).
Les utilisateurs sont des professionnels de santé identifiés par une profession/spécialité (modèle `Profession`) ; une RCP n'est valide que si au moins 3 spécialités distinctes sont présentes (règle de quorum, `rest-api/src/rcp/quorum.ts`). La liste exacte des rôles applicatifs est à confirmer (§N).

### A.2 Périmètre de ce dossier
- Décrire l'architecture **existante** (constats vérifiés), puis une architecture **cible** en deux phases.
- Phase 1 : consolider ce qui existe (sauvegardes, versions figées, secrets, healthchecks, remplacement des composants dont la licence pose problème).
- Phase 2 : mobile avec mode hors ligne limité, authentification OIDC, moteur de règles, passerelle LLM, agent conversationnel avec RAG, et deux composants **conditionnels** (planification, Orthanc).
- Hors périmètre : modification du comportement de l'application, migration, déploiement (ce dossier ne fait que documenter).

### A.3 Contraintes
- Projet pédagogique : **données fictives uniquement** en démonstration ; aucune conformité santé (HDS, RGPD) n'est revendiquée (§J).
- Pour la partie données et stockage : **solutions open source uniquement** (§H signale les écarts).
- Priorité à la compatibilité avec la pile existante (NestJS, React, FastAPI, PostgreSQL, Docker Compose).
- Ne pas multiplier les technologies : un composant n'est ajouté que s'il répond à un besoin démontré.

---

## B. État de l'existant (constats vérifiés)

Chemins relatifs à la racine du dépôt. La lecture du code n'est pas exhaustive (voir « limites » en fin de dossier).

### B.1 Services et technologies
| Élément | Constat | Référence |
|---|---|---|
| API métier | NestJS 11, Prisma 7 avec `@prisma/adapter-pg`, PostgreSQL 16 ; JWT HS256 maison, garde globale `AuthGuard`, mots de passe argon2 | `rest-api/` |
| Droits d'accès | Règles centralisées dans un fichier dédié ; quorum ≥ 3 spécialités distinctes | `rest-api/src/auth/access-rules.ts`, `rest-api/src/rcp/quorum.ts` |
| Temps réel | Express 5 + Socket.IO ; JWT vérifié au handshake (`handshake.auth.token`, même secret que l'API) ; événements join-room, offer/answer/ice-candidate, chat | `websocket/` |
| Bus d'événements | `XADD` vers le stream Redis `stream:chat:message_sent` ; cache de chat `chat:room:<id>:messages` (50 messages, TTL 3600 s) ; le consommateur NestJS (groupe `nestjs-api`) **journalise seulement** | `websocket/`, `rest-api/` |
| Services IA (Python/FastAPI) | `generation_rapport` (Groq Whisper + Gemini + PDF reportlab) ; `Completion_formulaire` (`LLM_PROVIDER` = gemini ou ollama) ; `transcription-api` (Whisper, Vosk, Gladia, Groq ; `/extract` via Ollama) | `generation_rapport/`, `Completion_formulaire/`, `new_transcription/` |
| OncoVision | FastAPI, s3fs → MinIO, MongoDB (collection `drawings` + registre d'images), salles de collaboration **en mémoire** ; segmenteur InstanSeg (PyTorch) défini uniquement dans son propre compose | `OncoVision/`, `OncoVision/docker/compose.yml` |
| OLGA | Référentiel de formulaires (image `kirito140/olga-backend:latest`, MySQL, interfaces admin/designer). Nécessite `olga/config/apiKey.json` (Firebase) ; la user story US-25 de `RECETTE_US.md` est bloquée sans elle | `olga/`, `RECETTE_US.md` |
| PathoCollab | Paquet externe avec configuration Qdrant/recherche sémantique, **non branché** au front | `PathoCollab/` |
| Front | Web uniquement : React 19, Vite 7, TanStack Query, Tailwind, antd. Pas d'application mobile. `/wsi-analysis` est un emplacement vide | `visio-app/` |
| Réunions | `meeting.scheduledDate` et `status` existent dans le schéma Prisma | `rest-api/prisma/schema.prisma` |

### B.2 Déploiement existant
- **Dev** (`docker-compose.yml`) : 17 services, un seul réseau bridge `oncocollab-network`, volumes `postgres_data`, `redis_data`, `olga_mysql_data`, `uploads_data`, `minio_data`, `mongodb_data`. Healthchecks sur **6 services seulement** (postgres, redis, minio, mongodb, transcription-api, olga-mysql).
- **Démonstration** (`docker-compose.prod.yml`) : Traefik (Let's Encrypt HTTP-01, basic auth, socket Docker en lecture seule), postgres, redis, rest-api, websocket, visio-app (nginx), generation_rapport, ollama + ollama-init, completion-formulaire, transcription-api, pile OLGA. **Absents** : oncovision-api, MongoDB, MinIO ; coturn est commenté. Volumes : `postgres_data`, `redis_data`, `letsencrypt_data`, `generation_rapport_output`, `ollama_data`, `olga_mysql_data`. Le nom « prod » ne signifie pas production réelle (§I).
- Autres fichiers : `docker-compose.registry.yml`, `docker-compose.local-dns.yml`, scripts dans `scripts/`.
- Images : `traefik:latest`, `redis:7-alpine`, `postgres:16-alpine`, `mongo:7`, `minio/minio` (sans tag), `mysql:latest`, `phpmyadmin/phpmyadmin:latest`, `kirito140/olga-backend:latest`, `coturn/coturn`, `ollama/ollama`.
- Les pièces jointes RCP vont dans le volume local `uploads_data` (`/app/uploads/prive`, 20 Mo max) et **pas** dans S3. MinIO n'est utilisé que par OncoVision.

### B.3 Écarts et risques constatés
| # | Constat | Gravité | Référence |
|---|---|---|---|
| 1 | La clé Groq est exposée au navigateur (`VITE_GROQ_API_KEY`), ainsi que `VITE_METERED_API_KEY` : toute variable `VITE_*` est publique dans le bundle | Élevée | `visio-app/` |
| 2 | `prisma db push` exécuté au démarrage du conteneur (pas de migrations versionnées) : risque de perte/altération de schéma | Élevée | `rest-api/docker-entrypoint.sh` |
| 3 | Aucune sauvegarde trouvée (pas de `pg_dump`, restic, etc.) | Élevée | recherche dans le dépôt |
| 4 | CORS `allow_origins=["*"]` sur transcription-api et completion-formulaire | Moyenne | `new_transcription/`, `Completion_formulaire/` |
| 5 | Mots de passe par défaut faibles dans le compose de dev (`minioadmin`, coturn `admin:password`) | Moyenne | `docker-compose.yml` |
| 6 | Images non figées (`:latest`, `minio/minio` sans tag, `redis:7-alpine` flottant) | Moyenne | composes |
| 7 | Modèle Gemini par défaut `gemini-2.0-flash` : arrêté par Google le 2026-06-01 (voir §O) | Moyenne | `Completion_formulaire/` |
| 8 | `api.service.ts` de websocket cible `localhost:3000` en dur et appelle une route `/rooms` obsolète | Faible | `websocket/src/services/api.service.ts` |
| 9 | Le compose « prod » ne contient pas OncoVision/MongoDB/MinIO : la visionneuse n'est pas démontrable avec lui | Moyenne | `docker-compose.prod.yml` |
| 10 | OLGA inutilisable sans `apiKey.json` Firebase | Moyenne | `RECETTE_US.md` (US-25) |
| 11 | Les anciennes constatations « pas d'authentification » de `AUDIT_NEXUSCARE.md` (S1/S2) sont **périmées** : l'authentification JWT existe | Information | `AUDIT_NEXUSCARE.md` |

---

## C. Architecture cible

### C.1 Principes
1. **Monolithe modulaire + services séparés seulement si nécessaire** : `rest-api` reste un seul déploiement ; on sépare quand la technologie (Python IA), la charge ou le cycle de vie diffèrent (OncoVision, temps réel, services IA).
2. **Une seule source de vérité par donnée** (§F) ; les caches et index sont reconstructibles.
3. **Synchrone pour ce qui attend une réponse, asynchrone pour ce qui peut attendre** (flux Valkey, ingestion RAG, synchronisation mobile).
4. **Pas de technologie ajoutée sans besoin** : voir §M pour les composants écartés.
5. **Compatibilité avec l'existant** : NestJS, PostgreSQL, FastAPI, Docker Compose.

### C.2 Vue d'ensemble
Voir la page 1 du schéma. Couches : Clients (web ; mobile en P2) → Accès (Traefik, coturn, Keycloak en P2) → Services (rest-api, websocket, services IA, OncoVision, OLGA ; module de règles, API de synchronisation, passerelle LLM, agent et pipeline RAG en P2) → Données (PostgreSQL, Valkey, MongoDB, stockage S3, volume de fichiers, MySQL OLGA ; pgvector et Orthanc en P2) → fournisseurs tiers (Gemini, Groq, Gladia, Metered, Let's Encrypt).

### C.3 Phase 1 en bref
Consolider sans ajouter de service : **sauvegardes planifiées**, **versions d'images figées**, **secrets hors dépôt et mots de passe générés**, **healthchecks sur tous les services**, **retrait de la clé Groq du navigateur**, **Valkey** à la place de Redis 7, **remplaçant de MinIO** à valider, **décision sur MongoDB** (licence SSPL), CORS restreint.

### C.4 Phase 2 en bref
Application mobile + mode hors ligne limité (§C.5), Keycloak (OIDC), module de règles RBAC/ABAC unifié, passerelle LLM, agent conversationnel avec RAG (§C.6), pgvector ; conditionnels : moteur de planification, Orthanc.

### C.5 Mode hors ligne (mobile, phase 2)
Aucun mode hors ligne n'existe aujourd'hui (le cache TanStack Query du web est en mémoire). Proposition volontairement **limitée** — on ne promet pas un fonctionnement entièrement hors ligne.

| Aspect | Décision proposée |
|---|---|
| Données locales | SQLite (`expo-sqlite`, MIT) : dossiers et ordres du jour **autorisés pour l'utilisateur** déjà synchronisés, brouillons de notes/commentaires |
| Actions possibles hors ligne | Lire les données synchronisées ; saisir des brouillons de notes et de commentaires de cas ; mettre en file des actions simples (note, accusé de lecture) |
| Actions interdites hors ligne | Démarrer ou rejoindre une visio ; **valider un cas ou le quorum** ; envoyer un DICOM ; lancer l'IA ; ouvrir un dossier non synchronisé |
| File d'actions (outbox) | Table SQLite ; chaque action est horodatée, porte une clé d'idempotence et un état (en attente, envoyée, acceptée, rejetée) |
| Identifiants / idempotence | UUID généré côté client pour chaque action et chaque brouillon ; le serveur mémorise les clés déjà traitées et renvoie le même résultat en cas de rejeu |
| Synchronisation | `POST /sync/push` (lot d'actions + clés), `GET /sync/pull?since=<curseur>` (deltas autorisés) ; déclenchée au retour du réseau et à l'ouverture de l'application |
| Conflits | État **validé** (cas, quorum) : le serveur gagne, l'action locale est rejetée avec un motif. Brouillons/notes : dernière écriture par champ avec horodatage **serveur** ; conflit renvoyé au mobile si le cas a été validé entre-temps |
| Données sensibles | Base locale chiffrée, effacée à la déconnexion, durée de rétention limitée ; démonstration avec données fictives uniquement ; pas d'image médicale en local |
| Droits | Le pull ne renvoie que ce que le moteur de règles autorise ; révocation d'un droit = invalidation au prochain pull |

### C.6 Chaîne RAG complète (cible, phase 2)
Rien de tel n'existe dans le dépôt (aucun pgvector, aucune base vectorielle branchée, aucun LangChain ; seule une configuration Qdrant non branchée existe dans PathoCollab).

1. **Dépôt** : un document (CR PDF, pièce jointe) est enregistré ; événement « document déposé » dans le flux Valkey.
2. **Ingestion** (worker Python) : lecture du document brut → extraction du texte → découpage en segments avec métadonnées (réunion, cas, droits d'accès, version).
3. **Vectorisation** : embeddings calculés via la **passerelle LLM** (modèle local Ollama par défaut, aucune donnée de santé vers un tiers sans décision explicite).
4. **Index** : segments + vecteurs stockés dans **pgvector** (même PostgreSQL).
5. **Question** : l'agent reçoit la question et l'identité de l'utilisateur ; le **moteur de règles** calcule les réunions/cas accessibles.
6. **Recherche** : similarité vectorielle **filtrée par droits** → top-k segments.
7. **Réponse** : appel LLM via la passerelle avec les segments ; réponse **avec références** (document, page/segment) ; refus de répondre si rien de pertinent n'est trouvé.
8. **Mise à jour/suppression** : un document modifié est réindexé ; un document supprimé ou dont les droits changent voit ses segments supprimés ou invalidés (§F.3).

### C.7 Architecture en médaillon (Bronze/Silver/Gold)
**Non adoptée comme couche de plateforme de données** : elle sert à organiser des flux d'ingestion massifs et hétérogènes (scraping, lacs de données), absents ici. Le projet n'a pas de source externe à collecter, et PostgreSQL reste la source de vérité. Seule la chaîne RAG reprend l'**analogie** : documents bruts dans le stockage S3 (≈ Bronze, jamais modifiés) → texte extrait et segmenté (≈ Silver) → index sémantique pgvector (≈ Gold). Ces trois états sont reconstructibles à partir des documents bruts.

---

## D. Catalogue des composants

Généré à partir du modèle unique `scripts/architecture/model.py` (même identifiants que le schéma). Phase : P1/P2. État : E existant, C cible, E→C à faire évoluer.


### D — Clients

| Composant | Responsabilité | Technologie | Entrées / sorties | Dépendances | Phase | État actuel |
|---|---|---|---|---|---|---|
| Application web (visio-app) | Interface utilisateur : réunions, chat, visio, suivi RCP, dossiers, rapports | React 19, Vite 7, TanStack Query, Tailwind, antd ; nginx en prod | Entrées : actions utilisateur, JWT. Sorties : REST, Socket.IO, WebRTC, WebSocket audio | rest-api, websocket, coturn, transcription-api, OLGA (via rest-api) | P1 | E (existant) — SPA ; routes /login, /meetings, /chat, /meeting/:id/suivi, /meeting/:id/call, /reports… |
| Visionneuse OncoVision (lib React) | Affichage des lames numériques et annotations collaboratives | Bibliothèque React 19 embarquée (module OncoVision) | Entrées : images DeepZoom, salle de collaboration. Sorties : annotations | oncovision-api | P1 | E (existant) — Embarquée dans l'application web |
| [P2] Application mobile | Consultation et saisie en mobilité, mode hors ligne limité | React Native + Expo (proposition, à valider) | Entrées : actions utilisateur. Sorties : HTTPS sync push/pull, WSS | API de synchronisation, Keycloak | P2 | C (cible) — N'existe pas dans le dépôt |
| [P2] Base locale embarquée | Copie locale des données autorisées hors ligne | SQLite (expo-sqlite, licence MIT) | Entrées : réponses de pull. Sorties : lectures UI | Application mobile | P2 | C (cible) |
| [P2] Moteur de synchronisation et file d'actions | File d'actions hors ligne, rejeu idempotent, orchestration locale | Table SQLite « outbox » + petite machine à états (code maison) | Entrées : actions locales. Sorties : requêtes push avec clé d'idempotence | Base locale, API de synchronisation | P2 | C (cible) |

### D — Accès et réseau

| Composant | Responsabilité | Technologie | Entrées / sorties | Dépendances | Phase | État actuel |
|---|---|---|---|---|---|---|
| Traefik (reverse proxy) | Point d'entrée HTTPS, routage, basic auth de démonstration | Traefik (image traefik:latest), TLS Let's Encrypt HTTP-01 | Entrées : HTTPS 80/443. Sorties : HTTP interne | visio-app, rest-api, websocket | P1 | E (existant) — Présent dans docker-compose.prod.yml |
| coturn (STUN/TURN) | Relais WebRTC quand la connexion directe échoue | coturn/coturn, UDP 3478 + 50000-50020 | Entrées/sorties : flux média chiffrés | Application web | P1 | E (existant) — Dans docker-compose.yml ; commenté en prod (la config web prévoit Metered) |
| [P2] Keycloak (OAuth2/OIDC) | Fournisseur d'identité : OIDC, rôles, SSO | Keycloak (licence Apache-2.0) | Entrées : connexions. Sorties : jetons JWT signés (JWKS) | rest-api, websocket, mobile | P2 | C (cible) — En phase 1 : JWT HS256 maison dans rest-api (existant) |

### D — Services back-end

| Composant | Responsabilité | Technologie | Entrées / sorties | Dépendances | Phase | État actuel |
|---|---|---|---|---|---|---|
| rest-api (API métier) | Authentification, réunions, RCP (quorum, cas, CR), dossiers, messages, groupes, proxy IA/formulaires | NestJS 11, Prisma 7, argon2, JWT HS256 maison | Entrées : REST/JWT, flux Valkey. Sorties : SQL, HTTP vers services IA/OLGA/OncoVision | PostgreSQL, Valkey, generation_rapport, completion-formulaire, OLGA, oncovision-api | P1 | E (existant) — Monolithe modulaire (un seul déploiement) |
| websocket (temps réel) | Signalisation WebRTC, présence, chat de salle/groupe/message direct | Node.js, Express 5, Socket.IO | Entrées : événements Socket.IO (JWT dans le handshake). Sorties : SQL, XADD Valkey | PostgreSQL, Valkey | P1 | E (existant) |
| generation_rapport | Compte rendu de réunion : transcription, analyse, génération PDF | Python, FastAPI, reportlab, Groq Whisper, Gemini | Entrées : audio/texte via rest-api. Sorties : texte, PDF | Groq, Gemini | P1 | E (existant) |
| completion-formulaire | Extraction de champs de formulaire depuis du texte | Python, FastAPI, Gemini ou Ollama (variable LLM_PROVIDER) | Entrées : texte + schéma de formulaire. Sorties : JSON de champs | Gemini ou Ollama | P1 | E (existant) |
| transcription-api | Transcription audio en direct (WebSocket) et extraction via Ollama | Python, FastAPI, Whisper, Vosk, moteurs Gladia/Groq | Entrées : flux audio WebSocket. Sorties : texte | Ollama, Groq/Gladia (selon moteur) | P1 | E (existant) |
| Ollama (LLM local) | Inférence locale sans sortie de données | Ollama (licence MIT), modèle mistral | Entrées : prompts HTTP. Sorties : texte | — | P1 | E (existant) — Dans docker-compose.prod.yml (ollama + ollama-init) |
| oncovision-api | Registre d'images, DeepZoom, salles de collaboration, dessins | Python, FastAPI, s3fs, OpenSlide, DICOM/TIFF | Entrées : upload d'images, REST/WebSocket. Sorties : tuiles, annotations | MongoDB, stockage S3, segmenteur | P1 | E (existant) — Salles de collaboration en mémoire (perdues au redémarrage) |
| Segmenteur InstanSeg | Segmentation de lames | Python, PyTorch (CPU), InstanSeg | Entrées : image. Sorties : masques | oncovision-api | P1 | E (existant) — Défini dans OncoVision/docker/compose.yml, hors compose principal |
| OLGA (référentiel de formulaires) | Définition et service des formulaires dynamiques | Image kirito140/olga-backend (api, admin, designer) | Entrées : GET formulaire. Sorties : JSON de formulaire | MySQL OLGA, clé Firebase | P1 | E (existant) — Non opérationnel sans olga/config/apiKey.json (RECETTE_US : US-25 bloquée) |
| Valkey (cache et Streams) | Cache de chat, flux d'événements asynchrones (stream:chat:message_sent) | Redis 7 aujourd'hui (redis:7-alpine) → Valkey (licence BSD-3) | Entrées : XADD, LPUSH. Sorties : XREADGROUP | — | P1 | E→C (à faire évoluer) — Le consommateur actuel ne fait que journaliser |
| [P2] API de synchronisation | Réception idempotente des actions hors ligne, deltas vers le mobile | Module de rest-api : POST /sync/push, GET /sync/pull?since= | Entrées : lots d'actions + clés d'idempotence. Sorties : deltas, conflits | PostgreSQL | P2 | C (cible) |
| [P2] Moteur de règles et politiques (RBAC/ABAC) | Décisions d'accès (rôle + attributs) et règles métier (quorum) | Module TypeScript de rest-api (unifie access-rules.ts et quorum.ts) | Entrées : sujet, ressource, contexte. Sorties : autorisé/refusé + motif | PostgreSQL, Keycloak (rôles) | P2 | C (cible) — Existant partiel : access-rules.ts et quorum.ts |
| [P2] Moteur de planification RCP | Proposition de créneaux respectant le quorum | Module de rest-api (si confirmé par l'enseignant) | Entrées : disponibilités, spécialités. Sorties : créneaux proposés | PostgreSQL, moteur de règles | P2 | C (cible) — Conditionnel : projet peut-être non concerné |
| [P2] Agent conversationnel (RAG) | Répond sur les documents de la RCP avec références aux sources | Python, FastAPI (extension de generation_rapport ou service dédié) | Entrées : question + utilisateur. Sorties : réponse + citations | pgvector, passerelle LLM, moteur de règles | P2 | C (cible) |
| [P2] Pipeline d'ingestion RAG | Prépare les documents pour la recherche sémantique | Worker Python : extraction, découpage, embeddings, indexation | Entrées : événement « document déposé ». Sorties : segments + vecteurs | Stockage S3, PostgreSQL/pgvector, passerelle LLM | P2 | C (cible) |
| [P2] Service d'accès LLM (passerelle) | Point unique d'appel aux LLM : choix du fournisseur, clés, journalisation, contrôle des données | Module Python partagé, fournisseur choisi par configuration | Entrées : prompt + politique. Sorties : texte/embeddings | Ollama, Gemini, Groq | P2 | C (cible) — Aujourd'hui chaque service appelle son fournisseur |

### D — Données et stockage

| Composant | Responsabilité | Technologie | Entrées / sorties | Dépendances | Phase | État actuel |
|---|---|---|---|---|---|---|
| PostgreSQL 16 | Source de vérité métier (11 modèles) | postgres:16-alpine, Prisma | Entrées : SQL. Sorties : lignes | — | P1 | E (existant) |
| [P2] pgvector (extension PostgreSQL) | Index vectoriel pour la recherche sémantique | pgvector (licence PostgreSQL) | Entrées : vecteurs. Sorties : voisins les plus proches | PostgreSQL | P2 | C (cible) |
| MongoDB 7 (OncoVision) | Registre d'images et dessins (collection « drawings ») | mongo:7 (licence SSPL, non reconnue open source par l'OSI) | Entrées : documents. Sorties : documents | — | P1 | E (existant) — Point à décider : licence SSPL vs contrainte open source |
| Stockage objet S3 | Images de lames et DICOM ; documents RAG en phase 2 | MinIO aujourd'hui (AGPL v3, dépôt communautaire archivé) → SeaweedFS (Apache-2.0) à valider | Entrées : API S3. Sorties : objets | — | P1 | E→C (à faire évoluer) |
| Volume de fichiers (pièces jointes RCP) | Pièces jointes RCP (PDF, images, DICOM, 20 Mo max) | Volume Docker uploads_data (/app/uploads/prive) | Entrées : upload. Sorties : lecture contrôlée | — | P1 | E (existant) — Cible phase 2 : migrer vers le stockage S3 |
| MySQL (OLGA) | Base propre à OLGA | mysql:latest | SQL | — | P1 | E (existant) |
| [P2] Orthanc (DICOMweb) | Serveur DICOM : STOW/QIDO/WADO si l'imagerie hospitalière est intégrée | Orthanc (GPLv3+ ; plugin DICOMweb AGPL) | Entrées : DICOM. Sorties : DICOMweb | — | P2 | C (cible) — Conditionnel : besoin à confirmer |
| Sauvegardes (pg_dump + volumes) | Restauration après incident (aucune sauvegarde trouvée dans le dépôt) | Script planifié (pg_dump) + copie des volumes sur un support séparé | Entrées : bases et volumes. Sorties : archives | PostgreSQL, volumes | P1 | C (cible) |
| Healthchecks et journaux | Détecter les services arrêtés et lire les erreurs | Healthchecks Docker + docker logs (sans nouvelle technologie) | — | Tous les services | P1 | E→C (à faire évoluer) — Healthchecks seulement sur 6 services aujourd'hui |

**Granularité** : « module logique » = code dans un déploiement existant (ex. API de synchronisation, moteur de règles, planification dans `rest-api`) ; « service déployé » = conteneur propre (ex. generation_rapport, oncovision-api). On ne crée un conteneur que si la technologie, la charge ou la sécurité l'impose.

---

## E. Interactions et protocoles

| Émetteur | Récepteur | Fonction / événement | Protocole | Données | Mode | En cas de panne |
|---|---|---|---|---|---|---|
| Web | Traefik → rest-api | API métier (réunions, RCP, dossiers) | HTTPS + JWT | JSON | Sync | Message d'erreur ; données en cache mémoire (TanStack Query) seulement |
| Web | websocket | join-room, offer/answer/ice-candidate, chat | WSS (Socket.IO) + JWT handshake | Événements | Sync (temps réel) | Reconnexion automatique du client ; chat indisponible |
| Web | coturn / pair | Média WebRTC | STUN/TURN, UDP | Audio/vidéo chiffrés | Temps réel | Visio possible seulement en connexion directe |
| Web | transcription-api | Flux audio | WebSocket | Audio → texte | Temps réel | Transcription indisponible |
| websocket | PostgreSQL | Présence, messages | SQL (pg) | Lignes | Sync | Erreur renvoyée au client |
| websocket | Valkey | `XADD stream:chat:message_sent` + cache | Protocole Redis | Événement de message | **Async** | Le chat fonctionne sans le flux ; événement perdu |
| Valkey | rest-api | `XREADGROUP nestjs-api` | Protocole Redis | Événement | **Async** | Aujourd'hui journalisation seulement : sans effet métier |
| rest-api | PostgreSQL | Lecture/écriture métier | SQL (Prisma) | Lignes | Sync | API en erreur 5xx |
| rest-api | generation_rapport | `POST /ai/generate-report`, `/analyze` | HTTP | Audio/texte → texte, PDF | Sync | Erreur renvoyée ; rien n'est enregistré |
| rest-api | completion-formulaire | `POST /forms/extract` | HTTP | Texte + schéma → JSON | Sync | Formulaire non pré-rempli |
| rest-api | OLGA | `GET /forms/:id` | HTTP | JSON de formulaire | Sync | Formulaire indisponible (voir B.3 n°10) |
| rest-api | oncovision-api | Upload d'images DICOM/TIFF | HTTP multipart | Image | Sync | Upload refusé |
| oncovision-api | MongoDB / S3 | Registre, dessins / images | Protocole Mongo / S3 (s3fs) | Documents, objets | Sync | Visionneuse indisponible |
| oncovision-api | Segmenteur | Segmentation | HTTP | Image → masques | Sync | Segmentation indisponible |
| generation_rapport | Groq / Gemini | Transcription / analyse | HTTPS + clé | Audio, texte | Sync | Erreur ; pas de repli automatique |
| completion-formulaire | Gemini ou Ollama | Extraction | HTTPS / HTTP | Texte | Sync | Idem |
| transcription-api | Ollama, Groq, Gladia | `/extract`, transcription | HTTP / HTTPS | Texte, audio | Sync | Moteur indisponible |
| *[P2]* Keycloak | rest-api, websocket | Validation des jetons | JWKS (OIDC) | Clés publiques | Sync | Jetons déjà émis valables jusqu'à expiration |
| *[P2]* Mobile | API de synchronisation | `POST /sync/push`, `GET /sync/pull` | HTTPS + jeton OIDC | Lots d'actions, deltas | **Async** (au retour réseau) | Actions conservées dans l'outbox |
| *[P2]* Pipeline RAG / agent | Passerelle LLM | Embeddings / prompts | HTTP interne | Texte | Async / sync | Ingestion mise en attente ; agent indisponible |
| *[P2]* Passerelle LLM | Ollama / Gemini / Groq | Appels LLM | HTTP / HTTPS | Texte | Sync | Repli configurable, refus si politique interdit un tiers |

---

## F. Répartition des données

### F.1 Tableau
| Donnée | Source de vérité | Stockage | Producteurs | Consommateurs | Copies / index | Règle de synchronisation |
|---|---|---|---|---|---|---|
| Utilisateurs, professions, réunions, cas, participants, comptes rendus, dossiers patients, groupes, messages, pièces jointes (métadonnées) | PostgreSQL | PostgreSQL 16 (11 modèles Prisma) | rest-api (écritures métier), websocket (présence, messages) | rest-api, websocket, web | Cache de chat Valkey ; base locale mobile (P2) | PostgreSQL fait foi ; le cache expire (TTL 3600 s) |
| Pièces jointes RCP (fichiers) | Volume `uploads_data` | `/app/uploads/prive` (20 Mo max) | rest-api | rest-api (lecture contrôlée) | Aucune | P2 : migration vers S3 ; sauvegarde du volume (P1) |
| Cache et événements de chat | PostgreSQL (messages) | Valkey | websocket | rest-api (consommateur) | Reconstructible | Perte acceptable : le cache se reconstruit |
| Images de lames, DICOM | Stockage S3 | MinIO aujourd'hui → remplaçant à valider | oncovision-api | oncovision-api, viewer | Registre MongoDB | Le registre référence l'objet ; suppression des deux côtés |
| Registre d'images, dessins | MongoDB | MongoDB 7 | oncovision-api | oncovision-api, viewer | — | Décision licence à prendre (§H.3) |
| Salles de collaboration | Mémoire de oncovision-api | Aucun | oncovision-api | viewer | — | Perdues au redémarrage (constat) |
| Formulaires (définitions) | OLGA | MySQL OLGA | OLGA | rest-api, web | — | rest-api interroge OLGA, pas de copie |
| PDF de comptes rendus générés | Volume `generation_rapport_output` | Volume Docker | generation_rapport | rest-api | — | Sauvegarde du volume (P1) |
| *[P2]* Segments + vecteurs | Documents bruts (S3/volume) | pgvector | pipeline RAG | agent | Reconstructible | Réindexation à chaque modification |
| *[P2]* Actions hors ligne | Serveur après acceptation | outbox SQLite → PostgreSQL | mobile | API de synchronisation | Clés d'idempotence | §C.5 |

### F.2 Services autorisés à écrire
Chaque donnée a un **seul service écrivain** : PostgreSQL = rest-api (et websocket pour présence/messages) ; volume pièces jointes = rest-api ; MongoDB/S3 = oncovision-api ; MySQL = OLGA ; vecteurs (P2) = pipeline RAG. Les autres services lisent via l'API de l'écrivain.

### F.3 Suppression et invalidation
- Suppression d'un document : suppression de l'objet, de ses métadonnées, puis de ses segments/vecteurs (P2) ; le flux « document supprimé » déclenche l'invalidation.
- Changement de droits : prochain `pull` mobile sans la donnée ; segments RAG filtrés au moment de la requête (le filtre de droits n'est jamais fait « à l'indexation seulement »).
- Déconnexion mobile : effacement de la base locale.
- Données de démonstration : jeu fictif, remis à zéro par restauration d'une sauvegarde.

---

## G. Parcours de bout en bout

**G.1 Préparer et tenir une RCP** (existant) : un praticien ouvre l'application web → s'authentifie (JWT) → consulte la réunion et les dossiers (rest-api → PostgreSQL) → rejoint la visio (websocket pour la signalisation, WebRTC pour le média, coturn en repli) → le quorum de 3 spécialités est contrôlé (`quorum.ts`) → l'audio est transcrit (transcription-api) → le compte rendu est généré (rest-api → generation_rapport → Groq/Gemini → PDF).

**G.2 Examiner une lame numérique** (existant, hors compose de démonstration) : upload de l'image via rest-api → oncovision-api enregistre dans S3 et le registre MongoDB → la visionneuse React charge les tuiles → annotations partagées par WebSocket (salle en mémoire) → dessins enregistrés dans MongoDB.

**G.3 Pré-remplir un formulaire par IA** (existant, OLGA requis) : rest-api récupère la définition du formulaire dans OLGA → envoie le texte et le schéma à completion-formulaire → le modèle (Gemini ou Ollama) renvoie les champs → le formulaire est pré-rempli pour validation humaine.

**G.4 Consulter en mobilité sans réseau** (cible P2) : connexion OIDC (Keycloak) → `pull` initial des dossiers autorisés → hors ligne : lecture et brouillon de note (outbox) → retour réseau : `push` idempotent → le serveur accepte ou rejette selon l'état du cas → `pull` des deltas.

**G.5 Interroger l'agent sur les documents d'une RCP** (cible P2) : le CR est déposé → ingestion (§C.6) → l'utilisateur pose une question → filtre de droits → recherche pgvector → réponse avec références.

---

## H. Choix techniques et alternatives

Licences vérifiées auprès de sources officielles ou de leurs miroirs (§O) en décembre 2026 ; une licence peut changer, à revérifier avant usage.

| Choix | Alternative(s) crédible(s) | Raison du choix / de l'alternative | Licence |
|---|---|---|---|
| Monolithe modulaire (rest-api) + services spécialisés | Microservices fins ; monolithe unique | Équipe étudiante : peu de services à opérer ; Python imposé par l'IA | — |
| **Valkey** (Streams, cache) | Redis ≥ 7.4 ; RabbitMQ | Redis ≤ 7.2 est BSD-3, mais 7.4–7.8 est RSALv2/SSPLv1 et 8+ ajoute AGPLv3 ; `redis:7-alpine` est un tag flottant qui peut être ≥ 7.4. Valkey : BSD-3, protocole compatible → changement d'image minimal | BSD-3 |
| **PostgreSQL** (source de vérité) | MySQL (déjà présent pour OLGA) | Déjà en place, Prisma, extensions (pgvector) | Licence PostgreSQL |
| **pgvector** (P2) | Qdrant (Apache-2.0) | Un seul moteur à sauvegarder ; volume de documents faible ; Qdrant écarté (§M) | Licence PostgreSQL |
| **Stockage S3** : MinIO aujourd'hui → **SeaweedFS** à valider | Garage ; RustFS (non vérifié) | Le dépôt communautaire MinIO est en maintenance puis archivé (2025–2026), licence AGPLv3, images non publiées depuis oct. 2025 ; SeaweedFS Apache-2.0 avec API S3 ; Garage AGPLv3 | AGPLv3 / Apache-2.0 |
| **MongoDB** (OncoVision) — à trancher | FerretDB (Apache-2.0, sur PostgreSQL + extension DocumentDB) ; PostgreSQL JSONB | MongoDB est sous **SSPL, non reconnue open source par l'OSI** → en conflit avec la contrainte. Deux collections seulement : JSONB serait la voie la plus simple | SSPL / Apache-2.0 |
| **Keycloak** (P2) | Zitadel (AGPL-3.0 depuis v3) ; JWT maison conservé | Apache-2.0, CNCF, OIDC standard ; en phase 1 le JWT maison suffit | Apache-2.0 |
| **Mobile React Native + Expo** (P2) | PWA ; Flutter | Réutilise TypeScript/React de l'équipe. Licence de React Native **non vérifiée** dans ce dossier | à vérifier |
| **SQLite via expo-sqlite** + outbox maison (P2) | RxDB (stockages SQLite/IndexedDB optimisés « Premium », payants) ; PowerSync (FSL, source-available) | Seules des briques réellement open source ; la synchro à écrire est petite (§C.5) | MIT |
| **Ollama** (LLM local) | Services cloud (Gemini, Groq) | Les données de santé ne quittent pas l'infrastructure ; clouds gardés comme option configurable | MIT |
| Passerelle LLM (P2) | LangChain (langchain-postgres MIT) ; appels directs | Un point unique de contrôle suffit ; pas de framework de plus | — |
| Machine à états dans le module `rcp` | Temporal (MIT) | Temporal ajouterait plusieurs services pour quelques statuts | MIT |
| Orthanc (P2, conditionnel) | Pas d'intégration PACS | Cœur GPLv3+, plugin DICOMweb AGPL ; l'usage par REST/DICOM est couvert par la FAQ de licence d'Orthanc | GPLv3+ / AGPL |
| Moteur de règles maison (P2) | OPA, Drools, json-rules-engine | Les règles sont peu nombreuses (`access-rules.ts`, `quorum.ts`) ; licences d'OPA/Drools/json-rules-engine **non vérifiées** | — |

### H.1 Points à faire arbitrer
MongoDB (garder, FerretDB, ou JSONB) ; remplaçant de MinIO (SeaweedFS à valider par un essai) ; Valkey (changement d'image à tester avec le consommateur `XREADGROUP`).

---

## I. Déploiement

### I.1 Trois contextes
| | Développement | Démonstration | Cible |
|---|---|---|---|
| Fichier | `docker-compose.yml` (17 services) | `docker-compose.prod.yml` | À définir (P1 : même fichier durci ; P2 : + nouveaux services) |
| Réseau | bridge `oncocollab-network` | idem + Traefik en frontal | Réseau « public » (Traefik seul) + réseau « interne » (tout le reste) |
| Ports | Publiés sur l'hôte : front 5173, API 3000, websocket 4000, IA 8000–8002, OncoVision 8003, MinIO 9000/9001, MongoDB 27017, postgres 5432, redis 6379, OLGA 3307/81/9091/8081/8080, coturn 3478 + UDP 50000-50020 | 80/443 via Traefik (vérifier qu'aucun autre port n'est publié) | Seuls 80/443 (+ UDP TURN) exposés ; bases non publiées |
| Config / secrets | `.env` (modèle `.env.example`), valeurs par défaut faibles | `.env` hors dépôt | Secrets générés, non versionnés ; plus de `VITE_*` secrets |
| Healthchecks | 6 services sur 17 | partiels | Tous les services |
| Volumes | postgres_data, redis_data, olga_mysql_data, uploads_data, minio_data, mongodb_data | postgres_data, redis_data, letsencrypt_data, generation_rapport_output, ollama_data, olga_mysql_data | Idem + sauvegarde planifiée |
| Sauvegardes | Aucune | Aucune | `pg_dump` planifié + copie des volumes sur support séparé ; **test de restauration** |
| Journaux | `docker logs` | `docker logs` | `docker logs` avec rotation ; pas de nouvel outil |

**Un Docker Compose local n'est pas un déploiement de production.** `docker-compose.prod.yml` est un compose de démonstration avec données fictives : un seul hôte, pas de haute disponibilité, pas de supervision, pas de sauvegarde.

### I.2 Évolutions de phase 1
Figer les tags d'images, générer les secrets, sauvegardes, healthchecks complets, ajouter oncovision-api (+ stockage) au compose de démonstration si la visionneuse doit être montrée, remplacer `prisma db push` par des migrations versionnées (à décider avec l'enseignant, ce dossier ne lance aucune migration).

---

## J. Sécurité

### J.1 Minimum phase 1
1. Retirer la clé Groq du navigateur : passer par l'endpoint de transcription existant de l'API.
2. Secrets forts et hors dépôt ; supprimer les mots de passe par défaut.
3. Images figées ; Traefik et MySQL non en `:latest`.
4. Restreindre le CORS `*` aux origines nécessaires.
5. Bases de données non publiées sur l'hôte en démonstration.
6. Journaliser les accès aux dossiers (à définir).

### J.2 Démonstration vs déploiement réel
- **Démonstration** : données **fictives uniquement**, accès restreint, basic auth.
- **Déploiement réel** (hors périmètre de la SAÉ) : exigerait notamment un hébergement adapté aux données de santé, un cadre juridique et une analyse de risques. **Ce dossier ne revendique aucune conformité ni certification** (HDS, RGPD, etc.) : rien de tel n'a été démontré.

### J.3 Phase 2
OIDC (Keycloak), RBAC/ABAC, chiffrement de la base locale mobile, journal d'audit, passerelle LLM qui interdit les fournisseurs tiers pour les données de santé sauf décision explicite.

---

## K. Répartition du travail

Aucun nom de membre n'a été confirmé : chaque lot est « **membre à attribuer** ».

| Lot | Responsable | Composants | Livrables | Dépendances | Critère d'achèvement |
|---|---|---|---|---|---|
| L1 Durcissement déploiement | membre à attribuer | traefik, composes, obs, backup | Compose figé, healthchecks, script de sauvegarde, secrets | — | `docker compose up` sain ; restauration testée |
| L2 Sécurité front/API | membre à attribuer | web, api | Clé Groq retirée, CORS restreint | — | Aucune clé dans le bundle ; test de requête refusée |
| L3 Données et licences | membre à attribuer | bus, s3, mongo | Valkey en place, essai SeaweedFS, décision MongoDB | L1 | Services OncoVision et chat fonctionnels avec les nouveaux composants |
| L4 Règles et droits (P2) | membre à attribuer | policy | Module unifié | L2 | Tests des règles existantes inchangés |
| L5 Mobile + sync (P2) | membre à attribuer | mobile, localdb, outbox, sync | App minimale, API de synchro | L4 | Scénario G.4 démontré |
| L6 Passerelle LLM + RAG (P2) | membre à attribuer | llmgw, rag, agent, pgv | Chaîne §C.6 | L4, L3 | Réponse avec références, droits respectés |
| L7 Conditionnels | membre à attribuer | plan, orthanc | Décision puis éventuelle intégration | Avis de l'enseignant | Décision écrite |

---

## L. Découpage phase 1 / phase 2

| | Contenu | Dépendances | Critères d'acceptation | Ordre d'intégration |
|---|---|---|---|---|
| Phase 1 | L1, L2, L3 | — | Aucune clé secrète côté navigateur ; sauvegarde + restauration testées ; images figées ; 100 % des services avec healthcheck ; licences des composants de données tranchées | 1. L1 → 2. L2 → 3. L3 |
| Phase 2 | L4, L5, L6, (L7) | Phase 1 terminée | Mobile : scénario G.4 ; RAG : réponse sourcée et filtrée par droits ; OIDC fonctionnel | 4. L4 → 5. L5 et L6 en parallèle → 6. L7 |

---

## M. Composants non retenus

| Composant | Raison |
|---|---|
| Agents de scraping / couche Bronze | Aucune source web à collecter ; collecte web inadaptée à des données de santé |
| Orchestrateur de workflow (Temporal) | Quelques statuts RCP : une machine à états dans `rcp` suffit ; Temporal ajouterait plusieurs services |
| Base de graphe (Neo4j Community GPLv3) | Aucune requête de graphe ; Apache AGE (extension PostgreSQL) en recours si le besoin apparaît |
| RabbitMQ / MQTT | Valkey Streams déjà utilisé et suffisant ; RabbitMQ MPL-2.0 ajouterait un service |
| Qdrant autonome | pgvector suffit à cette échelle ; un moteur de plus à sauvegarder |
| Bibliothèque de mapping dédiée | Les DTO et `StripSensitiveInterceptor` existent déjà |
| PowerSync / RxDB Premium | Licence non open source (FSL) ou fonctionnalités payantes |

---

## N. Risques, hypothèses et décisions à valider

Classés par impact décroissant.

| # | Risque / décision | Impact | Mesure concrète |
|---|---|---|---|
| 1 | Perte de données (aucune sauvegarde, `db push` au démarrage) | Très élevé | Une restauration complète réussie depuis une sauvegarde, chronométrée |
| 2 | Fuite de clés (`VITE_GROQ_API_KEY` dans le bundle) | Élevé | `grep` du bundle de production : 0 clé |
| 3 | Licence MongoDB (SSPL) et MinIO (AGPL, archivé) vs contrainte open source | Élevé | Décision écrite de l'enseignant ; OncoVision fonctionne avec le choix retenu |
| 4 | Données de santé envoyées à des tiers (Gemini, Groq, Gladia) | Élevé | Liste des flux sortants ; aucun envoi en démonstration sans données fictives |
| 5 | Périmètre mobile/planning/Orthanc non confirmé | Moyen | Réponse de l'enseignant avant le démarrage de la phase 2 |
| 6 | Modèle Gemini par défaut arrêté (2026-06-01) | Moyen | Service de formulaire fonctionnel avec modèle valide ou Ollama |
| 7 | Compose de démonstration sans OncoVision | Moyen | Visionneuse démontrée dans le compose cible |
| 8 | Valkey incompatible avec le consommateur actuel (hypothèse : compatible) | Faible | Test `XADD`/`XREADGROUP` réussi |
| 9 | Rôles applicatifs exacts non vérifiés | Faible | Liste validée par l'équipe |

**Hypothèses** : mobile en phase 2 seulement ; données fictives en démonstration ; hébergement réel hors périmètre ; la SAÉ n'impose pas de technologie mobile.

**Limites de vérification de ce dossier** : code lu en partie ; rien n'a été exécuté ni déployé ; schémas contrôlés avec un moteur de rendu SVG maison (pas dans diagrams.net) ; aucun export SVG/PDF généré (outil draw.io indisponible) ; licences vérifiées par recherche web.

---

## O. Sources

- Redis, licences : https://redis.io/legal/licenses/
- Valkey (Linux Foundation) : https://www.linuxfoundation.org/press/linux-foundation-launches-open-source-valkey-community
- MinIO : https://github.com/minio/minio (état « maintenance » / archivé), licence AGPLv3
- SeaweedFS : https://github.com/seaweedfs/seaweedfs (Apache-2.0)
- Garage : https://garagehq.deuxfleurs.fr/
- MongoDB (SSPL) : https://www.mongodb.com/legal/licensing/server-side-public-license
- FerretDB : https://www.ferretdb.com/
- pgvector : https://github.com/pgvector/pgvector
- Keycloak : https://www.keycloak.org/ ; Zitadel : https://zitadel.com/
- Temporal : https://github.com/temporalio/temporal
- Qdrant : https://github.com/qdrant/qdrant
- RabbitMQ : https://www.rabbitmq.com/
- Orthanc (licences) : https://book.orthanc-server.com/faq/licensing.html
- Apache AGE : https://age.apache.org/ ; Neo4j Community : https://neo4j.com/licensing/
- Ollama : https://github.com/ollama/ollama
- expo-sqlite : https://docs.expo.dev/versions/latest/sdk/sqlite/
- RxDB : https://rxdb.info/ ; PowerSync : https://www.powersync.com/
- Dépréciations Gemini : https://aistudio.google.com/docs/deprecations
- diagrams.net (format .drawio) : https://www.drawio.com/doc/
