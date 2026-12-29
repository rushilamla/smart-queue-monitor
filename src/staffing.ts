export function staffing(
  trials: { p95: number }[][],
  cost: number,
  budget: number,
) {
  const rates = trials.map((runs, i) => ({
    counters: i + 1,
    spend: cost * (i + 1),
    hits: runs.filter((run) => run.p95 <= 300).length,
    meets:
      runs.length > 0 &&
      runs.filter((run) => run.p95 <= 300).length >=
        Math.ceil(0.9 * runs.length),
  }));
  const minimum = rates.find((r) => r.meets);
  const feasible = rates.filter((r) => r.spend <= budget);
  const best = feasible.find((r) => r.meets);
  const fallback = feasible.sort(
    (a, b) => b.hits - a.hits || a.spend - b.spend,
  )[0];
  return { rates, minimum, best, fallback };
}
