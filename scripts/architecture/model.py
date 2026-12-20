# -*- coding: utf-8 -*-
"""Modèle unique des composants NexusCare (source de vérité des schémas et du catalogue).

phase : "P1" (retenu phase 1), "P2" (prévu phase 2)
state : "E" existant vérifié dans le dépôt, "C" cible proposée, "EC" existant à faire évoluer
"""

C = {}


def comp(cid, name, layer, tech, resp, io, deps, phase, state, note="", members=None):
    C[cid] = dict(id=cid, name=name, layer=layer, tech=tech, resp=resp, io=io, deps=deps,
                  phase=phase, state=state, note=note, members=members or [])


# ---------------------------------------------------------------- Clients
comp("web", "Application web (visio-app)", "Clients",
     "React 19, Vite 7, TanStack Query, Tailwind, antd ; nginx en prod",
     "Interface utilisateur : réunions, chat, visio, suivi RCP, dossiers, rapports",
     "Entrées : actions utilisateur, JWT. Sorties : REST, Socket.IO, WebRTC, WebSocket audio",
     "rest-api, websocket, coturn, transcription-api, OLGA (via rest-api)", "P1", "E",
     "SPA ; routes /login, /meetings, /chat, /meeting/:id/suivi, /meeting/:id/call, /reports…")
comp("viewer", "Visionneuse OncoVision (lib React)", "Clients",
     "Bibliothèque React 19 embarquée (module OncoVision)",
     "Affichage des lames numériques et annotations collaboratives",
     "Entrées : images DeepZoom, salle de collaboration. Sorties : annotations",
     "oncovision-api", "P1", "E", "Embarquée dans l'application web")
comp("mobile", "Application mobile", "Clients",
     "React Native + Expo (proposition, à valider)",
     "Consultation et saisie en mobilité, mode hors ligne limité",
     "Entrées : actions utilisateur. Sorties : HTTPS sync push/pull, WSS",
     "API de synchronisation, Keycloak", "P2", "C", "N'existe pas dans le dépôt")
comp("localdb", "Base locale embarquée", "Clients",
     "SQLite (expo-sqlite, licence MIT)",
     "Copie locale des données autorisées hors ligne",
     "Entrées : réponses de pull. Sorties : lectures UI",
     "Application mobile", "P2", "C")
comp("outbox", "Moteur de synchronisation et file d'actions", "Clients",
     "Table SQLite « outbox » + petite machine à états (code maison)",
     "File d'actions hors ligne, rejeu idempotent, orchestration locale",
     "Entrées : actions locales. Sorties : requêtes push avec clé d'idempotence",
     "Base locale, API de synchronisation", "P2", "C")

# ---------------------------------------------------------------- Accès
comp("traefik", "Traefik (reverse proxy)", "Accès et réseau",
     "Traefik (image traefik:latest), TLS Let's Encrypt HTTP-01",
     "Point d'entrée HTTPS, routage, basic auth de démonstration",
     "Entrées : HTTPS 80/443. Sorties : HTTP interne",
     "visio-app, rest-api, websocket", "P1", "E", "Présent dans docker-compose.prod.yml")
comp("coturn", "coturn (STUN/TURN)", "Accès et réseau",
     "coturn/coturn, UDP 3478 + 50000-50020",
     "Relais WebRTC quand la connexion directe échoue",
     "Entrées/sorties : flux média chiffrés",
     "Application web", "P1", "E", "Dans docker-compose.yml ; commenté en prod (la config web prévoit Metered)")
comp("keycloak", "Keycloak (OAuth2/OIDC)", "Accès et réseau",
     "Keycloak (licence Apache-2.0)",
     "Fournisseur d'identité : OIDC, rôles, SSO",
     "Entrées : connexions. Sorties : jetons JWT signés (JWKS)",
     "rest-api, websocket, mobile", "P2", "C",
     "En phase 1 : JWT HS256 maison dans rest-api (existant)")

# ---------------------------------------------------------------- Back-end
comp("api", "rest-api (API métier)", "Services back-end",
     "NestJS 11, Prisma 7, argon2, JWT HS256 maison",
     "Authentification, réunions, RCP (quorum, cas, CR), dossiers, messages, groupes, proxy IA/formulaires",
     "Entrées : REST/JWT, flux Valkey. Sorties : SQL, HTTP vers services IA/OLGA/OncoVision",
     "PostgreSQL, Valkey, generation_rapport, completion-formulaire, OLGA, oncovision-api", "P1", "E",
     "Monolithe modulaire (un seul déploiement)")
