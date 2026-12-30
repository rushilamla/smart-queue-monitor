import { transferStudy } from "./transferStudy";
import { useState } from "react";
import { nycStudy } from "./nycStudy";
import { chicagoStudy } from "./chicagoStudy";
import { queueStudy as vision } from "./queueStudy";
import { appearanceStudy } from "./appearanceStudy";
const sum = (k: keyof Omit<(typeof vision.scenes)[number], "seq">) =>
  vision.scenes.reduce((s, v) => s + v[k], 0);
const sources = [
  ["New York", nycStudy, "https://data.cityofnewyork.us/d/erm2-nwe9"],
  ["Chicago", chicagoStudy, "https://data.cityofchicago.org/d/v6vf-nfxy"],
] as const;
export function Evidence() {
  const [city, select] = useState(0);
  const [name, data, url] = sources[city];
  const hour = data.scores[3],
    base = data.plans[2],
    plan = data.plans[3];
  return (
    <article className="evidence">
      <h3>Forecasting on public data</h3>
      <div className="studyTabs">
        {sources.map(([label], i) => (
          <button
            key={label}
            aria-pressed={city === i}
            onClick={() => select(i)}
          >
            {label}
          </button>
        ))}
      </div>
      <p>
        <a href={url}>{name} 311</a> · {data.total.toLocaleString("en-US")}{" "}
        requests · January 1–28, 2024. The last three days were held out. Each
        city trained a separate model. Request creation measures service demand,
        not a physical line.
      </p>
      <div className="studyStat">
        <b>{(100 * (1 - hour.mae / hour.baseline)).toFixed(1)}%</b>
        <span>
          lower hourly error than the previous-hour rate
          <br />
          {hour.mae} vs {hour.baseline} requests · {hour.tests} test hours
        </span>
      </div>
      <div className="table">
        <table aria-label="Public service demand forecast">
          <thead>
            <tr>
              <th>Horizon</th>
              <th>Tests</th>
              <th>Forest MAE</th>
              <th>Rate MAE</th>
              <th>90% coverage</th>
            </tr>
          </thead>
          <tbody>
            {data.scores.map((s) => (
              <tr key={s.minutes}>
                <td>{s.minutes} min</td>
                <td>{s.tests}</td>
                <td>{s.mae}</td>
                <td>{s.baseline}</td>
                <td>{s.coverage}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        MAE is the mean absolute error in requests. Coverage is the share of
        actual counts inside the prediction interval. The live forecast tab
        starts with synthetic data.
      </p>
      <h3>Staffing trade-offs</h3>
      <p>
        Simulation · {plan.requests.toLocaleString("en-US")} held-out requests.
        Each hour starts empty. Requests are evenly spaced within each
        five-minute bin. Each counter takes 12 seconds per request with staffing
        planned for 80% utilisation.
      </p>
      <div className="table">
        <table aria-label="Simulated wait and cost">
          <thead>
            <tr>
              <th>Staffing rule</th>
              <th>Counter-hours</th>
              <th>Mean wait</th>
              <th>P95 wait</th>
            </tr>
          </thead>
          <tbody>
            {data.plans.map((p) => (
              <tr key={p.label}>
                <td>{p.label}</td>
                <td>{p.hours}</td>
                <td>{p.mean}s</td>
                <td>{p.p95}s</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        Compared with staffing from the previous hour, forecast staffing used{" "}
        {Math.abs(base.hours - plan.hours)}{" "}
        {plan.hours < base.hours ? "fewer" : "more"} counter-hours and{" "}
        {plan.mean < base.mean ? "reduced" : "increased"} mean wait by{" "}
        {Math.abs(plan.mean - base.mean).toFixed(2)} seconds. Real service times
        and savings are unknown.
      </p>
      <h3>Queue counts on unseen frames</h3>
      <p>
        <a href="https://cvgl.stanford.edu/projects/collective/collectiveActivity.html">
          Collective Activity Dataset
        </a>{" "}
        · Choi, Shahid and Savarese. All seven sequences containing queue
        labels. The first fifth of each clip calibrated a fixed zone from
        annotated foot positions. We scored the remaining frames against the
        queue labels.
      </p>
      <div className="studyStat">
        <b>{(sum("queue") / sum("n")).toFixed(2)}</b>
        <span>
          people per frame · queue MAE
          <br />
          {sum("n")} scored frames · {sum("calibration")} calibration frames
        </span>
      </div>
      <div className="table">
        <table aria-label="Queue count errors">
          <thead>
            <tr>
              <th>Clip</th>
              <th>Frames</th>
              <th>Queue MAE</th>
              <th>All people MAE</th>
            </tr>
          </thead>
          <tbody>
            {vision.scenes.map((r) => (
              <tr key={r.seq}>
                <td>{r.seq}</td>
                <td>{r.n}</td>
                <td>{(r.queue / r.n).toFixed(2)}</td>
                <td>{(r.people / r.n).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        Sequence 27 accounted for{" "}
        {Math.round((100 * vision.scenes[3].queue) / sum("queue"))}% of the
        absolute queue error. A person standing inside a zone can be a passerby.
        This test measures later frames in familiar scenes, not generalisation
        to a new location.
      </p>
      <h3>Transfer to pedestrian scenes</h3>
      <p>
        Running the full browser detector and tracker on TUD training images
        gives the following people-count errors. Positive bias means
        overcounting. These scenes have pedestrian labels only.
      </p>
      {transferStudy.map((r) => (
        <div className="row" key={r.scene}>
          <span>
            {r.scene} ({r.n} frames)
          </span>
          <b>
            {r.mae} MAE · {r.bias > 0 ? "+" : ""}
            {r.bias} bias
          </b>
        </div>
      ))}
      <h3>Appearance and missing frames</h3>
      <p>
        For this separate test with fixed detection boxes on 250 labelled{" "}
        <a href="https://motchallenge.net/data/2D_MOT_2015/">TUD frames</a>,
        motion and clothing colour produced the same switch counts. Removing 12
        consecutive frames of detections every 40 frames reduced matched
        observations. Colour matching remains opt-in.
      </p>
      <div className="table">
        <table aria-label="Tracking comparisons">
          <thead>
            <tr>
              <th>Scene</th>
              <th>Gaps</th>
              <th>Matcher</th>
              <th>Matched</th>
              <th>ID switches</th>
            </tr>
          </thead>
          <tbody>
            {appearanceStudy.map((r, i) => (
              <tr key={i}>
                <td>{r.scene}</td>
                <td>{r.gaps ? "Yes" : "No"}</td>
                <td>{r.appearance ? "Motion + colour" : "Motion"}</td>
                <td>{r.matched}</td>
                <td>{r.switches}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3>Browser inference under load</h3>
      <p>
        Chrome {vision.chrome} · Intel i5-1155G7 · YOLOX-Nano, WASM. Twelve
        timed frames per worker after warm-up. Aggregate throughput excludes
        video decoding and display. Use one feed for the most frequent updates.
      </p>
      {vision.load.map((r) => (
        <div className="row" key={r.workers}>
          <span>
            {r.workers} worker{r.workers === 1 ? "" : "s"}
          </span>
          <b>
            {r.fps} fps total · P95 {r.p95} ms
          </b>
        </div>
      ))}
      <p>
        <a href="https://github.com/rushilamla/smart-queue-monitor/blob/main/docs/STUDIES.md">
          Methods, assumptions and reproduction steps
        </a>
      </p>
    </article>
  );
}
