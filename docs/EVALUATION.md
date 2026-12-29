# Evaluation protocol

## Reproduce the clinic check

Run npm run benchmark. It compares src/benchmark.ts with public/replay.json after the browser's confidence and duplicate filters. Rebuild detections with python engine.py on the original clip. Do not reuse labels on another video. The video contains 738 frames at approximately 29.97 FPS. Every sixth frame was processed, yielding 123 samples.

The assistant visually reviewed original frames 0 to 720 in increments of 60, using context across frames to count partially occluded people. The reference includes staff, seated visitors and a heavily obscured person behind the seated visitor on the right. It excludes the edge fragment at frame 60. The 13 provisional counts are 5, 5 and eleven 6s. This convention is debatable. No second reviewer has verified them. A correct total can still hide a false positive and a missed person.

The saved run has mean absolute error 14/13 = 1.08 people per sampled frame and signed bias −1.08. The largest misses occur at 480 and 540. This measures visible-person counting against a provisional reference on one scene. It cannot establish general accuracy, queue recognition, tracking quality or wait accuracy. Do not present this as a validated field result.

## Next experiment

1. Secure permission for staged recordings. Assign clip IDs and document rights, angle, FPS, lighting, participants and deletion date. Keep media outside Git. Include single lines, parallel lines, counter closure, crossing, switch, abandonment, occlusion and a rush.
2. Have two reviewers independently mark time, ephemeral track ID, foot point, queue entry, service entry, service end and reason for exit. Resolve disagreements and censor incomplete journeys. Separate entire sessions and locations between tuning and test sets.
3. Compare zone counts with manual counts using MAE, signed error and exact-match rate. Compare trackers using IDF1 and identity switches. Measure abandonment precision, recall and F1. Report journey coverage alongside wait and service MAE so dropped tracks cannot inflate performance.
4. For forecasts split chronologically and compare against seasonal and rate-based baselines. Record errors per horizon and calibration. For simulations keep arrivals paired, report variability across seeds and validate against real shifts before recommending staffing.
5. Record hardware, software, commit, warm-up, p50/p95 latency, throughput and memory. Publish per-scenario errors, sample sizes, failures and uncertainty. Initial goals for investigation are 95% exact queue counts, sub-minute wait MAE, 15 FPS per camera, under two seconds dashboard latency and abandonment F1 above 0.90. None are claimed here.
## M2 tracking iteration

The tracker now extrapolates horizontal centre movement for up to 0.6 seconds. A 0.35–0.45 score needs an established track, at least two prior hits, a gap of at most 0.5 seconds and overlap above 0.55. Missing observations alone never add to counts. On the 123 cached samples the new low-score matches were frames 516 and 522. Visual review confirmed the receptionist on the left in both. This targeted check was selected after seeing the matches and is not an independent test set. The original 13-frame count MAE remains 1.08. A synthetic missed-frame test checks continuity. Real-world IDF1 still requires independent track annotations.

## Experimental ETA and capacity scenarios

Match each measured wait to the queue size in the sample just before arrival. Reject missing starts and gaps above one second. For the final quarter of arrivals, fit only on journeys that ended before each arrival. Compare a nonnegative ridge slope (penalty 1 with unpenalised intercept) against the prior mean. Require 15 training journeys per check, 20 total, at least five eligible checks and an in-range queue size. Refit the lower-MAE method on the available window for a new arrival. This comparison selects a model on the same window. It is not independent evidence of performance. Validate on separate shifts before using operationally.

Simulation Lab reports nearest-rank percentiles of queue size at minutes 5, 15, 30 and 60 across seeds 42–71. The tail column counts scenarios with at least ten people waiting. The model assumes an empty start and a shared queue. These are scenario outcomes, not demand predictions.

Two-axis tracking and automatic suggestions use image coordinates without perspective correction. The 13-frame MAE remained 1.08. Synthetic tests cover motion gaps, moving passersby and service overlap. The two-feed test uses Chrome simulated hardware and a local upload. No real multi-camera throughput claim is made.

