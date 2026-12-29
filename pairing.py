"""Short-lived, isolated HTTPS signalling listener. Media travels peer to peer."""
import asyncio
import io
import ipaddress
import os
import secrets
import socket
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

import qrcode
import uvicorn
from fastapi import APIRouter, FastAPI, HTTPException, Request
from fastapi.responses import FileResponse
from qrcode.image.svg import SvgPathImage

router = APIRouter(prefix="/api/pair")
root = Path(__file__).resolve().parent
active = None
lock = asyncio.Lock()


def address():
    hosts = socket.gethostbyname_ex(socket.gethostname())[2]
    hosts = [h for h in hosts if any(ipaddress.ip_address(h) in ipaddress.ip_network(n)
             for n in ("192.168.0.0/16", "10.0.0.0/8", "172.16.0.0/12"))]
    return os.getenv("QUEUEIQ_PAIR_IP") or next(iter(hosts), None)


def tls(host):
    if os.getenv("QUEUEIQ_CERT") and os.getenv("QUEUEIQ_KEY"):
        return os.environ["QUEUEIQ_CERT"], os.environ["QUEUEIQ_KEY"]
    from cryptography import x509
    from cryptography.hazmat.primitives import hashes, serialization
    from cryptography.hazmat.primitives.asymmetric import ec
    from cryptography.x509.oid import NameOID
    folder = Path(os.getenv("QUEUEIQ_TLS_DIR", root / ".local"))
    folder.mkdir(exist_ok=True)
    cert, key = folder / "phone.pem", folder / "phone-key.pem"
    now = datetime.now(timezone.utc)
    if cert.exists() and key.exists():
        existing = x509.load_pem_x509_certificate(cert.read_bytes())
        names = existing.extensions.get_extension_for_class(x509.SubjectAlternativeName).value
        if ipaddress.ip_address(host) in names.get_values_for_type(x509.IPAddress) and existing.not_valid_after_utc > now:
            return str(cert), str(key)
    private = ec.generate_private_key(ec.SECP256R1())
    name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "QueueIQ phone")])
    leaf = (x509.CertificateBuilder().subject_name(name).issuer_name(name)
            .public_key(private.public_key()).serial_number(x509.random_serial_number())
            .not_valid_before(now - timedelta(minutes=5)).not_valid_after(now + timedelta(days=30))
            .add_extension(x509.SubjectAlternativeName([x509.IPAddress(ipaddress.ip_address(host))]), False)
            .sign(private, hashes.SHA256()))
    key.write_bytes(private.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8,
                                          serialization.NoEncryption()))
    cert.write_bytes(leaf.public_bytes(serialization.Encoding.PEM))
    return str(cert), str(key)


class Pair:
    def __init__(self):
        self.phone = secrets.token_urlsafe(32)
        self.owner = secrets.token_urlsafe(32)
        self.expires = time.monotonic() + 120
        self.answer = None
        self.offer = None
        self.host = None
        self.listener = None

    def authorize(self, request, phone=False):
        token = self.phone if phone else self.owner
        if self.expires <= time.monotonic() or not secrets.compare_digest(
                request.headers.get("authorization", "").encode(), ("Bearer " + token).encode()):
            raise HTTPException(403, "Invalid or expired pairing")

    def stop(self):
        self.expires = 0
        if self.listener:
            self.listener.should_exit = True

    async def expire(self):
        await asyncio.sleep(max(0, self.expires - time.monotonic()))
        self.stop()


def phone_app(pair):
    app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)

    @app.get("/")
    async def camera():
        return FileResponse(root / "phone.html", headers={"Cache-Control":"no-store",
                            "Referrer-Policy":"no-referrer", "X-Frame-Options":"DENY"})

    @app.get("/offer")
    async def offer(request: Request):
        pair.authorize(request, True)
        if pair.answer:
            raise HTTPException(409, "Already paired")
        return {"sdp": pair.offer}

    @app.post("/answer")
    async def answer(request: Request):
        pair.authorize(request, True)
        data = await read_sdp(request)
        pair.authorize(request, True)
        if pair.answer:
            raise HTTPException(409, "Already paired")
        pair.answer = data
        return {"ok": True}

    return app


async def read_sdp(request):
    data = bytearray()
    async for chunk in request.stream():
        if len(chunk) + len(data) > 65536:
            raise HTTPException(413)
        data.extend(chunk)
    if not data.startswith(b"v=0") or b"m=video" not in data:
        raise HTTPException(400)
    return data.decode("utf8", "replace")


@router.post("")
async def begin(request: Request):
    global active
    if request.headers.get("x-queueiq") != "pair":
        raise HTTPException(403)
    offer = await read_sdp(request)
    async with lock:
        if active and active.expires > time.monotonic():
            raise HTTPException(409, "Pairing already active. Cancel or wait two minutes.")
        host = address()
        if not host or not ipaddress.ip_address(host).is_private or host == "0.0.0.0":
            raise HTTPException(409, "No private network interface. Check Wi-Fi or set QUEUEIQ_PAIR_IP.")
        pair = Pair()
        pair.offer = offer
        cert, key = tls(host)
        sock = socket.socket()
        sock.setblocking(False)
        try:
            sock.bind((host, 0))
            port = sock.getsockname()[1]
            config = uvicorn.Config(phone_app(pair), ssl_certfile=cert, ssl_keyfile=key,
                log_level="warning", access_log=False, lifespan="off", limit_concurrency=12, timeout_keep_alive=2)
            config.load()
            class Listener(uvicorn.Server):
                def install_signal_handlers(self):
                    pass
                def capture_signals(self):
                    from contextlib import nullcontext
                    return nullcontext()
            pair.listener = Listener(config)
            asyncio.create_task(pair.listener.serve(sockets=[sock]))
            asyncio.create_task(pair.expire())
            active = pair
        except Exception:
            sock.close()
            raise
        url = f"https://{host}:{port}/#{pair.phone}"
        buf = io.BytesIO()
        qrcode.make(url, image_factory=SvgPathImage).save(buf)
        import base64
        return {"owner":pair.owner,"url":url,"qr":"data:image/svg+xml;base64,"+
                base64.b64encode(buf.getvalue()).decode()}


@router.get("")
async def poll(request: Request):
    if not active:
        raise HTTPException(404)
    active.authorize(request)
    return {"sdp": active.answer}


@router.delete("")
async def close(request: Request):
    if active:
        active.authorize(request)
        active.stop()
    return {"closed": True}
