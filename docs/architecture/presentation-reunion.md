# Fiche orale — réunion d'architecture NexusCare (5 à 7 minutes)

Support : `architecture.drawio` (pages 1 à 5) et `dossier-architecture.md`.

## 1. Problème et utilisateurs (≈ 45 s)
NexusCare/OncoCollab permet à des spécialistes de tenir une **RCP en oncologie** à distance : visio, dossiers patients, chat, transcription et compte rendu générés par IA, visionneuse de lames. Une RCP n'est valide qu'avec **au moins 3 spécialités** différentes. Nous ne partons pas de zéro : le code existe (~29 000 lignes, web uniquement). Notre travail est de **cadrer l'architecture cible en deux phases**.

## 2. Lire le schéma global — page 1 (≈ 1 min)
De gauche à droite : **clients** (web existant ; mobile en pointillé ambre) → **accès** (Traefik, coturn) → **services** (rest-api, websocket, services IA, OncoVision, OLGA) → **données** (PostgreSQL, Valkey, MongoDB, stockage S3, volume) → **fournisseurs tiers** (Gemini, Groq, Gladia).
Légende : **bleu plein = phase 1**, **ambre pointillé = phase 2** (prévu, pas opérationnel). Les pastilles **E / C / E→C** disent séparément si le composant existe déjà, est une cible, ou existe et doit évoluer. Flèche pleine = synchrone, pointillée = asynchrone. Rouge pointillé = frontière de confiance.

## 3. Un parcours de données — « compte rendu de RCP » (≈ 1 min)
Le praticien s'authentifie (JWT) → rejoint la visio (websocket pour la signalisation, WebRTC pour le média) → le quorum est contrôlé → l'audio est transcrit (transcription-api) → rest-api demande le compte rendu à generation_rapport (Groq + Gemini) → PDF stocké, métadonnées dans PostgreSQL. Les messages de chat suivent un chemin asynchrone : websocket → Valkey (stream) → rest-api.

## 4. Principaux choix techniques (≈ 1 min 30)
- **Monolithe modulaire** (rest-api) + quelques services séparés seulement quand la techno l'impose (Python IA, OncoVision, temps réel).
- **PostgreSQL** reste la source de vérité ; **pgvector** en phase 2 plutôt qu'une base vectorielle de plus.
- **Valkey** à la place de Redis 7 (licence), **remplaçant de MinIO** à valider (dépôt archivé), **MongoDB** (SSPL) à trancher : la contrainte « open source uniquement » nous y oblige.
- **Mobile** : SQLite + file d'actions idempotente ; hors ligne **limité** (lecture, brouillons ; pas de validation de cas ni de visio).
- **RAG** en phase 2 avec filtre de droits ; **médaillon Bronze/Silver/Gold non adopté** (pas de flux de collecte), seulement une analogie dans la chaîne RAG.
- Non retenus : scraping, orchestrateur Temporal, base de graphe, RabbitMQ, Qdrant.

## 5. Déploiement — page 5 (≈ 45 s)
Dev : 17 services, un réseau, 6 volumes. « Prod » : un **compose de démonstration** (Traefik + services, données fictives) — **ce n'est pas une production**. Constats : pas de sauvegarde, images `:latest`, peu de healthchecks, OncoVision absent du compose de démonstration. Phase 1 : sauvegardes testées, versions figées, secrets, healthchecks.

## 6. Répartition du travail et phases (≈ 45 s)
7 lots (L1–L7) ; noms **à attribuer**. Phase 1 : L1 déploiement, L2 sécurité, L3 données/licences. Phase 2 : règles de droits, mobile + synchro, passerelle LLM + RAG, conditionnels. Critères d'acceptation au §L du dossier.

## 7. Points à valider avec l'enseignant (≈ 45 s)
1. Contrainte open source : MongoDB (garder, FerretDB, PostgreSQL JSONB) ? MinIO → SeaweedFS ?
2. Le **mobile** est-il attendu ? Le **moteur de planification** et **Orthanc** concernent-ils le projet ?
3. Niveau attendu pour le hors ligne ; données fictives suffisantes en démonstration ?
4. Le modèle Gemini par défaut est arrêté : Ollama local ou autre fournisseur ?
5. Migrations Prisma versionnées à la place de `db push` ?

## Questions probables et réponses courtes
- **Pourquoi pas des microservices partout ?** Équipe réduite : on sépare seulement quand la technologie ou la charge diffère.
- **Pourquoi pas de scraping ni de médaillon ?** Aucune source externe à collecter ; PostgreSQL est la source de vérité.
- **Pourquoi Valkey ?** Redis ≥ 7.4 n'est plus sous licence open source classique ; Valkey est BSD-3 et compatible.
- **Pourquoi pgvector plutôt que Qdrant ?** Un seul moteur à sauvegarder, volume faible.
- **Que se passe-t-il hors ligne ?** On lit et on rédige des brouillons ; on ne valide pas de cas ; synchronisation idempotente, le serveur gagne pour l'état validé.
- **Le compose de prod est-il une vraie production ?** Non : démonstration, données fictives.
- **Êtes-vous conformes aux exigences santé ?** Nous ne l'affirmons pas ; rien n'a été démontré.
- **Qu'est-ce qui existe vraiment ?** Tout ce qui porte la pastille E dans le schéma a été vérifié dans le dépôt ; mobile, RAG, Keycloak, passerelle LLM n'existent pas.
- **Qui fait quoi ?** Lots définis, responsables à attribuer.
