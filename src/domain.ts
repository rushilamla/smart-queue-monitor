import { similarity } from "./appearance";
import { assign } from "./assignment";
export type Box = [number, number, number, number, number];
import { contains, type Zone } from "./geometry";
export type { Zone } from "./geometry";
export type Frame = { t: number; boxes: Box[]; colors?: Uint8Array[] };
export const defaults: Zone[] = [
  [0.79, 0.48, 0.21, 0.52],
  [0.26, 0.5, 0.19, 0.5],
];
export type Track = {
  id: number;
  box: Box;
  zone: number;
  since: number;
  last: number;
  partial: boolean;
  vx: number;
  vy: number;
  hits: number;
};
export type Sample = {
  t: number;
  tracks: Track[];
  waiting: number;
  serving: number;
  waits: number[];
  services: number[];
};
export const empty: Sample = {
  t: 0,
  tracks: [],
  waiting: 0,
  serving: 0,
  waits: [],
  services: [],
};
function overlap(a: Box, b: Box) {
  const span = (i: number) =>
    Math.max(
      0,
      Math.min(a[i] + a[i + 2], b[i] + b[i + 2]) - Math.max(a[i], b[i]),
    );
  const shared = span(0) * span(1);
  return shared / (a[2] * a[3] + b[2] * b[3] - shared);
}
// Conservative short-term matching. Lost observations never count as departures.
export function tracker(zones: Zone[], legacy = false) {
  let next = 1;
  const active = new Map<number, Track>();
  const memory = new WeakMap<Track, Uint8Array>();
  return ({ t, boxes, colors }: Frame): Sample => {
    const descriptors = colors
      ? new Map(boxes.map((b, i) => [b, colors[i]]))
      : undefined;
    for (const [id, p] of active) if (t - p.last > 1) active.delete(id);
    const unused = new Set(active.values()),
      tracks: Track[] = [],
      waits: number[] = [],
      services: number[] = [];
    const accepted: Box[] = [];
    for (const box of [...boxes].sort((a, b) => b[4] - a[4])) {
      if (
        box[4] >= (legacy ? 0.35 : 0.22) &&
        !accepted.some((p) => overlap(p, box) > 0.55)
      )
        accepted.push(box);
    }
    for (const weak of [false, true]) {
      const candidates = accepted.filter((b) => b[4] < 0.45 === weak);
      if (!candidates.length) continue;
      const pool = Array.from(unused).filter(
        (p) => !weak || (p.hits >= 2 && t - p.last <= 0.5),
      );
      const scores = candidates.map((box) =>
        pool.map((p) => {
          const predicted: Box = [...p.box];
          const dt = Math.min(!legacy && p.hits >= 4 ? 1 : 0.6, t - p.last);
          predicted[0] += p.vx * dt;
          predicted[1] += p.vy * dt;
          const score = Math.max(
            overlap(predicted, box),
            0.7 * overlap(p.box, box),
          );
          if (box[4] < 0.35 && (p.hits < 3 || score < 0.68)) return 0;
          const before = memory.get(p),
            after = descriptors?.get(box);
          if (before && after && !weak && p.hits >= 2) {
            const color = similarity(before, after);
            // Only relax spatial gating for a brief gap and a close clothing match.
            if (
              score > 0.24 ||
              (t - p.last <= 0.8 && score > 0.08 && color >= 0.82)
            )
              return 0.72 * score + 0.28 * color;
          }
          return score > (weak ? 0.55 : 0.24) ? score : 0;
        }),
      );
      const matches = assign(scores);
      for (const [i, box] of candidates.entries()) {
        const prev: Track | undefined = pool[matches[i]];
        if (!prev && weak) continue;
        if (prev) unused.delete(prev);
        const footX = box[0] + box[2] / 2,
          footY = box[1] + box[3];
        const zone = zones.findIndex((z) => contains(z, footX, footY));
        const same = prev?.zone === zone;
        const track = {
          id: prev?.id ?? next++,
          box,
          hits: (prev?.hits ?? 0) + 1,
          vy:
            prev && t > prev.last
              ? 0.35 * prev.vy +
                (0.65 * (box[1] + box[3] / 2 - prev.box[1] - prev.box[3] / 2)) /
                  (t - prev.last)
              : 0,
          vx:
            prev && t > prev.last
              ? 0.35 * prev.vx +
                (0.65 * (footX - prev.box[0] - prev.box[2] / 2)) /
                  (t - prev.last)
              : 0,
          zone,
          since: same ? prev!.since : t,
          last: t,
          partial: same ? prev!.partial : !prev,
        };
        if (prev && !prev.partial && t - prev.since >= 1) {
          if (prev.zone === 0 && zone === 1) waits.push(t - prev.since);
          if (prev.zone === 1 && zone === -1) services.push(t - prev.since);
        }
        const swatch = descriptors?.get(box);
        if (swatch) memory.set(track, swatch);
        tracks.push(track);
        active.set(track.id, track);
      }
    }
    return {
      t,
      tracks,
      waiting: tracks.filter((p) => p.zone === 0).length,
      serving: tracks.filter((p) => p.zone === 1).length,
      waits,
      services,
    };
  };
}
export function at(samples: Sample[], time: number) {
  let lo = 0,
    hi = samples.length;
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    if (samples[m].t <= time) lo = m + 1;
    else hi = m;
  }
  return samples[lo - 1] ?? empty;
}
export function mean(a: number[]) {
  return a.length ? a.reduce((v, n) => v + n, 0) / a.length : 0;
}
export function percentile(a: number[], q: number) {
  return (
    [...a].sort((x, y) => x - y)[Math.max(0, Math.ceil(q * a.length) - 1)] ?? 0
  );
}
export function simulate(
  rate: number,
  duration: number,
  n: number,
  seed = 42,
  rush = false,
  separate = false,
  patience = Infinity,
  closure = false,
) {
  const lanes = Array.from({ length: n }, () => [] as number[]);
  // FIFO service. Paired runs consume exactly two draws for each customer.
  const random = () =>
    ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) + 0.5) / 4294967296;
  const free = Array(n).fill(0) as number[];
  const people: {
    enter: number;
    start: number;
    end: number;
    lane: number;
    left: boolean;
  }[] = [];
  for (let s = 0; s < 3600;) {
    // Poisson arrivals in each minute. Rate doubles in minutes 20–29 during a surge.
    const limit = s + 60;
    const intensity = rate * (rush && s >= 1200 && s < 1800 ? 2 : 1);
    while ((s += (-Math.log(random()) * 3600) / intensity) < limit) {
      if (separate)
        for (const lane of lanes)
          while (lane.length && lane[0] <= s) lane.shift();
      const reopening = (v: number, i: number) =>
        closure && i === n - 1 && v >= 1200 && v < 1800 ? 1800 : v;
      const sizes = separate
        ? lanes.map((q, i) =>
            n > 1 && reopening(s, i) > s ? Infinity : q.length,
          )
        : closure
          ? free.map((v, i) => reopening(Math.max(s, v), i))
          : free;
      const lane = sizes.indexOf(Math.min(...sizes)),
        scheduled = reopening(Math.max(s, free[lane]), lane),
        left = scheduled > s + patience,
        start = left ? s + patience : scheduled;
      const serviceTime = duration * (0.5 + random());
      const end = left ? start : start + serviceTime;
      if (separate) {
        lanes[lane].push(end);
        if (left) lanes[lane].sort((a, b) => a - b);
      }
      if (!left) free[lane] = end;
      people.push({ enter: s, start, end, lane, left });
    }
    s = limit;
  }
  const waits = people.filter((p) => !p.left).map((p) => p.start - p.enter);
  const series = Array.from(
    { length: 61 },
    (_, i) =>
      people.filter((p) => p.enter <= i * 60 && p.start > i * 60).length,
  );
  return {
    people,
    avg: mean(waits),
    p95: percentile(
      people.map((p) => (p.left ? Infinity : p.start - p.enter)),
      0.95,
    ),
    series,
    done: people.filter((p) => !p.left && p.end <= 3600).length,
  };
}
