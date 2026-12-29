export const header =
  "timestamp_seconds,manual_waiting,observed_waiting,manual_alert,observed_alert";
export function evaluatePilot(text: string) {
  const rows = text.trim().split(/\r?\n/);
  if (rows.shift() !== header || rows.length < 2 || rows.length > 10000)
    throw Error("Use the template header and 2–10,000 observations.");
  let previous = -1,
    absolute = 0,
    bias = 0,
    tp = 0,
    fp = 0,
    fn = 0,
    peak = 0;
  rows.forEach((line, i) => {
    const cells = line.split(",");
    const [t, m, o, truth, pred] = cells.map(Number);
    if (
      cells.length !== 5 ||
      cells.some((s) => !/^\d+(\.\d+)?$/.test(s)) ||
      !Number.isFinite(t) ||
      t <= previous ||
      ![m, o].every((n) => Number.isInteger(n) && n <= 10000) ||
      ![truth, pred].every((n) => n === 1 || n === 0)
    )
      throw Error("Check sample order, counts and flags on line " + (i + 2));
    previous = t;
    absolute += Math.abs(o - m);
    peak = Math.max(peak, Math.abs(o - m));
    bias += o - m;
    if (pred && truth) tp++;
    else if (pred) fp++;
    else if (truth) fn++;
  });
  const n = rows.length;
  return {
    n,
    mae: absolute / n,
    bias: bias / n,
    peak,
    precision: tp + fp ? tp / (tp + fp) : null,
    recall: tp + fn ? tp / (tp + fn) : null,
  };
}
