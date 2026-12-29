import { mean, type Sample } from "./domain";

export type Observation = Pick<
  Sample,
  "t" | "waiting" | "serving" | "waits" | "services"
> & { detected: number };
export function summarise(rows: Sample[]): Observation[] {
  return rows.map(({ t, tracks, waiting, serving, waits, services }) => ({
    t,
    detected: tracks.length,
    waiting,
    serving,
    waits,
    services,
  }));
}

export type Example = {
  start: number;
  end: number;
  ahead: number;
  seconds: number;
};
// Reconstruct the queue state immediately BEFORE arrival, excluding the new visitor.
export function journeys(rows: Observation[]) {
  const result: Example[] = [];
  rows.forEach((r, i) => {
    for (const seconds of r.waits) {
      const start = r.t - seconds;
      let j = i - 1;
      while (j >= 0 && rows[j].t >= start - 0.00001) j--;
      if (j < 0 || seconds < 1 || start - rows[j].t > 1) continue;
      result.push({ start, end: r.t, ahead: rows[j].waiting, seconds });
    }
  });
  return result.sort((a, b) => a.start - b.start);
}
// Regularised linear fit with a nonnegative queue-length effect.
export function fit(train: Example[]) {
  const x = mean(train.map((r) => r.ahead)),
    y = mean(train.map((r) => r.seconds));
  const cov = train.reduce((v, r) => v + (r.ahead - x) * (r.seconds - y), 0);
  const variance = train.reduce((v, r) => v + (r.ahead - x) ** 2, 0);
  const slope = Math.max(0, cov / (variance + 1));
  return (ahead: number) => Math.max(0, y + slope * (ahead - x));
}
export function estimate(rows: Observation[]) {
  const examples = journeys(rows),
    queue = rows.at(-1)?.waiting ?? 0;
  const errors: number[] = [],
    baseline: number[] = [];
  // Evaluate the last quarter in arrival order. No outcome after an arrival is training data for it.
  for (const test of examples.slice(Math.floor(examples.length * 0.75))) {
    const past = examples.filter((e) => e.end < test.start);
    if (past.length < 15) continue;
    errors.push(Math.abs(test.seconds - fit(past)(test.ahead)));
    baseline.push(Math.abs(test.seconds - mean(past.map((e) => e.seconds))));
  }
  const mae = mean(errors),
    naive = mean(baseline);
  const supported =
    examples.length >= 20 &&
    errors.length >= 5 &&
    examples.some((e) => e.ahead >= queue) &&
    examples.some((e) => e.ahead <= queue);
  const learned = mae < naive;
  return {
    count: examples.length,
    tests: errors.length,
    mae,
    naive,
    learned,
    queue,
    next: supported
      ? learned
        ? fit(examples)(queue)
        : mean(examples.map((e) => e.seconds))
      : null,
  };
}
