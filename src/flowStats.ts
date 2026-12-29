import { percentile, type Sample } from "./domain";
export type Incident = {
  start: number;
  raised: number;
  end: number;
  peak: number;
  state: "Active" | "Cleared" | "Gap";
};
export function insights(rows: Sample[], threshold: number, hold: number) {
  const incidents: Incident[] = [];
  let start: number | undefined,
    peak = 0,
    active: Incident | undefined;
  let seconds = 0,
    area = 0,
    busy = 0,
    above = 0;
  let outside = new Map<number, { queued: number; exit?: number }>(),
    departures = 0;
  const ids = new Set<number>(),
    waits: number[] = [],
    service: number[] = [];
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i],
      prev = rows[i - 1];
    if (prev) {
      const dt = r.t - prev.t;
      if (dt > 1 || dt <= 0) {
        if (active) active.state = "Gap";
        active = undefined;
        start = undefined;
        peak = 0;
      } else {
        seconds += dt;
        area += dt * prev.waiting;
        if (prev.serving) busy += dt;
        if (prev.waiting >= threshold) above += dt;
        if (active) active.end = r.t;
      }
    }
    // Require continuous observations on both sides of the boundary.
    const next: typeof outside = new Map();
    for (const p of r.tracks) {
      ids.add(p.id);
      const prior =
        prev && r.t > prev.t && r.t - prev.t <= 1
          ? outside.get(p.id)
          : undefined;
      if (p.zone === 0)
        next.set(p.id, {
          queued: prior?.exit === undefined ? (prior?.queued ?? r.t) : r.t,
        });
      else if (p.zone === -1 && prior && prev.t - prior.queued >= 3) {
        const exit = prior.exit ?? r.t;
        if (r.t - exit >= 3) departures++;
        else next.set(p.id, { queued: prior.queued, exit });
      }
    }
    outside = next;
    waits.push(...r.waits);
    service.push(...r.services);
    if (r.waiting < threshold) {
      if (active) active.state = "Cleared";
      active = undefined;
      start = undefined;
      peak = 0;
      continue;
    }
    start ??= r.t;
    peak = Math.max(peak, r.waiting);
    if (!active && r.t - start >= hold - 1e-6) {
      active = { start, raised: r.t, end: r.t, peak, state: "Active" };
      incidents.push(active);
    }
    if (active) active.peak = peak;
  }
  return {
    incidents,
    active,
    start,
    seconds,
    above,
    unique: ids.size,
    departures,
    avg: seconds ? area / seconds : null,
    occupied: seconds ? (100 * busy) / seconds : null,
    visits: waits.length,
    exits: service.length,
    p50: waits.length ? percentile(waits, 0.5) : null,
    p95: waits.length ? percentile(waits, 0.95) : null,
  };
}
type Path = { id: number; points: [number, number][]; last: number };
export function paths(rows: Sample[], window: number) {
  const after = (rows.at(-1)?.t ?? 0) - window;
  const result: Path[] = [],
    open = new Map<number, Path>();
  for (const row of rows) {
    if (row.t < after) continue;
    for (const p of row.tracks) {
      const [l, t, w, h] = p.box,
        x = l + w / 2,
        y = t + h;
      let path = open.get(p.id);
      const prev = path?.points.at(-1);
      // Keep broken tracks separate. Do not interpolate across a jump.
      if (
        !path ||
        !prev ||
        row.t - path.last > 1 ||
        Math.hypot(prev[0] - x, prev[1] - y) > 0.25
      ) {
        path = { id: p.id, points: [[x, y]], last: row.t };
        result.push(path);
        open.set(p.id, path);
      } else {
        if (Math.hypot(prev[0] - x, prev[1] - y) > 0.009)
          path.points.push([x, y]);
        path.last = row.t;
      }
    }
  }
  return result;
}
