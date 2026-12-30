import { Recruiter } from "./recruiter";
import { Calibration } from "./Calibration";
import { Twin } from "./Twin";
import { Pair } from "./Pair";
import { Smartphone } from "lucide-react";
import { staffing } from "./staffing";
import { benchmark } from "./benchmark";
import { Secondary } from "./Secondary";
import { History } from "./History";
import { HistoryInput } from "./HistoryInput";
import { Assistant } from "./Assistant";
import { SaveReport } from "./Library";
import { Insights } from "./Insights";
import React, { useState, useMemo, useRef, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  Activity,
  ChartNoAxesCombined,
  FlaskConical,
  Video,
  Users,
  Clock3,
  ScanLine,
  MonitorPlay,
  ChevronDown,
  Upload,
  Camera,
  ArrowRight,
  Download,
  X,
  ShieldCheck,
  Pause,
  Play,
  Info,
  UserRoundCheck,
  Radio,
  SlidersHorizontal,
  RotateCcw,
} from "lucide-react";
import "@fontsource-variable/inter";
import "./style.css";
import "./studio.css";
import "./workspace.css";
import {
  defaults,
  simulate,
  mean,
  percentile,
  type Zone,
  type Sample,
} from "./domain";
import { Feed, useSource, demo, clock, type Input } from "./feed";
const tabs = ["Monitor", "Analytics", "Simulation lab", "Methodology"];
const icons = [MonitorPlay, ChartNoAxesCombined, FlaskConical, Info];
const seconds = (n: number) =>
  n >= 60
    ? Math.floor(n / 60) + "m " + Math.floor(n % 60) + "s"
    : Math.floor(n) + "s";