comp("ws", "websocket (temps réel)", "Services back-end",
     "Node.js, Express 5, Socket.IO",
     "Signalisation WebRTC, présence, chat de salle/groupe/message direct",
     "Entrées : événements Socket.IO (JWT dans le handshake). Sorties : SQL, XADD Valkey",
     "PostgreSQL, Valkey", "P1", "E")
comp("rep", "generation_rapport", "Services back-end",
     "Python, FastAPI, reportlab, Groq Whisper, Gemini",
     "Compte rendu de réunion : transcription, analyse, génération PDF",
     "Entrées : audio/texte via rest-api. Sorties : texte, PDF",
     "Groq, Gemini", "P1", "E")
comp("form", "completion-formulaire", "Services back-end",
     "Python, FastAPI, Gemini ou Ollama (variable LLM_PROVIDER)",
     "Extraction de champs de formulaire depuis du texte",
     "Entrées : texte + schéma de formulaire. Sorties : JSON de champs",
     "Gemini ou Ollama", "P1", "E")
comp("trans", "transcription-api", "Services back-end",
     "Python, FastAPI, Whisper, Vosk, moteurs Gladia/Groq",
     "Transcription audio en direct (WebSocket) et extraction via Ollama",
     "Entrées : flux audio WebSocket. Sorties : texte",
     "Ollama, Groq/Gladia (selon moteur)", "P1", "E")
comp("ollama", "Ollama (LLM local)", "Services back-end",
     "Ollama (licence MIT), modèle mistral",
     "Inférence locale sans sortie de données",
     "Entrées : prompts HTTP. Sorties : texte",
     "—", "P1", "E", "Dans docker-compose.prod.yml (ollama + ollama-init)")
comp("onco", "oncovision-api", "Services back-end",
     "Python, FastAPI, s3fs, OpenSlide, DICOM/TIFF",
     "Registre d'images, DeepZoom, salles de collaboration, dessins",
     "Entrées : upload d'images, REST/WebSocket. Sorties : tuiles, annotations",
     "MongoDB, stockage S3, segmenteur", "P1", "E",
     "Salles de collaboration en mémoire (perdues au redémarrage)")
comp("seg", "Segmenteur InstanSeg", "Services back-end",
     "Python, PyTorch (CPU), InstanSeg",
     "Segmentation de lames", "Entrées : image. Sorties : masques",
     "oncovision-api", "P1", "E", "Défini dans OncoVision/docker/compose.yml, hors compose principal")
comp("olga", "OLGA (référentiel de formulaires)", "Services back-end",
     "Image kirito140/olga-backend (api, admin, designer)",
     "Définition et service des formulaires dynamiques",
     "Entrées : GET formulaire. Sorties : JSON de formulaire",
     "MySQL OLGA, clé Firebase", "P1", "E",
     "Non opérationnel sans olga/config/apiKey.json (RECETTE_US : US-25 bloquée)")
comp("bus", "Valkey (cache et Streams)", "Services back-end",
     "Redis 7 aujourd'hui (redis:7-alpine) → Valkey (licence BSD-3)",
     "Cache de chat, flux d'événements asynchrones (stream:chat:message_sent)",
     "Entrées : XADD, LPUSH. Sorties : XREADGROUP",
     "—", "P1", "EC", "Le consommateur actuel ne fait que journaliser")
comp("sync", "API de synchronisation", "Services back-end",
     "Module de rest-api : POST /sync/push, GET /sync/pull?since=",
     "Réception idempotente des actions hors ligne, deltas vers le mobile",
     "Entrées : lots d'actions + clés d'idempotence. Sorties : deltas, conflits",
     "PostgreSQL", "P2", "C")
comp("policy", "Moteur de règles et politiques (RBAC/ABAC)", "Services back-end",
     "Module TypeScript de rest-api (unifie access-rules.ts et quorum.ts)",
     "Décisions d'accès (rôle + attributs) et règles métier (quorum)",
     "Entrées : sujet, ressource, contexte. Sorties : autorisé/refusé + motif",
     "PostgreSQL, Keycloak (rôles)", "P2", "C",
     "Existant partiel : access-rules.ts et quorum.ts")
comp("plan", "Moteur de planification RCP", "Services back-end",
     "Module de rest-api (si confirmé par l'enseignant)",
     "Proposition de créneaux respectant le quorum",
     "Entrées : disponibilités, spécialités. Sorties : créneaux proposés",
     "PostgreSQL, moteur de règles", "P2", "C", "Conditionnel : projet peut-être non concerné")