The optional separate-line policy joins the smallest current occupancy including the customer being served. Ties choose the lowest counter index. Baseline remains shared FIFO with identical arrivals and service durations. Cost assumes each counter is staffed for a full hour at a flat rate, excluding any overtime. The least costly affordable plan passing 27/30 trials is preferred. Otherwise rank affordable plans by passing trials then by cost.
Public ONNX smoke test — 416px YOLOX-Nano detected four people on both a local file and a simulated webcam using the same source clip in Chrome. This verifies execution, not accuracy. Browser checks covered camera release, CSV, narrow layout and no outbound request bodies. Physical phones and cameras were not tested.

## Tracking and temporal validation
Association uses maximum-weight bipartite assignment (Hungarian algorithm) in two confidence passes. Test the ambiguous pair in tests/global.test.ts. The clinic count MAE remains 1.08. Identity switches on independently labelled footage have not been measured.

The public regression check fits the regularised wait model on 30 simulated shifts and evaluates 10 additional shifts. The shift distribution is fixed. This does not validate camera measurements. The on-device estimator separately checks prior completed journeys before displaying a prediction.

Private external check — Ilan Guedj and Avi Mandelbaum, Anonymous Bank, via University of Bern, https://www.math-stat.unibe.ch/studium/skripten_und_lehrmaterial/datensaetze_imsv/callcenter/index_ger.html . Save January.txt.zip as .local/jan.zip and run python tests/bank.py. Train January 1–24 and evaluate January 25–31, 1999. Include positive, internally consistent queued calls. Count ongoing queued calls at arrival, including calls that later hang up. Exclude simultaneous arrivals from each other's features. Score only served calls. This is conditional on eventual service. Do not publish results using these logs without attribution and notifying Avi Mandelbaum as requested by the provider. Neither this data nor its results are bundled in the public demo.

An episode starts with a queue at or above the threshold, and alerts once the configured duration elapses. The next below-threshold sample clears it. Rule changes and seeking recalculate the visible history. A gap over one second terminates an episode as unknown and contributes no time. Queue and occupied service-zone averages weight each previous reading by time to the next sample. Service occupancy is not employee utilisation. Arrows show recent camera-coordinate displacement. Large jumps and gaps break trails. Distinct IDs can differ from visitor counts.

## Browser and tracker comparison

Run npm run showcase, then npm run benchmark:vision with Chrome installed and PYTHON pointing to a Python environment containing ultralytics 8.4.34, numpy 1.26.2 and lap 0.5.12. Rebuild the showcase after regenerating src/visionResults.ts. The clip hash is pinned. Browser playback seeks to the midpoint of every sixth frame using the nominal duration. The built 416px worker processes 123 frames. Median and P95 are nearest ranks over the last 120 preprocessing, inference and decoding times. Device timings vary. The browser scored 15/13 count MAE versus 14/13 on saved YOLOv8n detections. Detector inputs and preprocessing differ. This is a pipeline comparison on one scene.

tests/tracking.mjs generates 24 sequences of 36 frames at 5 Hz with four trajectories, jitter, crossings, confidence dips and 1–4 missing samples. Each supplied box belongs to a known identity. The Python references use the bundled Ultralytics configurations at 5 Hz without appearance or camera motion. Count changes in assigned ID per true identity across returned detections, carrying the last match across gaps. Report coverage alongside switches since rejecting observations can reduce switches. Across 3055 boxes, old QueueIQ matched 2510 with 44 switches, updated QueueIQ 3021 with 20, and ByteTrack and BoT-SORT each 2911 with 61. This deterministic development stress test has no false-positive boxes, images or independent holdout. It is not MOTChallenge evaluation. No claims about relative performance on real people follow.

The browser accepts scores from 0.22 to below 0.35 only for tracks with three prior hits, recent evidence and overlap score at least 0.68. New tracks still require 0.45. Predictions extend to one second after four hits. Preview blur is visual only. Possible walkaways require three continuous seconds in queue and three observed seconds outside both zones without missing samples. A return after this window remains possible.
