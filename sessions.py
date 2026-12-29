"""Explicit local snapshots. No files, boxes, biometric data or track IDs."""
import json
import os
import sqlite3
from contextlib import closing
from pathlib import Path
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, Field, model_validator

DB = Path(os.getenv("QUEUEIQ_DB", Path(__file__).parent / ".local" / "history.sqlite3"))
router = APIRouter(prefix="/api/sessions")
Count = Annotated[int, Field(ge=0, le=2000)]
Duration = Annotated[float, Field(ge=0, le=604800, allow_inf_nan=False)]


class Observation(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    t: Duration
    detected: Count
    waiting: Count
    serving: Count
    waits: list[Duration] = Field(max_length=2000)
    services: list[Duration] = Field(max_length=2000)


class Snapshot(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    source: Literal["Replay", "Webcam", "Upload", "Phone"]
    rows: list[Observation] = Field(min_length=1, max_length=1500)

    @model_validator(mode="after")
    def coherent(self):
        previous = -1
        for r in self.rows:
            if r.t <= previous or r.waiting + r.serving > r.detected:
                raise ValueError("Invalid timestamps or zone counts")
            if any(d > r.t - self.rows[0].t + 0.001 for d in r.waits + r.services):
                raise ValueError("Duration exceeds observation window")
            previous = r.t
        return self


def connect():
    DB.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(DB)
    db.row_factory = sqlite3.Row
    db.execute("""CREATE TABLE IF NOT EXISTS snapshots(
      id INTEGER PRIMARY KEY AUTOINCREMENT, saved TEXT DEFAULT CURRENT_TIMESTAMP,
      source TEXT NOT NULL, samples INTEGER, peak INTEGER, elapsed REAL,
      payload TEXT NOT NULL UNIQUE)""")
    return db


@router.post("")
async def save(request: Request):
    if request.headers.get("content-type", "").split(";")[0] != "application/json":
        raise HTTPException(415, "Expected JSON")
    data = bytearray()
    async for chunk in request.stream():
        if len(data) + len(chunk) > 1_000_000:
            raise HTTPException(413, "Snapshot too large")
        data.extend(chunk)
    try:
        item = Snapshot.model_validate_json(data)
    except ValueError:
        raise HTTPException(422, "Invalid timeline")
    from starlette.concurrency import run_in_threadpool
    return await run_in_threadpool(store, item)


def store(item):
    payload = item.model_dump_json()
    with closing(connect()) as db, db:
        cursor = db.execute("""INSERT OR IGNORE INTO snapshots
            (source,samples,peak,elapsed,payload) VALUES(?,?,?,?,?)""",
            (item.source, len(item.rows), max(r.waiting for r in item.rows),
             item.rows[-1].t - item.rows[0].t, payload))
        key = db.execute("SELECT id FROM snapshots WHERE payload=?", (payload,)).fetchone()[0]
        return {"id": key, "created": bool(cursor.rowcount)}


@router.get("")
def history():
    with closing(connect()) as db:
        return [dict(r) for r in db.execute(
            "SELECT id,saved,source,samples,peak,elapsed FROM snapshots ORDER BY id DESC")]


@router.get("/{key}")
def detail(key: int):
    with closing(connect()) as db:
        row = db.execute("SELECT payload FROM snapshots WHERE id=?", (key,)).fetchone()
        if not row:
            raise HTTPException(404, "Snapshot unavailable")
        return json.loads(row[0])


@router.delete("/{key}")
def remove(key: int):
    with closing(connect()) as db, db:
        if not db.execute("DELETE FROM snapshots WHERE id=?", (key,)).rowcount:
            raise HTTPException(404, "Snapshot unavailable")
    return Response(status_code=204)
