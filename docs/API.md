# Local API

Run the worker on 127.0.0.1 port 8719. Open /docs for FastAPI's interactive interface. Use only with trusted local inputs.

- GET /sample.mp4 streams the repository clip. GET /replay.json returns an ordered array of {t, boxes} after build. t is original media seconds. This builder assumes constant frame rate.
- POST /api/detect takes one binary JPEG with Content-Type image/jpeg. Up to 900,000 bytes and 1280 px per side. Response {"boxes":[[x,y,width,height,confidence]]} uses normalised top-left coordinates in [0,1]. Class is person. The detector filters below 0.35 and the UI displays at 0.45. No tracking state crosses requests.
- 400 indicates undecodable or oversized dimensions, 413 oversized payload, 415 invalid content type. Model startup happens on first valid request. The client submits one frame at a time and drops intervening frames. Upload seek resets the tracking window.
- GET / serves the production build when dist exists at startup. The local server serves no repository browsing endpoint.
## Optional snapshots

GET /api/sessions lists summaries in reverse insertion order. POST application/json to the same path with source (Replay, Upload or Webcam) and rows containing t, detected, waiting, serving, waits and services. Durations are numeric arrays in seconds. Strictly increasing times, 1–1500 rows and a 1 MB request limit apply. Identical snapshots reuse an ID. GET /api/sessions/{id} returns the snapshot. DELETE on that path removes it. These routes operate on a single local database. Never expose them to the internet.

Phone is an additional snapshot source. POST /api/pair starts a temporary signalling listener on explicit request. GET and DELETE /api/pair require the owner token. See PHONE.md.
