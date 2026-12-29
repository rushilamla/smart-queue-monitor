export type Point = [number, number];
export type Zone = [number, number, number, number, Point[]?];
export function vertices([x, y, w, h, points]: Zone): Point[] {
  return (
    points ?? [
      [x, y],
      [x + w, y],
      [x + w, y + h],
      [x, y + h],
    ]
  );
}
const cross = ([x, y]: Point, [a, b]: Point, [c, d]: Point) =>
  (a - x) * (d - y) - (b - y) * (c - x);
const on = (a: Point, b: Point, p: Point) =>
  Math.abs(cross(a, b, p)) < 1e-9 &&
  p.every(
    (v, i) =>
      v >= Math.min(a[i], b[i]) - 1e-9 && v <= Math.max(a[i], b[i]) + 1e-9,
  );
function intersects(a: Point, b: Point, c: Point, d: Point) {
  return (
    (cross(a, b, c) * cross(a, b, d) < 0 &&
      cross(c, d, a) * cross(c, d, b) < 0) ||
    on(a, b, c) ||
    on(a, b, d) ||
    on(c, d, a) ||
    on(c, d, b)
  );
}
const edges = (p: Point[]) => p.map((a, i) => [a, p[(i + 1) % p.length]]);
export function contains(z: Zone, x: number, y: number) {
  const [l, t, w, h, p] = z;
  if (x < l - 1e-8 || x > l + w + 1e-8 || y < t - 1e-8 || y > t + h + 1e-8)
    return false;
  if (!p) return true;
  let inside = false;
  for (const [a, b] of edges(p)) {
    if (on(a, b, [x, y])) return true;
    if (
      a[1] > y != b[1] > y &&
      x < a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1])
    )
      inside = !inside;
  }
  return inside;
}
export function polygon(p: Point[]): Zone | null {
  if (p.length < 3 || p.length > 24) return null;
  const e = edges(p);
  if (
    e.some(
      ([a, b], i) =>
        Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.01 ||
        e.some(
          ([c, d], j) =>
            j > i + 1 &&
            !(i === 0 && j === p.length - 1) &&
            intersects(a, b, c, d),
        ),
    )
  )
    return null;
  if (
    Math.abs(e.reduce((s, [a, b]) => s + a[0] * b[1] - a[1] * b[0], 0)) < 0.0032
  )
    return null;
  const xs = p.map((v) => v[0]),
    ys = p.map((v) => v[1]),
    x = Math.min(...xs),
    y = Math.min(...ys);
  return [x, y, Math.max(...xs) - x, Math.max(...ys) - y, p];
}
export function conflict(a: Zone, b: Zone) {
  const p = vertices(a),
    q = vertices(b);
  return (
    contains(a, ...q[0]) ||
    contains(b, ...p[0]) ||
    edges(p).some(([x, y]) => edges(q).some(([c, d]) => intersects(x, y, c, d)))
  );
}
