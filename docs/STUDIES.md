# QueueIQ public-data studies

[Interactive results](https://queueiq-rushil.vercel.app/#benchmarks) · [Earlier evaluation protocol](EVALUATION.md)

## Decision summary

On public service-request arrivals, the hourly model beat the previous-hour rate in two cities. Staffing from its estimates used five extra counter-hours in New York to reduce mean wait. Chicago saved four counter-hours but mean waiting rose slightly. On annotated video, zone occupancy made large errors in one crowded scene. Keep a human reviewing staffing and zone calibration. There is no measured customer benefit or site deployment in this study.

## Reproduce

Use Node 22, Python 3.12, Chrome and the public build configuration in the [README](../README.md). The scripts request public datasets over HTTPS. Use a private working directory and allow about 2 GB of free space for caches and decoded frames. Only aggregate metrics belong in Git. Follow each provider's conditions for any new use.

```sh
npm ci
python -m pip install requests opencv-python-headless
npm run showcase
python tests/requests_nyc.py
python tests/requests_nyc.py --chicago
python tests/public_queue.py
python tests/public_queue.py --mot
python tests/mot_pixels.py
npm run benchmark:public
npm run showcase
```

The generated city modules include SHA-256 digests of ordered five-minute count arrays. City records may be revised. Compare digests before comparing runs. The image reader requests byte ranges for individual ZIP records, checks lengths and relies on ZIP CRC validation. If an upstream archive changes, verify its new directory and size before updating the reader. Use a clean .local cache for a fresh download.

## Historical request demand

Sources are [NYC Open Data, 311 Service Requests](https://data.cityofnewyork.us/d/erm2-nwe9) and [City of Chicago, 311 Service Requests](https://data.cityofchicago.org/d/v6vf-nfxy). Only creation timestamps enter the script. January 1–28, 2024 produced 258,038 and 137,827 rows respectively. Local wall times are indexed as fixed five-minute slots. Empty slots count as zero, so outages and deferred entry can affect results. A row is a service request, not necessarily a unique person, visit or live call.

Each city is fitted separately. Days 1–21 supply training history, 22–23 select among two baselines and two tree ensembles, 24–25 calibrate intervals and 26–28 are the final chronological test. No target crosses a split. Predictors may use earlier observed test counts. Models are fixed during the test. Compare the selected cumulative forecast with the unadjusted previous-hour count scaled to each horizon. At 60 minutes the selected random forest reduced mean absolute error from 52.17 to 39.67 requests in New York and 42.92 to 25.54 in Chicago. Each test includes only 72 hourly origins from a single month. The historical results are separate from the generated Forecasts demo.

## Staffing sensitivity

Replay the 72 held-out hours independently. Spread arrivals evenly within each actual five-minute bin. Start each hour empty, use FIFO, assign the next available counter and let service finish after the hour. Assume 12 seconds per request, no abandonment, no staffing transition cost and an 80% target load. These deliberately simple assumptions describe hypothetical desks. Teams should substitute their own service distributions before making decisions.

Schedule at least one counter, rounding anticipated requests divided by 240 upward. Fixed rules use the mean or 95th percentile of hourly training counts. Adaptive rules use the prior observed hour or the current forecast. Report scheduled counter-hours, request-weighted mean and nearest-rank P95 wait. Out-of-hour service is excluded from scheduled hours. New York used 141 vs 136 counter-hours under forecast vs previous-hour staffing, and Chicago used 89 vs 93. A zero P95 is possible when most simulated requests start immediately.

## Camera study

W. Choi, K. Shahid and S. Savarese, [Collective Activity Dataset](https://cvgl.stanford.edu/projects/collective/collectiveActivity.html), VSWS 2009. Use all seven sequences containing class 4. The first 20% of labelled frames in each sequence, rounded up, provide a rectangular queue zone bounded by annotated foot centres with five percentage points of padding. Use the deployed YOLOX-Nano worker and default motion tracker. Process annotated frames only, assuming 0.4 seconds between observations. Keep track state across calibration and test. Compare remaining zone counts with queue labels and total detections with all annotations. The metric weights each frame equally.

There were 107 calibration frames and 405 later observations. Queue absolute error summed to 634 people, including 392 in sequence 27. Foot-point inclusion can count passersby, and a fixed zone can drift when the camera moves. These are known-scene temporal tests on one queue image collection. There are no independent wait or service timestamps.

## Transfer, appearance and occlusion

[TUD-Campus and TUD-Stadtmitte via MOTChallenge 2015](https://motchallenge.net/data/2D_MOT_2015/) supply 250 images. Ground truth and stripped test boxes come from [py-motmetrics](https://github.com/cheind/py-motmetrics/tree/e5ae766fab03b804f485d7c95ee1809b94d32dcc/motmetrics/data). See the [matching protocol](EVALUATION.md). The separate end-to-end test runs the same worker on pixels at a 25 Hz evaluation clock and scores all-person counts. These pedestrian sequences do not label queue membership.

The reassociation comparison holds supplied detections fixed. It uses the centre torso's 64-bin colour histogram, histogram intersection and spatial overlap. The stress condition drops the final 12 detection frames in each 40-frame cycle. Across both clips, the two variants each recorded nine switches and 913 matches on intact input. Artificial gaps reduced matches to 680 with nine switches. Similar colours and viewpoint changes can defeat this cue. It remains experimental and disabled by default. The browser computes coarse colour summaries in memory for switching modes, scoped to the current input history. The app does not transmit them or perform face recognition.

## Throughput and reliability

The Chrome WASM test on an Intel i5-1155G7 warms each worker once and submits the same 12 preprocessed images per worker sequentially with 1, 2 and 4 concurrent workers. P95 covers message dispatch through response. Throughput is total frames divided by wall time. It excludes decode and rendering. This short saturation test cannot establish sustained camera capacity. No production load was generated against the hosted service.

Run `npx playwright install firefox webkit` then `npm run test:browsers`. The browser suite exercises touch emulation, keyboard search, simulated shifts and model recovery. Axe scans nine default page states against WCAG A/AA rules. It does not prove conformance or physical device support. GitHub Actions repeats the browser suite on changes and checks the deployed site every six hours. Failure notifications follow repository settings. Synthetic checks monitor selected paths only. No visitor session recording or remote exception payloads are collected.

## Narrated tour

With the public build available, run `npx playwright install ffmpeg`, `node tests/tour.mjs`, then `tests/narrate.ps1` from Windows PowerShell with Microsoft Zira Desktop. Install `imageio-ffmpeg`, run `python tests/package_tour.py`, then rebuild the showcase. The synthetic voice reads the script in tests/narration.json. English captions follow the six timed chapters. No recorded camera footage is in the tour.
