"""Offline reference trackers. Input contains only generated boxes."""
import os
import sys
import json
from pathlib import Path
from types import SimpleNamespace

os.environ["YOLO_AUTOINSTALL"] = "false"
sys.path.insert(0, ".local/vision-deps")
import numpy as np
from ultralytics.engine.results import Boxes
from ultralytics.trackers.byte_tracker import BYTETracker
from ultralytics.trackers.bot_sort import BOTSORT
from ultralytics.utils import YAML, ROOT


def run(model, name, frames):
    args = SimpleNamespace(**YAML.load(ROOT / "cfg/trackers" / (name + ".yaml")))
    args.gmc_method = "none"
    args.with_reid = False
    tracker = model(args, frame_rate=5)
    result = []
    for frame in frames:
        detections = np.array([[x*1000, y*1000, (x+w)*1000, (y+h)*1000, c, 0]
                               for x,y,w,h,c in frame["boxes"]], dtype=np.float32)
        rows = tracker.update(Boxes(detections.reshape(-1, 6), (1000, 1000)))
        result.append([[int(r[-1]), int(r[4])] for r in rows])
    return result


scenes = json.loads(Path(".local/scenes.json").read_text())
results = {name: [run(cls, name, scene) for scene in scenes]
           for name, cls in [("bytetrack", BYTETracker), ("botsort", BOTSORT)]}
Path(".local/reference.json").write_text(json.dumps(results))
