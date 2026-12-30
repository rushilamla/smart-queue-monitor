import { Insights } from "./Insights";
import React, { useMemo, useState } from "react";
import { ArrowRight, PanelRightClose, PanelRightOpen } from "lucide-react";
import { Timeline, Changes, Readout } from "./Replay";
import { Feed, useSource, demo, clock } from "./feed";
import { defaults } from "./domain";
import { Analytics, Chart } from "./main";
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
  const [events, log] = useState(false);
  const [focus, wide] = useState(false);
  const [zones, save] = useState(defaults);
  const [pinned, pin] = useState<number>();
  const feed = useSource(demo, zones);
  const { now, rows, time, duration } = feed;
  const waits = rows.filter((r) => r.t <= time).flatMap((r) => r.waits);
  return (
    <>
      <Insights rows={rows.filter((r) => r.t <= time)} zones={zones}>
        <div className={"deskView" + (focus ? " cinema" : "")}>
          <div className="monitorStage">
            <Feed
              {...{ feed, source: demo, zones, save }}
              extra={
                <button
                  className="wideToggle"
                  title={focus ? "Show inspector" : "Hide inspector"}
                  onClick={() => wide(!focus)}
                >
                  {focus ? <PanelRightOpen /> : <PanelRightClose />}
                </button>
              }
              highlight={
                now.tracks.some((p) => p.id === pinned) ? pinned : undefined
              }
            />
            <Timeline feed={feed} />
          </div>
          <aside className="side inspector">
            <Readout {...{ now, time, waits }} ready={!!rows.length} />
            <section className="card panel trend">
              <div className="bar">
                <h3>People in view</h3>
                <code>{clock(duration)} replay</code>
              </div>
              <Chart
                data={rows.map((r) => r.tracks.length)}
                marker={time / (duration || 1)}
              />
            </section>
            <section className="register">
              <div className="inspectTabs">
                <button aria-pressed={!events} onClick={() => log(false)}>
                  Active tracks
                </button>
                <button aria-pressed={events} onClick={() => log(true)}>
                  Count changes
                </button>
              </div>
              {events ? (
                <Changes feed={feed} />
              ) : (
                <>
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
                            onClick={() =>
                              pin(pinned === p.id ? undefined : p.id)
                            }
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
                </>
              )}
            </section>
            <button className="link" onClick={open}>
              Open simulation lab <ArrowRight />
            </button>
          </aside>
        </div>
      </Insights>
      <details className="card panel archive">
        <summary>Replay analytics and CSV</summary>
        <Analytics stats={rows} replay />
      </details>
    </>
  );
}