function App() {
  const [source, setSource] = useState(demo),
    [tab, go] = useState(0),
    [pairing, pair] = useState(false),
    [key, refresh] = useState(0);
  const modal = useRef<HTMLDialogElement>(null),
    file = useRef<HTMLInputElement>(null);
  function change(s: Input) {
    setSource(s);
    refresh((v) => v + 1);
    go(0);
    modal.current?.close();
  }
  return (
    <>
      <header>
        <div className="wrap top">
          <button className="logo" onClick={() => go(0)}>
            <span>
              <i />
              <i />
              <i />
            </span>
            Queue<b>IQ</b>
          </button>
          <nav>
            {tabs.map((s, i) => {
              const Icon = icons[i];
              return (
                <button key={s} aria-pressed={tab === i} onClick={() => go(i)}>
                  <Icon />
                  {s}
                </button>
              );
            })}
          </nav>
          <div className="local">
            <ShieldCheck /> Local workspace
          </div>
        </div>
      </header>
      <main className="wrap">
        <div className="heading">
          <div>
            <div className="eyebrow">
              <i />
              {
                [
                  "OPERATIONS",
                  "OBSERVATIONS",
                  "SCENARIO PLANNING",
                  "SYSTEM NOTES",
                ][tab]
              }
            </div>
            <h1>
              {
                [
                  "Queue monitor",
                  "Session analytics",
                  "Simulation lab",
                  "Methodology",
                ][tab]
              }
            </h1>
          </div>
          {tab < 2 && (
            <button
              className="primary"
              onClick={() => modal.current?.showModal()}
            >
              <Video /> Change source <ChevronDown />
            </button>
          )}
        </div>
        {source.kind === "Phone" && (
          <div className="bar">
            <span>Phone session</span>
            <button onClick={() => change(demo)}>Disconnect phone</button>
          </div>
        )}
        <Workspace key={key} {...{ source, tab, go }} />
        <footer>
          QueueIQ &nbsp; / &nbsp; Local edition{" "}
          <button onClick={() => go(3)}>
            How metrics are calculated <ArrowRight />
          </button>
        </footer>
      </main>
      <dialog ref={modal} onClose={() => pair(false)}>
        <div className="bar">
          <h2>Choose a source</h2>
          <button aria-label="Close" onClick={() => modal.current?.close()}>
            <X />
          </button>
        </div>
        {pairing ? (
          <Pair connect={change} cancel={() => pair(false)} />
        ) : (
          <>
            <button className="choice" onClick={() => change(demo)}>
              <MonitorPlay />
              <span>
                Clinic reception
                <small>Replay saved YOLO detections · 25 seconds</small>
              </span>
            </button>
            <button className="choice" onClick={() => file.current?.click()}>
              <Upload />
              <span>
                Upload video
                <small>Process a local video on this computer</small>
              </span>
            </button>
            <input
              hidden
              ref={file}
              type="file"
              accept="video/*"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) change({ name: f.name, kind: "Upload", file: f });
                e.target.value = "";
              }}
            />
            <button
              className="choice"
              onClick={() => change({ name: "Local webcam", kind: "Webcam" })}
            >
              <Camera />
              <span>
                Use webcam<small>Requires browser permission · No audio</small>
              </span>
            </button>
            <button className="choice" onClick={() => pair(true)}>
              <Smartphone />
              <span>
                Pair smartphone
                <small>Open a temporary Wi-Fi link · 2 minutes</small>
              </span>
            </button>
            <p>
              Use footage you have permission to process. Switching sources
              clears the session. Choose replay to disconnect a camera.
            </p>
          </>
        )}
      </dialog>
    </>
  );
}
function Workspace({
  source,
  tab,
  go,
}: {
  source: Input;
  tab: number;
  go: (v: number) => void;
}) {
  const [zones, save] = useState<Zone[]>(defaults);
  const [second, attach] = useState<Input | null>(null);
  const secondFile = useRef<HTMLInputElement>(null);
  const feed = useSource(source, zones),
    { rows, now, time, replay } = feed;
  const history = rows.filter((r) => r.t <= time),
    stats = replay ? rows : history;
  const waits = history.flatMap((r) => r.waits);
  const recorded = rows.length > 0;
  return (
    <>
      <div hidden={tab !== 0}>
        <Metrics
          values={[
            [
              Users,
              "People in view",
              recorded ? now.tracks.length : "–",
              "Detected",
            ],
            [ScanLine, "In queue", recorded ? now.waiting : "–", "Queue zone"],
            [
              UserRoundCheck,
              "At service",
              recorded ? now.serving : "–",
              "Service zone",
            ],
            [
              Clock3,
              "Avg. wait",
              waits.length ? seconds(mean(waits)) : "—",
              waits.length
                ? waits.length + " transitions"
                : "No full waits yet",
            ],
          ]}
        />
        <div className="compare">
          {second ? (
            <>
              <small>
                Metrics and history refer to feed 1. Changing the primary source
                closes both feeds.
              </small>
              <button onClick={() => attach(null)}>
                <X />
                Disconnect feed 2
              </button>
            </>
          ) : (
            <>
              <button onClick={() => secondFile.current?.click()}>
                <Upload />
                Add second video
              </button>
              {source.kind !== "Webcam" && (
                <button
                  onClick={() => attach({ name: "Camera 2", kind: "Webcam" })}
                >
                  <Camera />
                  Add webcam
                </button>
              )}
            </>
          )}
          <input
            ref={secondFile}
            hidden
            type="file"
            accept="video/*"
            aria-label="Second video"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) attach({ kind: "Upload", name: file.name, file });
              e.target.value = "";
            }}
          />
        </div>
        <Insights rows={history} zones={zones}>
          <div className={second ? "grid dual" : "grid"}>
            <Feed {...{ feed, source, zones, save }} />
            {second ? (
              <Secondary source={second} />
            ) : (
              <div className="side">
                <section className="card panel">
                  <div className="bar">
                    <h3>Zone occupancy</h3>
                    <Radio className="teal" />
                  </div>
                  <div className="distribution">
                    {[
                      now.waiting,
                      now.serving,
                      now.tracks.length - now.waiting - now.serving,
                    ].map((n, i) => (
                      <span key={i} className={"c" + i} style={{ flex: n }} />
                    ))}
                  </div>
                  {["Queue zone", "Service zone", "Outside zones"].map(
                    (s, i) => (
                      <div className="row" key={s}>
                        <i className={"c" + i} />
                        {s}
                        <b>
                          {recorded
                            ? [
                                now.waiting,
                                now.serving,
                                now.tracks.length - now.waiting - now.serving,
                              ][i]
                            : "—"}
                        </b>
                      </div>
                    ),
                  )}
                </section>
                <section className="card panel trend">
                  <div className="bar">
                    <h3>People in view</h3>
                    <small>{replay ? "Full replay" : "Recent samples"}</small>
                  </div>
                  <Chart
                    data={stats.map((r) => r.tracks.length)}
                    marker={replay ? time / (feed.duration || 1) : 1}
                  />
                  <div className="ends">
                    <span>{clock(stats[0]?.t ?? 0)}</span>
                    <span>{clock(stats.at(-1)?.t ?? 0)}</span>
                  </div>
                  <button className="link" onClick={() => go(1)}>
                    View analytics <ArrowRight />
                  </button>
                </section>
              </div>
            )}
          </div>
        </Insights>
        <section className="card panel tracks">
          <div className="bar">
            <h3>Active tracks</h3>
            <small>
              {replay
                ? "YOLOv8n · Recorded detections"
                : "YOLOv8n · Local inference"}
            </small>
          </div>
          <div className="table">
            <table>
              <thead>
                <tr>
                  {["Track", "Location", "Observed dwell", "Confidence"].map(
                    (t) => (
                      <th key={t}>{t}</th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {now.tracks.map((p) => (
                  <tr key={p.id}>
                    <td>#{String(p.id).padStart(2, "0")}</td>
                    <td>
                      <i className={"c" + (p.zone < 0 ? 2 : p.zone)} />
                      {["Queue", "Service"][p.zone] ?? "Outside zones"}
                    </td>
                    <td>
                      {seconds(now.t - p.since)}
                      {p.partial ? "+" : ""}
                    </td>
                    <td>{(p.box[4] * 100).toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!now.tracks.length && <p>No active detections</p>}
        </section>
      </div>
      {tab === 1 && (
        <>
          <Analytics stats={stats} replay={replay} />
          <History stats={stats} source={source.kind} />
        </>
      )}
      {tab === 2 && <Lab />}
      {tab === 3 && <Notes />}
      {(source.kind === "Phone" ||
        source.kind === "Webcam" ||
        second?.kind === "Webcam") &&
        tab !== 0 && (
          <div className="warning">
            Camera session open ·{" "}
            <button onClick={() => go(0)}>Return to monitor</button>
          </div>
        )}
    </>
  );
}
export function Metrics({
  values,
}: {
  values: [typeof Users, string, string | number, string][];
}) {
  return (
    <div className="metrics card">
      {values.map(([Icon, s, num, caption]) => (
        <div key={s}>
          <span>
            <Icon />
          </span>
          <section>
            <small>{s}</small>
            <strong>{num}</strong>
            <em>{caption}</em>
          </section>
        </div>
      ))}
    </div>
  );
}
export function Chart({
  data,
  other,
  marker,
}: {
  data: number[];
  other?: number[];
  marker?: number;
}) {
  const gradient = React.useId().replaceAll(":", "") + "fill";
  const max = Math.max(...data, ...(other ?? []), 1);
  const line = (d: number[]) =>
    d
      .map((n, i) =>
        [(i * 500) / Math.max(1, d.length - 1), 118 - (n * 110) / max].join(
          ",",
        ),
      )
      .join(" ");
  return (
    <div className="chart">
      <small>{max}</small>
      <small>0</small>
      <svg viewBox="0 0 500 120" preserveAspectRatio="none">
        <defs>
          <linearGradient id={gradient} x2="0" y2="1">
            <stop stopColor="var(--signal,#2870ff)" stopOpacity=".21" />
            <stop
              offset="1"
              stopColor="var(--signal,#2870ff)"
              stopOpacity=".01"
            />
          </linearGradient>
        </defs>
        {[8, 63, 118].map((y) => (
          <path
            key={y}
            d={"M0 " + y + "h500"}
            stroke="var(--line,#dae1ec)"
            strokeDasharray="5 4"
          />
        ))}
        {data.length > 0 && (
          <>
            <polygon
              points={"0,118 " + line(data) + " 500,118"}
              fill={"url(#" + gradient + ")"}
            />
            <polyline
              points={line(data)}
              fill="none"
              stroke="var(--signal,#2962ee)"
              strokeWidth="2.4"
              vectorEffect="non-scaling-stroke"
            />
            {other && (
              <polyline
                points={line(other)}
                fill="none"
                stroke="#069b84"
                strokeWidth="2.4"
                vectorEffect="non-scaling-stroke"
              />
            )}
            {marker !== undefined && (
              <path
                d={"M" + marker * 500 + " 0v120"}
                stroke="var(--ink,#172b51)"
                strokeWidth="2"
                strokeDasharray="5 3"
              />
            )}
          </>
        )}
      </svg>
    </div>
  );
}
export function Analytics({
  stats,
  replay,
}: {
  stats: Sample[];
  replay: boolean;
}) {
  const waits = stats.flatMap((r) => r.waits),
    services = stats.flatMap((r) => r.services);
  function download() {
    const csv = [
      "media_seconds,detected,queue,service,completed_waits,observed_service_exits",
      ...stats.map((r) =>
        [
          r.t,
          r.tracks.length,
          r.waiting,
          r.serving,
          r.waits.length,
          r.services.length,
        ].join(","),
      ),
    ].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = "queueiq-session.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  }
  return (
    <>
      <Metrics
        values={[
          [
            Activity,
            "Samples",
            stats.length,
            replay ? "Full replay" : "Up to 1,500 recent",
          ],
          [
            Users,
            "Peak queue",
            stats.length ? Math.max(...stats.map((r) => r.waiting)) : "—",
            "People",
          ],
          [
            Clock3,
            "95th percentile",
            waits.length ? seconds(percentile(waits, 0.95)) : "—",
            waits.length + " waits",
          ],
          [
            UserRoundCheck,
            "Mean service",
            services.length ? seconds(mean(services)) : "—",
            services.length + " observed exits",
          ],
        ]}
      />
      <section className="card panel">
        <div className="bar">
          <h3>Zone history</h3>
          <button disabled={!stats.length} onClick={download}>
            <Download /> Export CSV
          </button>
        </div>
        <p>
          <i className="blue" />
          Queue &nbsp; <i className="c1" />
          Service
        </p>
        <Chart
          data={stats.map((s) => s.waiting)}
          other={stats.map((s) => s.serving)}
        />
        <div className="ends">
          <span>{clock(stats[0]?.t || 0)}</span>
          <span>{clock(stats.at(-1)?.t || 0)}</span>
        </div>
        <p>
          Samples in chronological order. Detection gaps can affect counts. A
          dash means no complete observation was available.
        </p>
      </section>
    </>
  );
}
export function Lab() {
  const [rate, R] = useState(90),
    [service, S] = useState(120),
    [base, B] = useState(2),
    [proposed, P] = useState(4),
    [separate, split] = useState(false),
    [cost, setCost] = useState(150),
    [budget, setBudget] = useState(1200),
    [rush, U] = useState(false),
    [minute, M] = useState(30),
    [speed, pace] = useState(15),
    [closed, closeLast] = useState(false),
    [limit, setLimit] = useState(0),
    [playing, play] = useState(true);
  const patience = limit ? limit * 60 : Infinity;
  useEffect(() => {
    if (playing) {
      const id = setInterval(
        () => M((m) => (m >= 60 ? 0 : Math.min(60, m + speed / 300))),
        200,
      );
      return () => clearInterval(id);
    }
  }, [playing, speed]);
  const runs = useMemo(
    () =>
      Array.from({ length: 8 }, (_, i) =>
        simulate(rate, service, i + 1, 42, rush, false, patience),
      ),
    [rate, service, rush, patience],
  );
  const a = runs[base - 1],
    b = useMemo(
      () =>
        simulate(rate, service, proposed, 42, rush, separate, patience, closed),
      [rate, service, proposed, rush, separate, patience, closed],
    ),
    trials = useMemo(
      () =>
        Array.from({ length: 8 }, (_, i) =>
          Array.from({ length: 30 }, (_, j) => {
            const { p95, series } = simulate(
              rate,
              service,
              i + 1,
              42 + j,
              rush,
              separate,
              patience,
              closed,
            );
            return { p95, series };
          }),
        ),
      [rate, service, rush, separate, patience, closed],
    ),
    baselineTrials = useMemo(
      () =>
        separate || closed
          ? Array.from({ length: 30 }, (_, i) =>
              simulate(rate, service, base, 42 + i, rush, false, patience),
            )
          : trials[base - 1],
      [separate, closed, rate, service, base, rush, trials, patience],
    ),
    plan = staffing(trials, cost, budget),
    target = plan.best?.counters,
    chosen = plan.rates[proposed - 1];
  const scenario = {
    Budget: budget,
    "Counter break (minutes)": closed ? 10 : 0,
    Recommended: target ?? null,
    "Arrivals per hour": rate,
    "Mean service (s)": service,
    "Baseline counters": base,
    "Proposed counters": proposed,
    "Baseline wait (s)": Math.round(a.avg),
    "Proposed wait (s)": Math.round(b.avg),
    Completed: b.done,
    "Hourly cost": chosen.spend,
    "Target hits out of 30": chosen.hits,
  };
  return (
    <>
      <Metrics
        values={[
          [Users, "Arrivals", b.people.length, "Simulated hour"],
          [Clock3, "Baseline wait", seconds(a.avg), base + " counters"],
          [Clock3, "Proposed wait", seconds(b.avg), proposed + " counters"],
          [UserRoundCheck, "Served by close", b.done, "Proposed plan"],
        ]}
      />

      <div className="grid lab">
        <section className="card panel">
          <div className="bar">
            <h3>Scenario controls</h3>
            <SaveReport
              make={() => ({
                source: "Simulation",
                summary: scenario,
                csv: [
                  "minute,baseline_queue,proposed_queue",
                  ...a.series.map((n, i) => [i, n, b.series[i]].join(",")),
                ].join("\n"),
              })}
            />
            <SlidersHorizontal />
          </div>
          {import.meta.env.MODE === "showcase" && (
            <div className="labTools">
              <button
                onClick={() => {
                  R(90);
                  S(120);
                  B(2);
                  P(4);
                  split(false);
                  setCost(150);
                  setBudget(1200);
                  U(false);
                  closeLast(false);
                  setLimit(0);
                  M(0);
                }}
              >
                Reset scenario
              </button>
              <span>{chosen.hits}/30 hours on target</span>
            </div>
          )}
          {(
            [
              [rate, R, "Arrivals / hour", 10, 180],
              [service, S, "Mean service (sec)", 30, 300],
              [base, B, "Baseline counters", 1, 8],
              [proposed, P, "Proposed counters", 1, 8],
              [cost, setCost, "Hourly cost per counter (₹)", 50, 500],
              [budget, setBudget, "Hourly budget (₹)", 100, 4000],
            ] as const
          ).map(([n, set, label, min, max]) => (
            <label key={label}>
              {label}
              <b>{n}</b>
              <input
                type="range"
                min={min}
                max={max}
                value={n}
                onChange={(e) => set(+e.target.value)}
              />
            </label>
          ))}
          {import.meta.env.MODE !== "showcase" && <Calibration apply={S} />}
          <HistoryInput
            apply={(a, b, c) => {
              R(a);
              S(b);
              setLimit(c);
              U(false);
            }}
          />
          <label>
            <input
              type="checkbox"
              checked={closed}
              onChange={(e) => closeLast(e.target.checked)}
            />
            Last proposed counter takes no new starts in minutes 20–29
          </label>
          <label>
            Leave after{" "}
            <select
              aria-label="Customer patience"
              value={limit}
              onChange={(e) => setLimit(+e.target.value)}
            >
              {Array.from(new Set([0, 2, 5, 10, 15, 30, limit]))
                .sort((a, b) => a - b)
                .map((v) => (
                  <option value={v} key={v}>
                    {v ? v + " minutes" : "No limit"}
                  </option>
                ))}
            </select>
          </label>
          <small>
            Average waits cover served visitors. Anyone who leaves counts as a
            missed staffing target.
          </small>
          <label>
            <input
              type="checkbox"
              checked={rush}
              onChange={(e) => U(e.target.checked)}
            />{" "}
            Double arrivals in minutes 20–29
          </label>
          <label>
            <input
              type="checkbox"
              checked={separate}
              onChange={(e) => split(e.target.checked)}
            />{" "}
            Separate lines for proposed plan
          </label>
          <small>
            {separate
              ? "Customers join the shortest line including the person at service. Ties go to the lowest counter number."
              : "All counters draw from one shared line."}
          </small>
          <button
            onClick={() => {
              R(90);
              S(120);
              B(2);
              P(4);
              U(false);
              split(false);
              setLimit(0);
              closeLast(false);
              pace(15);
              setCost(150);
              setBudget(1200);
              M(0);
            }}
          >
            <RotateCcw /> Reset scenario
          </button>
        </section>
        <section className="card panel">
          <div className="bar">
            <h3>People waiting</h3>
            <small>Simulation · 60 min</small>
          </div>
          <p>
            <i className="blue" />
            Baseline &nbsp; <i className="c1" />
            Proposed
          </p>
          <Chart data={a.series} other={b.series} marker={minute / 60} />
          <div className="controls">
            <button
              title={playing ? "Pause simulation" : "Play simulation"}
              onClick={() => play(!playing)}
            >
              {playing ? <Pause /> : <Play />}
            </button>
            <input
              type="range"
              aria-label="Minute"
              max={60}
              step={1 / 60}
              value={minute}
              onChange={(e) => {
                play(false);
                M(+e.target.value);
              }}
            />{" "}
            {clock(minute * 60)}{" "}
            <select
              aria-label="Simulation speed"
              value={speed}
              onChange={(e) => pace(+e.target.value)}
            >
              {[1, 5, 15, 30, 60].map((v) => (
                <option value={v} key={v}>
                  {v}×
                </option>
              ))}
            </select>
          </div>
          <Twin
            people={b.people}
            n={proposed}
            separate={separate}
            t={minute * 60}
          />
          <div className="tip">
            <div>
              <b>₹{chosen.spend} / hour</b> ·{" "}
              {chosen.spend > budget
                ? "₹" + (chosen.spend - budget) + " over budget"
                : "₹" + (budget - chosen.spend) + " remaining"}{" "}
              · Target met in {chosen.hits}/30 runs
            </div>
            {target ? (
              <>
                <b>
                  {target} {target === 1 ? "counter" : "counters"} at ₹
                  {target * cost}/hour
                </b>{" "}
                is the lowest-cost plan keeping the 95th percentile wait within
                five minutes in at least 27 of 30 simulated hours.{" "}
                <button onClick={() => P(target)}>
                  Apply plan <ArrowRight />
                </button>
              </>
            ) : (
              <>
                {plan.minimum
                  ? "The lowest-cost plan hitting the target costs ₹" +
                    plan.minimum.spend +
                    "/hour."
                  : "No plan up to eight counters meets the target in 27 of 30 hours."}{" "}
                {plan.fallback ? (
                  <button onClick={() => P(plan.fallback!.counters)}>
                    Use best affordable plan · {plan.fallback.counters} counters
                    ({plan.fallback.hits}/30)
                  </button>
                ) : (
                  "Budget cannot cover one counter."
                )}
              </>
            )}
          </div>
        </section>
      </div>
      <Assistant
        simulation
        read={() => ({ source: "Simulation", summary: scenario })}
      />
      <section className="card panel archive">
        <div className="bar">
          <h3>Queue projections</h3>
          <small>30 simulated hours per plan</small>
        </div>
        <p>
          People waiting at each point after opening. The range spans the 10th
          to 90th percentiles across the proposed plan’s runs.
        </p>
        <div className="table">
          <table>
            <thead>
              <tr>
                <th>Time</th>
                <th>Baseline median</th>
                <th>Proposed median</th>
                <th>Proposed range</th>
                <th>10+ waiting</th>
              </tr>
            </thead>
            <tbody>
              {[5, 15, 30, 60].map((m) => {
                const first = baselineTrials.map((r) => r.series[m]),
                  next = trials[proposed - 1].map((r) => r.series[m]);
                return (
                  <tr key={m}>
                    <td>+{m} min</td>
                    <td>{percentile(first, 0.5)}</td>
                    <td>{percentile(next, 0.5)}</td>
                    <td>
                      {percentile(next, 0.1)} – {percentile(next, 0.9)}
                    </td>
                    <td>{next.filter((n) => n >= 10).length} / 30 runs</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
      <p>
        Chart and totals use seed 42. The proposed plan hits the five-minute p95
        goal in {trials[proposed - 1].filter((n) => n.p95 <= 300).length} of 30
        trials (seeds 42–71). The baseline always uses a shared line. Both plans
        use the same random arrivals and uniformly distributed service times.
        Mean waits include customers arriving within the hour who receive
        service, even if served later. This is not a forecast from the video.
      </p>
    </>
  );
}
function Notes() {
  const [report, setReport] = useState<ReturnType<typeof benchmark>>();
  useEffect(() => {
    fetch("/replay.json")
      .then((r) => r.json())
      .then(benchmark)
      .then(setReport)
      .catch(() => setReport(undefined));
  }, []);
  return (
    <section className="card panel notes">
      {report && (
        <article>
          <h3>Clinic replay · Count benchmark</h3>
          <p>
            Mean absolute error <b>{report.mae.toFixed(2)} people per frame</b>{" "}
            · Signed bias {report.bias.toFixed(2)}. This covers 13 visually
            reviewed frames from one clip, including a heavily occluded visitor.
            These provisional reference counts need independent review. They do
            not measure queue accuracy.
          </p>
          <details>
            <summary>Inspect frame counts</summary>
            <table>
              <thead>
                <tr>
                  <th>Frame</th>
                  <th>Reference</th>
                  <th>Detected</th>
                  <th>Error</th>
                </tr>
              </thead>
              <tbody>
                {report.rows.map((r) => (
                  <tr key={r.frame}>
                    <td>{r.frame}</td>
                    <td>{r.expected}</td>
                    <td>{r.detected}</td>
                    <td>{r.error}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </article>
      )}
      {[
        [
          "Source and privacy",
          "Replay uses the existing reception clip and YOLOv8n detections sampled every sixth frame. Local uploads and webcam images go to the loopback server for inference. The app does not save those frames. Select replay to end camera access.",
        ],
        [
          "Detection and tracking",
          "New IDs require 45% confidence. Established tracks can use 35–45% detections when overlap is strong. Short-term two-axis motion helps reconnect IDs across gaps. Occlusions, motion and missing frames can split or swap IDs. Confidence is a model score, not measured accuracy. Heat shows the last 80 samples.",
        ],
        [
          "Zone measurements",
          "Use the dashed square to draw two non-overlapping regions. The bottom centre of a detection determines occupancy. Suggest queue looks for three or more aligned people with little movement for two seconds. Review suggested areas before applying. Configure each feed separately. Occupancy alone cannot establish intent or staffing.",
        ],
        [
          "Wait and service",
          "Queue to service measures observed waiting. Service to outside measures service dwell. First sightings inside a zone, lost tracks and visits shorter than one second are excluded from duration results. A plus marks an incomplete start. A geometric transition can be noisy.",
        ],
        [
          "Validation status",
          "Local prototype. No independent ground truth or production accuracy claims yet. Simulation uses synthetic demand. See docs/EVALUATION.md for the benchmark protocol.",
        ],
      ].map(([h, p]) => (
        <article key={h}>
          <h3>{h}</h3>
          <p>{p}</p>
        </article>
      ))}
    </section>
  );
}
class Recovery extends React.Component<
  React.PropsWithChildren,
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="recovery" role="alert">
        <h1>This view could not load</h1>
        <p>
          Reload to retry, or open the simulated desk without a camera. Unsaved
          changes in this view may be lost.
        </p>
        <button className="primary" onClick={() => location.reload()}>
          Reload
        </button>
        <button
          onClick={() => {
            location.hash = "animated";
            location.reload();
          }}
        >
          Open simulated desk
        </button>
      </main>
    );
  }
}
createRoot(document.getElementById("root")!).render(
  import.meta.env.MODE === "showcase" ? (
    <Recovery>
      <Recruiter />
    </Recovery>
  ) : (
    <App />
  ),
);
