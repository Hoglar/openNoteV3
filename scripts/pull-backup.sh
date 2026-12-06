#!/usr/bin/env bash
# Backup host: use a pinned SSH host and the recipient's full GnuPG fingerprint.
set -euo pipefail
umask 077
if [[ $# != 3 || ! $1 =~ ^[[:alnum:]][[:alnum:]._-]*$ || ! $2 =~ ^([[:xdigit:]]{40}|[[:xdigit:]]{64})$ ]]; then
  echo 'Bruk: bash pull-backup.sh SSH-ALIAS GPG-FINGERAVTRYKK BACKUPMAPPE' >&2
  exit 2
fi
mkdir -p -- "$3"
dest=$(cd -- "$3" && pwd)
tmp=$(mktemp -- "$dest/.opennote-$(date -u +%Y%m%dT%H%M%SZ)-XXXXXXXX")
trap 'rm -f -- "$tmp"' EXIT
# The SSH key on the VPS has a forced command that provides one complete dump.
ssh -T -o BatchMode=yes -o StrictHostKeyChecking=yes -o ConnectTimeout=20 "$1" </dev/null |
  gpg --batch --yes --no-encrypt-to --trust-model always --recipient "$2" --output "$tmp" --encrypt
final="$dest/${tmp##*/.}.dump.gpg"
mv -- "$tmp" "$final"
# Only expire our completed archives after successfully collecting a new one.
find "$dest" -maxdepth 1 -type f -name 'opennote-????????T??????Z-????????.dump.gpg' -mmin +43200 -delete
printf '%s\n' "$final"
