#!/usr/bin/env bash
set -euo pipefail
umask 077
root=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
backup_dir=${1:-"$root/.local/backups"}
mkdir -p -- "$backup_dir"
chmod 700 -- "$backup_dir"
backup_dir=$(cd -- "$backup_dir" && pwd)
temporary=$(mktemp "$backup_dir/opennote-$(date -u +%Y%m%dT%H%M%SZ)-XXXXXX.partial")
trap 'rm -f -- "$temporary"' EXIT
bash "$root/scripts/production.sh" exec -T db sh -c \
  'PGPASSWORD="$APP_DB_PASSWORD" pg_dump -h 127.0.0.1 -U opennote -d opennote --format=custom --no-owner --no-privileges' > "$temporary"
# This verifies the archive format. restore-check.sh verifies actual restoration.
bash "$root/scripts/production.sh" exec -T db pg_restore --list < "$temporary" > /dev/null
final=${temporary%.partial}.dump
mv -- "$temporary" "$final"
# Share only the timestamp of a checked local archive, never export jobs.
if [[ $# == 0 ]]; then
  status_dir="$root/.local/backup-status"
  if ! (mkdir -p "$status_dir" && chmod 755 "$status_dir" &&
        marker=$(mktemp "$status_dir/.success.XXXXXX") &&
        mv -f -- "$marker" "$status_dir/last-success"); then
    echo 'Kunne ikke oppdatere tidsmarkøren for backup.' >&2
  fi
fi
printf '%s\n' "$final"
