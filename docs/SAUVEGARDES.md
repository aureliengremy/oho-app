# Sauvegarde avant chaque mise en production

> Demande d'Aurélien (2026-12-04) : avant tout redéploiement ou grosse version, une sauvegarde complète de la base, pour ne jamais perdre ce qui a été saisi (dépenses, courses, voyages, tout).

## Ce qui est sauvegardé, et quand

Le workflow GitHub **« Sauvegarde de la base »** (`.github/workflows/sauvegarde.yml`) fait une copie complète de la prod :

| Fichier dans l'archive | Contenu |
|---|---|
| `donnees-public.sql` | Toutes les données de l'app : courses, voyages, dépenses, à regarder, réglages, journal… (toutes les tables du schéma `public`). |
| `comptes.sql` | Les comptes (`auth.users`, `auth.identities`), pour que les données retrouvent leurs auteurs. |
| `schema.sql` | La structure (schémas `public` et `private`), pour référence. |
| `fichiers/attachments/…` | Les pièces jointes des voyages (le Storage). La base n'en garde que les métadonnées. |
| `lignes-par-table.txt` | Le nombre de lignes de chaque table, pour vérifier d'un coup d'œil. |
| `LISEZMOI.txt` | La date et le commit de l'app au moment de la sauvegarde. |

Il tourne :

- **à chaque fusion dans `main`**, donc à chaque déploiement Vercel ;
- **à la demande** : bouton « Run workflow » dans l'onglet Actions, ou `scripts/prod-sauvegarder.sh` ;
- **chaque lundi**, en filet de sécurité.

L'archive est **chiffrée** (AES-256, phrase de passe `BACKUP_PASSPHRASE`) avant d'être déposée : le dépôt est public, une sauvegarde en clair serait lisible par n'importe qui. Elle reste 90 jours dans GitHub. `scripts/prod-sauvegarder.sh` en garde aussi une copie sur le Mac, sans limite de durée.

Ceci s'ajoute à la sauvegarde JSON du dimanche (lot 11, bucket `backups`) et au bouton « Exporter l'espace » de l'app.

## Mise en place (une fois, Aurélien)

Trois secrets dans GitHub (Settings → Secrets and variables → Actions, ou `gh secret set NOM -R aureliengremy/oho-app`) :

1. `SUPABASE_DB_URL` : dashboard Supabase → bouton **Connect** → **Session pooler** → l'URI, avec le mot de passe de la base à la place de `[YOUR-PASSWORD]`.
2. `SUPABASE_SERVICE_ROLE_KEY` : dashboard → Project Settings → API Keys → clé `service_role`.
3. `BACKUP_PASSPHRASE` : une longue phrase de passe, **à garder aussi dans ton gestionnaire de mots de passe**. Sans elle, les archives ne s'ouvrent pas.

`SUPABASE_URL` est déjà posé (ping). Puis lancer une première fois le workflow pour vérifier.

## Mettre en production (à chaque fois)

```
scripts/prod-deployer.sh
```

Le script met `main` à jour, **sauvegarde d'abord** (et s'arrête si la sauvegarde échoue), puis applique les migrations (`supabase db push`) et redéploie toutes les Edge Functions. Il faut `gh` connecté (`brew install gh`, `gh auth login`).

Pour une sauvegarde seule : `scripts/prod-sauvegarder.sh`. Elle arrive déchiffrée dans `~/OhO-sauvegardes/<date>/`.

Ne pas enchaîner à la main `scripts/prod-sauvegarder.sh` puis `npx supabase db push` en les collant ensemble dans le terminal : chaque ligne part même si la précédente a échoué. `prod-deployer.sh` s'arrête, lui, au premier échec. Si le déchiffrement échoue (« bad decrypt »), la phrase de passe tapée n'est pas celle du secret `BACKUP_PASSPHRASE` : l'archive chiffrée reste sur GitHub et dans `~/OhO-sauvegardes/`, et on peut la vérifier avec la commande de « Restaurer ».

## Restaurer

À faire de préférence dans un **nouveau projet Supabase** (ou après avoir vidé les tables), jamais à l'aveugle sur la prod :

1. Déchiffrer : `openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -in oho-sauvegarde-….tar.gz.enc | tar -xzf -` (la phrase de passe est demandée).
2. Remettre la structure : `git checkout <commit de LISEZMOI.txt>`, puis `npx supabase db push` vers le projet cible.
3. Recharger les comptes puis les données, triggers coupés (pas de journal ni de notification) :
   `psql "$URL_CIBLE" -v ON_ERROR_STOP=1 -c "set session_replication_role = replica" -f comptes.sql -f donnees-public.sql`
4. Remettre les pièces jointes : glisser `fichiers/attachments/` dans le bucket `attachments` (dashboard → Storage), en gardant les chemins.
5. Comparer avec `lignes-par-table.txt`.

Cette procédure a été vérifiée sur la base de test : sauvegarde, base neuve, migrations, rechargement, même nombre de lignes dans chaque table.
