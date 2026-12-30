import React, { useState, useEffect } from "react";
import { Download, Upload, ChartSpline } from "lucide-react";
import {
  demoHistory,
  historyCSV,
  stamp,
  waitsCSV,
  type forecast,
  type waitForecast,
} from "./forecast";
import "./forecast.css";
type Result = {
  demand?: ReturnType<typeof forecast>;
  end: number;
  days: number;
  wait?: ReturnType<typeof waitForecast>;
  error?: string;
};
function download(name: string, csv: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.download = name + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
import { offlineScores } from "./offlineScores";
function Backtest({
  offline,
  stats,
  unit,
}: {
  stats: NonNullable<Result["wait"]> | NonNullable<Result["demand"]>[number];
  unit: string;
  offline?: number;
}) {
  const points = stats.trace.slice(-72),
    max = Math.ceil(
      Math.max(1, ...points.flatMap((p) => [p.actual, p.predicted])),
    );
  const line = (key: "predicted" | "actual") =>
    points
      .map((p, i) =>
        [(i * 600) / (points.length - 1), 145 - (135 * p[key]) / max].join(","),
      )
      .join(" ");
  return (
    <section className="card panel backtest">
      <div className="bar">
        <h3>
          <ChartSpline /> Held-out performance
        </h3>
        <button
          onClick={() =>
            download(
              "queueiq-backtest",
              [
                "observation,actual,predicted,lower,upper",
                ...stats.trace.map(({ actual, predicted }, i) =>
                  [
                    i + 1,
                    actual,
                    predicted,
                    Math.max(0, predicted - stats.radius),
                    predicted + stats.radius,
                  ].join(","),
                ),
              ].join("\n"),
            )
          }
        >
          <Download />
          Backtest CSV
        </button>
      </div>
      <p>
        <b>{stats.name}</b> · {stats.train.toLocaleString()} training examples ·{" "}
        {stats.tests} test observations
      </p>
      <p>
        Mean absolute error{" "}
        <strong>
          {stats.mae.toFixed(2)} {unit}
        </strong>{" "}
        · 90% target range covered <strong>{stats.coverage.toFixed(1)}%</strong>{" "}
        of test outcomes.
      </p>
      <div className="plot">
        <div>
          <b style={{ color: "#225ce4" }}>Predicted</b> ·{" "}
          <b style={{ color: "#087561" }}>Actual</b> · Last {points.length}{" "}
          tests · 0–{Math.ceil(max)} {unit}
        </div>
        <svg
          role="img"
          aria-label="Predicted and actual values in chronological order"
          viewBox="0 0 600 150"
        >
          {(["actual", "predicted"] as const).map((k) => (
            <polyline
              key={k}
              points={line(k)}
              fill="none"
              stroke={k === "actual" ? "#087561" : "#225ce4"}
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
          ))}
        </svg>
      </div>
      <h3>Test error by model</h3>
      {stats.scores.map((s) => (
        <div key={s.name} className="row">
          <span>
            {s.name}
            {s.name === stats.name ? " · selected" : ""}
          </span>
          <b>
            {s.mae.toFixed(2)} {unit}
          </b>
        </div>
      ))}
      <p>
        Selection uses an earlier validation window. A different model can score
        better on the final test. Ranges use absolute errors from a separate
        calibration window. Coverage can change with demand.
      </p>
      {offline !== undefined && (
        <>
          <h3>Offline comparison</h3>
          {Object.entries(offlineScores.scores[offline]).map(
            ([name, value]) => (
              <div className="row" key={name}>
                {name}
                <b>
                  {value.toFixed(2)} {unit}
                </b>
              </div>
            ),
          )}
          <p>
            Python benchmark on the same synthetic train and test windows. These
            two models are excluded from browser selection.
          </p>
        </>
      )}
    </section>
  );
}
function Panel({ wait }: { wait: boolean }) {
  const [file, setFile] = useState<File | null>(null),
    [result, set] = useState<Result>(),
    [index, choose] = useState(1),
    [service, time] = useState(90),
    [staff, open] = useState(2);
  useEffect(() => {
    let active = true;
    const worker = new Worker(
      new URL("./forecast.worker.ts", import.meta.url),
      { type: "module" },
    );
    worker.onmessage = (e) => {
      if (active) set(e.data);
      worker.terminate();
    };
    worker.onerror = () => {
      if (active)
        set({ error: "Training failed. Reload this view to retry." } as Result);
    };
    async function run() {
      try {
        if (file && file.size > 1000000) throw Error("CSV exceeds 1 MB.");
        const csv = await file?.text();
        if (active) worker.postMessage({ mode: wait ? "wait" : "demand", csv });
      } catch (e) {
        if (active)
          set({
            error: e instanceof Error ? e.message : "Cannot read file",
          } as Result);
      }
    }
    run();
    return () => {
      active = false;
      worker.terminate();
    };
  }, [file, wait]);
  function change(f: File | null) {
    set(undefined);
    choose(wait ? 0 : 1);
    setFile(f);
  }
  const demand = result?.demand,
    w = result?.wait,
    r = demand?.[index],
    p = w?.points[index] ?? w?.points[0];
  const capacity = r ? Math.floor((staff * r.minutes * 60) / service) : 0;
  return (
    <>
      <section className="card panel forecastSource">
        <div className="bar">
          <h3>
            {file ? "Local CSV" : "Synthetic demo"} ·{" "}
            {wait ? "Completed waits" : "Arrival history"}
          </h3>
          <div>
            <button
              onClick={() =>
                download(
                  wait ? "waits" : "demand",
                  wait ? waitsCSV() : historyCSV(demoHistory()),
                )
              }
            >
              <Download />
              Sample CSV
            </button>
            <label className="upload">
              <Upload />
              Import CSV
              <input
                aria-label="Import forecast CSV"
                type="file"
                accept=".csv"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) change(f);
                  e.target.value = "";
                }}
              />
            </label>
            {file && <button onClick={() => change(null)}>Reset demo</button>}
          </div>
        </div>
        <p>
          {wait
            ? "300–15,000 completed journeys in arrival order. Use elapsed arrival seconds, people already waiting and wait seconds."
            : "14–28 days of consecutive five-minute intervals. Use UTC interval starts and arrival counts, including zeroes."}{" "}
          Follow the sample format. Files stay in this tab.
        </p>
      </section>
      {!result ? (
        <p role="status">Training and checking four models…</p>
      ) : result.error ? (
        <p role="alert">{result.error}</p>
      ) : null}
      {r && demand && (
        <>
          <div className="timecards">
            {demand.map((v, i) => (
              <button
                key={i}
                aria-pressed={i === index}
                onClick={() => choose(i)}
              >
                <span>Next {v.minutes} min</span>
                <strong>{Math.round(v.point)}</strong>arrivals{" "}
                <span className="forecastScale" aria-hidden="true">
                  <i
                    style={{
                      width:
                        (100 * v.point) /
                          Math.max(1, ...demand.map((d) => d.point)) +
                        "%",
                    }}
                  />
                </span>
                <small>
                  90% range · {v.low}–{v.high}
                </small>
              </button>
            ))}
          </div>
          <div className="forecastGrid">
            <section className="card panel">
              <h3>Next {r.minutes} minutes</h3>
              <p>
                From {stamp(result!.end)} · {result!.days} days of history.
                Totals include all shorter windows.
              </p>
              <label>
                Counters
                <select value={staff} onChange={(e) => open(+e.target.value)}>
                  {Array.from({ length: 12 }, (_, i) => (
                    <option key={i}>{i + 1}</option>
                  ))}
                </select>
              </label>
              <label>
                Mean service
                <select value={service} onChange={(e) => time(+e.target.value)}>
                  {[30, 60, 90, 120, 180, 240, 300].map((s) => (
                    <option key={s} value={s}>
                      {s} s
                    </option>
                  ))}
                </select>
              </label>
              <div className="loadCheck">
                <b>{capacity} potential completions</b>
                <p>
                  {r.point > capacity
                    ? "Expected arrivals exceed capacity."
                    : r.high > capacity
                      ? "The upper range exceeds capacity."
                      : "Capacity covers the forecast range."}{" "}
                  At the upper estimate, allow{" "}
                  {Math.ceil((r.high * service) / (r.minutes * 60))} counters
                  for incoming work.
                </p>
              </div>
              <p>
                Capacity assumes continuous service and excludes any existing
                backlog.
              </p>
              <h3>How it was tested</h3>
              <p>
                Fit on early history, select on two days, calibrate on two more
                and test on the final three. Each prediction uses only prior
                counts and time of day. All candidates respect shorter
                forecasts.
              </p>
              <p>
                Unadjusted last-hour rate error · {r.rawRate.toFixed(2)}{" "}
                arrivals
              </p>
              <button
                onClick={() =>
                  download(
                    "queueiq-demand",
                    [
                      "from_utc,minutes,arrivals,lower,upper,model,test_mae,coverage_percent",
                      ...demand.map((v) =>
                        [
                          stamp(result!.end),
                          v.minutes,
                          v.point,
                          v.low,
                          v.high,
                          v.name,
                          v.mae,
                          v.coverage,
                        ].join(","),
                      ),
                    ].join("\n"),
                  )
                }
              >
                <Download />
                Forecast CSV
              </button>
            </section>
            <Backtest
              offline={file ? undefined : index}
              stats={r}
              unit="arrivals"
            />
          </div>
        </>
      )}
      {w && p && (
        <div className="forecastGrid">
          <section className="card panel">
            <h3>Wait for a new arrival</h3>
            <label>
              People ahead
              <select
                value={p.ahead}
                onChange={(e) => choose(e.target.selectedIndex)}
              >
                {w.points.map((v) => (
                  <option key={v.ahead}>{v.ahead}</option>
                ))}
              </select>
            </label>
            <div className="loadCheck">
              <strong>{Math.round(p.point)} seconds</strong>
              <p>
                90% target range · {Math.max(0, Math.floor(p.point - w.radius))}
                –{Math.ceil(p.point + w.radius)} seconds
              </p>
            </div>
            <p>
              {w.total.toLocaleString()} journeys{" "}
              {file
                ? "from your file"
                : "from 60 simulated shifts with two counters and 90s mean service"}
              . Only queue sizes seen in training are available. Estimates apply
              to people who reach service.
            </p>
            <p>
              Split by arrival time for training (60%), selection (15%),
              calibration (10%) and testing (15%). Journeys crossing a split are
              excluded.
            </p>
          </section>
          <Backtest offline={file ? undefined : 4} stats={w} unit="s" />
        </div>
      )}
    </>
  );
}
export function Forecast() {
  const [wait, mode] = useState(false);
  return (
    <div className="forecast">
      <button aria-pressed={!wait} onClick={() => mode(false)}>
        Arrival demand
      </button>
      <button aria-pressed={wait} onClick={() => mode(true)}>
        Individual wait
      </button>
      <Panel key={String(wait)} wait={wait} />
    </div>
  );
}
