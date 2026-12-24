#!/usr/bin/env bash
# Mise en production de la base et des fonctions, toujours après une sauvegarde (docs/SAUVEGARDES.md).
#
#   scripts/prod-deployer.sh            (depuis main, après fusion)
#   scripts/prod-deployer.sh <branche>  (migrer AVANT de fusionner une PR qui en apporte une)
#
# 1. Met main (ou la branche donnée) à jour.  2. Sauvegarde complète (scripts/prod-sauvegarder.sh).
# 3. Applique les migrations.  4. Redéploie toutes les Edge Functions.
# L'app elle-même part toute seule sur Vercel à chaque fusion dans main.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

BRANCH="${1:-main}"
git fetch origin "$BRANCH"
git checkout "$BRANCH"
git pull --ff-only origin "$BRANCH"
echo "== Branche : $BRANCH ($(git rev-parse --short HEAD))"

echo "== 1/3 Sauvegarde"
scripts/prod-sauvegarder.sh

echo "== 2/3 Migrations"
npx supabase db push

echo "== 3/3 Fonctions"
npx supabase functions deploy

echo "Mise en production terminée."
