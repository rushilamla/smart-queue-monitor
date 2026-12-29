import { fit, type Example } from "./estimate";
import { mean, simulate } from "./domain";
import { ensembles, random, type Row } from "./trees";
const day = 288,
  minute = 60000,
  step = 5 * minute;
export type History = { start: number; counts: number[] };
export const stamp = (n: number) =>
  new Date(n).toISOString().slice(0, 16) + "Z";
export function parseDemand(csv: string): History {
  const lines = csv.trim().split(/\r?\n/);
  if (lines.shift()?.trim() !== "timestamp,arrivals")
    throw Error("Use the header timestamp,arrivals.");
  if (lines.length < 14 * day || lines.length > 28 * day)
    throw Error("Provide 14 to 28 days of five-minute counts.");
  let start = 0;
  const counts = lines.map((line, i) => {
    const [time, n, ...extra] = line.trim().split(",");
    const t = Date.parse(time);
    if (
      !Number.isFinite(t) ||
      stamp(t) !== time ||
      t % step ||
      extra.length ||
      !/^\d{1,6}$/.test(n ?? "")
    )
      throw Error("Invalid UTC timestamp or count on line " + (i + 2) + ".");
    if (i === 0) start = t;
    if (t !== start + i * step)
      throw Error(
        "Gap, duplicate or out-of-order count on line " + (i + 2) + ".",
      );
    return Number(n);
  });
  return { start, counts };
}
export function demoHistory(): History {
  const rng = random(983),
    start = Date.UTC(2026, 0, 5, 12);
  let shock = 0;
  const counts = Array.from({ length: 21 * day }, (_, i) => {
    const h = (12 + i / 12) % 24;
    const peak = (hour: number, width: number) =>
      Math.exp(-(((h - hour) / width) ** 2));
    shock = 0.87 * shock + (rng() - 0.5) * 0.42;
    const rate =
      (0.3 + 5 * peak(9, 2) + 13 * peak(13, 1.1) + 8 * peak(18, 2.5)) *
      Math.exp(shock);
    let k = 0;
    for (let s = -Math.log(rng()); s < rate; s -= Math.log(rng())) k++;
    return k;
  });
  return { start, counts };
}
export const historyCSV = ({ start, counts }: History) =>
  [
    "timestamp,arrivals",
    ...counts.map((n, i) => stamp(start + i * step) + "," + n),
  ].join("\n");
