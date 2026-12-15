#!/usr/bin/env bash
# Kjøres over SSH fra publish.py på den eksisterende VPS-en.
set -euo pipefail
umask 077
release=${1:?}
previous=${2:?}
incoming="$HOME/${3:?}"
app="$HOME/opennote"
cd "$app"
exec 9>.local/publish.lock
flock -n 9 || { echo 'En annen publisering pågår.' >&2; exit 1; }
pending=.local/publish-pending
if [[ -e "$pending" ]]; then
  echo "En tidligere utrulling ble avbrutt. Kontroller $app/$pending og driftsveiledningen." >&2
  exit 1
fi
[[ "$(cat .release-commit)" == "$previous" ]] || { echo 'Serverversjonen er endret.' >&2; exit 1; }
(
  cd "$incoming"
  sha256sum -c SHA256SUMS
  [[ "$(cat COMMIT)" == "$release" ]]
)
mkdir -p .local/deployments
checkpoint=$(mktemp -d "$app/.local/deployments/$release.XXXXXXXX")
echo "Filer for tilbakeføring: $checkpoint"
cp .release-commit "$checkpoint/previous-release"
cp .env.production "$checkpoint/env.before"
tar -czf "$checkpoint/source.before.tar.gz" --exclude=./.local --exclude=./.git --exclude=./.env.production .
# Lag neste miljøfil privat før noen aktive filer endres.
awk -v old="$previous" -v new="$release" '
  /^OPENNOTE_RELEASE=/ {
    if ($0 != "OPENNOTE_RELEASE=" old) exit 1
    $0 = "OPENNOTE_RELEASE=" new
    count++
  }
  { print }
  END { if (count != 1) exit 1 }
' .env.production > "$checkpoint/env.next"
sudo -n docker image load --input "$incoming/images.tar.gz"
for component in backend web; do
  platform=$(sudo -n docker image inspect "opennote-$component:$release" --format '{{.Os}}/{{.Architecture}}')
  [[ "$platform" == linux/amd64 ]]
done
mkdir "$checkpoint/candidate"
tar -xzf "$incoming/source.tar.gz" -C "$checkpoint/candidate" --no-same-owner --same-permissions deploy/Caddyfile
sudo -n docker run --rm --network none -e SITE_DOMAIN=opennote.no -e LOGIN_ALLOWED_IPS=127.0.0.1 \
  -v "$checkpoint/candidate/deploy/Caddyfile:/etc/caddy/Caddyfile:ro" "opennote-web:$release" \
  caddy validate --config /etc/caddy/Caddyfile

printf '%s\n' "$checkpoint" > "$pending"
trap 'echo "Utrullingen ble avbrutt. Kontroller serveren før nytt forsøk. Tilbakeføringsfiler: $checkpoint" >&2' ERR
# Listen inneholder bare tidligere versjonsstyrte filer som går ut av ny versjon.
while IFS= read -r -d '' path; do
  rm -f -- "$path"
  parent=$(dirname -- "$path")
  if [[ "$parent" != . && -d "$parent" ]]; then
    rmdir -p --ignore-fail-on-non-empty -- "$parent"
  fi
done < "$incoming/removed"
tar -xzf "$incoming/source.tar.gz" --no-same-owner --same-permissions
mv "$checkpoint/env.next" .env.production
sudo -n bash scripts/release.sh | tee "$checkpoint/release.log"
printf '%s\n' "$release" > "$checkpoint/active.next"
mv "$checkpoint/active.next" .release-commit
backup=$(sed -n 's/^Backup før migrasjoner: //p' "$checkpoint/release.log")
sudo -n bash scripts/restore-check.sh "$backup"
rm -- "$pending"
