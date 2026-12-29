import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
import sessions as s


class HistoryTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        db = patch.object(s, "DB", Path(directory.name) / "test.db")
        db.start()
        self.addCleanup(db.stop)
        self.row = dict(t=0, detected=3, waiting=1, serving=1, waits=[], services=[])

    def test_round_trip_and_idempotency(self):
        item = s.Snapshot(source="Upload", rows=[self.row, dict(self.row, t=4, waits=[3])])
        first = s.store(item)
        self.assertTrue(first["created"])
        self.assertFalse(s.store(item)["created"])
        self.assertEqual(len(s.history()), 1)
        self.assertEqual(s.detail(first["id"]), item.model_dump())
        s.remove(first["id"])
        self.assertEqual(s.history(), [])

    def test_invalid_input(self):
        for change in (dict(t=0), dict(waiting=3), dict(filename='private'), dict(waits=[4])):
            with self.assertRaises(ValueError):
                s.Snapshot(source="Webcam", rows=[self.row, {**self.row, "t":2, **change}])
