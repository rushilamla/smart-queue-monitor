"""Aggregate creation timestamps only. Use --chicago for the second city."""

from pathlib import Path
from datetime import datetime, timedelta
import requests, csv, json, hashlib
import sys

chicago = "--chicago" in sys.argv
out = Path(".local/chicago.json" if chicago else ".local/nyc.json")
start = datetime(2024, 1, 1)
end = start + timedelta(days=28)
query = {
    "$select": "created_date",
    "$where": "created_date >= '2024-01-01T00:00:00' AND created_date < '2024-01-29T00:00:00'",
    "$limit": 400000,
}
r = requests.get(
    (
        "https://data.cityofchicago.org/resource/v6vf-nfxy.csv"
        if chicago
        else "https://data.cityofnewyork.us/resource/erm2-nwe9.csv"
    ),
    params=query,
    timeout=120,
)
r.raise_for_status()
bins = [0] * 8064
for row in csv.DictReader(r.text.splitlines()):
    date = datetime.fromisoformat(row["created_date"])
    assert start <= date < end
    bins[int((date - start).total_seconds() // 300)] += 1
assert 0 < sum(bins) < query["$limit"]
out.write_text(json.dumps(bins))
print(sum(bins), max(bins), hashlib.sha256(out.read_bytes()).hexdigest())
