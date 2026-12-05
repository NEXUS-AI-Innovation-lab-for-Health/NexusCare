# NexusCare — User stories complémentaires

Complément à la « Liste des user stories » (US-01 à US-28), rédigé le 5 décembre 2026. La numérotation suit les idées étudiées ; seules les stories retenues figurent ici.

État : développées et testées le 5 décembre 2026, voir [`RECETTE_US.md`](RECETTE_US.md).

## EPIC 9 — Déroulement de la RCP

**US-42 — Feuille de présence automatique**
En tant que coordinateur, je veux que la présence des participants soit enregistrée automatiquement, afin de tracer qui a participé à la réunion.

Critères d'acceptation :
- L'heure de première arrivée et de dernier départ de chaque participant est enregistrée quand il entre dans la salle ou la quitte
- La feuille de présence liste les invités, leur spécialité, présents ou absents
- La feuille est téléchargeable

**US-41 — Vérification du quorum**
En tant que coordinateur, je veux voir si le quorum est atteint, afin que l'avis soit rendu par les spécialités requises.

Critères d'acceptation :
- Les spécialités présentes sont affichées
- Le quorum est atteint avec au moins trois spécialités différentes présentes (seuil de l'indicateur qualité de la HAS ; les quorums par type de RCP du référentiel INCa ne sont pas gérés)
- Valider un avis sans quorum exige une justification, conservée avec l'avis

**US-39 — Plusieurs dossiers dans une même RCP**
En tant que coordinateur, je veux préparer un ordre du jour avec plusieurs patients, afin de les examiner au cours d'une même réunion.

Critères d'acceptation :
- L'organisateur ajoute, ordonne et retire des dossiers
- Chaque dossier a un patient, une question posée et un état : à examiner, examiné ou reporté
- Chaque dossier a son propre avis
- Les réunions existantes gardent leur patient comme premier dossier

## EPIC 10 — Compte rendu et suivi

**US-29 — Compte rendu conservé avec la réunion**
En tant que participant, je veux retrouver le compte rendu d'une réunion passée, afin d'assurer le suivi du patient.

Critères d'acceptation :
- Le compte rendu est enregistré sur le serveur et rattaché au dossier de la réunion
- Seuls les participants de la réunion et les administrateurs le consultent
- L'organisateur peut le rédiger et le corriger

**US-30 — Décision de la RCP**
En tant qu'organisateur, je veux saisir puis valider la décision, afin de garder une conclusion officielle.

Critères d'acceptation :
- La décision comprend la proposition thérapeutique, le responsable et l'échéance
- La validation enregistre la date et son auteur
- Après validation, toute modification demande une nouvelle validation et l'ancienne version reste consultable

**US-45 — Transmission de l'avis au médecin traitant**
En tant que médecin référent, je veux produire l'avis validé et noter sa transmission, afin d'assurer la continuité des soins.

Critères d'acceptation :
- Seul un avis validé peut être produit, sous une forme imprimable ou enregistrable en PDF
- La date, le destinataire et la personne qui transmet sont tracés
- L'envoi lui-même se fait hors de l'application (aucune messagerie médicale n'est intégrée)

## EPIC 11 — Documents sécurisés

**US-35 — Pièces jointes sécurisées**
En tant que médecin, je veux joindre des documents à une réunion, afin d'illustrer le cas sans exposer les données.

Critères d'acceptation :
- Un participant dépose, consulte et télécharge des pièces jointes (PDF, images, DICOM, 20 Mo au maximum)
- Une personne non connectée ou non autorisée ne peut pas télécharger un fichier, même avec son adresse
- Une pièce jointe est supprimable par la personne qui l'a déposée ou par l'organisateur
