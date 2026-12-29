"""Exercise real HTTP routes with isolated storage and a free loopback port."""
import os
import socket
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from urllib.request import urlopen

with tempfile.TemporaryDirectory() as temp:
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    url = f"http://127.0.0.1:{port}"
    env = dict(os.environ, QUEUEIQ_TLS_DIR=temp, QUEUEIQ_PAIR_IP="127.0.0.1", QUEUEIQ_DB=str(Path(temp) / "test.db"), QUEUEIQ_TEST_URL=url)
    app = subprocess.Popen([sys.executable, "-m", "uvicorn", "server:app",
                            "--port", str(port), "--log-level", "warning"], env=env)
    try:
        for _ in range(50):
            try:
                with urlopen(url + "/api/sessions", timeout=1) as response:
                    assert response.read() == b"[]"
                break
            except OSError:
                time.sleep(0.2)
        else:
            raise RuntimeError("Test worker did not start")
        subprocess.run(["node", "tests/phone.mjs" if "--phone" in sys.argv else "tests/history.mjs"], env=env, check=True)
    finally:
        app.terminate()
        app.wait()
