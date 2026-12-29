import React, { useState } from "react";
import { pedestrians } from "./pedestrianResults";
import { visionResults as r } from "./visionResults";
export function Vision() {
  const [expanded, set] = useState(false);
  return (
    <article>
      <h3>Computer vision benchmarks</h3>
      <p>
        One clinic clip · 123 sampled frames · 13 provisional visual counts.
        Error is the average absolute difference in people per reviewed frame.
        Both pipelines undercounted people in this scene.
      </p>
      <div className="row">
        YOLOv8n · saved replay<b>{r.local.mae.toFixed(2)} MAE</b>
      </div>
      <div className="row">
        YOLOX-Nano · browser<b>{r.browser.mae.toFixed(2)} MAE</b>
      </div>
      <button aria-expanded={expanded} onClick={() => set(!expanded)}>
        {expanded ? "Hide" : "Inspect"} frame comparison
      </button>
      {expanded && (
        <div className="table">
          <table>
            <thead>
              <tr>
                {["Frame", "Reviewed", "YOLOv8n", "YOLOX"].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {r.local.rows.map((a, i) => (
                <tr key={a.frame}>
                  <td>{a.frame}</td>
                  <td>{a.expected}</td>
                  <td>{a.detected}</td>
                  <td>{r.browser.rows[i].detected}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p>
        Browser worker · {r.median} ms median · {r.p95} ms P95 over 120 timed
        samples after three warmups. Chrome {r.chrome.split(".")[0]}, {r.cpu},
        single-threaded WASM. Excludes video decoding, canvas capture and
        display.
      </p>
      <h3>Identity continuity · synthetic stress test</h3>
      <p>
        24 sequences with crossings, missed detections and weak scores. Each
        tracker receives the same {r.tracking.current.supplied} detections. A
        switch means a person's assigned ID changed between matched
        observations, even across gaps.
      </p>
      <div className="table">
        <table>
          <thead>
            <tr>
              <th>Tracker</th>
              <th>Matched</th>
              <th>ID switches</th>
            </tr>
          </thead>
          <tbody>
            {(
              [
                "current",
                "previous",
                "bytetrack",
                "botsort",
                "deepsort",
              ] as const
            ).map((k, i) => (
              <tr key={k}>
                <td>
                  {
                    [
                      "QueueIQ",
                      "Previous",
                      "ByteTrack",
                      "BoT-SORT",
                      "DeepSORT¹",
                    ][i]
                  }
                </td>
                <td>{r.tracking[k].matched}</td>
                <td>{r.tracking[k].switches}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        QueueIQ uses motion prediction and two-stage assignment. The update
        extends prediction through short gaps and recovers weak detections near
        confirmed tracks. ¹ DeepSORT uses identical descriptors because
        synthetic boxes have no pixels. ByteTrack and BoT-SORT use Ultralytics
        defaults with camera motion and appearance matching off. These
        controlled results do not establish real-world identity accuracy or
        tracker rankings.
      </p>
      <h3>Independent pedestrian annotations</h3>
      {pedestrians.map((r) => (
        <div key={r.scene}>
          <h4>
            {r.scene} · {r.frames} frames
          </h4>
          <p>
            {r.matched} matches against {r.groundTruth} labelled boxes ·{" "}
            {r.total} tracker outputs · {r.switches} ID switches · count MAE{" "}
            {r.mae}
          </p>
        </div>
      ))}
      <p>
        We stripped IDs from third-party test boxes, reran association and
        matched outputs to independent annotations at 50% overlap. These scenes
        test tracking, not queue behaviour or the camera detector.{" "}
        <a href="https://github.com/cheind/py-motmetrics/tree/e5ae766fab03b804f485d7c95ee1809b94d32dcc/motmetrics/data">
          Source data
        </a>
      </p>
    </article>
  );
}
