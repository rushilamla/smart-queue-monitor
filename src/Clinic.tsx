import { Insights } from "./Insights";
import React, { useMemo, useState } from "react";
import {
  Clock3,
  ScanLine,
  Users,
  UserRoundCheck,
  ArrowRight,
} from "lucide-react";
import { Feed, useSource, demo, clock } from "./feed";
import { defaults, mean } from "./domain";
import { Analytics, Chart, Metrics } from "./main";
import { simulatedCheck } from "./validation";
export function Validation() {
  const r = useMemo(() => simulatedCheck(), []);
  return (
    <article>
      <h3>Wait prediction · Independent simulated shifts</h3>
      <p>
        We fit a regularised regression on {r.train.toLocaleString()} arrivals
        from 30 simulated shifts. The model uses the number waiting just before
        arrival. The next 10 shifts supplied {r.test} unseen arrivals. No test
        outcomes were used for fitting.
      </p>
      <div className="row">
        Model mean absolute error<b>{r.mae.toFixed(1)} s</b>
      </div>
      <div className="row">
        Training mean baseline error<b>{r.baseline.toFixed(1)} s</b>
      </div>
      <div className="row">
        90th percentile absolute error<b>{r.p90.toFixed(1)} s</b>
      </div>
      <p>
        These shifts share the same demand assumptions, including a rush period.
        This test uses known queue lengths and does not measure camera accuracy.
      </p>
    </article>
  );
}
export function Clinic({ open }: { open: () => void }) {
  const [zones, save] = useState(defaults);
  const feed = useSource(demo, zones);
  const { now, rows, time, duration } = feed;
  const waits = rows.filter((r) => r.t <= time).flatMap((r) => r.waits);
  return (
    <>
      <Metrics
        values={[
          [
            Users,
            "People in view",
            rows.length ? now.tracks.length : "—",
            "Detected",
          ],
          [ScanLine, "In queue", rows.length ? now.waiting : "—", "Amber zone"],
          [
            UserRoundCheck,
            "At service",
            rows.length ? now.serving : "—",
            "Teal zone",
          ],
          [
            Clock3,
            "Mean wait",
            waits.length ? mean(waits).toFixed(1) + "s" : "—",
            waits.length + " complete waits",
          ],
        ]}
      />
      <Insights rows={rows.filter((r) => r.t <= time)} zones={zones}>
        <div className="grid showgrid">
          <Feed {...{ feed, source: demo, zones, save }} />
          <div className="side">
            <section className="card panel trend">
              <h3>People in view</h3>
              <Chart
                data={rows.map((r) => r.tracks.length)}
                marker={time / (duration || 1)}
              />
              <div className="ends">
                <span>00:00</span>
                <span>{clock(duration)}</span>
              </div>
              <div className="row">
                Active track IDs
                <b>{now.tracks.map((p) => "#" + p.id).join(" ") || "—"}</b>
              </div>
            </section>
            <section className="card panel">
              <h3>Follow the queue</h3>
              <p>
                Recorded YOLOv8n detections are matched across frames in your
                browser. Amber marks the queue and teal marks service.
              </p>
              <p>
                Pause and edit the zones to see how counts change. A dash means
                no complete wait was observed.
              </p>
              <button className="link" onClick={open}>
                Open simulation lab <ArrowRight />
              </button>
            </section>
          </div>
        </div>
      </Insights>
      <details className="card panel archive">
        <summary>Replay analytics and CSV</summary>
        <Analytics stats={rows} replay />
      </details>
    </>
  );
}
