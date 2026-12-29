import React, { useState } from "react";
import { header, evaluatePilot } from "./pilot";
export function PilotPanel() {
  const [r, set] = useState<ReturnType<typeof evaluatePilot>>(),
    [error, say] = useState("");
  const pct = (x: number | null) =>
    x === null ? "Unavailable" : (100 * x).toFixed(1) + "%";
  return (
    <section className="card panel">
      <h3>Field validation</h3>
      <p>
        Compare a reviewer’s independent counts with the monitor at the same
        timestamps. Use one row per observation and 0 or 1 for each alert flag.
        Import stays on this device. The template contains example data only.
      </p>
      <a
        download="pilot-example.csv"
        href={
          "data:text/csv;charset=utf-8," +
          encodeURIComponent(header + "\n0,3,2,0,0\n5,6,6,1,1\n10,3,4,0,1")
        }
      >
        Download template
      </a>
      <p>
        <input
          style={{ maxWidth: "100%" }}
          type="file"
          accept=".csv"
          aria-label="Pilot observations"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            set(undefined);
            say("");
            try {
              if (f.size > 1000000) throw Error("Choose a file under 1 MB.");
              set(evaluatePilot(await f.text()));
            } catch (e) {
              say((e as Error).message);
            }
          }}
        />
      </p>
      {error && <p role="alert">{error}</p>}
      {r && (
        <div role="status">
          Imported observations · {r.n}
          <p>
            Count MAE {r.mae.toFixed(2)} · Signed bias {r.bias.toFixed(2)} ·
            Largest miss {r.peak}
          </p>
          <p>
            Sample alert precision {pct(r.precision)} · Recall {pct(r.recall)}
          </p>
        </div>
      )}
    </section>
  );
}
