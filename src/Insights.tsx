import { FloorView } from "./FloorView";
import { Assistant } from "./Assistant";
import { SaveReport } from "./Library";
import { snapshot, type Draft } from "./reports";
import React, { useId, useMemo, useState } from "react";
import {
  Bell,
  TriangleAlert,
  Download,
  Route,
  ChartNoAxesCombined,
} from "lucide-react";
import { type Sample, type Zone } from "./domain";
import { vertices } from "./geometry";
import { insights, paths } from "./flowStats";
import { clock } from "./feed";
import "./insights.css";
const colors = [
  "#67dcff",
  "#bb9bff",
  "#ffa693",
  "#70e8bb",
  "#ffda76",
  "#a0baff",
];
const coords = (points: number[][]) =>
  points.map(([x, y]) => x * 800 + "," + y * 385).join(" ");
const sec = (value: number | null) =>
  value === null ? "—" : value.toFixed(1) + "s";

function Flow({ rows, zones }: { rows: Sample[]; zones: Zone[] }) {
  const [span, set] = useState(15),
    [filter, select] = useState(0);
  const segments = useMemo(() => paths(rows, span), [rows, span]);
  const ids = Array.from(new Set(segments.map((s) => s.id))).sort(
    (a, b) => a - b,
  );
  const chosen = ids.includes(filter) ? filter : 0;
  const uid = useId().replace(/:/g, "");
  return (
    <section className="card panel">
      <div className="bar">
        <h3>
          <Route />
          Movement flow
        </h3>
        <select
          aria-label="Trail duration"
          value={span}
          onChange={(e) => set(+e.target.value)}
        >
          {[5, 15, 30, 60].map((v) => (
            <option key={v} value={v}>
              Last {v}s
            </option>
          ))}
        </select>
      </div>
      <svg
        className="flowmap"
        viewBox="0 0 800 385"
        role="img"
        aria-label="Camera view with movement arrows and last observed positions"
      >
        <defs>
          <pattern
            id={uid + "grid"}
            width="40"
            height="35"
            patternUnits="userSpaceOnUse"
          >
            <path d="M40 0H0V35" fill="none" stroke="#243c5c" />
          </pattern>
          {colors.map((c, i) => (
            <marker
              key={c}
              id={uid + i}
              markerWidth="5"
              markerHeight="5"
              refX="4"
              refY="2.5"
              orient="auto"
            >
              <path d="M0 0L5 2.5L0 5Z" fill={c} />
            </marker>
          ))}
        </defs>
        <rect width="800" height="385" fill={"url(#" + uid + "grid)"} />
        {zones.map((z, i) => (
          <polygon
            key={i}
            points={coords(vertices(z))}
            fill={i ? "#2ad7bf22" : "#ffb84520"}
            stroke={i ? "#2ad7bf" : "#ffb845"}
            strokeDasharray="8 5"
            strokeWidth="2"
          />
        ))}
        {segments.map(({ id, points }, i) => {
          if (chosen && id !== chosen) return null;
          const [x, y] = points.at(-1)!,
            index = id % colors.length,
            c = colors[index];
          const tail = points
            .slice(0, -1)
            .reverse()
            .find(([a, b]) => Math.hypot((x - a) * 800, (y - b) * 385) > 22);
          return (
            <g key={i}>
              <title>Track #{id}</title>
              <polyline
                points={coords(points)}
                stroke={c}
                strokeWidth="3"
                strokeLinejoin="round"
                fill="none"
                opacity=".72"
              />
              {tail && (
                <polyline
                  points={coords([tail, [x, y]])}
                  fill="none"
                  stroke={c}
                  strokeWidth="4"
                  markerEnd={"url(#" + uid + index + ")"}
                />
              )}
              <circle cx={800 * x} cy={385 * y} r={tail ? 4 : 7} fill={c} />
              <text
                x={Math.max(8, Math.min(x * 800 + 9, 733))}
                y={Math.max(24, y * 385 - 10)}
                fontSize="21"
                fontWeight={650}
                fill={c}
                stroke="#102340"
                strokeWidth="4"
                paintOrder="stroke"
              >
                #{id}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="bar">
        <select
          aria-label="Focus track"
          value={chosen}
          onChange={(e) => select(+e.target.value)}
        >
          <option value={0}>All tracks</option>
          {ids.map((id) => (
            <option key={id} value={id}>
              Track #{id}
            </option>
          ))}
        </select>
        <small>{ids.length} IDs in window</small>
      </div>
      <p>
        Arrows show movement in the camera view. Dots mark last positions. Amber
        outlines the queue and teal marks service.
      </p>
      <FloorView
        zone={zones[0]}
        tracks={segments.filter((s) => !chosen || s.id === chosen)}
      />
    </section>
  );
}

export function Insights({
  rows,
  zones,
  children,
  initial = 3,
  source = "Clinic",
}: {
  rows: Sample[];
  zones: Zone[];
  children: React.ReactNode;
  initial?: number;
  source?: Draft["source"];
}) {
  const [threshold, limit] = useState(initial),
    [hold, delay] = useState(3),
    [ack, mark] = useState<number | null>(null);
  const data = useMemo(
    () => insights(rows, threshold, hold),
    [rows, threshold, hold],
  );
  const { incidents, active, start } = data;
  const now = rows.at(-1);
  const seen = active && ack === active.raised;
  React.useEffect(() => {
    if (!active) mark(null);
  }, [active?.raised]);
  const state = !now
    ? "Awaiting frames"
    : active
      ? seen
        ? "Acknowledged"
        : "Congestion detected"
      : start !== undefined
        ? "Above threshold · monitoring"
        : "Below threshold";
  function exportLog() {
    const csv = [
      "start_seconds,alert_seconds,last_seconds,peak_queue,state,threshold,hold_seconds",
      ...incidents.map((i) =>
        [i.start, i.raised, i.end, i.peak, i.state, threshold, hold].join(","),
      ),
    ].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = "queueiq-incidents.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  return (
    <>
      {children}
      <section
        className={
          "card alertBar " +
          (active && !seen ? "hot" : start !== undefined ? "watch" : "")
        }
      >
        <div role={active && !seen ? "alert" : "status"}>
          {active ? <TriangleAlert /> : <Bell />}
          <b>{state}</b>
        </div>
        {active && (
          <span>
            Since {clock(active.start)} · Peak {active.peak}
          </span>
        )}
        {active && !seen && (
          <button onClick={() => mark(active.raised)}>Acknowledge</button>
        )}
        <div className="rules">
          <label>
            Alert at{" "}
            <select
              aria-label="Queue threshold"
              value={threshold}
              onChange={(e) => {
                limit(+e.target.value);
                mark(null);
              }}
            >
              {Array.from({ length: 50 }, (_, i) => (
                <option key={i} value={i + 1}>
                  {i + 1} {i ? "people" : "person"}
                </option>
              ))}
            </select>
          </label>
          <label>
            for{" "}
            <select
              aria-label="Alert delay"
              value={hold}
              onChange={(e) => {
                delay(+e.target.value);
                mark(null);
              }}
            >
              {[1, 3, 5, 10, 15, 30, 60].map((s) => (
                <option key={s} value={s}>
                  {s}s
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>
      <Assistant
        key={source}
        read={() => ({
          source,
          summary: {
            ...snapshot(rows, source, threshold, hold).summary,
            Waiting: now?.waiting ?? null,
            Active: +!!active,
          },
        })}
      />
      <div className="grid analysisGrid">
        <Flow rows={rows} zones={zones} />
        <section className="card panel">
          <div className="bar">
            <h3>
              <ChartNoAxesCombined />
              Window analytics
            </h3>
            <small>{data.seconds.toFixed(1)}s observed</small>
          </div>
          {[
            [
              "Average queue",
              data.avg === null ? "—" : data.avg.toFixed(2) + " people",
            ],
            ["At or above threshold", sec(data.above)],
            [
              "Service zone occupied",
              data.occupied === null ? "—" : data.occupied.toFixed(1) + "%",
            ],
            ["Distinct track IDs", data.unique],
            ["Complete waits", data.visits],
            ["Median / p95 wait", sec(data.p50) + " / " + sec(data.p95)],
            ["Observed service exits", data.exits],
            ["Possible walkaways", data.departures],
          ].map(([name, v]) => (
            <div className="row" key={name}>
              {name}
              <b>{v}</b>
            </div>
          ))}
          <p>
            Time-weighted through the playhead. Gaps over one second are
            excluded. IDs may change after occlusion. Occupancy does not measure
            staff utilisation. Possible walkaways require 3s in queue followed
            by 3s continuously seen outside both zones. People may return.
          </p>
        </section>
      </div>
      <section className="card panel archive incident">
        <div className="bar">
          <h3>Congestion log · {incidents.length}</h3>
          <SaveReport
            disabled={!rows.length}
            make={() => snapshot(rows, source, threshold, hold)}
          />
          <button disabled={!incidents.length} onClick={exportLog}>
            <Download />
            Incident CSV
          </button>
        </div>
        {!incidents.length ? (
          <p>
            No sustained congestion at this setting. The log follows the current
            source, playhead and alert rule.
          </p>
        ) : (
          <div className="table">
            <table>
              <thead>
                <tr>
                  {["Began", "Alerted", "Duration", "Peak queue", "Status"].map(
                    (x) => (
                      <th key={x}>{x}</th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {incidents
                  .slice()
                  .reverse()
                  .map((i) => (
                    <tr key={i.start}>
                      <td>{clock(i.start)}</td>
                      <td>{clock(i.raised)}</td>
                      <td>{sec(i.end - i.start)}</td>
                      <td>{i.peak}</td>
                      <td>
                        {i.state === "Active" && seen
                          ? "Acknowledged"
                          : i.state}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
