import type { Sample } from "./domain";
import { insights } from "./flowStats";
export type Draft = {
  source: "Clinic" | "Animation" | "Webcam" | "Video" | "Simulation";
  summary: Record<string, number | null>;
  csv: string;
};
export type Report = Draft & { id: string; title: string; created_at: string };
export function snapshot(
  rows: Sample[],
  source: Draft["source"],
  threshold: number,
  hold: number,
): Draft {
  const d = insights(rows, threshold, hold);
  return {
    source,
    summary: {
      Samples: rows.length,
      "Observed seconds": +d.seconds.toFixed(1),
      "Peak queue": Math.max(0, ...rows.map((r) => r.waiting)),
      "Avg queue": d.avg === null ? null : +d.avg.toFixed(2),
      "Median wait (s)": d.p50 === null ? null : +d.p50.toFixed(1),
      "P95 wait (s)": d.p95 === null ? null : +d.p95.toFixed(1),
      "Observed exits": d.exits,
      "Possible walkaways": d.departures,
      "Alert threshold": threshold,
      "Hold (s)": hold,
      Alerts: d.incidents.length,
    },
    csv: [
      "media_seconds,people,queue,service,waits_completed,service_exits",
      ...rows.map((r) =>
        [
          r.t.toFixed(3),
          r.tracks.length,
          r.waiting,
          r.serving,
          r.waits.length,
          r.services.length,
        ].join(","),
      ),
    ].join("\n"),
  };
}
const key = "queueiq.guest.v1";
export function localReports(): Report[] {
  return JSON.parse(localStorage.getItem(key) || "[]");
}
export function localSave(item: Report) {
  localStorage.setItem(key, JSON.stringify([item, ...localReports()]));
}
export function localRemove(id: string) {
  localStorage.setItem(
    key,
    JSON.stringify(localReports().filter((r) => r.id !== id)),
  );
}
