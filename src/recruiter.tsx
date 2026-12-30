import { Evidence } from "./Evidence";
import { Readout } from "./Replay";
import { Find } from "./Find";
import {
  LayoutGrid,
  BookOpen,
  PanelLeftClose,
  PanelLeftOpen,
  Film,
  Waypoints,
} from "lucide-react";
import { Menu, X } from "lucide-react";
import { Library, ReportButton } from "./Library";
import { Tour } from "./Tour";
import { PilotPanel } from "./PilotPanel";
import { Vision } from "./Vision";
import { Clinic, Validation } from "./Clinic";
import { BrowserAI } from "./BrowserAI";
import "./queues.css";
import { Challenge } from "./Challenge";
import { Forecast } from "./ForecastLab";
import { Building2, ChartSpline, Trophy, Ticket, Camera } from "lucide-react";
import { Insights } from "./Insights";
import React, { useState, useMemo, useEffect } from "react";
import {
  Play,
  Pause,
  ArrowRight,
  FlaskConical,
  MonitorPlay,
  Info,
  ArrowUpRight,
} from "lucide-react";
import { mean, tracker, type Box, type Sample } from "./domain";
import { Analytics, Lab, Chart } from "./main";
import "./showcase.css";

const queueEnabled = !!import.meta.env.VITE_SUPABASE_URL;
const Enterprise = React.lazy(() =>
  import("./Enterprise").then((m) => ({ default: m.Enterprise })),
);
const Queues = React.lazy(() =>
  import("./Queues").then((m) => ({ default: m.Queues })),
);
const tabs = [
  "Tracking demo",
  "Live AI",
  "Simulation lab",
  "Project notes",
  queueEnabled ? "Queues" : null,
  "Beat the AI",
  "Forecasts",
  queueEnabled ? "Operations" : null,
];
const icons = [
  MonitorPlay,
  Camera,
  FlaskConical,
  Info,
  Ticket,
  Trophy,
  ChartSpline,
  Building2,
];
function makeRun(gap: number, cycle = 10) {
  const step = tracker([
    [0.18, 0.56, 0.58, 0.22],
    [0.76, 0.56, 0.15, 0.22],
  ]);
  // Fixed service cycle. People walk to the next open position in a single line.
  const people: number[] = [];
  return Array.from({ length: 1201 }, (_, k) => {
    const t = k / 10;
    if (k % (10 * gap) === 0) people.push(0.035);
    let front = 1.2;
    const boxes: Box[] = [];
    people.forEach((v, i) => {
      const exit = t >= i * cycle + 16;
      const x = Math.min(v + 0.012, exit ? 1.2 : Math.min(0.837, front - 0.09));
      people[i] = x;
      front = x;
      if (x <= 1.04 && x >= 0)
        boxes.push([x - 0.035, 0.467, 0.07, 0.233, 0.98]);
    });
    if (t % 21 < 10)
      boxes.push([0.97 - (t % 21) * 0.099, 0.116, 0.07, 0.233, 0.96]);
    return step({ t, boxes });
  });
}
const stamp = (n: number) =>
  String(Math.floor(n / 60)).padStart(2, "0") +
  ":" +
  String(Math.floor(n % 60)).padStart(2, "0");
