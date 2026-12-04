# Retouches graphiques (2026-12-04)

Les 24 propositions de `idees/retouches-graphiques.html` (directions A « calme éditorial », B « tactile et vivant », C « chaleureux et complice »), appliquées ensemble.

## Ce qui a été fait
- **Socle** : avatars en pastille douce de la couleur de la personne ; boutons et tuiles qui s'enfoncent avec une onde (`core/ui/ripple.ts`) ; feuille du bas qui monte sur un ressort et redescend ; œil de nazar qui cligne au chargement (`core/ui/Nazar.tsx`) ; squelettes à la place des « Chargement… » (`core/ui/Skeleton.tsx`, le libellé reste lisible) ; toast avec « Annuler » (`core/ui/Toast.tsx`).
- **Accueil** : titres de section filetés et comptés ; sous la salutation, ce que l'autre vient de faire (moins de 24 h) et le duo d'avatars ; fil d'activité tenu comme un journal (un intertitre par jour, heure exacte) et comme une conversation (actions qui se suivent reliées par un fil de la couleur de la personne, « Tu as… » pour soi).
- **Navigation** : une seule pastille glisse d'un onglet à l'autre ; icônes inactives plus fines. Filtres de Courses et À regarder en onglets soulignés avec compteur en exposant.
- **Courses** : la case rebondit, la coche se trace, le mot se barre d'un trait qui court, « par toi / par Auriane » ; lignes qui arrivent et repartent (`@formkit/auto-animate`) ; état vide typographique avec le nazar ; « Tout y est ! » et « Finie par… » quand tout est au panier ; toast « Café ajouté · Annuler » après un ajout.
- **Dépenses** : montants alignés à la virgule, devise en retrait, icônes de catégorie au trait ; carte « Quittes » avec le duo.
- **Agenda** : tirer pour actualiser avec une pastille qui tourne, retour élastique, puis « À jour ».
- **Réglages** : outils et membres en liste groupée à filets, état en mono capitales, décompte « 4 / 5 ».

## Décisions
- Onglet actif : A proposait un filet, B une pastille qui glisse. La pastille qui glisse est retenue (on garde un seul indicateur), avec les icônes fines et l'encre de A.
- La case de B et celle de C sont fusionnées ; les squelettes de A et B aussi ; l'état vide combine A (typographie, filet, liste filetée) et C (nazar, mot gentil).
- Les compteurs ne sont pas complétés par un zéro (« 3 », pas « 03 ») pour que les noms accessibles restent « À voir 3 ».
- Tout mouvement s'arrête quand le téléphone demande de réduire les animations (`index.css`).
- « Annuler » supprime en douceur (`deleted_at`) les articles créés et remet au panier ceux qui en étaient ressortis.

## Démo manuelle
1. `npm run dev`, se connecter : la salutation montre ce que l'autre a fait, le fil est groupé par jour.
2. Courses : ajouter « café, beurre », le toast propose « Annuler » ; cocher un article, la case rebondit et « par toi » s'affiche.
3. Tout cocher : « Tout y est ! », « Finie par… » et la pastille « Finie ».
4. Changer d'onglet en bas : la pastille glisse. Ouvrir un article : la feuille monte sur un ressort.
5. Réglages du téléphone, réduire les animations : plus rien ne bouge, tout reste lisible.
