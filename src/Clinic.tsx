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
  const [pinned, pin] = useState<number>();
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
          <Feed
            {...{ feed, source: demo, zones, save }}
            highlight={
              now.tracks.some((p) => p.id === pinned) ? pinned : undefined
            }
          />
          <div className="side inspector">
            <section className="card panel trend">
              <div className="bar">
                <h3>People in view</h3>
                <code>{clock(time)}</code>
              </div>
              <Chart
                data={rows.map((r) => r.tracks.length)}
                marker={time / (duration || 1)}
              />
              <div className="ends">
                <span>00:00</span>
                <span>{clock(duration)}</span>
              </div>
              <input
                className="plotSeek"
                type="range"
                aria-label="Inspect replay time"
                min={0}
                max={duration || 1}
                value={time}
                step=".05"
                onChange={(e) => feed.seek(Number(e.target.value))}
              />
            </section>
            <section className="register">
              <div className="bar">
                <h3>Active tracks</h3>
                <code>{String(now.tracks.length).padStart(2, "0")}</code>
              </div>
              <div className="trackHead">
                <span>ID</span>
                <span>Zone</span>
                <span title="Detector confidence">Confidence</span>
              </div>
              <div className="trackBody">
                {now.tracks.length ? (
                  [...now.tracks]
                    .sort((a, b) => a.id - b.id)
                    .map((p) => (
                      <button
                        className="trackRow"
                        key={p.id}
                        aria-label={"Highlight track " + p.id}
                        aria-pressed={pinned === p.id}
                        onClick={() => pin(pinned === p.id ? undefined : p.id)}
                      >
                        <code>#{String(p.id).padStart(2, "0")}</code>
                        <span data-zone={p.zone}>
                          {p.zone === 0
                            ? "Queue"
                            : p.zone === 1
                              ? "Service"
                              : "Outside"}
                        </span>
                        <span>
                          <i
                            style={
                              {
                                "--score": p.box[4] * 100 + "%",
                              } as React.CSSProperties
                            }
                          />
                          {Math.round(p.box[4] * 100)}%
                        </span>
                      </button>
                    ))
                ) : (
                  <p>No active tracks</p>
                )}
              </div>
              <small className="pinNote">
                {pinned ? (
                  <button onClick={() => pin(undefined)}>
                    Clear highlight · #{pinned} ×
                  </button>
                ) : (
                  "Select a track to highlight it in the replay."
                )}
              </small>
            </section>
            <button className="link" onClick={open}>
              Open simulation lab <ArrowRight />
            </button>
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
