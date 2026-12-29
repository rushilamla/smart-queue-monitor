# Architecture decision 001 · A local-first vertical slice

React + TypeScript + Vite serve a single-page console. No server rendering is needed for a local monitor. A production build can be served alongside a loopback FastAPI worker. Keep Streamlit V1 separate. Avoid ongoing cloud GPU charges for replay.

```mermaid
flowchart LR
  MP4 --> YOLO
  YOLO --> JSON[Timestamped detections]
  JSON --> UI
  Webcam --> Browser
  Upload --> Browser
  Browser -->|JPEG over loopback| FastAPI --> YOLO
  FastAPI --> UI
  UI --> Zones --> Metrics
  Inputs --> Simulation --> Comparison
```

Time is media seconds for replay and uploads, elapsed seconds for webcam. Boxes use normalised x,y,width,height. Track IDs only have meaning within a source run. Classify bottom-centre points. Queue entry to service entry measures wait. Service entry to confirmed exit measures service. Partial visits are censored. Do not infer throughput from a single frame. Capacity comes from operator configuration.

Next boundary — edge publishes versioned events (site, camera, session, sequence, media time, ephemeral track, zone, transition, quality). Deduplicate by camera/session/sequence. Persist aggregates separately from short-lived events. Cloud clients subscribe to authorised site summaries. Video stays at edge. Simulation consumes rates, never writes observed events.
The hosted deployment uses Supabase PostgREST and Realtime for aggregate operations. Camera decoding stays on the operator network. See [operations topology and recovery](OPERATIONS.md) for the deployment diagram, access boundaries, update limits and rollback procedure.
