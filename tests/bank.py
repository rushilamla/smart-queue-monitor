"""Local-only benchmark. Reads the January 1999 Anonymous Bank archive.
Source: Ilan Guedj and Avi Mandelbaum via University of Bern.
See docs/EVALUATION.md on attribution and notification prior to publication.
"""
from pathlib import Path
from zipfile import ZipFile
import csv
import io
import json
import subprocess
import heapq
import sys


def timestamp(s):
    h, m, sec = map(int, s.split(":"))
    return 3600*h+60*m+sec


with ZipFile(Path(".local/jan.zip")) as archive:
    rows = csv.reader(io.TextIOWrapper(archive.open("January.txt"), encoding="latin1"), delimiter="\t")
    header = next(rows)
    queue = []
    for fields in rows:
        # The January file prefixes observations with an unlabelled row number.
        assert len(fields) == len(header)+1
        r = dict(zip(header, fields[1:]))
        if r["outcome"] not in ("AGENT","HANG") or r["q_start"]=="0:00:00":
            continue
        start = timestamp(r["q_start"])
        end = timestamp(r["q_exit"])
        if end<=start or end-start!=int(r["q_time"]):
            continue
        midnight = int(r["date"][-2:])*86400
        queue.append((midnight+start,midnight+end,r["outcome"]=="AGENT"))

import itertools
active = []
data = []
for t, batch in itertools.groupby(sorted(queue),key=lambda q:q[0]):
    while active and active[0]<=t:
        heapq.heappop(active)
    ahead = len(active)
    for _,end,served in batch:
        if served:
            data.append(dict(start=t,end=end,ahead=ahead,seconds=end-t))
        heapq.heappush(active,end)
if "--forecast" in sys.argv:
    counts = [0] * (28 * 288)
    for t, _, _ in queue:
        index = (t - 86400) // 300
        if 0 <= index < len(counts):
            counts[index] += 1
    waits = [[r["start"], r["ahead"], r["seconds"]] for r in data[-15000:]]
    subprocess.run(["node", "--import", "tsx", "tests/privateForecast.ts"],
                   input=json.dumps(dict(counts=counts, waits=waits)), text=True, check=True)
else:
    subprocess.run(["node","--import","tsx","tests/holdout.ts"],input=json.dumps(data),text=True,check=True)
