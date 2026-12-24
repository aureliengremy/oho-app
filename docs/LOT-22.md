# Lot 22 — Icônes colorées

## Ce qui a été fait
- La barre du bas et les tuiles « Outils » de l'accueil prennent les emojis colorés de la maquette du lot 21 (`idees/maquette-visuel-anime.html`) : 🏠 Accueil, 🛒 Courses, 📅 Agenda, 🎬 À regarder, 💶 Dépenses.
- Chaque outil porte son emoji dans le registre (`emoji` dans `src/tools/registry.ts`). Ajouter un outil = lui donner aussi un emoji.
- Onglet actif : libellé en bleu océan, emoji un peu plus grand, sur la pastille qui glisse. Les autres onglets sont légèrement en retrait.

## Décisions
- Projets n'était pas dans la maquette : 🗂️ par défaut, à changer d'une ligne dans le registre.
- Les réglages (Outils, Notifications) gardent les icônes au trait : la maquette ne les montrait pas, et ce sont des listes de réglages.
- Les emojis sont décoratifs (`aria-hidden`) : les noms lus par les lecteurs d'écran ne changent pas.
- Le dessin des emojis suit le téléphone (Apple sur iPhone, Google sur Android).
- Tests de parcours : l'audit d'accessibilité attend la fin des animations d'arrivée (`e2e/helpers.ts`), sinon axe mesure des textes encore à demi transparents.

## Démo manuelle
1. Ouvrir l'accueil : les tuiles et la barre du bas montrent les emojis.
2. Toucher Agenda : la pastille glisse, l'emoji saute un peu, le libellé passe en bleu.
3. Passer en sombre dans Réglages : mêmes emojis, libellés lisibles.
