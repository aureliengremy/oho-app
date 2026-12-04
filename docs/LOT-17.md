# Lot 17 : complicité (merci, clin d'œil, Ensemble depuis, « fait les courses »)

> Entrée : les 4 pistes retenues par Aurélien le 2026-12-04 qui demandent la base et les notifications (maquettes `idees/maquettes-fonctionnalites.html`). Bâti sur le lot 16 et les retouches de la PR 24.
> Acceptation : **couvert par les tests** (`npm test`, `npm run test:db`). **À confirmer en vrai** après la mise en production : migration appliquée, `push-send` redéployée (voir plus bas).

## Ce qui a été fait

| Zone | Contenu |
|---|---|
| Migration `20261204000100_complicite.sql` | `activity_reaction` (un merci par personne et par ligne du journal, suppression douce, jamais à soi), `nudge` (quatre signes fixes, un par minute, lu par ses deux bouts, le destinataire ne change que `seen_at`), `household.together_since`, et `private.enqueue_push`, qui met un push en file comme `queue_push` mais pour une personne et une clé. Triggers : `queue_thanks`, `queue_nudge`, `queue_shopping_run` (au cochage), `queue_milestones` (chaque matin, pg_cron à 13 h UTC). Les deux tables sont publiées pour Realtime. |
| Notifications | Quatre nouvelles clés dans `notification_pref` : `thanks`, `nudge`, `shopping_run`, `together`. Réglages › Notifications les montre sous « Entre vous deux », un interrupteur chacune. Les mercis suivent le réglage de regroupement des ajouts ; les autres partent tout de suite. `push-send/message.ts` met en forme les quatre messages. |
| Merci | Un cœur au bout de chaque action de l'autre, dans le fil de l'accueil et dans Activité. Le toucher dit merci, « Merci envoyé à Auriane » avec Annuler ; retoucher le retire. Sous ses propres actions, « Auriane t'a dit merci ». Pas de compteur. `src/core/household/useThanks.ts`. |
| Clin d'œil | Appui long sur le duo d'avatars de l'accueil (le toucher simple garde les Réglages) ; un bouton « Clin d'œil à Auriane » visible au clavier fait la même chose. Quatre signes : Je pense à toi, Bonne journée, J'arrive, Câlin. Le signe reçu aujourd'hui s'affiche en bulle sous la salutation, avec « Renvoyer » et « Effacer ». `src/core/nudge/`. |
| Ensemble depuis | Réglages › Notre histoire : la date, commune à l'espace, avec l'aperçu. L'accueil dit « Ensemble depuis 2 ans et 7 mois » sous la salutation ; les jours de jalon, une carte « 🎉 1 000 jours ensemble » prend la tête de l'accueil (« Revoir nos souvenirs », « Masquer » pour soi). Même règle de jalons en base et dans `src/core/together/together.ts`, testée des deux côtés. |
| « Auriane fait les courses » | Au premier cochage sur la liste de courses par défaut après deux heures sans cochage, l'autre reçoit « Auriane fait les courses · Épicerie : il manque quelque chose ? », au plus une fois par demi-journée, jamais si Courses est en silence. La notification ouvre `/courses?ajouter=1`, champ d'ajout actif. Dans la liste, un repère « Auriane fait les courses » reste tant qu'elle a coché il y a moins de 30 minutes. |

## Décisions prises dans ce lot (les questions « À trancher » des maquettes)

- **Merci** : le cœur est aussi sur le fil court de l'accueil ; les mercis ont leur propre interrupteur.
- **Clin d'œil** : appui long sur la pastille (plus un bouton pour le clavier et les lecteurs d'écran) ; les quatre signes sont fixes.
- **Ensemble depuis** : les demi-années (6, 18, 30 mois…) sont fêtées en plus de 100, 500, chaque millier de jours et chaque année ; « Revoir nos souvenirs » mène aux voyages terminés (seulement si Voyages est activé).
- **Fait les courses** : seulement la liste de courses par défaut ; le message nomme la liste.
- Les mercis et les clins d'œil n'entrent pas dans le journal d'activité ni dans les sauvegardes : ce sont des gestes, pas du contenu. La date « Ensemble depuis » est exportée avec l'espace, mais la restauration d'une sauvegarde ne la remet pas (à ressaisir).

## Pour la mise en production (Aurélien)

1. Appliquer la migration : `npx supabase db push`.
2. Redéployer la fonction des notifications : `npx supabase functions deploy push-send`.
3. pg_cron planifie seul le job `oho_together_milestones` à la migration.

## Démo manuelle

1. Activité : toucher le cœur d'une action d'Auriane, « Annuler », puis le remettre ; sur son téléphone, « Aurélien t'a dit merci ».
2. Accueil : appui long sur les avatars, « Câlin » ; sur l'autre téléphone, la notification puis la bulle.
3. Réglages › Notre histoire : poser une date ; la ligne apparaît sur l'accueil.
4. Courses : Auriane coche un premier article ; Aurélien reçoit la notification et la liste montre le repère.

## Tests

- `supabase/tests/social.test.sql` : merci (un par ligne, jamais à soi, push à l'auteur, intrus refusé), clin d'œil (signes, un par minute, lecture et `seen_at`, préférence coupée), jalons, push du matin, « fait les courses » (premier cochage, demi-journée, Courses en silence). `push.test.sql` ajusté : cocher ouvre maintenant un résumé `shopping_run`.
- `supabase/functions/push-send/message.test.ts` : les quatre messages.
- `src/core/together/together.test.ts` : jalons et durée en clair.
- `src/app/screens/complicite.test.tsx` : cœur et merci annulable, mercis reçus, envoi d'un clin d'œil, bulle effacée, signe d'hier ignoré, date dans Réglages, ligne et carte de fête, repère des courses et saisie active.
- `src/app/screens/notifications.test.tsx` : les interrupteurs « Entre vous deux ».
