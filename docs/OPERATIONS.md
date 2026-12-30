# QueueIQ operations

## Deployment boundaries

The public React application is hosted on Vercel. Supabase provides the hosted PostgREST API, Auth, private report storage and Realtime. There is no public video relay. The Python development server remains loopback only. The optional RTSP container runs at the camera site and publishes two integers over HTTPS.

```mermaid
flowchart LR
  C[RTSP camera] --> E[Private Docker worker]
  E -->|counts only| DB[Supabase RPC]
  W[Browser webcam] --> O[ONNX worker]
  O -->|user shares counts| DB
  DB --> H[Hourly rollups]
  DB --> R[Realtime with RLS]
  R --> V[Team dashboard]
  H --> V
  A[Auth] --> V
  V --> X[Weekly CSV or print]
```

## Team setup

1. Open [Operations](https://queueiq-rushil.vercel.app/#operations). Sign in, then register a site and camera with a queue threshold. Identical site names group cameras. Rename all cameras to rename a site.
2. Ask a colleague to sign in and copy their account ID from Operations. Grant viewer or operator access. They can reopen Operations and choose the shared workspace. Viewers read and export. Operators also log counts. Owners configure cameras, keys and members. Personal reports and service desks stay with their owners.
3. Test with Update camera → Log count. For a private webcam, select a camera in Live AI and press Share counts only. Only an explicit click sends a browser sample. Distinct camera labels do not imply non-overlapping coverage.
4. Weekly reports use the selected location and the current plus preceding 167 UTC hours. Each threshold reading counts, including repeat samples during a long incident. Export as CSV or use Print / PDF. An inactive camera's old buckets drop out of reports and are pruned on its next write. Deleting a camera cascades to its history.

## Private RTSP worker

Use an authorised fixed camera and a protected LAN. Choose **Pair edge** on the camera. Copy the one-time configuration into an access-restricted, untracked `.local/edge.env`. Add the following two lines, replacing the address and example polygons. Do not paste credentials into the site, terminal history, screenshots or Git.

```text
SOURCE=rtsp://camera.local/stream
ZONES=[[[0,0],[0.6,0],[0.6,1],[0,1]],[[0.6,0],[1,0],[1,1],[0.6,1]]]
```

The first polygon is the queue and the second is service. Coordinates are fractions of frame width and height. Use simple nonoverlapping polygons. This worker counts person detections by bottom centre. It does not transmit tracks, generate individual waits or ingest audio. The endpoint is pinned to the QueueIQ project. Reconfigure it explicitly for another installation.

```powershell
docker build -t queueiq-edge:1 -f edge/Dockerfile .
./tests/edge.ps1
docker compose up --build -d
docker compose ps
docker compose logs --tail 20
docker compose down
```

The fixture requires Docker and the local sample clip only. It uses a separate internal network with no host ports. Production Compose uses a read-only filesystem, non-root UID, bounded resources and no inbound port. Protect Docker administrator access since container configuration includes secrets. On compromise revoke or rotate the key, replace the file and recreate the container. Revoke first if retiring a device.

## Operational checks

The worker submits roughly every 15 seconds, retries with 1–60 second backoff and fails its health check after 65 seconds without an acknowledged sample. Docker restart policy applies on process exit. Investigate unhealthy running containers manually. The site refreshes on database updates and polls every 15 seconds. Stale counts disappear from the live summary. Each camera accepts one update per five seconds. Each owner can register 12 cameras and 25 members. Monitor provider usage and latency before adding sites.

Run `node tests/health.mjs` for a fresh mobile-sized browser check, `node tests/showcase.mjs https://queueiq-rushil.vercel.app` for interactive flows and `node tests/library.mjs https://queueiq-rushil.vercel.app` for device reports. The two authenticated scripts use temporary users and require secrets supplied at runtime only. Do not run them with untrusted code.

For releases review the migration dry run on the dedicated project. Apply additive migrations before client changes. Build with `npm run showcase` and deploy only `.local/queueiq-rushil`. Verify the production alias and run the checks above. If the frontend fails, promote the preceding healthy QueueIQ production deployment in Vercel. Leave additive database objects in place until a reviewed forward fix is ready. Never roll back by deleting customer records.

## Arrival reconciliation and Web Push

In Operations, create a camera and submit a current reading. In Queues choose the matching on-site camera at the service desk. Display the separate check-in QR only to waiting visitors who have already joined. Scanning on the same browser links a waiting ticket for ten minutes. The code rotates after two minutes. The estimated combined count equals the camera count plus waiting tickets minus the smaller of current check-ins and the camera count. Stale or absent readings suppress the total. Visitors can leave the physical line without losing a ticket. No person is identified from video.

For a separate installation generate a fresh VAPID pair with the standard web-push package. Configure QUEUEIQ_PUSH_PUBLIC and QUEUEIQ_PUSH_PRIVATE as Supabase function secrets. Put only the matching public key in src/pushKey.ts. Update the production origin in queueiq-notify. The function checks the user session using Supabase Auth and dispatches only on an owner-authorised, recently called ticket through a service-role-only RPC. The browser registers sw.js upon opt-in. A single delivery attempt expires after 90 seconds. Open-tab alerts remain available. Test with node tests/push.mjs and, for provider delivery, set QUEUEIQ_PUSH_TEST=1 for the authorised tests/queues.mjs integration run on the production origin.

Open Live AI → Open multi-camera wall. Attach up to four local cameras or clips. Each tile has its own inference worker and zones. Camera permissions and device limits apply. Remove feed or Stop all feeds releases resources. The Operations wall remains counts only. GPU mode requests WebGPU first with WASM fallback. Refresh cameras after granting permission to reveal available device names.

## Failure checks

The public health workflow runs every six hours and on manual dispatch. Review GitHub Actions failures for page exceptions, HTTP errors and regressions in the tour, operations wall, forecasting, evidence, ticket and replay flows. A failed ONNX load releases media and offers a stop and retry path. Browser CI injects a network failure and requires successful detection after recovery. A render boundary offers reload or a jump to the simulated desk. No backend user-error telemetry is enabled.
