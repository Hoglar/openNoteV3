from datetime import datetime, timedelta, timezone
import os
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from backup_reminder import reminders


class ReminderTests(unittest.TestCase):
    def test_boundaries_and_invalid_archives(self):
        now = datetime(2026, 12, 29, 12, tzinfo=timezone.utc)
        with TemporaryDirectory() as tmp:
            base = Path(tmp)
            self.assertEqual(len(reminders(base, now)), 2)
            folder = base / 'archives'
            folder.mkdir()
            marker = base / 'restore-checked'
            marker.touch()
            stamp = (now - timedelta(days=30)).timestamp()
            os.utime(marker, (stamp, stamp))
            for day in ('30', '32'):
                (folder / f'opennote-202612{day}T120000Z-abcdefgh.dump.gpg').write_bytes(b'test')
            (folder / 'opennote-20261229T110000Z-abcdefgh.dump.gpg').symlink_to(marker)
            archive = folder / 'opennote-20261222T120000Z-abcdefgh.dump.gpg'
            archive.touch()
            self.assertEqual(len(reminders(base, now)), 2)
            archive.write_bytes(b'test')
            os.utime(marker, (stamp + 60, stamp + 60))
            self.assertEqual(reminders(base, now), [])
            self.assertEqual(len(reminders(base, now + timedelta(seconds=1))), 1)


if __name__ == '__main__':
    unittest.main()
