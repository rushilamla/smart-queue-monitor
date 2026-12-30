"""Read only selected records of the Stanford Collective Activity ZIP. No media is published."""

from pathlib import Path
import concurrent.futures as cf
import copy, io, json, threading, zipfile, requests
import sys

mot = "--mot" in sys.argv
D = Path(".local/mot" if mot else ".local/cad")
D.mkdir(parents=True, exist_ok=True)
URL = "https://cvgl.stanford.edu/data/ActivityDataset.zip"
N = 1026546376
if mot:
    URL = "https://motchallenge.net/data/2DMOT2015.zip"
    N = 1313257228


def fetch(key, start, end):
    cache = D / key
    if not cache.exists():
        for i in range(4):
            try:
                r = requests.get(
                    URL, headers={"Range": f"bytes={start}-{end-1}"}, timeout=50
                )
                r.raise_for_status()
                assert len(r.content) == end - start
                cache.write_bytes(r.content)
                break
            except Exception:
                if i == 3:
                    raise
    return cache.read_bytes()


class Remote(io.BytesIO):
    def __init__(self, offset, buf):
        self.offset = offset
        super().__init__(buf)

    def tell(self):
        return self.offset + super().tell()

    def seek(self, pos, whence=0):
        return self.offset + super().seek(
            pos - self.offset if whence == 0 else pos, whence
        )


tail = fetch("tail", N - 4000000, N)
z = zipfile.ZipFile(Remote(N - len(tail), tail))
files = z.infolist()


def read(x):
    a = x.header_offset
    chunk = fetch(str(a), a, min(N, a + x.compress_size + 1024))
    # Local record and compressed payload, validated against the ZIP directory.
    reader = copy.copy(z)
    reader._lock = threading.RLock()
    reader.fp = Remote(a, chunk)
    return reader.read(x)


if mot:
    items = [
        f
        for f in files
        if any(
            ("/train/" + s + "/img1/") in f.filename
            for s in ["TUD-Campus", "TUD-Stadtmitte"]
        )
        and f.filename.endswith(".jpg")
    ]
    print("MOT images", len(items), flush=True)
    assert items

    def mot_image(x):
        dest = D / (x.filename.split("/")[-3] + "-" + x.filename.split("/")[-1])
        if not dest.exists():
            dest.write_bytes(read(x))

    with cf.ThreadPoolExecutor(5) as pool:
        list(pool.map(mot_image, items))
    sys.exit()
anns = [
    x
    for x in files
    if x.filename.lower().endswith("annotations.txt") and x.filename.startswith("seq")
]
print(len(files), len(anns), files[1].filename, flush=True)


def labels(x):
    name = x.filename.split("/")[0]
    rows = [
        list(map(int, line.split()[:7]))
        for line in read(x).decode().splitlines()
        if line.strip()
    ]
    return name, rows


with cf.ThreadPoolExecutor(5) as pool:
    groups = dict(pool.map(labels, anns))
print(
    [
        (k, len(v), sum(r[5] == 4 for r in v))
        for k, v in groups.items()
        if any(r[5] == 4 for r in v)
    ],
    flush=True,
)
(D / "labels.json").write_text(json.dumps(groups))

frames = {f.filename: f for f in files}


def picture(item):
    seq, num = item
    path = D / f"{seq}-{num}.jpg"
    if not path.exists():
        path.write_bytes(read(frames[f"{seq}/frame{num:04d}.jpg"]))


items = [
    (seq, num)
    for seq, rows in sorted(groups.items())
    if any(r[5] == 4 for r in rows)
    for num in sorted(set(r[0] for r in rows))
]
with cf.ThreadPoolExecutor(6) as pool:
    list(pool.map(picture, items))
print("Queue frames", len(items))
