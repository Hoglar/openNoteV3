#!/usr/bin/env bash
# Backup host: use a pinned SSH host and the recipient's full GnuPG fingerprint.
set -euo pipefail
umask 077
ssh_args=(-T -o BatchMode=yes -o StrictHostKeyChecking=yes -o ConnectTimeout=20)
if [[ $# == 0 ]]; then
  # On the development PC use the existing administrator connection and keyring.
  base="$HOME/.local/share/opennote-backup"
  export GNUPGHOME="$base/gnupg"
  [[ -d "$GNUPGHOME" ]] || { echo 'Mangler lokal GPG-nøkkelring.' >&2; exit 1; }
  recipient=$(gpg --batch --with-colons --list-keys | awk -F: '
    $1 == "pub" { primary=1 }
    $1 == "fpr" && primary { print $10; primary=0 }
  ')
  [[ $recipient =~ ^([[:xdigit:]]{40}|[[:xdigit:]]{64})$ ]] || {
    echo 'Forventet én mottakernøkkel i openNotes nøkkelring.' >&2; exit 1;
  }
  ssh_args+=("${OPENNOTE_SSH_HOST:-administrator@185.117.250.140}"
    'cd ~/opennote && flock -w 120 .local/publish.lock sudo -n bash scripts/export-backup.sh')
  directory="$base/archives"
elif [[ $# == 3 && $1 =~ ^[[:alnum:]][[:alnum:]._-]*$ && $2 =~ ^([[:xdigit:]]{40}|[[:xdigit:]]{64})$ ]]; then
  # On a separate backup host use an alias with a forced export command.
  ssh_args+=("$1")
  recipient=$2
  directory=$3
else
  echo 'Bruk: bash pull-backup.sh [SSH-ALIAS GPG-FINGERAVTRYKK BACKUPMAPPE]' >&2
  exit 2
fi
mkdir -p -- "$directory"
dest=$(cd -- "$directory" && pwd)
tmp=$(mktemp -- "$dest/.opennote-$(date -u +%Y%m%dT%H%M%SZ)-XXXXXXXX")
trap 'rm -f -- "$tmp"' EXIT
ssh "${ssh_args[@]}" </dev/null |
  gpg --batch --yes --no-encrypt-to --trust-model always --recipient "$recipient" --output "$tmp" --encrypt
final="$dest/${tmp##*/.}.dump.gpg"
mv -- "$tmp" "$final"
# Only expire our completed archives after successfully collecting a new one.
python3 -I "$(dirname -- "${BASH_SOURCE[0]}")/retention.py" --archives "$dest" --apply >&2
printf '%s\n' "$final"
