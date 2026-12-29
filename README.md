# QueueIQ

[**Interactive product tour**](https://queueiq-rushil.vercel.app/#tour) · [Live AI](https://queueiq-rushil.vercel.app/#live) · [Operations](https://queueiq-rushil.vercel.app/#operations) · [Forecasts](https://queueiq-rushil.vercel.app/#forecasts) · [Beat the AI](https://queueiq-rushil.vercel.app/#challenge)

Explore computer vision, digital tickets and staffing decisions from a browser. Start the interactive tour without an account or camera. Try local video inference or connect a private RTSP worker for site-level count monitoring.

![QueueIQ operations demo](docs/screens/operations.jpg)

[Case study](docs/CASE_STUDY.md) · [Architecture and deployment](docs/OPERATIONS.md) · [Benchmark protocol](docs/EVALUATION.md) · [Original Streamlit V1](https://smart-queue-monitor.streamlit.app/) · [V1 setup](docs/V1.md)

**Branch** queueiq-v2 · **Stage** deployed portfolio demonstration with simulated and recorded examples.

## Start on Windows

Use Python 3.12, Node 22 and an existing Chrome installation for optional browser tests. Run these commands from the repository root on a fresh checkout.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-v2.txt
npm.cmd ci
npm.cmd run build
.\.venv\Scripts\python.exe -m uvicorn server:app --host 127.0.0.1 --port 8719
```

Open [the monitor](http://127.0.0.1:8719). On this computer the build and environment already exist. Double-click Start-QueueIQ.cmd for subsequent launches. On macOS or Linux use .venv/bin/python and npm. For development keep the API running and start npm run dev in another terminal.

The V2 server deliberately serves the sample separately from dist. Copying dist alone will not provide either video or inference. The committed detection replay is sufficient without rerunning inference. Regenerate with the environment's python engine.py, then rebuild. Changing media invalidates reference labels.

## Checks

```powershell
npm.cmd run check
npm.cmd run benchmark
.\.venv\Scripts\python.exe -m unittest discover -s tests
npm.cmd run smoke
```

Smoke tests expect the running production server and Chrome. They use fake camera hardware, write screenshots in .local and process the sample as an upload. CI runs the build, unit checks and offline benchmark. Browser tests are local.

## Scope

The monitor uses motion-aware assignment and editable polygon zones. Live data stays in memory until you select Save session in Analytics. Saved metrics persist in the local SQLite database. Select Review to reopen a snapshot, download its duration CSV or delete it. Wait and service times require observable transitions. The simulator is an independent, seeded FIFO experiment. The wait estimator compares regression with a historical mean when enough completed visits exist. Simulation Lab shows 5, 15, 30 and 60 minute demand scenarios. The public Forecasts page trains on generated counts or a local CSV. Operations provides workspace-level camera management. Verify media and model rights before any public release.

[Demo walkthrough](docs/DEMO.md) · [Implementation plan](docs/PLAN.md) · [Architecture](docs/ARCHITECTURE.md) · [API](docs/API.md) · [Evaluation](docs/EVALUATION.md) · [Privacy](SECURITY.md) · [Contributor guidance](AGENTS.md)
**Additional controls** — Try queue suggestions in the zone editor, add a second local feed and compare shared versus separate lines with an hourly staffing budget. See [the walkthrough](docs/DEMO.md) for scope and assumptions.

**Phone and facility tools** — See [phone pairing](docs/PHONE.md) for private Wi-Fi and HTTPS requirements. Both feeds support concave polygon zones. Simulation lab includes an animated schematic, customer patience and optional service-time import. The legacy rectangular zones remain available.

## Recruiter demo

[Launch QueueIQ](https://queueiq-rushil.vercel.app) · The public demo supports anonymous exploration, an optional signed-in workspace and private on-device inference. The tour video uses synthetic scenes only.

Run npm.cmd run showcase then node tests/showcase.mjs. Only publish the verified .local/queueiq-rushil output directory to the dedicated queueiq-rushil Vercel project. Do not deploy the repository root. Verify the live site with node tests/showcase.mjs https://queueiq-rushil.vercel.app after a release. The static deployment is independent of GitHub pushes.

## Live browser inference

[Try Live AI](https://queueiq-rushil.vercel.app/#live) with a webcam or browser-decodable video. The first analysis loads about 15 MB of runtime and model files. No Python server or camera permissions are needed for files. Frames remain in the browser. Pause holds the stream open. Stop or leaving Live AI releases it. Reconfigure polygons for each view. The session keeps up to 1,500 samples and clears on seek.

The public build includes the web-model directory and ONNX Runtime Web WASM assets. Keep web-model limited to the approved public model, licence notices, icon, generated walkthrough and deployment settings. The Chrome test uses Python with OpenCV to create a temporary fake camera fixture under .local from the existing sample. Set PYTHON to your venv interpreter if needed.

**My reports** supports guest saves and Supabase email/password accounts. Signed-in users can save a summary and CSV to private storage or copy a browser report to the cloud. Device reports remain available to anyone using the same browser profile. Cloud reports contain no video. Use .env.showcase.local with VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY for cloud builds. Never include service credentials in Vite variables. Run node tests/library.mjs to check guest reports. The two-account integration test uses scoped temporary accounts and must only run against the intended QueueIQ project.
