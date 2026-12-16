"""Preview or expire completed openNote archives, independently of backup creation."""
import argparse
from datetime import datetime, timedelta, timezone
from pathlib import Path
import re
import stat

LOCAL = Path(__file__).resolve().parents[1] / '.local/backups'
STAMP = r'opennote-([0-9]{8}T[0-9]{6}Z)-'
LOCAL_NAME = re.compile(STAMP + r'[a-zA-Z0-9]{6}\.dump')
REMOTE_NAME = re.compile(STAMP + r'[a-zA-Z0-9]{8}\.dump\.gpg')


def expire(directory, pattern, now, apply=False):
    if directory.is_symlink() or not directory.is_dir():
        raise ValueError('Forventet en eksisterende backupmappe uten symbolsk lenke')
    cutoff = now - timedelta(days=30)
    for path in directory.iterdir():
        match = pattern.fullmatch(path.name)
        if not match or not stat.S_ISREG(path.lstat().st_mode):
            continue
        try:
            created = datetime.strptime(match[1], '%Y%m%dT%H%M%SZ').replace(tzinfo=timezone.utc)
        except ValueError:
            continue
        if created <= cutoff:
            if apply:
                path.unlink()
            print('Slettet' if apply else 'Ville slettet', path.name)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    target = parser.add_mutually_exclusive_group(required=True)
    target.add_argument('--local', type=Path, nargs='?', const=LOCAL, help='VPS .local/backups')
    target.add_argument('--archives', type=Path, help='Mappe med krypterte kopier')
    parser.add_argument('--apply', action='store_true', help='Slett også siste kopi hvis utløpt')
    args = parser.parse_args()
    expire(args.local or args.archives, LOCAL_NAME if args.local else REMOTE_NAME,
           datetime.now(timezone.utc), args.apply)
