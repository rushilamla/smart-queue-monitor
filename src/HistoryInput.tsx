import React, { useState } from "react";
import { mean } from "./domain";
export function historical(text: string) {
  const lines = text.trim().split(/\r?\n/);
  if (
    lines.shift() !== "arrivals,service_seconds,patience_minutes" ||
    !lines.length ||
    lines.length > 500
  )
    throw Error();
  const rows = lines.map((r) =>
    r.split(",").map((s) => (s.trim() ? Number(s) : NaN)),
  );
  if (
    rows.some(
      (r) =>
        r.length !== 3 ||
        !r.every(Number.isFinite) ||
        r[0] < 10 ||
        r[0] > 180 ||
        r[1] < 30 ||
        r[1] > 300 ||
        r[2] < 1 ||
        r[2] > 60,
    )
  )
    throw Error();
  return [0, 1, 2].map((i) => Math.round(mean(rows.map((r) => r[i]))));
}
export function HistoryInput({
  apply,
}: {
  apply: (a: number, b: number, c: number) => void;
}) {
  const [note, say] = useState("");
  return (
    <details>
      <summary>Calibrate from hourly history</summary>
      <p>
        One row per comparable hour. Use arrivals, mean service seconds and
        estimated patience in minutes. Import applies rounded averages and
        clears the surge.
      </p>
      <button
        onClick={() => {
          const a = document.createElement("a");
          a.href =
            "data:text/csv;charset=utf-8," +
            encodeURIComponent(
              "arrivals,service_seconds,patience_minutes\n75,90,5\n85,96,7",
            );
          a.download = "hourly-template.csv";
          a.click();
        }}
      >
        Example CSV
      </button>
      <input
        aria-label="Hourly calibration CSV"
        type="file"
        accept=".csv"
        style={{ maxWidth: "100%" }}
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          try {
            if (f.size > 50000) throw Error();
            const [a, b, c] = historical(await f.text());
            apply(a, b, c);
            say(
              "Applied " +
                a +
                " arrivals/h, " +
                b +
                "s service and " +
                c +
                " min patience.",
            );
          } catch {
            say(
              "Use the example header with 1–500 rows, 10–180 arrivals, 30–300s service and 1–60 min patience.",
            );
          }
        }}
      />
      <p>{note}</p>
    </details>
  );
}
