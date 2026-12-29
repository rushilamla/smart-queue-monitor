import unittest
import cv2
import numpy as np
from engine import decode


class FrameValidation(unittest.TestCase):
    def test_jpeg(self):
        raw = cv2.imencode('.jpg', np.zeros((60, 80, 3), dtype=np.uint8))[1].tobytes()
        self.assertEqual(decode(raw).shape, (60, 80, 3))

    def test_reject(self):
        for raw in (b'', b'bad', b'x' * 900001):
            with self.assertRaises(ValueError):
                decode(raw)
