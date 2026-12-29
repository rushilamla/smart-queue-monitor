import { vertices, type Point, type Zone } from "./geometry";
// Four point correspondence, solved with partial pivoting. Unit-square coordinates.
export function rectify(zone: Zone) {
  const corners = vertices(zone);
  if (corners.length !== 4) return null;
  const turns = corners.map(([x, y], i) => {
    const [a, b] = corners[(i + 1) % 4],
      [c, d] = corners[(i + 2) % 4];
    return (a - x) * (d - y) - (b - y) * (c - x);
  });
  if (!turns.every((t) => t > 1e-5) && !turns.every((t) => t < -1e-5))
    return null;
  const m = corners.flatMap(([x, y], i) => {
    const u = +(i === 1 || i === 2),
      v = +(i >= 2);
    return [
      [x, y, 1, 0, 0, 0, -x * u, -y * u, u],
      [0, 0, 0, x, y, 1, -x * v, -y * v, v],
    ];
  });
  for (let i = 0; i < 8; i++) {
    let pivot = i;
    for (let j = i + 1; j < 8; j++)
      if (Math.abs(m[j][i]) > Math.abs(m[pivot][i])) pivot = j;
    [m[pivot], m[i]] = [m[i], m[pivot]];
    const scale = m[i][i];
    if (Math.abs(scale) < 1e-9) return null;
    m[i] = m[i].map((v) => v / scale);
    for (let j = 0; j < 8; j++)
      if (i !== j) {
        const f = m[j][i];
        m[j] = m[j].map((v, k) => v - f * m[i][k]);
      }
  }
  const [a, b, c, d, e, f, g, h] = m.map((row) => row[8]);
  return ([x, y]: Point): Point | null => {
    const z = g * x + h * y + 1,
      u = (a * x + b * y + c) / z,
      v = (d * x + e * y + f) / z;
    return u >= -1e-7 && u <= 1.0000001 && v >= -1e-7 && v <= 1.0000001
      ? [u, v]
      : null;
  };
}
export function crossings(points: (Point | null)[], line: number) {
  let forward = 0,
    reverse = 0,
    side = 0;
  for (const p of points) {
    if (!p) {
      side = 0;
      continue;
    }
    if (Math.abs(p[0] - line) < 0.025) continue;
    const sign = p[0] > line ? 1 : -1;
    if (side && side !== sign) {
      if (sign === 1) forward++;
      else reverse++;
    }
    side = sign;
  }
  return { forward, reverse };
}
