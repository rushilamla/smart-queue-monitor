"""Single-user local server. Do not expose this development worker to a network."""
import os
os.environ.setdefault("OPENCV_IO_MAX_IMAGE_PIXELS", "2000000")
from fastapi import FastAPI, Request, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from starlette.concurrency import run_in_threadpool
from starlette.middleware.trustedhost import TrustedHostMiddleware
from sessions import router
from pairing import router as pairing_router
from engine import LIMIT, ROOT, detect, decode

app = FastAPI(title="QueueIQ local inference")
app.include_router(router)
app.include_router(pairing_router)
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1"])


@app.get("/sample.mp4")
def sample():
    return FileResponse(ROOT / "sample.mp4")


@app.post("/api/detect")
async def infer(request: Request):
    if request.headers.get("content-type") != "image/jpeg":
        raise HTTPException(415, "Expected image/jpeg")
    data = bytearray()
    async for part in request.stream():
        data.extend(part)
        if len(data) > LIMIT:
            raise HTTPException(413, "Frame too large")
    try:
        frame = decode(bytes(data))
    except ValueError as exc:
        raise HTTPException(400, str(exc)) from exc
    return {"boxes": await run_in_threadpool(detect, frame)}


if (ROOT / "dist").is_dir():
    app.mount("/", StaticFiles(directory=ROOT / "dist", html=True))
