import { simulate, mean, percentile } from "./domain";
import { fit, type Example } from "./estimate";
export function evaluate(train: Example[], test: Example[]) {
  if (!train.length || !test.length) throw Error("Empty split");
  if (
    train.some((r) => r.end >= test[0].start) ||
    test.some((r) => r.start < test[0].start)
  )
    throw Error("Overlapping time windows");
  const regression = fit(train),
    baseline = mean(train.map((r) => r.seconds));
  const errors = test.map((r) => Math.abs(r.seconds - regression(r.ahead)));
  return {
    train: train.length,
    test: test.length,
    mae: mean(errors),
    rmse: Math.sqrt(mean(errors.map((v) => v * v))),
    p90: percentile(errors, 0.9),
    baseline: mean(test.map((r) => Math.abs(baseline - r.seconds))),
  };
}
// One independent shift per seed. The holdout never participates in fitting.
export function simulatedCheck() {
  const train: Example[] = [],
    test: Example[] = [];
  for (let i = 0; i < 40; i++) {
    const { people } = simulate(75, 90, 2, 3000 + i, true);
    people.forEach((p, j) => {
      const ahead = people.slice(0, j).filter((q) => q.start > p.enter).length;
      const offset = i * 86400;
      (i < 30 ? train : test).push({
        ahead,
        start: offset + p.enter,
        end: offset + p.start,
        seconds: p.start - p.enter,
      });
    });
  }
  return evaluate(train, test);
}
