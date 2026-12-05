# Lot 19 : trois niveaux d'importance, et Voyages devient Projets
\n> Numéroté 19 : le lot 18 est celui des sous-listes (PR #29).

> Entrée : demande d'Aurélien du 2026-12-05, maquette `idees/maquette-importance-projets.html` validée avec les choix par défaut.
> Acceptation : **couvert par les tests** (`npm test`, `npm run test:db`, parcours `e2e/projets.spec.ts`). **À confirmer en vrai** après la mise en production : migration appliquée, `push-send` redéployée (voir plus bas).

## Ce qui a été fait

| Zone | Contenu |
|---|---|
| Migration `20261205000500_importance.sql` | Colonne `priority` (0 Normal, 1 Important, 2 Urgent, Normal par défaut) sur `checklist_item` et `trip_activity`. Trigger `queue_urgent` : un article de courses qui passe en Urgent (ajout ou modification) met un push en file pour l'autre membre, tout de suite, sauf s'il a coché dans cette liste il y a moins de 30 minutes. Clé de préférence `urgent`. Horodatée après la migration des sous-listes (PR 29) et indépendante d'elle. |
| Socle `src/core/checklist/` | `priority.ts` (niveaux, lecture de « ! » et « !! », tri) et `PriorityControls.tsx` (étiquette, choix à trois boutons, bloc des urgents). `parseQuickAdd` rend aussi l'importance. `ItemRow` affiche l'étiquette Important ou Urgent. |
| Courses | Fiche article : ligne « Importance ». Les urgents montent dans « Il en manque vraiment » en haut de la liste, avec leur rayon en sous-titre ; les importants passent en tête de leur rayon. « lait !! » arrive en Urgent, « café ! » en Important, et relève un article déjà sur la liste. Coché, l'article redevient Normal ; « Annuler » lui rend son importance. |
| Projets | Checklist et idées : mêmes trois niveaux, bloc « Urgent » en tête, « !! » et « ! » à la saisie, choix dans la fiche. Une case cochée ou une idée faite redevient Normale. |
| Renommage | « Voyages » devient « Projets » partout (registre, titres, accueil, notifications, manifeste, connexion, souvenirs). Adresse `/projets` ; `/voyages/…` redirige avec le reste du chemin (`aliases` dans le registre). Carnet de dépenses : `/depenses/projet/:id`, l'ancienne adresse marche encore. Fiche projet : « Lieu », « Début », « Fin », tous facultatifs. Les tables gardent leurs noms (`trip`…). |
| Notifications | « Quand il manque vraiment quelque chose » dans Réglages › Notifications ; `push-send/message.ts` écrit « Aurélien : il manque vraiment lait. » |

## Décisions prises (les « À trancher » de la maquette, choix par défaut)

- Lecture de la demande : l'importance aussi dans les voyages, et « Voyages » renommé « Projets » partout.
- Niveaux : Normal · Important · Urgent.
- Les urgents vont dans un bloc tout en haut, hors des rayons.
- Une notification pour chaque Urgent des Courses (pas pour Important, pas pour les projets).
- Un projet peut être autre chose qu'un voyage : lieu et dates facultatifs, textes neutres.
- Importance dans la checklist et dans les idées des projets.

## Pour la mise en production (Aurélien)

1. Sauvegarde complète de la prod juste avant (`scripts/prod-deployer.sh` la fait).
2. Migration : `npx supabase db push` (après celle des sous-listes si elle part en même temps).
3. Redéployer `push-send` : `npx supabase functions deploy push-send`.

## Démo manuelle

1. Courses : taper « lait !! » ; Lait apparaît dans « Il en manque vraiment ». Sur l'autre téléphone, la notification.
2. Toucher un article, choisir Important : il passe en tête de son rayon avec l'étiquette.
3. Cocher Lait : il quitte le bloc ; « Annuler » le remet en Urgent.
4. Accueil : la carte s'appelle Projets ; un ancien lien `/voyages/…` ouvre le même projet.

## Tests

- `supabase/tests/importance.test.sql` : valeurs permises, Normal par défaut, push au passage en Urgent (une fois, jamais à soi, pas à celui qui fait les courses, réglage coupé respecté).
- Vitest : lecture de « ! » et « !! », tri des rayons, bloc des urgents, coche et Annuler, checklist et idées des projets, redirection `/voyages`, message du push, interrupteur des réglages.
- Playwright : `e2e/projets.spec.ts` (renommé) ajoute l'urgent dans les Courses et la redirection.
