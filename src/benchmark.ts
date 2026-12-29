import { tracker, defaults, mean, type Frame } from "./domain";
// Visual review of every 60th original frame. See docs/EVALUATION.md.
const reference = [5, 5, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6];
export function benchmark(frames: Frame[]) {
  if (frames.length !== 123)
    throw new Error(
      "Reference counts apply only to the original 123-sample clinic replay",
    );
  const samples = frames.map(tracker(defaults));
  const rows = reference.map((expected, i) => {
    const detected = samples[i * 10].tracks.length;
    return { frame: 60 * i, expected, detected, error: detected - expected };
  });
  return {
    rows,
    mae: mean(rows.map((r) => Math.abs(r.error))),
    bias: mean(rows.map((r) => r.error)),
  };
}
