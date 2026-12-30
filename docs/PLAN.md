# QueueIQ implementation plan

Product goal — a recruiter can verify genuine AI results, try their own input and test a staffing decision within five minutes, without CCTV or registration. An operator can later deploy a camera privately. Work through gates in order of dependency. A public pilot requires explicit permission and validated data.

| Milestone | Scope | Exit evidence |
| --- | --- | --- |
| M0 · Foundation | Preserve V1, document contracts, CI, local runbook, privacy and release gates | Clean checkout builds, checks and starts |
| M1 · First vertical slice | Reception replay from actual YOLO detections, playback speeds, timeline, boxes, tracks, heatmap, queue/service areas, local webcam and video, analytics export, seeded staffing simulation | No account or camera needed, rewind reproduces observations, simulator compares same arrivals, mobile and desktop smoke tests |
| M2 · Measurement | Annotate staged queues, calibrate floor via homography, editable polygons, entry/exit lines, direction, dwell and capacity rules, occlusion handling, optional face blur. Compare detector sizes and ByteTrack, BoT-SORT, DeepSORT. Explore DBSCAN, trajectory graphs, pose and ordering for automatic queues, switches, passersby and abandonment | Held-out clips, errors by scene, compare against manual zones, no lost-track abandonment |
| M3 · Operations | FastAPI event ingestion, PostgreSQL/Supabase tenant isolation, Auth and roles, locations, camera CRUD, WebSocket updates, Redis workers when profiled. Multi-feed wall, fullscreen, health/reconnect, RTSP edge adapter, QR mobile WebRTC with expiring pairing, TURN, consent. Evaluate ONNX WebGPU/WASM worker with CPU fallback | Two simultaneous feeds, offline recovery, isolation and permission tests, bounded latency and retention |
| M4 · Intelligence | Persist anonymous journeys. Compare rate baseline with XGBoost/LightGBM/random forest and time series for individual wait and 5/15/30/60 minute demand. Calibrate intervals. Congestion alerts, bottlenecks, flow maps, occupancy, footfall, p95, utilisation, throughput, abandonment, site comparisons, weekly CSV/PDF reports | Time-blocked holdout beats baseline, alert precision and latency measured, unknowns explicit |
| M5 · Digital twin | Calibrate simulator to historical arrivals, service and patience. Shared vs separate lines, closures, rush shocks, budgets, staffing search, repeated Monte Carlo runs and play-against-optimiser challenge | Reproduce seeded runs, validate against held-out shifts and report uncertainty and cost tradeoffs |
| M6 · Customer and manager | QR virtual tickets, public waits, shortest-line routing, cancellation, notifications and staff calls. Reconcile physical and digital arrivals. Read-only assistant with authorised aggregate queries, charts and linked report evidence | Concurrent ticket tests with idempotency, no double count, assistant refuses unsupported answers |
| M7 · Portfolio and pilot | Launch page, instant sample gallery (market, airport, clinic first, then canteen, bank, station), methodology page, documented dataset rights, benchmarks, demo video, screenshots, Docker edge worker, Vercel static frontend and hosted API, usage caps, monitoring, rollback and consented college pilot | Verify demo from clean phone, cold load and costs measured, signed-off data retention, reproducible case study and resume claims |

## Execution order

Start M0 and M1 locally. M2 needs staged or rights-cleared recordings. Build the offline part of M5 alongside M1. M4 and calibrated M5 depend on validated events. M6 depends on M3 access controls. Public M7 waits for rights and deployment approval. Use docs/EVALUATION.md for go/no-go decisions.
## Local progress

M0 and the M1 local preview are implemented. The Chrome smoke test covers replay, seeking, CSV, four mobile views, simulation, upload and simulated camera cleanup. M2 has a provisional count baseline. M5 has an uncalibrated single-line simulator with 30 paired seeds, a surge and a five-minute p95 target. All remaining milestones are open. Next, verify the labels with an independent reviewer and obtain consented staged recordings. No V2 distribution or pilot has occurred.
M2 tracking iteration — horizontal motion and weak-score recovery implemented. See EVALUATION.md for results and limitations.

M3/M4 local slice — opt-in SQLite snapshots, review/export/delete UI and chronological wait regression with a historical mean baseline. The clinic clip cannot validate the estimator. M5 now includes four queue projection horizons with percentile ranges. Remote storage, access controls, independent predictive validation and observed demand forecasting remain open.

M2/M3/M5 update — experimental line suggestions, two-axis motion matching, two concurrent inputs and budget-constrained shared vs separate queue simulations implemented. Open items include labelled real-queue validation, polygon editing, RTSP, QR pairing and facility calibration.

M2/M3/M5 update — concave polygon zones for each feed, temporary QR/WebRTC pairing and an animated service twin with abandonment are implemented locally. Browser verification used two simulated clients. Physical phone trust and LAN reachability remain unverified. Calibration imports one measured service mean, while demand remains synthetic. A real facility pilot and independent performance validation remain open.
M7 public demo released at https://queueiq-rushil.vercel.app from 07adcc4. Anonymous desktop and mobile-size browser checks passed. The public tracking scene is synthetic. Real camera inference remains local.
M3/M7 browser release ee70ab3 — live ONNX inference on the Vercel demo. Worker-based WASM, video, webcam and zones verified in Chrome. WebGPU and independent accuracy testing remain open.
Tracking and ML update — two-stage global assignment, chronological regression checks, independent simulation and private log evaluation. The default demo streams the existing GitHub reception clip with saved detections. Animated scene remains optional. Confirm the watermarked media rights before further distribution.
M4 release — in-page congestion alerts and acknowledgement, incident export, per-track movement maps and window analytics are available. Persistent cross-session alerts and calibrated floor maps remain open.

