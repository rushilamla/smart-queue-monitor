"""Generate a short local-only fake Chrome camera input. Never deploy this file."""
from pathlib import Path
import cv2

Path(".local").mkdir(exist_ok=True)
video = cv2.VideoCapture("sample.mp4")
with open(".local/camera.y4m", "wb") as dest:
    dest.write(b"YUV4MPEG2 W384 H216 F15:1 Ip A1:1 C420jpeg\n")
    for _ in range(45):
        ok, frame = video.read()
        if not ok:
            raise RuntimeError("Missing local test video")
        small = cv2.resize(frame, (384, 216))
        dest.write(b"FRAME\n" + cv2.cvtColor(small, cv2.COLOR_BGR2YUV_I420).tobytes())
video.release()
