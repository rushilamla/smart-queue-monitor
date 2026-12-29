"""One private, operator-configured source. No camera URLs accepted over HTTP."""
import os
os.environ.setdefault("OPENCV_LOG_LEVEL", "SILENT")
os.environ.setdefault("OPENCV_FFMPEG_LOGLEVEL", "-8")
import json
import time
from pathlib import Path
from urllib.request import Request, build_opener, HTTPRedirectHandler
import cv2
import numpy as np

ENDPOINT = "https://iywxemakiyqqytkygbau.supabase.co/rest/v1/rpc/queueiq_ops"
ROOT = Path(__file__).resolve().parents[1]
MODEL = ROOT / "web-model/yolox_nano.onnx"
HEALTH = Path("/tmp/queueiq-last")


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def count(frame, net, zones):
    h, w = frame.shape[:2]
    ratio = 416 / max(h, w)
    rw, rh = max(1, round(w * ratio)), max(1, round(h * ratio))
    image = np.full((416, 416, 3), 114, dtype=np.uint8)
    image[:rh, :rw] = cv2.resize(frame, (rw, rh))
    net.setInput(cv2.dnn.blobFromImage(image))
    out = net.forward().reshape(3549, 85)
    scores = out[:, 4] * out[:, 5]
    boxes, confidence = [], []
    for i in np.flatnonzero(scores >= .45):
        stride, offset = (8, 0) if i < 2704 else (16, 2704) if i < 3380 else (32, 3380)
        row, col = divmod(i - offset, 416 // stride)
        x, y = (out[i, :2] + [col, row]) * stride
        a, b = np.exp(out[i, 2:4]) * stride
        left, top = max(0, x - a / 2), max(0, y - b / 2)
        right, bottom = min(rw, x + a / 2), min(rh, y + b / 2)
        if right > left and bottom > top:
            boxes.append([float(left), float(top), float(right-left), float(bottom-top)])
            confidence.append(float(scores[i]))
    totals = [0, 0]
    for i in np.asarray(cv2.dnn.NMSBoxes(boxes, confidence, .45, .45)).flatten():
        x, y, a, b = boxes[i]
        for j, zone in enumerate(zones):
            if cv2.pointPolygonTest(zone, ((x+a/2)/rw, (y+b)/rh), False) >= 0:
                totals[j] += 1
                break
    return totals


def run():
    source = os.environ["SOURCE"]
    zones = [np.asarray(p, dtype=np.float32) for p in json.loads(os.environ["ZONES"])]
    if len(zones) != 2 or any(z.ndim != 2 or z.shape[1] != 2 or not 3 <= len(z) <= 24 or
                              not np.isfinite(z).all() or z.min() < 0 or z.max() > 1 for z in zones):
        raise ValueError("Expected queue and service polygons in unit coordinates")
    net = cv2.dnn.readNetFromONNX(str(MODEL))
    once = os.getenv("CHECK_ONLY") == "1"
    if not once and not source.startswith(("rtsp://", "rtsps://")):
        raise ValueError("Use an RTSP source")
    delay = 1
    while True:
        cap = cv2.VideoCapture(source, cv2.CAP_FFMPEG, [cv2.CAP_PROP_OPEN_TIMEOUT_MSEC, 8000,
                                                       cv2.CAP_PROP_READ_TIMEOUT_MSEC, 8000])
        try:
            due = 0
            while cap.grab():
                if time.monotonic() < due:
                    continue
                ok, frame = cap.retrieve()
                if not ok:
                    break
                waiting, serving = count(frame, net, zones)
                if once:
                    print(json.dumps(dict(waiting=waiting, serving=serving)))
                    return
                args = dict(camera=os.environ["CAMERA"], key=os.environ["DEVICE_KEY"],
                            waiting=waiting, serving=serving)
                request = Request(ENDPOINT, json.dumps(dict(action="edge", args=args)).encode(),
                                  {"apikey": os.environ["PUBLISHABLE_KEY"], "Content-Type": "application/json"})
                with build_opener(NoRedirect).open(request, timeout=8) as response:
                    if json.load(response) is not True:
                        raise ValueError("Update rejected")
                HEALTH.touch()
                due = time.monotonic() + 15
                delay = 1
        except Exception:
            if once:
                raise
        finally:
            cap.release()
        if once:
            raise RuntimeError("No decoded frame")
        print("Connection interrupted. Retrying in", delay, "seconds", flush=True)
        time.sleep(delay)
        delay = min(60, delay * 2)


if __name__ == "__main__":
    run()
