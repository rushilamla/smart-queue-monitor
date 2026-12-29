# QueueIQ security and media handling

The V2 worker is a single-user development application. Bind to 127.0.0.1 only. Do not expose it through a tunnel or shared network. There is no authentication, tenant isolation or admission control. Only use trusted, consented recordings and trusted local model checkpoints. A webcam remains active while navigating tabs. Switch to replay or close the page to disconnect.

The browser retains up to 1,500 detection samples per local input and releases them on source replacement. Uploaded frames are processed in memory by the worker. No audio is requested. CSV exports remain on disk at the user's discretion. The repository already includes identifiable stock imagery. Do not redistribute or deploy until the owner verifies usage rights for media, model, libraries and derived outputs. Never commit sensitive reports or real camera streams.

For a hosted worker require TLS, authentication, per-site authorisation, origin restrictions, rate and resource limits, sandboxed decoding, redaction and retention controls. Report concerns privately to the repository owner, without including personal footage or secrets.
Analytics stores aggregate counts, media times, wait and service durations, source category and save time in .local/history.sqlite3 only when requested. Snapshots persist until deleted. SQLite is unencrypted. Treat this file, its journals and exported CSVs as private. Deletion removes the database record without guaranteeing physical erasure.

The only LAN exception is the opt-in pairing listener described in docs/PHONE.md. The main worker must stay loopback-only. Never share a pairing QR, private key or .local folder. No public signalling or TURN service is used. Changing sources closes the peer connection.

A queue URL is a shareable invitation. Visitors need no account. A random browser-local identifier grants access to their own current ticket. Clearing site data loses that access. Anyone with the link can request tickets and see the desk title, current number and queue size. Do not put sensitive information in desk names. Duplicate protection applies per browser profile and desk. Capacity limits are 10 desks per owner, 100 waiting and 5,000 issues per desk. Assess abuse protection before opening high-volume unattended queues. No background push or SMS is sent.
