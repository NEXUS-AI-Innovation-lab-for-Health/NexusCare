# Recette fonctionnelle — NexusCare (8 EPICs / 28 User Stories)

Légende : ✅ validé par test automatisé sur l'application réelle (Docker) · 🖥️ à vérifier à la main, avec de vrais appareils · ⚠️ point d'attention

**Dernière revue : 4 décembre 2026**, face aux critères d'acceptation de la liste des user stories. « API » désigne un test de l'API, « écran » un parcours dans un navigateur automatique (caméra et micro simulés).

**Comptes de démonstration** (créés au démarrage en environnement de développement) :

| Rôle | E-mail | Mot de passe |
|---|---|---|
| Médecin | sophie.martin@oncocollab.fr | password123 |
| Médecin | jean.dupont@oncocollab.fr | password123 |
| Médecin | marie.lefevre@oncocollab.fr / paul.bernard@oncocollab.fr | password123 |
| Administrateur plateforme | admin@oncocollab.fr | admin123 |

URL : https://localhost:5173 (accepter le certificat auto-signé au premier chargement).

## EPIC 1 — Authentification

| US | Scénario de recette | Résultat attendu | État |
|---|---|---|---|
| US-01 | /register : créer un compte avec une spécialité | Compte créé, redirection vers /login ; la réponse ne contient jamais le mot de passe (haché Argon2 côté serveur) | ✅ |
| US-01 | Réinscrire le même e-mail | Message « User already exists » | ✅ |
| US-02 | Connexion valide | Jeton JWT reçu, accès au tableau de bord, session conservée au rechargement | ✅ API · 🖥️ UI |
| US-02 | Mauvais mot de passe | Message « Identifiants invalides » (même message si l'e-mail n'existe pas) | ✅ |
| US-02 | Appel API sans jeton | 401 | ✅ |
| US-03 | Bouton « Déconnexion » sur toutes les pages (bouton flottant en haut à droite, en-tête sur l'accueil) | Jeton supprimé, retour sur /login ; confirmation si on est en réunion | ✅ écran |
| US-04 | /profile : modifier prénom, nom, spécialité | Profil mis à jour, spécialité comprise ; modifier le profil d'un autre → 403 | ✅ API · ✅ écran |

## EPIC 2 — Réunions

| US | Scénario | Résultat attendu | État |
|---|---|---|---|
| US-05 | Créer une RCP (sujet, description, date, heure, durée, patient) | Identifiant de salle généré, créateur = administrateur de la réunion (forcé côté serveur), statut « pending » | ✅ API · ✅ écran |
| US-06 | Accueil et /meetings | Toutes les réunions du participant avec patient, sujet, date, heure, durée, statut du dossier | ✅ API · ✅ écran |
| US-07 | Ouvrir le détail | Modale : titre, description, heure, durée, patient, participants, ✓ si dossier rempli | ✅ API · ✅ écran |
| US-08 | Rechercher (nom, e-mail, spécialité) et inviter un participant avec sa spécialité ; masquer/afficher un participant et sa spécialité (réservé à l'admin de la réunion) | Ajout OK ; non-admin → 403 | ✅ API · ✅ écran |
| US-09 | Bouton « Rejoindre » | Passage par /meeting/:id/premeeting avant l'appel | ✅ écran |

## EPIC 3 — Visioconférence

| US | Scénario | Résultat attendu | État |
|---|---|---|---|
| US-10 | Deux utilisateurs (deux navigateurs/profils) rejoignent la même réunion | Flux vidéo/audio mutuels, arrivées/départs dynamiques | ✅ écran (flux simulés) · 🖥️ avec caméras réelles |
| US-11 | Boutons caméra / micro | Pastille micro et mention « Caméra coupée » visibles par les autres, y compris ceux qui arrivent ensuite | ✅ API temps réel · ✅ écran |
| US-12 | Pré-réunion | Aperçu caméra + test micro avant d'entrer | ✅ écran (aperçu) · 🖥️ test micro réel |
| US-13 | Bouton « Quitter » | Notification temps réel, retour au tableau de bord | ✅ écran · 🖥️ notification côté des autres |

⚠️ La visio réelle nécessite des appareils caméra/micro et, hors réseau local, le serveur TURN (coturn) configuré.

## EPIC 4 — Dossier patient

| US | Scénario | Résultat attendu | État |
|---|---|---|---|
| US-14 | Créer un dossier (prénom, nom, profession, champs libres) avant ou pendant la réunion | Dossier créé, statut « Pré-requis réalisé » | ✅ API · ✅ écran |
| US-15 | Modifier le dossier, depuis la liste des réunions ou la visio | Modale pré-remplie, sauvegarde et statut mis à jour | ✅ API · ✅ écran |
| US-16 | Champs personnalisés clé/valeur (JSON) | Ajout, édition, suppression individuels | ✅ API · ✅ écran |
| US-17 | Consulter les dossiers des autres en réunion | Dossiers associés à la profession du rédacteur ; le dossier d'un participant **masqué** n'est visible que par lui, l'admin de la réunion et les admins plateforme, à l'écran comme par l'API ; une personne non invitée n'accède à aucun dossier | ✅ API (corrigé le 01/12/2026, voir [`SECURITE_ACCES.md`](SECURITE_ACCES.md)) · 🖥️ |

## EPIC 5 — Chat

| US | Scénario | Résultat attendu | État |
|---|---|---|---|
| US-18 | Envoyer un message en salle | Temps réel (WebSocket), nom + heure, persistance ; l'expéditeur est toujours l'utilisateur connecté (anti-usurpation) ; réservé aux membres du salon | ✅ API · ✅ écran |
| US-19 | Rouvrir une salle | Historique chronologique chargé, pour les membres du salon uniquement | ✅ API · ✅ écran |
| US-20 | Chat de groupe (/chat) | Historique persistant visible par tous les membres | ✅ API · ✅ écran |

## EPIC 6 — Transcription

| US | Scénario | Résultat attendu | État |
|---|---|---|---|
| US-21 | En visio : menu « Actions » → « Transcription en direct » | Panneau de transcription, activation/désactivation pendant la session | ✅ écran (voix de synthèse, Whisper local) · 🖥️ micro réel |
| US-22 | Bouton d'export (icône ↓) du panneau | Fichier `transcription_<idRéunion>.txt` en texte brut | ✅ écran |

## EPIC 7 — Rapports IA

| US | Scénario | Résultat attendu | État |
|---|---|---|---|
| US-23 | Actions → « Générer un rapport » : audio → transcription (Whisper/Groq) → structuration (Gemini/Groq) ; relecture et correction du texte avant export | Compte-rendu structuré éditable | ⚠️ service joignable ; génération de bout en bout non testée (clés API requises) |
| US-24 | « Télécharger en PDF » | PDF `rapport_<idRéunion>.pdf` | 🖥️ non testé |
| US-25 | Complétion automatique du formulaire patient | Extraction selon le schéma de la spécialité, vérification avant validation | ⚠️ bloquée : OLGA ne démarre pas (`olga/config/apiKey.json` et `config.json` manquants) · clés API requises |

⚠️ Les clés `GEMINI_API_KEY` / `GROQ_API_KEY` doivent être renseignées dans `.env` pour tester US-23 à US-25 de bout en bout.

## EPIC 8 — Administration (page /admin, réservée aux administrateurs)

| US | Scénario | Résultat attendu | État |
|---|---|---|---|
| US-26 | Créer (avec couleur) / modifier / activer / désactiver / supprimer une spécialité | Une spécialité inactive disparaît de `/professions/active` (inscription) ; un non-admin reçoit 403 | ✅ API · ✅ écran |
| US-27 | Liste des utilisateurs, modification (nom, e-mail, spécialité), rôle admin, suppression | Un non-admin ne peut pas se promouvoir (403) ; on ne peut pas se retirer ses propres droits depuis l'écran | ✅ API · ✅ écran |
| US-28 | Groupes : création, ajout/retrait de membres depuis la messagerie, départ, renommage, suppression ; chat de groupe | Seuls le créateur et les admins gèrent le groupe ; un membre peut le quitter | ✅ API · ✅ écran |

## User stories complémentaires (développées le 5 décembre 2026)

Énoncés et critères : [`US_COMPLEMENTAIRES.md`](US_COMPLEMENTAIRES.md). Page « Suivi RCP », bouton sur chaque réunion.

| US | Scénario | État |
|---|---|---|
| US-29 | Rédiger, corriger et relire le compte rendu d'une réunion | ✅ API · ✅ écran |
| US-30 | Saisir et valider la décision ; la modifier impose de revalider, l'ancienne version reste consultable | ✅ API · ✅ écran |
| US-35 | Joindre, télécharger et supprimer des documents ; aucun fichier accessible sans droit | ✅ API · ✅ écran |
| US-39 | Ordre du jour à plusieurs patients, ordonnable, un avis par dossier | ✅ API · ✅ écran |
| US-41 | Quorum de trois spécialités présentes ; justification exigée sinon | ✅ API · ✅ écran |
| US-42 | Arrivées et départs enregistrés, feuille de présence téléchargeable | ✅ API temps réel · ✅ écran |
| US-45 | Avis validé imprimable (PDF) et transmission tracée | ✅ API · ✅ écran |

⚠️ Limites : le dossier patient (US-14) reste rattaché à la réunion, pas à chaque ligne de l'ordre du jour ; les quorums par type de RCP ne sont pas gérés ; le bouton « Conserver avec la réunion » du rapport IA n'a pas été testé (clés API requises).

Mise à jour d'un autre poste : `docker compose up -d --build rest-api websocket visio-app` (trois nouvelles tables sont créées au démarrage).

## Comptes et profil (corrigé le 4 décembre 2026)

| Scénario | Résultat attendu | État |
|---|---|---|
| Changer son mot de passe | Le mot de passe actuel est exigé et vérifié par le serveur ; un administrateur peut réinitialiser celui d'un autre compte | ✅ API · ✅ écran |
| Supprimer un compte sans activité | Le compte est effacé | ✅ API · ✅ écran |
| Supprimer un compte avec réunions, messages ou groupes | Le compte est anonymisé (« Compte supprimé »), ne peut plus se connecter et quitte ses groupes ; réunions, dossiers et messages sont conservés. Un jeton déjà émis reste valable jusqu'à son expiration | ✅ API · ✅ écran |

## Correctifs d'exploitation

La transcription locale demandait deux corrections : un relais du serveur Vite (le service ne parle pas HTTPS) et la bibliothèque `websockets` dans son image. Pour les appliquer sur un autre poste : `docker compose up -d --build visio-app transcription-api`.

## Contrôles transverses (sécurité)

- JWT HS256 obligatoire sur toute l'API et sur le WebSocket ; routes publiques limitées à l'inscription, la connexion, la liste des spécialités actives et la santé.
- Mots de passe jamais renvoyés par l'API ; compte « admin » non créable via l'inscription.
- Droits par réunion : seul l'admin de la réunion (ou un admin plateforme) modifie, annule, supprime la réunion et gère ses participants.
- Droits par dossier et par salon (dossiers patients, messages, visio) : détaillés dans [`SECURITE_ACCES.md`](SECURITE_ACCES.md).
- CORS restreint (localhost + `CORS_ORIGINS`) ; `JWT_SECRET` obligatoire en production.