function Floor({ now }: { now: Sample }) {
  return (
    <svg
      className="map"
      viewBox="0 0 900 410"
      aria-label="Generated overhead scene with tracked people in queue, at the counter and walking past"
      role="img"
    >
      <defs>
        <pattern id="grid" width="36" height="36" patternUnits="userSpaceOnUse">
          <path d="M36 0H0V36" fill="none" stroke="#273e60" />
        </pattern>
      </defs>
      <rect width="900" height="410" fill="url(#grid)" />
      <path d="M35 165H867M35 338H867" stroke="#445c80" strokeWidth="3" />
      <text x="42" y="44">
        WALKWAY
      </text>
      <path
        d="M842 37h-80l10 -8m-10 8 10 8"
        fill="none"
        stroke="#90acd5"
        strokeWidth="2"
      />
      <rect
        x="162"
        y="187"
        width="522"
        height="128"
        rx="12"
        fill="#ffc85410"
        stroke="#fcb94d"
        strokeDasharray="8 7"
        strokeWidth="2"
      />
      <rect
        x="684"
        y="187"
        width="135"
        height="128"
        rx="12"
        fill="#1ae3be16"
        stroke="#28dec4"
        strokeWidth="2"
      />
      <rect x="824" y="192" rx="10" width="43" height="123" fill="#207a74" />
      <text x="845" y="254" textAnchor="middle" transform="rotate(-90 845 254)">
        DESK
      </text>
      <path
        d="M44 254H125l-12 -10m12 10 -12 10"
        fill="none"
        stroke="#87a5cb"
        strokeWidth="3"
      />
      <text x="42" y="380">
        ENTRY
      </text>
      <text x="190" y="380" style={{ fill: "#ffcb6a" }}>
        QUEUE · {now.waiting}
      </text>
      <text x="684" y="380" style={{ fill: "#49f1d1" }}>
        SERVICE · {now.serving}
      </text>
      {now.tracks.map(({ box: [x, y, w, h], zone, id }) => {
        const c = zone === 0 ? "#ffbe4a" : zone === 1 ? "#35dbbd" : "#91b7ff";
        return (
          <g
            key={id}
            transform={
              "translate(" +
              (x + w / 2) * 900 +
              " " +
              (y + h * 0.63) * 410 +
              ")"
            }
          >
            <rect
              x="-30"
              y="-39"
              width="60"
              height="76"
              rx="9"
              stroke={c}
              strokeWidth="2"
              fill={c + "10"}
            />
            <ellipse rx="12" ry="22" cx="-3" cy="6" fill={c} />
            <circle
              r="13"
              cy="6"
              cx="4"
              fill="#f1cfb1"
              stroke="#122444"
              strokeWidth="3"
            />
            <text y="-18" textAnchor="middle" style={{ fill: c, fontSize: 16 }}>
              #{id}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
function Demo({ open }: { open: () => void }) {
  const [gap, set] = useState(7),
    [index, tick] = useState(452),
    [playing, play] = useState(true);
  const [cycle, serve] = useState(10);
  const rows = useMemo(() => makeRun(gap, cycle), [gap, cycle]);
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => tick((i) => (i + 2) % 1201), 100);
    return () => clearInterval(id);
  }, [playing]);
  const now = rows[index],
    past = rows.slice(0, index + 1),
    waits = past.flatMap((r) => r.waits),
    service = past.flatMap((r) => r.services);
  return (
    <>
      <Insights
        source="Animation"
        rows={past}
        zones={[
          [0.18, 0.56, 0.58, 0.22],
          [0.76, 0.56, 0.15, 0.22],
        ]}
      >
        <div className="deskView synthetic">
          <div className="monitorStage">
            <section className="card feed">
              <div className="bar">
                <select
                  aria-label="Synthetic service scenario"
                  value={cycle}
                  onChange={(e) => serve(+e.target.value)}
                >
                  {[
                    "Market",
                    "Airport",
                    "Clinic",
                    "Canteen",
                    "Bank",
                    "Station",
                  ].map((name, i) => (
                    <option key={name} value={8 + i}>
                      {name} · {8 + i}s
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Arrival pattern"
                  value={gap}
                  onChange={(e) => set(+e.target.value)}
                >
                  <option value="12">Quiet · every 12s</option>
                  <option value="7">Busy · every 7s</option>
                  <option value="5">Rush · every 5s</option>
                </select>
              </div>
              <div className="screen">
                <Floor now={now} />
              </div>
              <div className="controls">
                <button
                  aria-label={playing ? "Pause" : "Play"}
                  onClick={() => play(!playing)}
                >
                  {playing ? <Pause /> : <Play />}
                </button>
                <code>{stamp(now.t)}</code>
                <input
                  aria-label="Scene time"
                  type="range"
                  max={1200}
                  value={index}
                  onChange={(e) => {
                    tick(+e.target.value);
                    play(false);
                  }}
                />
                <code>02:00</code>
                <b>2×</b>
              </div>
            </section>
          </div>
          <div className="side inspector">
            <Readout time={now.t} now={now} waits={waits} />
            <section className="card panel trend">
              <h3>Queue length</h3>
              <Chart
                data={rows.filter((_, i) => i % 10 === 0).map((r) => r.waiting)}
                marker={index / 1200}
              />
              <div className="ends">
                <span>00:00</span>
                <span>02:00</span>
              </div>
              <div className="row">
                Mean service time
                <b>{service.length ? mean(service).toFixed(1) + "s" : "—"}</b>
              </div>
            </section>
            <section className="card panel comparePlan">
              <h3>Would another counter help?</h3>
              <p>
                {gap < cycle
                  ? "Arrivals are faster than this desk can serve."
                  : "This desk can keep up at the current pace."}{" "}
                Compare staffing costs across 30 simulated hours.
              </p>
              <button className="link" onClick={open}>
                Open simulation lab <ArrowRight />
              </button>
            </section>
          </div>
        </div>
      </Insights>
      <details className="card panel archive">
        <summary>Full run analytics and CSV</summary>
        <Analytics stats={rows} replay={true} />
      </details>
    </>
  );
}
function Notes() {
  const doc = React.useRef<HTMLElement>(null);
  const [titles, list] = useState<HTMLHeadingElement[]>([]);
  useEffect(() => {
    list(Array.from(doc.current!.querySelectorAll("h3")));
  }, []);
  return (
    <div className="guide">
      <aside>
        <h3>On this page</h3>
        {titles.map((target, i) => (
          <button
            key={i}
            onClick={() => {
              target.tabIndex = -1;
              target.focus({ preventScroll: true });
              target.scrollIntoView({ block: "start" });
            }}
          >
            {target.textContent?.split(" · ")[0]}
          </button>
        ))}
      </aside>
      <section ref={doc} className="card panel notes">
        <Evidence />
        <Vision />
        <PilotPanel />
        <Validation />
        {[
          [
            "What you can try here",
            "The default clinic video streams from the original GitHub repository. Switch to Animated scene to change arrival rates. Synthetic bounding boxes enter the same TypeScript tracking and zone logic used by the local application. Live AI uses YOLOX-Nano with ONNX Runtime Web and processes webcam or video pixels on this device. The tracking demo needs no permissions.",
          ],
          [
            "How the local application works",
            "A Python FastAPI worker runs YOLOv8n on video or webcam frames. Motion prediction and box overlap maintain temporary IDs. Each person’s bottom centre determines polygon occupancy. The local edition also supports WebRTC phone pairing, two feeds and opt-in SQLite snapshots.",
          ],
          [
            "How waiting is measured",
            "Time from entering the queue to reaching service is recorded separately from time at the desk. A person first seen in a zone has an unknown start time. Lost tracks are excluded from completed durations. Detection and intent can differ.",
          ],
          [
            "Measured limitation · 1.08 people per frame",
            "The following result covers the local YOLOv8n model only. A local check of 13 visually reviewed frames from one reception clip produced a mean absolute count error of 1.08 people, with a signed bias of −1.08. Occlusion contributed to missed people. These provisional labels do not establish general accuracy or wait prediction performance.",
          ],
          [
            "Simulation assumptions",
            "Each plan uses the same 30 random seeds, Poisson arrivals and uniformly distributed service durations from half to 1.5 times the configured mean. The objective is the least expensive plan within budget where at least 95% of arrivals begin service within five minutes in 27 of 30 trials. Walkouts are treated as misses. Results are illustrative.",
          ],
        ].map(([h, p]) => (
          <article key={h}>
            <h3>{h}</h3>
            <p>{p}</p>
          </article>
        ))}
      </section>
    </div>
  );
}
const groups = [
  { name: "Monitor", ids: [0, 1, 7, 4] },
  { name: "Plan", ids: [6, 2, 5] },
  { name: "Explore", ids: [3, 8] },
];
export function Recruiter() {
  const [compact, collapse] = useState(
    () => localStorage.getItem("queueiq.compact") === "1",
  );
  const [expanded, expand] = useState(false);
  const nav = React.useRef<HTMLElement>(null);
  const [real, show] = useState(location.hash !== "#animated");
  const route = () =>
    queueEnabled && /^#(join\/|queues)/.test(location.hash)
      ? 4
      : queueEnabled && location.hash === "#operations"
        ? 7
        : location.hash === "#tour"
          ? 8
          : location.hash === "#lab"
            ? 2
            : location.hash === "#forecasts"
              ? 6
              : location.hash === "#benchmarks"
                ? 3
                : location.hash === "#challenge"
                  ? 5
                  : location.hash === "#live" || location.hash === "#wall"
                    ? 1
                    : 0;
  const [tab, select] = useState(route);
  const [fragment, hash] = useState(location.hash);
  useEffect(() => {
    function change() {
      if (location.hash === "#animated" || !location.hash) show(!location.hash);
      hash(location.hash);
      select(route());
    }
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  useEffect(() => {
    if (!expanded && nav.current && window.innerWidth <= 960) {
      const bar = nav.current;
      const current = bar.querySelector('[aria-pressed="true"]');
      if (current)
        bar.scrollLeft +=
          current.getBoundingClientRect().left -
          bar.getBoundingClientRect().left -
          12;
    }
  }, [tab, expanded]);
  function go(i: number) {
    expand(false);
    history.pushState(
      null,
      "",
      i === 8
        ? "#tour"
        : i === 7
          ? "#operations"
          : i === 2
            ? "#lab"
            : i === 6
              ? "#forecasts"
              : i === 3
                ? "#benchmarks"
                : i === 5
                  ? "#challenge"
                  : i === 1
                    ? "#live"
                    : i === 4
                      ? "#queues"
                      : real
                        ? location.pathname
                        : "#animated",
    );
    hash(location.hash);
    select(i);
    window.scrollTo(0, 0);
  }
  return (
    <>
      <Library>
        <div className={"studio" + (compact ? " compact" : "")} data-page={tab}>
          <header className="rail">
            <div className="brandbar">
              <button
                className="wordmark"
                aria-label="QueueIQ"
                onClick={() => go(0)}
              >
                <svg viewBox="0 0 40 40" fill="none" aria-hidden="true">
                  <path
                    fill="#225ce4"
                    fillRule="evenodd"
                    d="M4 4H36V28H28V12H12V28H20V36H4Z"
                  />
                  <path fill="#69a3ff" d="M18 18H26L38 36H30Z" />
                </svg>
                <span>QueueIQ</span>
              </button>
              <button
                className="railToggle"
                title={
                  compact ? "Show navigation labels" : "Hide navigation labels"
                }
                aria-label={
                  compact ? "Expand navigation" : "Collapse navigation"
                }
                onClick={() => {
                  localStorage.setItem("queueiq.compact", compact ? "0" : "1");
                  collapse(!compact);
                }}
              >
                {compact ? <PanelLeftOpen /> : <PanelLeftClose />}
              </button>
              <Find pages={[...tabs, "Product tour"]} go={go} />
              <div className="mobileReports">
                <ReportButton />
                <button
                  aria-label="All sections"
                  aria-expanded={expanded}
                  onClick={() => expand(!expanded)}
                >
                  {expanded ? <X /> : <Menu />}
                </button>
              </div>
            </div>
            <nav aria-label="Workspace" ref={nav} data-open={expanded}>
              {groups.map((group) => (
                <div key={group.name}>
                  <small>{group.name}</small>
                  {group.ids.map((i) => {
                    const name = i === 8 ? "Product tour" : tabs[i];
                    if (!name) return null;
                    const Icon = i === 8 ? BookOpen : icons[i];
                    return (
                      <button
                        key={i}
                        aria-label={name}
                        title={name}
                        aria-pressed={tab === i}
                        onClick={() => go(i)}
                      >
                        <Icon />
                        <span>{name}</span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </nav>
            <div className="reportSlot">
              <ReportButton />
            </div>
          </header>
          <div className="work">
            <main>
              {tab === 8 ? (
                <Tour go={go} />
              ) : (
                <>
                  <div className="heading">
                    <div>
                      {tab === 0 && (
                        <LayoutGrid className="monitorMark" size={18} />
                      )}
                      <h1>
                        {
                          [
                            real ? "Clinic reception" : "Simulated desk",
                            "Live AI monitor",
                            "Simulation lab",
                            "How QueueIQ works",
                            "Virtual queues",
                            "Beat the AI",
                            "Demand & wait forecasts",
                            "Operations centre",
                          ][tab]
                        }
                      </h1>
                      {tab !== 0 && (
                        <p>
                          {
                            [
                              real
                                ? "Watch a reception queue, inspect track IDs or try your own video."
                                : "Change the arrival rate to see a line form. Follow each ID from entry to service.",
                              "Analyse your own video or webcam with YOLOX-Nano in this browser.",
                              "Test how many counters can meet a five-minute wait target within budget.",
                              "Tracking, measurement and validation.",
                              "Join from your phone or manage a line from the desk.",
                              "Balance staffing costs and wait times against a simulation optimiser.",
                              "Train and evaluate models in your browser using sample data or your own history.",
                              "Monitor queue capacity across sites, compare performance and manage your team.",
                            ][tab]
                          }
                        </p>
                      )}
                    </div>
                    {tab === 0 && (
                      <div className="bar">
                        <div className="switcher">
                          <button
                            aria-pressed={real}
                            onClick={() => {
                              show(true);
                              history.replaceState(null, "", location.pathname);
                            }}
                          >
                            <Film />
                            Clinic video
                          </button>
                          <button
                            aria-pressed={!real}
                            onClick={() => {
                              show(false);
                              history.replaceState(null, "", "#animated");
                            }}
                          >
                            <Waypoints />
                            Animated scene
                          </button>
                        </div>
                        <button className="primary" onClick={() => go(1)}>
                          <Camera />
                          Try live AI
                        </button>
                      </div>
                    )}
                  </div>
                  {tab === 0 ? (
                    <>
                      {real ? (
                        <Clinic open={() => go(2)} />
                      ) : (
                        <Demo open={() => go(2)} />
                      )}
                    </>
                  ) : tab === 1 ? (
                    <BrowserAI />
                  ) : tab === 2 ? (
                    <Lab />
                  ) : tab === 7 ? (
                    <React.Suspense fallback={<p>Connecting…</p>}>
                      <Enterprise />
                    </React.Suspense>
                  ) : tab === 6 ? (
                    <Forecast />
                  ) : tab === 5 ? (
                    <Challenge />
                  ) : tab === 4 ? (
                    <React.Suspense fallback={<p>Loading queues…</p>}>
                      <Queues key={fragment} />
                    </React.Suspense>
                  ) : (
                    <Notes />
                  )}
                </>
              )}
              <footer>
                <span>QueueIQ</span>
                <a
                  href="https://github.com/rushilamla/smart-queue-monitor"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  GitHub <ArrowUpRight />
                </a>
              </footer>
            </main>
          </div>
        </div>
      </Library>
    </>
  );
}