comp("agent", "Agent conversationnel (RAG)", "Services back-end",
     "Python, FastAPI (extension de generation_rapport ou service dédié)",
     "Répond sur les documents de la RCP avec références aux sources",
     "Entrées : question + utilisateur. Sorties : réponse + citations",
     "pgvector, passerelle LLM, moteur de règles", "P2", "C")
comp("rag", "Pipeline d'ingestion RAG", "Services back-end",
     "Worker Python : extraction, découpage, embeddings, indexation",
     "Prépare les documents pour la recherche sémantique",
     "Entrées : événement « document déposé ». Sorties : segments + vecteurs",
     "Stockage S3, PostgreSQL/pgvector, passerelle LLM", "P2", "C")
comp("llmgw", "Service d'accès LLM (passerelle)", "Services back-end",
     "Module Python partagé, fournisseur choisi par configuration",
     "Point unique d'appel aux LLM : choix du fournisseur, clés, journalisation, contrôle des données",
     "Entrées : prompt + politique. Sorties : texte/embeddings",
     "Ollama, Gemini, Groq", "P2", "C", "Aujourd'hui chaque service appelle son fournisseur")

# ---------------------------------------------------------------- Données
comp("pg", "PostgreSQL 16", "Données et stockage",
     "postgres:16-alpine, Prisma", "Source de vérité métier (11 modèles)",
     "Entrées : SQL. Sorties : lignes", "—", "P1", "E")
comp("pgv", "pgvector (extension PostgreSQL)", "Données et stockage",
     "pgvector (licence PostgreSQL)", "Index vectoriel pour la recherche sémantique",
     "Entrées : vecteurs. Sorties : voisins les plus proches", "PostgreSQL", "P2", "C")
comp("mongo", "MongoDB 7 (OncoVision)", "Données et stockage",
     "mongo:7 (licence SSPL, non reconnue open source par l'OSI)",
     "Registre d'images et dessins (collection « drawings »)",
     "Entrées : documents. Sorties : documents", "—", "P1", "E",
     "Point à décider : licence SSPL vs contrainte open source")
comp("s3", "Stockage objet S3", "Données et stockage",
     "MinIO aujourd'hui (AGPL v3, dépôt communautaire archivé) → SeaweedFS (Apache-2.0) à valider",
     "Images de lames et DICOM ; documents RAG en phase 2",
     "Entrées : API S3. Sorties : objets", "—", "P1", "EC")
comp("vol", "Volume de fichiers (pièces jointes RCP)", "Données et stockage",
     "Volume Docker uploads_data (/app/uploads/prive)",
     "Pièces jointes RCP (PDF, images, DICOM, 20 Mo max)",
     "Entrées : upload. Sorties : lecture contrôlée", "—", "P1", "E",
     "Cible phase 2 : migrer vers le stockage S3")
comp("olgadb", "MySQL (OLGA)", "Données et stockage",
     "mysql:latest", "Base propre à OLGA", "SQL", "—", "P1", "E")
comp("orthanc", "Orthanc (DICOMweb)", "Données et stockage",
     "Orthanc (GPLv3+ ; plugin DICOMweb AGPL)",
     "Serveur DICOM : STOW/QIDO/WADO si l'imagerie hospitalière est intégrée",
     "Entrées : DICOM. Sorties : DICOMweb", "—", "P2", "C", "Conditionnel : besoin à confirmer")
comp("backup", "Sauvegardes (pg_dump + volumes)", "Données et stockage",
     "Script planifié (pg_dump) + copie des volumes sur un support séparé",
     "Restauration après incident (aucune sauvegarde trouvée dans le dépôt)",
     "Entrées : bases et volumes. Sorties : archives", "PostgreSQL, volumes", "P1", "C")
comp("obs", "Healthchecks et journaux", "Données et stockage",
     "Healthchecks Docker + docker logs (sans nouvelle technologie)",
     "Détecter les services arrêtés et lire les erreurs",
     "—", "Tous les services", "P1", "EC", "Healthchecks seulement sur 6 services aujourd'hui")

# ---------------------------------------------------------------- Externes
EXT = {
    "gemini": ("Google Gemini API", "HTTPS, clé API"),
    "groq": ("Groq API (Whisper)", "HTTPS, clé API"),
    "gladia": ("Gladia API (moteur optionnel)", "HTTPS, clé API"),
    "metered": ("Metered (TURN géré)", "clé VITE_METERED_API_KEY"),
    "le": ("Let's Encrypt", "ACME HTTP-01"),
    "firebase": ("Firebase (clé OLGA)", "fichier apiKey.json"),
}

