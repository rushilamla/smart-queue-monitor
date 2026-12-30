import cv2, json
from pathlib import Path

root = Path(".local/mot")
for scene in ("TUD-Campus", "TUD-Stadtmitte"):
    with (root / (scene + ".rgb")).open("wb") as f:
        for i, file in enumerate(sorted(root.glob(scene + "-*.jpg")), 1):
            assert int(file.stem.split("-")[-1]) == i
            img = cv2.imread(str(file))
            h, w = img.shape[:2]
            cv2.cvtColor(img, cv2.COLOR_BGR2RGBA).tofile(f)
    (root / (scene + ".json")).write_text(json.dumps([w, h]))
