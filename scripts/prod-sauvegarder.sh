#!/usr/bin/env bash
# Sauvegarde complète de la prod, puis copie déchiffrée sur ce Mac (docs/SAUVEGARDES.md).
#
#   scripts/prod-sauvegarder.sh
#
# Lance le workflow « Sauvegarde de la base » sur GitHub, attend qu'il réussisse,
# télécharge l'archive chiffrée et la déchiffre dans ~/OhO-sauvegardes/<date>/.
# Demande : gh (connecté au dépôt) et openssl. La phrase de passe est demandée
# (ou lue dans OHO_BACKUP_PASSPHRASE) ; c'est celle du secret BACKUP_PASSPHRASE.
set -euo pipefail

REPO="${OHO_REPO:-aureliengremy/oho-app}"
DEST="${OHO_SAUVEGARDES:-$HOME/OhO-sauvegardes}"

command -v gh >/dev/null || { echo "gh introuvable : brew install gh, puis gh auth login" >&2; exit 2; }
command -v openssl >/dev/null || { echo "openssl introuvable" >&2; exit 2; }

before=$(gh run list -R "$REPO" --workflow sauvegarde.yml --limit 1 --json databaseId -q '.[0].databaseId // 0')
gh workflow run sauvegarde.yml -R "$REPO" --ref main
echo "Sauvegarde lancée, j'attends qu'elle démarre…"
run=""
for _ in $(seq 1 30); do
  sleep 3
  run=$(gh run list -R "$REPO" --workflow sauvegarde.yml --limit 1 --json databaseId -q '.[0].databaseId // 0')
  [ "$run" != "$before" ] && break
done
[ -n "$run" ] && [ "$run" != "$before" ] || { echo "Le workflow n'a pas démarré." >&2; exit 1; }

gh run watch "$run" -R "$REPO" --exit-status > /dev/null || { echo "La sauvegarde a échoué : gh run view $run -R $REPO --log-failed" >&2; exit 1; }

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
gh run download "$run" -R "$REPO" -D "$tmp"
archive=$(find "$tmp" -name '*.tar.gz.enc' | head -1)
name=$(basename "$archive" .tar.gz.enc)

if [ -z "${OHO_BACKUP_PASSPHRASE:-}" ]; then
  read -rsp "Phrase de passe des sauvegardes : " OHO_BACKUP_PASSPHRASE
  echo
fi
export OHO_BACKUP_PASSPHRASE
mkdir -p "$DEST/$name"
cp "$archive" "$DEST/$name.tar.gz.enc"
openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass env:OHO_BACKUP_PASSPHRASE -in "$archive" | tar -xzf - -C "$DEST/$name"
chmod -R go-rwx "$DEST"

echo "Sauvegarde vérifiée et copiée : $DEST/$name"
echo "  $(wc -l < "$DEST/$name/lignes-par-table.txt" | tr -d ' ') tables, $(find "$DEST/$name/fichiers" -type f 2>/dev/null | wc -l | tr -d ' ') fichier(s) joints"
