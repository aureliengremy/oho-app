# Lot 23 — L'œil de nazar de l'accueil

## Ce qui a été fait
- Un petit œil de nazar (28 px) est posé au bout du filet « Outils » de l'accueil (emplacement C de la maquette `idees/maquette-oeil-nazar-accueil.html`, choisi par Aurélien le 2026-12-29).
- Il regarde là où l'on touche ou glisse le doigt, partout sur l'écran, y compris pendant un défilement.
- L'œil `follow` (`src/core/ui/Nazar.tsx`) gagne les gestes de la maquette : la pupille se resserre au toucher, il revient au centre 1,6 s après qu'on a lâché, jette un coup d'œil de côté s'il reste seul, et cligne deux fois si on le touche lui.

## Décisions
- Les écrans vides (Courses, À regarder) utilisent le même œil `follow` : ils profitent aussi de ces gestes.
- L'œil reste décoratif (`aria-hidden`) : il n'ouvre rien, donc pas de cible tactile de 44 px à respecter.
- Immobile si le téléphone demande moins d'animations. Pas de migration.

## Démo manuelle
1. Ouvrir l'accueil : l'œil est au bout de la ligne « Outils ».
2. Toucher une tuile ou le bas de l'écran : l'iris part vers le doigt, puis revient au centre.
3. Toucher l'œil : il cligne deux fois.
4. Passer en sombre : mêmes couleurs que l'icône, lisibles.
