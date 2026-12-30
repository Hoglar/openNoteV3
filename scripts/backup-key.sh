#!/usr/bin/env bash
# Run interactively. Only password-encrypted output goes to the external drive.
set -euo pipefail
umask 077
if [[ $# != 1 ]] || ! mountpoint -q -- "$1"; then
  echo 'Oppgi monteringspunktet for et separat, betrodd medium.' >&2
  exit 2
fi
export GNUPGHOME="$HOME/.local/share/opennote-backup/gnupg"
[[ -d "$GNUPGHOME" && -t 0 ]] || { echo 'Krever lokal nøkkelring og terminal.' >&2; exit 1; }
export GPG_TTY
GPG_TTY=$(tty)
dest=$(realpath -- "$1")
if [[ $(stat -c %d "$dest") == $(stat -c %d "$GNUPGHOME") ]]; then
  echo 'Velg en annen enhet enn nøkkelringen.' >&2
  exit 1
fi
key=$(gpg --batch --with-colons --list-secret-keys | awk -F: '
  $1 == "sec" { primary=1 }
  $1 == "fpr" && primary { print $10; primary=0 }
')
[[ $key =~ ^([[:xdigit:]]{40}|[[:xdigit:]]{64})$ ]] || {
  echo 'Forventet én privat openNote-nøkkel.' >&2
  exit 1
}
folder=$(mktemp -d -- "$dest/opennote-key-XXXXXXXX")
file="$folder/key.gpg"
echo 'Velg en lang, unik passfrase i GPG-vinduet. Skriv den på nytt for kontroll.'
gpg --batch --export-secret-keys "$key" |
  gpg --no-symkey-cache --symmetric --output "$file"
[[ -s "$file" ]]
gpg --no-symkey-cache --decrypt "$file" | cmp -s - <(gpg --batch --export-secret-keys "$key")
echo "Kontrollert nøkkelkopi i $folder. Oppbevar passfrasen separat."
