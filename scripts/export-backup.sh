#!/usr/bin/env bash
# VPS: stdout is exclusively a checked PostgreSQL archive for the SSH receiver.
set -euo pipefail
umask 077
root=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
dump=$(bash "$root/scripts/backup.sh" "$work")
cat -- "$dump"