Report library — device saves are enabled by default in showcase mode. Explicit snapshots include metrics and CSV only. The Supabase migration and authentication UI are staged for an approved project. Do not apply to an unrelated database. Before enabling cloud mode verify existing storage policies, apply the migration, allow the app callback URL, set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in the build environment and test using two real accounts. The PGlite permissions test uses substitute auth and storage tables, not a managed Supabase service.

Cloud release — the dedicated QueueIQ Supabase project in Mumbai is active. Applied 20261229195347_queueiq_reports.sql, enabled the production callback URL and verified two-account isolation on the production site. Temporary accounts were cleaned up. Outbound confirmation and reset email delivery still require mailbox validation.
M6 — guest digital tickets with QR links, staff calls and no-login practice desk. Digital and physical queues are separate. Cross-channel reconciliation and background notifications remain open.

### M5 / M6 · Public assistant and optimisation game
Released browser-only intent matching with per-answer aggregate evidence for monitor windows, staffing trials and saved reports. The assistant cannot perform actions or query across accounts. The challenge compares budget-constrained FIFO and shortest-line staffing on identical simulated demand. Scenarios are illustrative and tuned for gameplay. Scores do not estimate performance on real shifts.

M2 public release · Oriented queue suggestions, full-preview blur, motion recovery through short occlusions, possible walkaways, live inference telemetry and reproducible browser and tracker benchmarks. See docs/EVALUATION.md. Remaining work includes independent labelled multi-scene validation, floor calibration, DeepSORT comparison and verified abandonment outcomes.

M4 prediction release · Browser forecasts at 5/15/30/60 minutes and individual served waits. Added random forests, gradient boosting, time-based baselines, four chronological blocks, empirical prediction intervals, local imports, exports and a capacity check. XGBoost/LightGBM comparisons run offline. Validation on consented physical queues remains open.

## Operations and portfolio release

M2 · Four-corner queue rectification and directional counting in Movement flow. Normalised floor coordinates assume a physical rectangle drawn in order. A 2.5% dead band reduces jitter. Disconnected paths are not joined.

M3/M4 · Applied 20261230010000_operations.sql to the QueueIQ project. Vercel serves the UI and Supabase hosts the operations RPC and realtime change stream. Added owner, operator and viewer roles, location grouping, camera registration, manual and webcam readings, revocable edge keys, weekly summaries and stale-feed detection. Edge uses Docker and on-device YOLOX. The wall shows aggregate counts only. A 15-second poll backs up Realtime. First hosted test timed out at 12 seconds, subsequent checks passed. Verify delivery latency under sustained load before a pilot.

M5/M6 · Hourly-history calibration, last-counter break, shortest estimated desk recommendation, opt-in open-tab notifications, manual verified overlap and linked report comparison. Staff reconciliation is an estimate. No automatic identity matching across channels.

M7 · Published the interactive tour with a silent generated walkthrough and service-time presets. Added screenshots, case study, private edge instructions, rollback guidance and a health workflow. The GitHub schedule requires the workflow on the default branch. Test results are in EVALUATION.md.

Remaining research and pilot work includes independently labelled real queues, camera installation, consent and retention approval, physical phone and network validation, measurement of costs under load and a signed-off field case study. Managed TURN remains outside the deployment. Redis remains conditional on load profiling. Additional venue recordings require rights-cleared media.

## Camera wall and arrival release

Four local inference tiles, optional WebGPU, independently labelled pedestrian reassociation tests, a box-only DeepSORT baseline, two attributed Wikimedia videos, a field-observation CSV evaluator, time-limited QR arrival reconciliation and closed-tab Web Push are live. The wall ran three video files and one simulated camera concurrently. Verified both external clips and WebGPU mode in Chrome. On the production site, two temporary accounts exercised permissions, QR check-in, ticket service and cancellation. A fresh browser profile received an actual provider push after the ticket page closed. Test accounts were removed. There is no consented physical-site partner or independent queue observation log. Field validation remains open.

## Public interface redesign

The public dashboard now groups monitoring, planning and exploration in a collapsible sidebar. On phones, a scrollable tab bar and full section menu share the same routes. The replay pairs selectable tracks with a timeline. The camera picker uses original illustrations, and camera summaries show a rolling day of hourly averages. The local operator console retains its separate layout.

The public console now uses a graphite palette, Inter typography and blue controls. Reports sit in the desktop sidebar and phone header. A browser contrast review caught light cards in forecasts and the tour, which now use the dark surface palette.

## Replay workspace

The public app now has a collapsible desktop sidebar, mobile tabs and workspace search. Clinic footage and simulated scenes share a synchronized inspector and a single playback bar. The clinic count log pauses playback at a selected change. The video picker accepts local file drops. Browser tests cover event seeking, keyboard search, track selection and inspector visibility.

The replay workspace uses white panels, blue navigation and controls, and dark overlays for readability on camera footage. Queue and service zones retain their amber and teal indicators.

The public workspace now includes a camera attention filter, practice ticket order, relative forecast volumes, a scenario reset, a staffing layout preview and section links in project notes. The video and simulated scene use their native playback bars without a second timeline.

## Evidence and release engineering

[Public studies](STUDIES.md) compare two cities, seven annotated queue clips, two pedestrian sequences, colour-assisted recovery and browser throughput. Added accessibility and cross-engine CI, monitored release checks and the captioned tour. Physical handset verification, a second independent queue image collection and a consenting field partner remain open.