# Composants de la liste de référence : décision explicite
REF = [
    # (n°, famille, composant de référence, statut, où, justification courte)
    (1, "Back-end", "Microservices", "Retenu phase 1", "api, ws, rep, form, trans, onco, olga",
     "Granularité : un monolithe modulaire (rest-api) + services séparés seulement quand la techno ou la charge diffère (Python IA, OncoVision, temps réel)"),
    (2, "Back-end", "Message broker", "Retenu phase 1", "bus",
     "Valkey Streams (déjà utilisé via Redis) suffit ; RabbitMQ/MQTT non retenus (§M)"),
    (3, "Back-end", "Agents de scraping / couche Bronze", "Non retenu", "—",
     "Aucune source externe à collecter ; données de santé : pas de collecte web (§M)"),
    (4, "Back-end", "Agent conversationnel", "Prévu phase 2", "agent, rag",
     "RAG sur documents de RCP, dépend de pgvector et de la passerelle LLM"),
    (5, "Back-end", "OAuth2 / OIDC", "Prévu phase 2", "keycloak",
     "Phase 1 : JWT HS256 existant ; Keycloak en phase 2"),
    (6, "Back-end", "Orchestrateur de workflow", "Non retenu", "api (machine à états RCP)",
     "Les statuts RCP sont une machine à états dans le module rcp ; Temporal ajouterait 3 services (§M)"),
    (7, "Back-end", "Service d'accès LLM", "Prévu phase 2", "llmgw",
     "Phase 1 : variable LLM_PROVIDER déjà présente dans completion-formulaire"),
    (8, "Back-end", "Moteur de règles", "Prévu phase 2", "policy",
     "Formaliser access-rules.ts et quorum.ts existants ; pas de moteur externe"),
    (9, "Back-end", "Moteur de planification", "Prévu phase 2 (conditionnel)", "plan",
     "Concerne NexusCare seulement si la planification des RCP est confirmée"),
    (10, "Données", "Cache / sessions", "Retenu phase 1", "bus",
     "Valkey (BSD-3) en remplacement de Redis 7"),
    (11, "Données", "Base relationnelle / documentaire", "Retenu phase 1", "pg, mongo",
     "PostgreSQL = source de vérité ; MongoDB seulement pour OncoVision (licence à trancher)"),
    (12, "Données", "Base vectorielle / extension", "Prévu phase 2", "pgv",
     "pgvector dans PostgreSQL existant ; Qdrant non retenu (§M)"),
    (13, "Données", "Stockage objet compatible S3", "Retenu phase 1", "s3",
     "MinIO existant, dépôt communautaire archivé : remplaçant à valider (SeaweedFS)"),
    (14, "Données", "Orthanc DICOMweb", "Prévu phase 2 (conditionnel)", "orthanc",
     "L'imagerie est dans le périmètre ; Orthanc seulement si intégration PACS/DICOMweb confirmée"),
    (15, "Données", "Base de graphe", "Non retenu", "—",
     "Pas de requête de type graphe ; Apache AGE sur PostgreSQL si le besoin apparaît (§M)"),
    (16, "Front", "Applications web et mobile", "Web phase 1, mobile phase 2", "web, mobile",
     "Web existant ; mobile à créer"),
    (17, "Front", "Base locale embarquée", "Prévu phase 2", "localdb", "SQLite sur mobile"),
    (18, "Front", "Synchronisation / offline-first", "Prévu phase 2", "sync, outbox",
     "Mode hors ligne limité défini au §C.5"),
    (19, "Front", "Orchestration locale de workflow", "Prévu phase 2 (réduit)", "outbox",
     "Réduite à la file d'actions et à ses états"),
    (20, "Front", "RBAC / ABAC", "Prévu phase 2", "policy, keycloak",
     "Phase 1 : règles d'accès existantes (access-rules.ts)"),
    (21, "Front", "Formulaires dynamiques", "Retenu phase 1", "olga, form, api",
     "OLGA sert les formulaires, completion-formulaire les pré-remplit"),
    (22, "Front", "Ports / adaptateurs", "Retenu phase 1", "api",
     "Convention aux frontières (OLGA, OncoVision, fournisseurs IA)"),
    (23, "Front", "Mapping (objets/DTO)", "Retenu phase 1 (limité)", "api",
     "DTO et StripSensitiveInterceptor existants ; pas de bibliothèque de mapping dédiée"),
    (24, "Front", "Fonctionnalités propres au projet", "Retenu phase 1", "web, viewer, ws, trans, rep",
     "Visio WebRTC, OncoVision, transcription, quorum RCP, compte rendu PDF"),
]
