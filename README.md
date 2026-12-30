# QueueIQ

**[Launch the live app](https://queueiq-rushil.vercel.app/) · [Watch the 60-second narrated tour](https://queueiq-rushil.vercel.app/#tour) · [Explore benchmarks](https://queueiq-rushil.vercel.app/#benchmarks)**

QueueIQ helps service teams decide when to open another counter. It tracks queues from video, forecasts arrivals and compares staffing plans under the same simulated demand. The interactive demo works without a camera or account.

[![QueueIQ tracking demo showing a simulated service desk, tracked visitors and queue metrics](docs/screens/monitor.jpg)](https://queueiq-rushil.vercel.app/#animated)

## Try it in three minutes

1. **[Observe a queue](https://queueiq-rushil.vercel.app/)** — Open **Count changes** to pause at a change in queue length. Select a track or use the video playback bar to inspect that moment. Switch to the [animated scene](https://queueiq-rushil.vercel.app/#animated) to trigger a rush.
2. **[Forecast the next hour](https://queueiq-rushil.vercel.app/#forecasts)** — Select 60 minutes and change the counter count. Check whether capacity covers the upper prediction range.
3. **[Beat the AI](https://queueiq-rushil.vercel.app/#challenge)** — Choose a shift, staffing level and line policy. Your plan and the optimiser face the same 20 unseen simulated hours.

Use **Ctrl + K** or **Cmd + K** to find a page or jump to a section. On mobile, tap the search icon.

## Features

| Area | Capabilities |
| --- | --- |
| [Live AI](https://queueiq-rushil.vercel.app/#live) | Webcam and video uploads, [four-feed wall](https://queueiq-rushil.vercel.app/#wall), two Wikimedia pedestrian clips, browser-based YOLOX-Nano with optional WebGPU and WASM fallback, worker latency and frame-rate metrics, optional preview blur |
| Tracking and measurement | Motion prediction, two-stage Hungarian assignment, short occlusion recovery, opt-in clothing colour matching, editable polygon zones, queue suggestions, four-point floor mapping and directional crossing counts |
| Flow and congestion | Heatmaps, movement trails, per-track inspection, configurable alert thresholds and delays, acknowledgement, incident logs, CSV exports and possible walkaway detection |
| [Forecasts](https://queueiq-rushil.vercel.app/#forecasts) | Local CSV training, 5/15/30/60-minute demand, individual waits, random forests, gradient boosting, time-based baselines, prediction ranges and backtests. Offline comparisons include XGBoost and LightGBM. |
| [Simulation lab](https://queueiq-rushil.vercel.app/#lab) | Animated digital twin, historical calibration, shared or separate lines, demand surges, counter breaks, patience, walkouts, hourly budgets and staffing search over 30 paired trials |
| [Operations centre](https://queueiq-rushil.vercel.app/#operations) | Multi-site camera registry, owner/operator/viewer roles, realtime count wall, stale-feed detection, threshold breaches, location filters and weekly CSV or printable PDF reports |
| [Virtual queues](https://queueiq-rushil.vercel.app/#queues) | Practice desk, QR joining, digital tickets, estimated waits, staff calls, cancellation, opt-in Web Push and tab alerts, shortest-wait recommendations and camera-linked reconciliation using rotating check-in codes |
| Assistant and reports | On-device, read-only question matching with supporting metrics, guest saves, Supabase authentication, private cloud reports and linked comparisons across snapshots |
| [Private deployment](docs/OPERATIONS.md) | Local YOLOv8n inference, two simultaneous inputs, [phone pairing over WebRTC](docs/PHONE.md), SQLite history and a Docker RTSP worker with revocable device keys, health checks and reconnect backoff |

## Screenshots

| [Demand forecasting](https://queueiq-rushil.vercel.app/#forecasts) | [Multi-site operations](https://queueiq-rushil.vercel.app/#operations) |
| --- | --- |
| ![Forecast horizons, capacity estimates and held-out model errors](docs/screens/forecast.jpg) | ![Simulated camera readings by site with capacity and reporting status](docs/screens/operations.jpg) |

## Evaluation

[Study design and reproduction](docs/STUDIES.md) · [Interactive results](https://queueiq-rushil.vercel.app/#benchmarks)

| Question | Result | Test conditions |
| --- | --- | --- |
| How accurate were queue counts? | **1.57 people MAE** across seven queue scenes. The most difficult scene contributed 62% of total absolute error. | [Collective Activity](https://cvgl.stanford.edu/projects/collective/collectiveActivity.html), 107 calibration and 405 test frames |
| Did public demand forecasts beat the previous-hour rate? | Hourly MAE fell **24% in New York** and **40% in Chicago**. | 395,865 public 311 requests, 72 held-out hours per city, January 2024 |
| Did better forecasts improve simulated staffing? | New York used 5 more counter-hours and cut mean wait by 13.97 s. Chicago used 4 fewer counter-hours and increased mean wait by 0.21 s. | Hypothetical desks with 12 s service. Actual service times are unknown. |
| Did colour matching help? | Both matchers recorded 9 ID switches with 913 matched observations. | Same supplied detections across 250 TUD frames |
| Did the tracker keep IDs more consistently? | ID switches fell from **44 to 20**. Matched detections rose from 2,510 to 3,021. | 24 synthetic sequences with 3,055 supplied detections |
| How accurate was the original clinic check? | Mean absolute error was **1.08 people** for saved YOLOv8n detections and **1.15** for browser YOLOX-Nano. | 13 provisionally reviewed frames from one clinic clip |
| Did forecasting improve on a recent-rate baseline? | One-hour mean absolute error was **9.57 vs 21.13 arrivals**. | 72 held-out intervals from generated demand |

The [benchmarks page](https://queueiq-rushil.vercel.app/#benchmarks) also compares DeepSORT with neutral appearance descriptors, reports tracking against independent TUD pedestrian annotations and accepts timestamped CSV files for field validation.

These results describe the test inputs. Queue-specific identity accuracy, staffing savings and reductions in customer wait times still require an independent field study. See the [evaluation protocol](docs/EVALUATION.md) and [case study](docs/CASE_STUDY.md).

## Architecture and privacy

- **Browser** — React, TypeScript and Vite. Web Workers run inference and model training. Uploaded video and forecast CSVs stay in the browser. The clinic replay uses saved detections.
- **Cloud** — Vercel serves the frontend. Supabase provides authentication, PostgreSQL, Realtime and private report storage. Sharing a webcam count sends only the selected counts.
- **Private network** — FastAPI and OpenCV support local monitoring. The optional Docker worker reads RTSP on site and sends aggregate counts over HTTPS.

Preview blur affects display only. Use authorised footage and review [security and retention](SECURITY.md) before connecting a camera.

## Run locally

For the private monitor, use Node.js 22 and Python 3.12. From the repository root on Windows, run the following in PowerShell.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-v2.txt
npm.cmd ci
npm.cmd run build
.\.venv\Scripts\python.exe -m uvicorn server:app --host 127.0.0.1 --port 8719
```

Open [localhost:8719](http://127.0.0.1:8719). On macOS or Linux, use `.venv/bin/python` and `npm`. The local API serves the sample video separately from the frontend. Keep it bound to loopback.

For the public edition, configure `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in an untracked `.env.showcase.local` for your own Supabase project. Apply the [database migrations](supabase/migrations) in order. Never expose a service key in Vite variables. Run `npm run showcase` and deploy only `.local/queueiq-rushil`. See the [deployment and rollback guide](docs/OPERATIONS.md).

## Tests and benchmarks

| Command | Purpose |
| --- | --- |
| `npm run test:browsers` | Chrome, Firefox, WebKit, axe accessibility checks and model recovery |
| `npm run benchmark:public` | Regenerate the public studies after preparing [local inputs](docs/STUDIES.md) |
| `npm run check` | TypeScript tests for tracking, forecasts, simulation and database permissions |
| `python -m unittest discover -s tests` | Python checks in the project environment |
| `npm run benchmark` | Reproduce the clinic count evaluation |
| `npm run benchmark:vision` and `npm run benchmark:forecast` | Run the [optional comparison suites](docs/EVALUATION.md) |
| `npm run smoke` | Exercise the running local monitor in Chrome |
| `node tests/showcase.mjs` | Verify the public build after `npm run showcase`. Requires Chrome and Python with OpenCV. |

[Architecture](docs/ARCHITECTURE.md) · [API](docs/API.md) · [Demo guide](docs/DEMO.md) · [Roadmap](docs/PLAN.md) · [Model credits](web-model/credits.txt) · [Original Streamlit app](https://smart-queue-monitor.streamlit.app/) · [V1 setup](docs/V1.md)
