import { simulate } from "./domain";
export const shifts = [
  { name: "Clinic morning", rate: 61, service: 138, rush: false, budget: 800 },
  { name: "Lunch surge", rate: 110, service: 92, rush: true, budget: 1000 },
  { name: "Passport office", rate: 82, service: 205, rush: true, budget: 1400 },
];
export type Shift = (typeof shifts)[number];
export type Strategy = { counters: number; separate: boolean };
export const price = 200;
export function evaluate(
  shift: Shift,
  plan: Strategy,
  seed: number,
  runs: number,
) {
  const spend = plan.counters * price;
  if (
    !Number.isInteger(plan.counters) ||
    plan.counters < 1 ||
    spend > shift.budget
  )
    throw Error("Invalid staffing");
  let total = 0,
    left = 0,
    late = 0,
    wait = 0;
  for (let i = 0; i < runs; i++) {
    const { people } = simulate(
      shift.rate,
      shift.service,
      plan.counters,
      (seed + Math.imul(i, 2654435761)) >>> 0,
      shift.rush,
      plan.separate,
      600,
    );
    for (const p of people) {
      total++;
      if (p.left) left++;
      else {
        wait += p.start - p.enter;
        if (p.start - p.enter > 300) late++;
      }
    }
  }
  // Score every arrival, including service that starts after closing.
  const score = +(
    (100 * (total - left - 0.5 * late)) / total -
    spend / 50
  ).toFixed(2);
  return {
    ...plan,
    spend,
    total,
    left,
    late,
    wait: total === left ? null : Math.round(wait / (total - left)),
    score,
  };
}
export function match(shift: Shift, player: Strategy, round: number) {
  const seed = Math.imul(round + 1, 982451653);
  const plans = Array.from({ length: shift.budget / price }, (_, i) =>
    [false, true].map((separate) =>
      evaluate(shift, { counters: i + 1, separate }, seed, 6),
    ),
  ).flat();
  const best = plans.sort((a, b) => b.score - a.score || a.spend - b.spend)[0];
  const test = (plan: Strategy) => evaluate(shift, plan, seed ^ 0x40000000, 20);
  return { you: test(player), ai: test(best) };
}
