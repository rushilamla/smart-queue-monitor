# Five-minute demonstration

1. Open the local URL before the interview. The clinic starts without camera permissions. Pause near 8 seconds. Explain which detections fall outside the two configured regions.
2. Toggle the heatmap, seek backwards and show stable replay IDs. Redraw a region with the dashed square and show the counts recompute. Explain why incomplete waits are excluded.
3. Open Analytics and export the full replay CSV. Open Methodology and inspect frame 480. Discuss occlusion and the difference between confidence and accuracy.
4. In Simulation lab turn on doubled arrivals. Compare the two curves, apply the recommended plan and pause at minute 30. Explain the shared arrival stream, the five-minute p95 objective and how many of 30 trials passed. This experiment is synthetic.
5. Choose Change source then Upload video with an authorised clip to demonstrate fresh inference. Model warm-up may take several seconds. Select the replay again to reset. Only use a webcam with consent.

A defensible project description is “Built a local queue analytics application using React, TypeScript, FastAPI and YOLOv8, with timestamped video replay, configurable zones, CSV export and a reproducible staffing simulation comparing eight counter configurations across 30 demand trials.”
Under Analytics, save the current snapshot and refresh. Reopen it under Local history and inspect Wait analysis. The short clip correctly withholds the estimate. Run .\.venv\Scripts\python.exe tests/history_browser.py after building to verify this in a temporary database.
