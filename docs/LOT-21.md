# Lot 21 : une app plus visuelle, plus vivante

> Entrée : demande d'Aurélien du 2026-12-23 (agenda plus visuel, célébration quand on envoie un clin d'œil, petites animations), maquette `idees/maquette-visuel-anime.html`. Avis du 2026-12-24 : 26 éléments « Ça me va », **A5 (filtres par catégorie) et A7 (frise de la semaine sur l'accueil) écartés**, donc pas codés.
> Acceptation : tests (`npm test`, `npm run test:db`), contrôle axe + cibles de 44 px en clair et en sombre.
> **Mise en prod : une migration et une fonction à redéployer.** Sauvegarde, puis migration, puis fonction (`scripts/prod-deployer.sh`), **avant** de fusionner (Vercel déploie à la fusion, et l'app envoie déjà les nouveaux signes).

## Ce qui a été fait

### A. L'agenda en couleurs
| Élément | Contenu |
|---|---|
| Fait vérifié | L'adresse iCal secrète de Google ne transmet ni la couleur ni les étiquettes d'un événement (seule l'API Google les donne). |
| A1 Couleur et icône | `tools/agenda/categories.ts` : 8 catégories (santé, voyages, travail, sport, fêtes, sorties, famille et amis, maison), devinées aux mots du titre, sans accents ni majuscules, dans cet ordre de priorité. Filet et pastille de la couleur ; sans catégorie, le point bleu d'avant. Jetons `--c-<catégorie>` / `--c-<catégorie>-t` (clair et sombre), utilitaires `text-cat`, `bg-cat`, `bg-cat-tint`. |
| A2 Qui | Prénom ou initiales (en capitales) d'un membre dans le titre : son avatar ; aucun ou les deux : le duo. Le prénom qui ouvre (« Auriane : yoga ») ou termine (« Dentiste Aurélien ») le titre s'efface ; il reste après « de », « avec », « chez »… |
| A3 Emoji | Un emoji en tête du titre dans Google force la catégorie et sert d'icône ; un emoji inconnu sert d'icône sans couleur. |
| A4 Maintenant | Le jour même : événements finis estompés et barrés, ligne rouge « 21 h 34 » avant le prochain, « dans 59 min » sur lui (moins de 6 h). Mise à jour toutes les 30 s. |
| A6 Mois | Un point par événement de la couleur de sa catégorie (4 au plus, puis « + »), bande continue pour un événement de plusieurs jours, 🎂 pour un anniversaire. |
| A8 J-17 | Le voyage ou l'anniversaire le plus proche dans les 60 jours : carte « J-17 » en tête de la liste. Le jour J, « C'est aujourd'hui ! » et des confettis, une fois par événement. |
| A9 Fiche | En-tête de la couleur, grande icône, « Pour : Auriane », et pourquoi cette catégorie (« devinée d'après « yoga » »). |

### B. Des clins d'œil qui célèbrent
| Élément | Contenu |
|---|---|
| Moteur | `core/celebrate/fx.ts` : calque plein écran, Web Animations API (transform, opacity), aucune bibliothèque. Si le téléphone demande moins d'animations, seul le signe grossit une fois. |
| B1 Une fête par signe | `core/nudge/celebrate.ts` : cœurs et onde de choc (câlin), bulles qui montent (pensée), soleil qui rayonne (bonne journée), coureur qui traverse (j'arrive). |
| B2 Toucher simple | Toucher l'avatar de l'autre ouvre les signes, toucher le sien ouvre les Réglages (l'appui long a disparu, `useLongPress` supprimé). Un petit cœur qui bat sur l'avatar de l'autre. |
| B3 Quatre signes | Bisou (bisous soufflés vers l'avatar), Tu me manques (pluie de cœurs bleus), Bonne nuit (écran qui s'assombrit, étoiles, lune), Courage (feu d'artifice de confettis). Marqués « nouveau ». |
| B4 XXL | Garder le doigt 550 ms : un anneau se referme, puis double fête et vibration plus forte. Colonne `nudge.big` ; « Auriane t'envoie un GROS câlin ». |
| B5 Avatars | Le duo se serre (câlin), sautille (j'arrive) ou bat comme un cœur. |
| B6 Vibration | Un rythme par signe (Android). |
| B7 Réception | La bulle arrive avec un rebond, l'emoji bat deux fois, quelques cœurs s'envolent ; une seule fois par signe et par ouverture de l'app. |
| B8 Pensée croisée | Colonne `nudge.crossed`, posée par la base si l'autre vous a envoyé un signe dans la minute. Double explosion et « Vous pensiez l'un à l'autre en même temps 💞 », chez celui qui envoie et chez celui qui reçoit ; notification « … Vous avez pensé l'un à l'autre au même moment 💞 ». |

### C. Petites animations
| Élément | Où |
|---|---|
| C1 Cascade | Accueil, à la première ouverture seulement (45 ms d'écart). |
| C2 Chiffres qui défilent | `core/ui/CountUp.tsx` : total et part (carnet), remboursement suggéré, total des statistiques. Lecteurs d'écran : la valeur finale seulement. |
| C3 Glissement entre écrans | `viewTransition` sur tous les liens internes (Chrome) ; « Retour » glisse dans l'autre sens (`core/lib/transition.ts`). |
| C4 Mois qui glisse | Flèches et balayage horizontal dans la vue mois. |
| C5 Affiche qui s'envole | Ajout depuis la recherche TMDB : l'affiche saute vers l'onglet « À regarder », qui fait « pop ». |
| C6 + qui devient × | Boutons « Projet », « Titre » et « Nouvelle liste » pendant que leur feuille est ouverte. |
| C7 Nazar qui suit le doigt | États vides de Courses et d'À regarder ; il cligne de temps en temps. |
| C8 Quittes ! | Quand un remboursement remet le carnet à zéro sous vos yeux : « Quittes ! », pièces qui sautent. |
| C9 Confettis | Jour de fête du couple (une fois par jour) et liste de courses finie sous vos yeux. |
| C10 Vibrations | Cocher, « tirer pour actualiser » prêt, feuille qui s'ouvre, clins d'œil. Interrupteur « Vibrations » dans Réglages › Thème, pour ce téléphone (`core/lib/haptics.ts`). |
| C11 Onglet qui sautille | Barre du bas. |

## Décisions prises
- **Une seule PR** pour les trois parties, avec une seule migration (`20261224000100_signes_fete`).
- La pensée croisée est décidée par la base (le client ne peut pas mettre `crossed` lui-même) ; elle compte un signe de l'autre dans la minute qui précède, comme la limite d'un signe par minute.
- Le libellé du push porte le signe suivi de `:gros` et/ou `:croise` (lu par `push-send`), pour ne pas toucher à la file des notifications.
- L'ordre des signes devient câlin, pensée, bonne journée, j'arrive, puis les quatre nouveaux.
- L'interrupteur « Vibrations » coupe aussi celles des clins d'œil.
- Les catégories et leurs mots sont dans `categories.ts` : en ajouter un ne demande ni migration ni réglage.

## Mise en prod (sur le Mac d'Aurélien)
La migration n'existe que sur la branche tant que la PR n'est pas fusionnée : lancé sans argument, le script repasse sur `main` et ne l'appliquerait pas. Il prend maintenant la branche en argument :
```
cd ~/Documents/CODE/oho-app
git fetch origin claude/project-thread-afe1hy
git checkout claude/project-thread-afe1hy
scripts/prod-deployer.sh claude/project-thread-afe1hy   # sauvegarde, db push, fonctions (dont push-send)
```
Puis fusionner la PR (Vercel déploie le front). La migration et le nouveau `push-send` marchent avec l'app actuelle : on peut les poser avant la fusion sans rien casser (l'app actuelle continue d'envoyer des signes normaux ; une pensée croisée marquée par la base s'y affiche comme un signe ordinaire).

## Essayer avant la fusion
- **Aperçu Vercel** (lien dans la PR) : il utilise sans doute la base de prod (variables Vercel communes). Tout s'y voit avec vos vraies données, et tout ce qu'on y fait est réel. Tant que la base n'est pas migrée, **l'envoi d'un clin d'œil échoue** (« Pas envoyé ») car la colonne `big` n'existe pas encore ; une fois migrée, les signes partent vraiment chez l'autre.
- **En local, sans toucher la prod** : `npx supabase start`, `npx supabase db reset` (base de démo), puis `npm run dev -- --host`. Pour le téléphone sur le même Wi-Fi, mettre dans `.env.local` `VITE_SUPABASE_URL=http://<IP du Mac>:54321` et ouvrir `http://<IP du Mac>:5173` dans Chrome. L'agenda local reste vide sans `AGENDA_ICAL_URL` dans `supabase/functions/.env`.

## Démo manuelle
1. Accueil : touche l'avatar d'Auriane, garde le doigt sur « Câlin » : l'anneau se referme, explosion XXL, le duo se serre.
2. Sur l'autre téléphone, envoie un signe dans la minute : double explosion « Vous pensiez l'un à l'autre en même temps 💞 ».
3. Agenda : un titre « 🎂 Léa » ou « Dentiste Aurélien » dans Google prend sa couleur, son icône et l'avatar ; la ligne rouge marque l'heure ; un voyage proche a sa carte J-n.
4. Dépenses : un remboursement qui solde le carnet affiche « Quittes ! » avec des pièces.
5. Réglages du téléphone, réduire les animations : plus rien ne vole, tout reste lisible.
