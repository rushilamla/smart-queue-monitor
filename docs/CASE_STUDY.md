# QueueIQ · From observations to service decisions

[Try the interactive tour](https://queueiq-rushil.vercel.app/#tour) · [Review benchmarks](https://queueiq-rushil.vercel.app/#benchmarks) · [Reproduce results](EVALUATION.md)

## Problem

A queue may grow because arrivals increase or because service slows. A camera count alone cannot distinguish the two. QueueIQ separates observation, prediction and staffing experiments so a manager can inspect the assumptions behind each decision.

![Synthetic tracking demo](screens/monitor.jpg)

## Engineering choices

- Browser workers run ONNX inference and model fitting away from the interface. Uploaded video stays on the device. The optional edge agent processes RTSP locally and sends counts.
- Two-pass assignment recovers weak detections close to confirmed trajectories. Missing detections are unknown outcomes. The floor view transforms a convex four-corner zone into a normalised rectangle.
- Time-blocked evaluation separates training, model choice, interval calibration and testing. The forecast can choose a simple baseline. The planning lab uses paired simulation seeds so competing plans face identical arrivals.
- A private-schema API checks roles. Database policies constrain realtime updates. Camera write keys are replaceable and cannot read reports.

![Model selection and forecast ranges](screens/forecast.jpg)

## Evidence and limits

| Experiment | Observed result | Scope |
| --- | --- | --- |
| Tracker revision | 44 → 20 identity switches and 2,510 → 3,021 matched detections | 24 generated sequences with 3,055 supplied boxes |
| Counting | 1.08 saved replay and 1.15 browser mean absolute error in people | 13 provisional counts on one clinic scene |
| One-hour demand | 9.57 vs 21.13 arrivals mean absolute error | 72 simulated test intervals against a trailing-hour rate |
| RTSP | Decoded a private test stream and produced per-zone counts | Sample replay on an isolated Docker network |
| Hosted access | Shared viewer received counts, could not delete the camera, personal reports remained isolated | Temporary accounts on the production deployment |

![Operations dashboard with simulated readings](screens/operations.jpg)

## Résumé wording

Built and deployed a React, TypeScript and Supabase queue analytics application with browser ONNX inference, a Docker RTSP worker and role-based realtime dashboards. Reduced identity switches from 44 to 20 across 24 synthetic tracking sequences while increasing matched detections from 2,510 to 3,021.

## Field pilot protocol

Obtain site permission, participant consent where required, a reviewed retention period and an identified data owner. Record independent manual counts and timed arrivals, desk entries and walkaways under quiet, busy and occluded conditions. Reserve entire unseen shifts. Compare count MAE, switches, wait MAE, alert precision, missed incidents and time to alert. Report outcomes by site with sample sizes. Test lost network, camera restart, key rotation, real phones and removal of access. Confirm deletion and record operator sign-off. Do not claim real reductions in customer waits or payroll without a controlled intervention.
