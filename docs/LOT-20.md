# Lot 20 : ouverture plus rapide et app plus fiable

> Entrée : demande d'Aurélien du 2026-12-16 (« que le chargement soit plus rapide et que tout fonctionne mieux »).
> Acceptation : **couvert par les tests** (`npm test`, parcours Playwright contre un Supabase local). Aucune migration, aucune fonction à redéployer : la fusion suffit, Vercel déploie.

## Ce qui a été mesuré

Mesures sur un Pixel 7 simulé (Playwright), contre un Supabase local, avec une latence de 4G simulée et un processeur ralenti ×4.

| Constat | Avant |
|---|---|
| App rouverte après plus d'une heure (jeton de connexion expiré) | « Chargement » le temps d'un aller-retour au serveur : **1,35 s** avec un réseau lent, contre 0,1 s quand le jeton est valide. |
| Même cas, sans réseau | **Écran de connexion** : l'app semblait déconnectée, alors que la session était intacte. |
| Se déconnecter hors ligne avec un jeton expiré | La session restait sur le téléphone. |
| Aller-retour entre les onglets (8 changements en 10 s) | **69 appels** à Supabase : chaque écran relisait tout à chaque passage, même avec le temps réel branché. |
| Code chargé au démarrage | ~205 Ko compressés. React et Supabase en font 90 % ; les réglages, l'état du système et la connexion partaient aussi. |
| Mise à jour de l'app | Le téléphone retéléchargeait les ~205 Ko, bibliothèques comprises, à chaque déploiement. |
| Requêtes en double au démarrage | Aucune. Le canal temps réel écoutait deux fois `checklist` et `checklist_item` (partagées par Courses et Projets). |

## Ce qui a été fait

| Zone | Contenu |
|---|---|
| Connexion (`core/auth`) | `readStoredSession` lit la session gardée sur le téléphone, sans réseau : l'app s'ouvre tout de suite sur le cache pendant que le jeton se renouvelle (les requêtes, elles, attendent le nouveau jeton). Sans réseau, on reste connecté : supabase-js efface la session et prévient par `SIGNED_OUT` seulement quand le serveur la refuse vraiment. Se déconnecter hors ligne efface la session du téléphone. |
| Relectures (`useLiveQuery`, agenda) | `refetchOnOpen` : le cache venu du téléphone est toujours relu à l'ouverture d'un écran (le correctif du lot 8 tient) ; ce qui a déjà été lu depuis l'ouverture de l'app n'est relu que s'il date de plus de 30 s. Le temps réel invalide toujours ce qui change. `isSettled` tient compte de ce cas. |
| Découpage du code | Connexion, mot de passe, réglages, état du système et activité complète chargés à la demande. Les bibliothèques dans un fichier `vendor` à part, qui reste en cache d'une version à l'autre : une mise à jour ne fait retélécharger que le code d'OhO (~18 Ko compressés). |
| Préchargement | Le code des cartes d'accueil part dès le démarrage ; celui des onglets du bas se charge quand le téléphone est au repos. |
| Temps réel | Une table partagée par deux outils n'est écoutée qu'une fois. |
| Cache hors ligne (PWA) | Les grandes icônes du manifeste (`pwa-*.png`, ~220 Ko) ne sont plus dans le cache du service worker : le téléphone les garde déjà à l'installation. |

## Résultat

| | Avant | Après |
|---|---|---|
| Rouvrir l'app après plus d'une heure, réseau lent | 1,35 s | **0,1 s** |
| Même cas, sans réseau | écran de connexion | **l'app s'ouvre** |
| Appels Supabase, 8 changements d'onglet | 69 | **17** |
| À retélécharger après une mise à jour d'OhO | ~205 Ko | **~18 Ko** (+ ce qui a changé) |
| Cache du service worker | 1 167 Ko | 959 Ko |
| Ouverture avec jeton valide | inchangée (React et Supabase pèsent l'essentiel, rien à gagner sans changer d'outils) | |

## Décisions prises dans ce lot

- Pas de remplacement de bibliothèque (React, Supabase, tailwind-merge) : le gain serait faible pour le risque.
- La liste des projets complète reste lue par la carte « Prochain projet » de l'accueil : elle remplit d'avance le cache de l'écran Projets.

## Démo manuelle

1. Ouvrir l'app, la fermer, attendre plus d'une heure (ou passer en mode avion), la rouvrir : l'accueil s'affiche tout de suite, sans écran de connexion.
2. Passer d'un onglet à l'autre : les écrans s'affichent sans « Chargement ».
3. Cocher un article sur un téléphone pendant que l'autre est sur l'accueil, puis ouvrir Courses sur le second : l'article est coché.
