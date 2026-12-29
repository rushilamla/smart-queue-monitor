import React, { useState } from "react";
import type { Report } from "./reports";
export function Comparison({ items }: { items: Report[] }) {
  const [metric, set] = useState("Peak queue"),
    [source, pick] = useState<string>("");
  const filter = source || items[0]?.source;
  const reports = items
    .filter((i) => i.source === filter)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  const keys = Array.from(
    new Set(reports.flatMap((r) => Object.keys(r.summary))),
  );
  const key = keys.includes(metric) ? metric : keys[0];
  const usable = reports
    .filter((r) => typeof r.summary[key] === "number")
    .slice(0, 6);
  const max = Math.max(1, ...usable.map((r) => r.summary[key]!));
  if (items.length < 2) return null;
  return (
    <details>
      <summary>Compare saved reports</summary>
      <select
        aria-label="Compare source"
        value={filter}
        onChange={(e) => pick(e.target.value)}
      >
        {Array.from(new Set(items.map((i) => i.source))).map((n) => (
          <option key={n}>{n}</option>
        ))}
      </select>
      <select
        aria-label="Compare metric"
        value={key}
        onChange={(e) => set(e.target.value)}
      >
        {keys.map((n) => (
          <option key={n}>{n}</option>
        ))}
      </select>
      <p>
        {usable.length >= 2
          ? "Latest change in " +
            key +
            " · " +
            (usable[0].summary[key]! - usable[1].summary[key]!).toFixed(2)
          : "Save two reports from the same source to compare."}
      </p>
      {usable.map((r) => (
        <button
          style={{ display: "block", width: "100%", textAlign: "left" }}
          key={r.id}
          onClick={() => {
            const el = document.getElementById(
              "report-" + r.id,
            ) as HTMLDetailsElement;
            if (el) {
              el.open = true;
              el.scrollIntoView();
            }
          }}
        >
          {r.title} · {new Date(r.created_at).toLocaleDateString()} ·{" "}
          {r.summary[key]}
          <meter
            style={{ display: "block", width: "100%" }}
            max={max}
            value={r.summary[key]!}
          />
        </button>
      ))}
    </details>
  );
}
