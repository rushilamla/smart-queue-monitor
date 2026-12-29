import { mean } from "./domain";
export type Row = { x: number[]; y: number };
type Predict = (x: number[]) => number;
export function random(seed: number) {
  return () =>
    ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) + 0.5) / 4294967296;
}
// Regression CART with a bounded grid of candidate split points.
function tree(rows: Row[], depth: number, rng?: () => number): Predict {
  const avg = mean(rows.map((r) => r.y));
  if (depth === 0 || rows.length < 16) return () => avg;
  let gain = 0,
    feature = -1,
    threshold = 0;
  const cols = rows[0].x.map((_, i) => i);
  if (rng) {
    for (let i = cols.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [cols[i], cols[j]] = [cols[j], cols[i]];
    }
    cols.length = Math.ceil(cols.length * 0.7);
  }
  for (const col of cols) {
    let min = Infinity,
      max = -Infinity;
    for (const { x } of rows) {
      min = Math.min(min, x[col]);
      max = Math.max(max, x[col]);
    }
    if (min === max) continue;
    const width = (max - min) / 16;
    const sums = new Float64Array(16),
      counts = new Uint32Array(16);
    for (const { x, y } of rows) {
      const bin = Math.min(15, Math.floor((x[col] - min) / width));
      sums[bin] += y - avg;
      counts[bin]++;
    }
    let n = 0,
      s = 0;
    for (let i = 0; i < 15; i++) {
      n += counts[i];
      s += sums[i];
      if (n < 6 || rows.length - n < 6) continue;
      const improvement = s * s * (1 / n + 1 / (rows.length - n));
      if (improvement > gain) {
        gain = improvement;
        feature = col;
        threshold = min + (i + 1) * width;
      }
    }
  }
  if (feature < 0) return () => avg;
  const left = rows.filter((r) => r.x[feature] < threshold),
    right = rows.filter((r) => r.x[feature] >= threshold);
  if (!left.length || !right.length) return () => avg;
  const a = tree(left, depth - 1, rng),
    b = tree(right, depth - 1, rng);
  return (x) => (x[feature] < threshold ? a(x) : b(x));
}
export function ensembles(train: Row[]) {
  const rng = random(147),
    base = mean(train.map((r) => r.y));
  const forest = Array.from({ length: 20 }, () =>
    tree(
      Array.from(
        { length: Math.min(1500, train.length) },
        () => train[Math.floor(rng() * train.length)],
      ),
      7,
      rng,
    ),
  );
  const residual = train.map(({ x, y }) => ({ x, y: y - base })),
    boost: Predict[] = [];
  for (let i = 0; i < 24; i++) {
    const fit = tree(residual, 3);
    boost.push(fit);
    for (const r of residual) r.y -= 0.15 * fit(r.x);
  }
  return {
    "Random forest": (x: number[]) => mean(forest.map((f) => f(x))),
    "Gradient boosting": (x: number[]) =>
      Math.max(
        0,
        boost.reduce((v, f) => v + 0.15 * f(x), base),
      ),
  };
}
