import { conflict, contains, polygon, type Point } from "./geometry";
import type { Sample, Zone, Track } from "./domain";
const foot = ({ box: [x, y, w, h] }: Track) => [x + w / 2, y + h];
// Suggest only. A stationary group can also be an audience or seated visitors.
export function discover(rows: Sample[], service: Zone): Zone | null {
  const last = rows.at(-1);
  if (!last) return null;
  const recent = rows.filter((r) => r.t >= last.t - 3);
  // Use the actual service boundary.
  const points = last.tracks
    .map((p) => {
      const [x, y] = foot(p);
      if (contains(service, x, y)) return null;
      const past = recent.flatMap((r) =>
        r.tracks
          .filter((q) => q.id === p.id)
          .map((q) => ({ t: r.t, xy: foot(q) })),
      );
      if (
        past.length < 4 ||
        last.t - past[0].t < 2 ||
        past.some(
          ({ t, xy }, i) =>
            Math.hypot(xy[0] - x, xy[1] - y) > 0.06 ||
            (i > 0 && t - past[i - 1].t > 1),
        )
      )
        return null;
      return { x, y };
    })
    .filter((p) => p !== null);
  if (points.length < 3 || points.length > 60) return null;
  let best = 2,
    zone: Zone | null = null;
  for (const a of points)
    for (const b of points) {
      const dx = b.x - a.x,
        dy = b.y - a.y,
        d = Math.hypot(dx, dy);
      if (d < 0.15) continue;
      const line = points
        .map((p) => ({ ...p, u: ((p.x - a.x) * dx + (p.y - a.y) * dy) / d }))
        .filter(
          (p) =>
            p.u >= -0.001 &&
            p.u <= d + 0.001 &&
            Math.abs((p.x - a.x) * dy - (p.y - a.y) * dx) / d < 0.035,
        )
        .sort((p, q) => p.u - q.u);
      if (
        line.length <= best ||
        line.some(
          (p, i) =>
            i > 0 &&
            (p.u - line[i - 1].u > 0.24 || p.u - line[i - 1].u < 0.035),
        )
      )
        continue;
      // Fit an oriented corridor so a diagonal queue excludes bystanders.
      const clamp = (v: number) => Math.max(0, Math.min(1, v));
      const corner = (u: number, v: number): Point => [
        clamp(a.x + (u * dx - v * dy) / d),
        clamp(a.y + (u * dy + v * dx) / d),
      ];
      const candidate = polygon([
        corner(-0.045, -0.05),
        corner(d + 0.045, -0.05),
        corner(d + 0.045, 0.05),
        corner(-0.045, 0.05),
      ]);
      if (
        !candidate ||
        conflict(service, candidate) ||
        line.some((p) => !contains(candidate, p.x, p.y))
      )
        continue;
      best = line.length;
      zone = candidate;
    }
  return zone;
}