export function compare(
  train: Row[],
  select: Row[],
  cal: Row[],
  test: Row[],
  baselines: Record<string, (x: number[]) => number>,
  floor: (x: number[]) => number = () => 0,
) {
  const models: typeof baselines = {};
  for (const [name, f] of Object.entries({ ...baselines, ...ensembles(train) }))
    models[name] = (x) => Math.max(floor(x), f(x));
  const errors = (rows: Row[], predict: (x: number[]) => number) =>
    rows.map(({ x, y }) => Math.abs(y - predict(x)));
  const ranked = Object.entries(models)
    .map(([name, predict]) => ({
      name,
      predict,
      validation: mean(errors(select, predict)),
    }))
    .sort((a, b) => a.validation - b.validation);
  const { name, predict } = ranked[0];
  const radius = errors(cal, predict).sort((a, b) => a - b)[
    Math.ceil(0.9 * (cal.length + 1)) - 1
  ];
  const held = errors(test, predict);
  const scores = ranked.map((m) => ({
    name: m.name,
    mae: mean(errors(test, m.predict)),
  }));
  const trace = test.map(({ x, y }) => ({ actual: y, predicted: predict(x) }));
  return {
    name,
    predict,
    radius,
    scores,
    trace,
    coverage: (100 * held.filter((e) => e <= radius).length) / test.length,
    tests: test.length,
    train: train.length,
    mae: mean(held),
  };
}
type Capture = (train: Row[], test: Row[]) => void;
export function forecast({ counts, start }: History, capture?: Capture) {
  const n = counts.length;
  const totals = [0];
  for (const c of counts) totals.push(totals.at(-1)! + c);
  const sum = (i: number, h: number) => totals[i + h] - totals[i];
  const horizons = [1, 3, 6, 12];
  // Keep cumulative forecasts ordered at every origin, including backtests.
  const prior = new Float64Array(n + 1);
  return horizons.map((h) => {
    const features = (i: number) => {
      const angle = ((start / step + i) * 2 * Math.PI) / day;
      return [
        (sum(i - 12, 12) * h) / 12,
        sum(i - day, h),
        counts[i - 1],
        sum(i - 3, 3),
        sum(i - 6, 6),
        Math.sin(angle),
        Math.cos(angle),
        sum(i - day - 6, 6),
        prior[i],
      ];
    };
    const block = (a: number, b: number, stride: number) => {
      const rows: Row[] = [];
      for (let i = a; i + h <= b; i += stride)
        rows.push({ x: features(i), y: sum(i, h) });
      return rows;
    };
    const train = block(day + 6, n - 7 * day, 1),
      validation = block(n - 7 * day, n - 5 * day, h),
      cal = block(n - 5 * day, n - 3 * day, h),
      test = block(n - 3 * day, n, h);
    const { predict, ...stats } = compare(
      train,
      validation,
      cal,
      test,
      { "Recent rate": (x) => x[0], "Previous day": (x) => x[1] },
      (x) => x[8],
    );
    capture?.(train, test);
    const point = predict(features(n));
    for (let i = n - 7 * day; i <= n; i++) prior[i] = predict(features(i));
    return {
      ...stats,
      minutes: h * 5,
      rawRate: mean(test.map((r) => Math.abs(r.y - r.x[0]))),
      point,
      low: Math.max(0, Math.floor(point - stats.radius)),
      high: Math.ceil(point + stats.radius),
    };
  });
}
export function demoWaits() {
  const out: Example[] = [];
  for (let i = 0; i < 60; i++) {
    const { people } = simulate(75, 90, 2, 70000 + i, true);
    people.forEach((p, j) => {
      const start = i * 86400 + p.enter,
        end = i * 86400 + p.start;
      out.push({
        start,
        end,
        seconds: end - start,
        ahead: people.slice(0, j).filter((q) => q.start > p.enter).length,
      });
    });
  }
  return out;
}
export const waitsCSV = () =>
  [
    "arrival_seconds,ahead,wait_seconds",
    ...demoWaits().map((e) => [e.start, e.ahead, e.seconds].join(",")),
  ].join("\n");
export function parseWaits(csv: string) {
  const lines = csv.trim().split(/\r?\n/);
  if (lines.shift() !== "arrival_seconds,ahead,wait_seconds")
    throw Error("Use arrival_seconds,ahead,wait_seconds.");
  if (lines.length < 300 || lines.length > 15000)
    throw Error("Provide 300 to 15,000 completed waits.");
  let prev = -1;
  return lines.map((line, i) => {
    const cells = line.trim().split(",");
    const [start, ahead, seconds] = cells.map(Number);
    if (
      cells.length !== 3 ||
      cells.some((s) => !/^\d{1,10}(\.\d+)?$/.test(s)) ||
      start < prev ||
      !Number.isInteger(ahead) ||
      ahead > 500 ||
      seconds > 86400
    )
      throw Error("Invalid values or arrival order on line " + (i + 2) + ".");
    prev = start;
    return { start, ahead, seconds, end: start + seconds };
  });
}
export function waitForecast(csv?: string, capture?: Capture) {
  const rows = csv == null ? demoWaits() : parseWaits(csv);
  const cuts = [0, 0.6, 0.75, 0.85]
    .map((q) => rows[Math.floor(q * rows.length)].start)
    .concat(Infinity);
  const blocks = cuts
    .slice(0, -1)
    .map((t, i) => rows.filter((e) => e.start >= t && e.end < cuts[i + 1]));
  if (blocks.some((b) => b.length < 20))
    throw Error(
      "Too few completed journeys in a time block. Include a longer history.",
    );
  const train = blocks[0],
    ridge = fit(train),
    avg = mean(train.map((r) => r.seconds));
  const [a, b, c, d] = blocks.map((block) =>
    block.map((e) => ({ x: [e.ahead], y: e.seconds })),
  );
  const { predict, ...stats } = compare(a, b, c, d, {
    "Historical mean": () => avg,
    "Queue regression": (x) => ridge(x[0]),
  });
  capture?.(a, d);
  const ahead = [...new Set(train.map((r) => r.ahead))].sort((a, b) => a - b);
  return {
    ...stats,
    points: ahead.map((n) => ({ ahead: n, point: predict([n]) })),
    total: rows.length,
  };
}
