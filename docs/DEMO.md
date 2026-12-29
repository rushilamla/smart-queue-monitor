# Five-minute demonstration

1. Open the local URL before the interview. The clinic starts without camera permissions. Pause near 8 seconds. Explain which detections fall outside the two configured regions.
2. Toggle the heatmap, seek backwards and show stable replay IDs. Redraw a region with the dashed square and show the counts recompute. Explain why incomplete waits are excluded.
3. Open Analytics and export the full replay CSV. Open Methodology and inspect frame 480. Discuss occlusion and the difference between confidence and accuracy.
4. In Simulation lab turn on doubled arrivals. Compare the two curves, apply the recommended plan and pause at minute 30. Explain the shared arrival stream, the five-minute p95 objective and how many of 30 trials passed. This experiment is synthetic.
5. Choose Change source then Upload video with an authorised clip to demonstrate fresh inference. Model warm-up may take several seconds. Select the replay again to reset. Only use a webcam with consent.

A defensible project description is “Built a local queue analytics application using React, TypeScript, FastAPI and YOLOv8, with timestamped video replay, configurable zones, CSV export and a reproducible staffing simulation comparing eight counter configurations across 30 demand trials.”
Under Analytics, save the current snapshot and refresh. Reopen it under Local history and inspect Wait analysis. The short clip correctly withholds the estimate. Run .\.venv\Scripts\python.exe tests/history_browser.py after building to verify this in a temporary database.

Try Edit zones → Suggest queue after at least two seconds of playback. The candidate must contain at least three aligned, near-stationary tracks and avoid service. A seated group can produce a false suggestion. Only Apply changes the zone. Add second video or Add webcam for a comparison. Feed 2 has independent controls and counts. History and top metrics belong to feed 1. Disconnect feed 2 before leaving the monitor if you no longer need the camera.

In Simulation lab choose separate lines, increase the staffing cost and reduce the budget. Compare the best affordable plan with the cheapest one meeting the target. Costs are editable examples in rupees.

Choose Edit zones, select Queue or Service, then Polygon. Tap 3–24 corners, Undo as needed, Finish polygon and Apply. Keep the two shapes apart. Use Change source → Pair smartphone for the [phone setup](PHONE.md).

In Simulation lab play at 1–60×, scrub the timeline, toggle separate lines and adjust patience. Service bars show progress. Leaving before service counts as a target miss and consumes no service slot. Mean wait includes only visitors eventually served. Load observed service time imports a rounded mean from a saved session with at least five service exits and a mean within 30–300 seconds. Arrivals and patience remain assumptions.

**Congestion and flow** — In Tracking demo choose Animated scene, Rush, two people and one second. Acknowledge an alert and download Incident CSV. Select one track on the movement map, vary trail duration and rewind to compare. The same controls work on clinic replay and Live AI. Live AI analyses at most the latest 1,500 samples. Alerts appear in the current page only.

## Virtual queues

Open [Queues](https://queueiq-rushil.vercel.app/#queues). Join the practice queue and advance the line three times. For a real desk, sign in, create a named queue, and share the visitor link or QR. Each desk calls one visitor at a time. Complete or skip that ticket before calling another. Pause joining and clear active tickets before deleting a queue. Visitors can cancel before being called. The site updates every five seconds while visible. Wait estimates use the configured service time, separate from camera measurements.

On Tracking demo, ask “How long is the wait?” and expand Supporting metrics. Compare the staffing recommendation in Simulation lab. Open [Beat the AI](https://queueiq-rushil.vercel.app/#challenge) and try Lunch surge with four counters and one shared line. Compare walkouts, service delays and spend, then replay with another policy. New round changes the seeds.

Open [Vision benchmarks](https://queueiq-rushil.vercel.app/#benchmarks), inspect per-frame counts and compare coverage alongside ID switches. In Live AI, try the eye icon, then review median and P95 worker time and analysed frames per second.

Open [Forecasts](https://queueiq-rushil.vercel.app/#forecasts). Pick 60 minutes, change counter capacity, compare test errors and export the backtest. Choose Individual wait to estimate a new visitor’s wait by queue size. Each view provides its own example CSV. Switching views clears imports. The demo uses generated data, independent of Tracking demo and Live AI.

For the public walkthrough start at [Product tour](https://queueiq-rushil.vercel.app/#tour). Open Operations, select North campus and download the weekly comparison. Use Simulation lab to test a counter break. On an authorised private camera, map a physical rectangle with four queue corners and inspect directions under Movement flow. Only synthetic scenes were used in the silent walkthrough. Regenerate after building with npx playwright install ffmpeg, node tests/tour.mjs and npm run showcase.
