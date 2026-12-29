"""Local inference shared by the replay builder and loopback API."""
import json
import threading
from pathlib import Path
from time import perf_counter

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parent
LIMIT = 900_000
_lock = threading.Lock()
_model = None


def detect(image):
    global _model
    with _lock:
        if _model is None:
            from ultralytics import YOLO
            _model = YOLO(str(ROOT / "yolov8n.pt"))
        boxes = _model.predict(image, classes=[0], conf=0.35, imgsz=640, verbose=False)[0].boxes
        return [[round(float(v), 5) for v in (x, y, r-x, b-y, score)]
                for (x, y, r, b), score in zip(boxes.xyxyn.tolist(), boxes.conf.tolist())]


def decode(data):
    if len(data) > LIMIT or not data.startswith(b'\xff\xd8'):
        raise ValueError("Expected a small JPEG frame")
    frame = cv2.imdecode(np.frombuffer(data, dtype=np.uint8), cv2.IMREAD_COLOR)
    if frame is None or max(frame.shape[:2]) > 1280:
        raise ValueError("Invalid frame or resolution")
    return frame


def build_replay():
    video = cv2.VideoCapture(str(ROOT / "sample.mp4"))
    fps = video.get(cv2.CAP_PROP_FPS)
    if fps <= 0:
        raise ValueError("Missing video or invalid FPS")
    rows = []
    started = perf_counter()
    index = 0
    while video.grab():
        if index % 6 == 0:
            ok, frame = video.retrieve()
            if not ok:
                raise ValueError(f"Failed at frame {index}")
            rows.append({"t": round(index / fps, 5), "boxes": detect(frame)})
        index += 1
    video.release()
    if not rows:
        raise ValueError("No frames")
    out = ROOT / "public" / "replay.json"
    out.parent.mkdir(exist_ok=True)
    out.write_text(json.dumps(rows, separators=(',', ':')), encoding="utf8")
    print(len(rows), 'samples in', round(perf_counter() - started, 2), 'seconds', rows[0])


if __name__ == "__main__":
    build_replay()
