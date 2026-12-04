# Lot 16 : petites fonctionnalités sans migration

> Entrée : les 11 pistes retenues par Aurélien le 2026-12-04 (maquettes `idees/maquettes-fonctionnalites.html`), les retouches graphiques de la PR 24, sur laquelle ce lot est bâti.
> Ce lot regroupe les 7 pistes qui ne touchent pas à la base. Les 4 autres (merci, clin d'œil, Ensemble depuis, « Auriane est à l'épicerie ») demandent des migrations et des notifications : lot 17.

## Ce qui a été fait

| Piste | Contenu |
|---|---|
| Coller une liste | Coller plusieurs lignes dans le champ d'ajout de Courses ouvre « Liste collée » : un article par ligne, puces et numéros enlevés (`-`, `•`, `1.`, `[ ]`…), rayon deviné, doublons signalés (« Déjà sur la liste, pas ajouté »), chaque ligne retirable, puis « Ajouter les N ». `src/core/checklist/parse.ts`, `shopping/components/PasteSheet.tsx`. |
| Annuler le dernier geste | Une barre « Annuler » après un ajout, un cochage, « Vider le panier » et une suppression. Une seule barre à la fois : le geste suivant la remplace. Annuler un ajout retire ce qui vient d'être ajouté et recoche ce qui avait été remis. |
| Courses finies, dépense prête | Quand la liste est finie et que Dépenses est activé, « Noter la dépense » ouvre la saisie pré-remplie (`Courses · <liste>`, catégorie Courses, articles achetés en note) via `/depenses/nouvelle?titre=…`. De simples liens : aucun outil n'importe l'autre. |
| Reprendre la checklist d'un voyage | Une checklist de préparation vide propose « Reprendre celle d'un autre voyage » : la liste des voyages qui en ont une, du plus récent au plus ancien. Les éléments sont copiés décochés (libellé, quantité, note), sans doublon ; le voyage d'origine ne bouge pas. |
| Où le voir et genres (TMDB) | La fiche montre les genres et « Où le voir · TMDB, Canada » avec les logos, « Abonnés » sur nos plateformes et « Choisir » pour la poser. À l'ajout, la plateforme se pose seule si une seule de nos plateformes abonnées a le titre. La liste se filtre par genre (`?genre=`). |
| Dépenses du mois | Un carnet hors voyage se lit mois par mois : ‹ décembre 2026 ›, total du mois, comparaison au mois d'avant (« en hausse · +20 % vs octobre »). Les statistiques suivent le même mois (moyenne sur les jours écoulés). Le solde reste celui de tout le carnet. Les carnets de voyage ne changent pas. |
| Il y a un an… | Sur l'accueil, sous les cartes des outils : le voyage en cours un an plus tôt jour pour jour (« jour 3 sur 11 », idées faites), sinon un titre vu ce jour-là avec vos notes. « Revoir le voyage » ouvre la fiche, qui porte « Il y a un an jour pour jour, vous étiez ici ». « Masquer ce souvenir » le cache pour la journée. Pas de souvenir, pas de carte. La lecture croise deux outils, elle est donc dans `src/core/memories/`. |

## Décisions prises dans ce lot (les questions « À trancher » des maquettes)

- **Coller une liste** : une ligne avec des virgules donne plusieurs articles, comme la saisie habituelle ; « 250 g de farine » suit la règle existante de la quantité.
- **Annuler** : une seule barre qui se remplace à chaque geste ; Courses d'abord, pas encore la préparation de voyage ni À regarder.
- **Courses finies** : pendant un voyage en cours, la dépense va dans le carnet du voyage ; sinon dans le premier carnet hors voyage. Les articles achetés vont dans la note.
- **Où le voir** : logos affichés (servis par TMDB). Si deux de nos abonnements ont le titre, on laisse vide plutôt que de deviner : un choix faux serait pire qu'un « Plus tard ».
- **Dépenses du mois** : le mois en cours se compare à tout le mois précédent ; une hausse en orange avec le mot « en hausse », une baisse en vert.
- **Reprendre une checklist** : les notes sont copiées avec les noms et quantités ; pas de « valise type » permanente pour l'instant.
- **Il y a un an** : seulement jour pour jour (pas « il y a deux ans ») ; la carte revient chaque jour du séjour. Le voyage passe avant un titre vu. Les idées de voyage et les titres abandonnés ne comptent pas ; les voyages archivés, si.

## Démo manuelle

1. Courses : coller « - lait\n- pain\n2 avocats » dans le champ d'ajout, retirer une ligne, « Ajouter » ; cocher un article puis « Annuler ».
2. Tout cocher, « Noter la dépense » : la saisie Dépenses arrive pré-remplie.
3. Un voyage sans checklist : « Reprendre celle d'un autre voyage ».
4. Dépenses, carnet Quotidien : ‹ › pour changer de mois ; les statistiques suivent.
5. À regarder : ajouter un film depuis TMDB, ouvrir sa fiche (genres, où le voir), filtrer la liste par genre.

## Tests

- `src/core/checklist/parse.test.ts` : puces et numéros enlevés, liste collée reconnue.
- `src/tools/shopping/shopping.test.tsx` : coller une liste (aperçu, doublon, retrait) ; annuler un ajout, un cochage, le panier vidé, une suppression.
- `src/tools/trips/trips.test.tsx` : reprendre la checklist d'un autre voyage.
- `src/tools/watchlist/model.test.ts` : plateformes et genres lus depuis TMDB, plateforme posée seule, filtre par genre.
- `src/tools/expenses/model.test.ts` et `expenses.test.tsx` : mois, totaux, comparaison ; carnet lu par mois ; saisie pré-remplie depuis Courses.
- `src/core/memories/memory.test.ts` et `MemoryCard.test.tsx` : un an avant (29 février), voyage chaque jour du séjour, titre vu, carte absente sans souvenir, masquer.
