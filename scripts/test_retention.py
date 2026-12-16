from datetime import datetime, timezone
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
import os
import subprocess

from retention import expire, LOCAL_NAME, REMOTE_NAME


class RetentionTests(unittest.TestCase):
    def test_expiry(self):
        now = datetime(2026, 12, 16, 12, tzinfo=timezone.utc)
        for pattern, suffix in [(LOCAL_NAME, 'a12BCD.dump'), (REMOTE_NAME, 'a12BCD34.dump.gpg')]:
            with self.subTest(suffix=suffix), TemporaryDirectory() as tmp:
                folder = Path(tmp)
                expired = folder / ('opennote-20261116T120000Z-' + suffix)
                expired.touch()
                for name in ['opennote-20261116T120001Z-' + suffix,
                             'opennote-20260231T120000Z-' + suffix,
                             'opennote-20260101T120000Z-123456.dump.partial',
                             'other.dump', expired.name + '.extra']:
                    (folder / name).touch()
                (folder / ('opennote-20261115T120000Z-' + suffix)).symlink_to(folder / 'other.dump')
                (folder / ('opennote-20261114T120000Z-' + suffix)).mkdir()
                original = set(folder.iterdir())
                expire(folder, pattern, now)
                self.assertEqual(set(folder.iterdir()), original)
                expire(folder, pattern, now, apply=True)
                expire(folder, pattern, now, apply=True)
                self.assertEqual(set(folder.iterdir()), original - {expired})

    def test_interrupted_download_preserves_previous_archive(self):
        with TemporaryDirectory() as tmp:
            folder = Path(tmp)
            for cmd, body in [('ssh', 'echo partial; exit 1'), ('gpg', 'while [ "$1" != --output ]; do shift; done; cat > "$2"')]:
                stub = folder / cmd
                stub.write_text('#!/bin/sh\n' + body + '\n')
                stub.chmod(0o700)
            archives = folder / 'archives'
            archives.mkdir()
            old = archives / 'opennote-20000101T000000Z-12345678.dump.gpg'
            old.touch()
            result = subprocess.run(
                ['bash', Path(__file__).with_name('pull-backup.sh'), 'alias', 'A' * 40, archives],
                env={**os.environ, 'PATH': f'{folder}:/usr/bin:/bin'}, timeout=5,
            )
            self.assertNotEqual(result.returncode, 0)
            self.assertEqual(list(archives.iterdir()), [old])

    def test_reject_linked_directory(self):
        with TemporaryDirectory() as tmp:
            link = Path(tmp) / 'alias'
            link.symlink_to(tmp)
            with self.assertRaises(ValueError):
                expire(link, LOCAL_NAME, datetime.now(timezone.utc), apply=True)


if __name__ == '__main__':
    unittest.main()
