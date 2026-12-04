#!/usr/bin/env bash
# Mise en production de la base et des fonctions, toujours après une sauvegarde (docs/SAUVEGARDES.md).
#
#   scripts/prod-deployer.sh
#
# 1. Met main à jour.  2. Sauvegarde complète (scripts/prod-sauvegarder.sh).
# 3. Applique les migrations.  4. Redéploie toutes les Edge Functions.
# L'app elle-même part toute seule sur Vercel à chaque fusion dans main.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

git checkout main
git pull --ff-only

echo "== 1/3 Sauvegarde"
scripts/prod-sauvegarder.sh

echo "== 2/3 Migrations"
npx supabase db push

echo "== 3/3 Fonctions"
npx supabase functions deploy

echo "Mise en production terminée."
