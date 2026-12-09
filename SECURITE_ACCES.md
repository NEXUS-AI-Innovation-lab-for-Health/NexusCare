# Droits d'accès aux dossiers et aux salons

Correction du 1er décembre 2026, branche `fix/droits-acces-dossiers`.

## Le problème

En rejouant la recette, nous avons vu que l'application vérifiait bien qu'un utilisateur était **connecté**, mais pas toujours qu'il avait **le droit** de voir ce qu'il demandait. Comme l'inscription est ouverte, n'importe qui pouvait créer un compte puis atteindre des données de santé.

Reproduit avec une réunion de test : le dossier d'un participant est masqué, puis un compte tout juste créé, jamais invité, interroge l'API.

| Ce que ce compte pouvait faire | Par où |
|---|---|
| Lire les dossiers patients, y compris masqués | `GET /patient-records`, `GET /patient-records/:id` |
| Lire un dossier masqué à travers les réunions | `GET /meetings`, `GET /meetings/:id`, `GET /meetings/:id/participants-status` |
| Modifier un dossier | `PUT /patient-records/:id` |
| Lire les messages d'un salon | `GET /messages/room/:roomId` |

La lecture du code montrait la même absence de contrôle sur la suppression d'un dossier, sur plusieurs actions de réunion (démarrer, terminer, déclarer un dossier, envoyer un fichier DICOM) et sur le serveur temps réel : tout compte connecté pouvait entrer dans un salon de visio ou de discussion, recevoir son historique et y écrire.

L'écran de réunion, lui, filtrait correctement les dossiers masqués. C'est pour cela que l'US-17 avait été validée : seul ce chemin avait été testé.

## Les règles appliquées

### Réunions

Sont membres d'une réunion : ses participants, son administrateur et les administrateurs de la plateforme.

| Action | Qui |
|---|---|
| Voir la réunion, ses statuts, la démarrer, la terminer, envoyer un fichier DICOM | membres |
| Lister les réunions | chacun ne voit que les siennes (tout pour l'administrateur plateforme) |
| Déclarer son dossier comme rempli | le participant lui-même, avec un dossier qu'il a le droit de modifier |
| Modifier, annuler, supprimer, gérer les participants et leur visibilité | administrateur de la réunion ou de la plateforme |
| Quitter la réunion | le participant lui-même |

### Dossiers patients

| Qui | Lire | Modifier, supprimer |
|---|---|---|
| Créateur du dossier, ou participant qui l'a rattaché à une réunion | oui | oui |
| Administrateur plateforme | oui | oui |
| Administrateur de la réunion | oui | non |
| Autre participant, auteur **non masqué** | oui | non |
| Autre participant, auteur **masqué** | non | non |
| Personne extérieure à la réunion | non | non |

Le créateur est mémorisé dans un champ interne (`_ownerId`) que l'API ne renvoie jamais et que le client ne peut pas fixer. Aucune migration de base n'est nécessaire. Les dossiers créés avant la correction et rattachés à une réunion restent accessibles à leur auteur ; ceux qui n'ont ni créateur connu ni réunion (dont les données d'exemple) sont réservés à l'administrateur plateforme.

### Salons (messages et visio)

| Salon | Accès |
|---|---|
| Réunion | membres de la réunion |
| Groupe (`group_<id>`) | membres du groupe, administrateur plateforme |
| Message privé (`dm_<a>_<b>`) | les deux interlocuteurs uniquement |
| Tout autre nom | refusé |

Le serveur temps réel vérifie l'entrée dans le salon, chaque envoi de message, et ne relaie la signalisation vidéo qu'entre deux personnes présentes dans le même salon.

## Ce qui a changé dans le code

| Fichier | Rôle |
|---|---|
| `rest-api/src/auth/access-rules.ts` (nouveau) | règles d'appartenance à une réunion et masquage des dossiers dans les réponses |
| `rest-api/src/meetings/meetings.controller.ts`, `meetings.module.ts` | contrôle sur chaque route |
| `rest-api/src/patient-records/*.ts` | droits de lecture et d'écriture |
| `rest-api/src/common/serializers/serializers.ts` | `_ownerId` retiré des réponses |
| `rest-api/src/messages/*.ts` | droits par salon |
| `websocket/src/services/access.service.ts` (nouveau), `websocket/src/index.ts` | mêmes droits en temps réel |

La règle des salons existe à deux endroits (API et serveur temps réel) : toute évolution doit être faite dans les deux.

L'interface n'a pas été modifiée.

## Vérification

Tests joués sur la pile Docker locale avec des données temporaires, supprimées ensuite.

| Série | Résultat |
|---|---|
| Recette API et droits d'accès, dont les 7 contrôles qui échouaient | réussis |
| Temps réel : salon de réunion (participants et compte non invité) | réussi |
| Temps réel : groupe et message privé (membres et tiers) | réussi |
| Vérification des types (API et serveur temps réel) | sans erreur |

Total de la recette : 87 contrôles réussis sur 88. L'échec restant concerne l'US-25 et ne vient pas des droits : OLGA, qui fournit les formulaires, ne démarre pas (ses fichiers `olga/config/apiKey.json` et `config.json` manquent).

Les parcours à l'écran (navigateur, caméra, micro) n'ont pas été rejoués.

## Appliquer la correction

Les volumes montés depuis Windows ne déclenchent pas le rechargement dans les conteneurs :

```bash
docker compose restart rest-api websocket
```

Pour la production, reconstruire les images `rest-api` et `websocket`.

## Limites qui restent

- Les anciens fichiers de dossiers (envoyés avant le 5 décembre 2026) ne portent pas l'identifiant de leur déposant : ils s'ouvrent à qui peut lire un dossier qui les cite. Les nouveaux fichiers et les pièces jointes sont contrôlés à chaque téléchargement.
- Les services de génération de rapport, de complétion de formulaire et de transcription n'ont pas de contrôle de jeton dans leur code.
- Tout utilisateur connecté peut lister les comptes (nom, e-mail), ce qui sert aux invitations.
- Le rôle administrateur est inscrit dans le jeton : son retrait ne prend effet qu'à l'expiration (8 h par défaut).
- Une personne retirée d'une réunion pendant l'appel ne peut plus écrire, mais reste dans le salon et reçoit les messages jusqu'à sa déconnexion.
- Masquer la spécialité d'un participant ne joue que sur l'affichage : l'API la renvoie toujours aux membres de la réunion.
