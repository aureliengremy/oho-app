# Lot 18 : sous-listes dans les checklists

> Entrée : demande d'Aurélien du 2026-12-05 (« Valise aurait une liste, sous un parent Valise »), maquette validée `idees/maquette-sous-listes.html`.
> Acceptation : **couvert par les tests** (`npm test`, `npm run test:db`). **À confirmer en vrai** après la mise en production (migration à appliquer, voir plus bas).

## Ce qui a été fait

| Zone | Contenu |
|---|---|
| Migration `20261205000100_sous_listes.sql` | `checklist_item.is_group` (l'élément est une sous-liste, même vide) et `checklist_item.parent_id` (FK composite `(household_id, parent_id)`, donc impossible de viser un autre espace). Triggers : `check_parent` (le parent est un groupe de la même liste, sans parent ; un groupe qui a des éléments vivants reste un groupe), `group_after_write` (la coche du groupe suit ses éléments ; supprimer un groupe supprime ses éléments, le restaurer restaure ceux supprimés au même instant). `clear_checked` ne range plus que le premier niveau : un groupe fini part avec ses éléments, ceux d'un groupe pas fini restent. |
| Socle `src/core/checklist/` | `tree.ts` (premier niveau, éléments d'un groupe, ce qui compte dans une progression, recalcul optimiste de la coche du groupe) ; `GroupRow.tsx` (ligne du groupe avec anneau, « 2 / 5 », flèche, éléments en retrait, « + Ajouter dans … ») ; `SubListFields.tsx` (le switch « Sous-liste » de la feuille, le champ des premiers éléments, et la question « Les garder / Les supprimer » quand on l'éteint). |
| Voyages | Onglet Checklist : groupes affichés avec leurs éléments, anneau qui coche tout ce qui reste avec « Annuler », progression qui compte les éléments des groupes et pas les groupes. Reprendre la checklist d'un autre voyage recopie les sous-listes, décochées. |
| Courses | Même chose dans les listes de courses : un groupe vit dans le rayon de l'article, ses éléments sous lui ; il part au panier quand il est fini, et « Vider les cochés » l'emporte avec ses éléments (« Annuler » les remet). La pastille des listes compte les éléments à acheter, pas les groupes. Hors ligne, la file d'attente porte les écritures et l'écran recalcule la coche du groupe. |

## Décisions prises dans ce lot

- Les trois « À trancher » de la maquette, validée telle quelle : **Voyages et Courses** ; une sous-liste est **ouverte tant qu'elle n'est pas finie, repliée une fois finie** ; toucher l'anneau **coche tout ce qui reste, avec Annuler** (et décoche tout quand elle est finie).
- **Un seul niveau** : un élément d'une sous-liste n'a pas de switch.
- En allumant le switch, la quantité du groupe est vidée (elle passe à ses éléments) ; la note reste.
- Un groupe vide se coche comme un élément simple et compte comme un élément dans la progression.
- En éteignant le switch, « Les garder dans la liste » remonte les éléments au premier niveau (dans les Courses, au rayon du groupe s'ils n'en ont pas).
- Dans les Courses, les doublons se comparent au même niveau : « Chips » peut être dans la liste et dans « Apéro ».

## Pour la mise en production (Aurélien)

1. **Sauvegarde complète de la prod d'abord** (règle du projet) : `scripts/prod-deployer.sh` la fait avant le `db push` (voir `docs/SAUVEGARDES.md`).
2. La migration seule suffit : aucune fonction à redéployer. Le front part avec la fusion dans `main` (Vercel).
3. Ordre conseillé : migration d'abord, puis fusion. L'ancien front ignore les deux nouvelles colonnes ; le nouveau front sans la migration échouerait à créer une sous-liste.

## Démo manuelle

1. Voyage › Checklist : ajouter « Valise », la toucher, allumer « Sous-liste », taper « T-shirts ×5, chargeurs, pyjama », Enregistrer.
2. Cocher T-shirts : l'anneau se remplit, « 1 / 3 », la progression du voyage monte.
3. Toucher l'anneau : tout est coché, Valise se replie et descend ; « Annuler » remet comme avant.
4. Courses : même geste sur un article (« Apéro » : chips, olives), le cocher en entier puis « Vider les cochés ».

## Tests

- `supabase/tests/sous_listes.test.sql` : coche du groupe (y compris quand on supprime le seul élément pas coché), parents refusés (pas un groupe, deux niveaux, autre liste, groupe non vide redevenu simple), suppression et restauration en cascade, `clear_checked` sur le premier niveau.
- `src/core/checklist/tree.test.ts` et `sublists.test.tsx` : le switch, l'anneau et « Annuler », l'ajout dans la sous-liste, éteindre en gardant les éléments, supprimer un groupe, reprendre une checklist avec ses sous-listes, et le parcours Courses jusqu'au panier vidé puis remis.
- Le faux client des tests (`src/test/fakeClient.ts`) imite les deux triggers.
