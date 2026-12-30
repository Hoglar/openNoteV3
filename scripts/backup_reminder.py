"""Check only completed local downloads. Never access the server or open a dump."""
from datetime import datetime, timedelta, timezone
from pathlib import Path
import stat
import sys

from retention import REMOTE_NAME


def reminders(base, now):
    latest = None
    folder = base / 'archives'
    if folder.is_dir() and not folder.is_symlink():
        for path in folder.iterdir():
            match = REMOTE_NAME.fullmatch(path.name)
            if not match:
                continue
            info = path.lstat()
            if not stat.S_ISREG(info.st_mode) or not info.st_size:
                continue
            try:
                stamp = datetime.strptime(match[1], '%Y%m%dT%H%M%SZ').replace(tzinfo=timezone.utc)
            except ValueError:
                continue
            if stamp <= now and (latest is None or stamp > latest):
                latest = stamp
    messages = []
    if latest is None or now - latest > timedelta(days=7):
        messages.append('Hent ny kryptert kopi med bash scripts/pull-backup.sh.')
    marker = base / 'restore-checked'
    if (not marker.is_file() or marker.is_symlink()
            or not 0 <= now.timestamp() - marker.stat().st_mtime < 30 * 86400):
        messages.append('Det er tid for å teste gjenoppretting. Se docs/deployment.md.')
    return messages


def warn_if_due():
    try:
        messages = reminders(Path.home() / '.local/share/opennote-backup', datetime.now(timezone.utc))
    except OSError:
        messages = ['Kunne ikke kontrollere lokale sikkerhetskopier. Sjekk backupmappen.']
    for message in messages:
        print(f'openNote backup – {message}', file=sys.stderr, flush=True)
    return bool(messages)


if __name__ == '__main__':
    sys.exit(int(warn_if_due()))
