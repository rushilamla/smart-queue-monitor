// Maximum-weight rectangular assignment. A zero-weight edge is unmatched.
// Skip the solver when each row can take its highest-scoring edge independently.
export function assign(weights: number[][]) {
  const rows = weights.length,
    cols = weights[0]?.length ?? 0;
  const match = Array(rows).fill(-1) as number[];
  if (!cols) return match;
  const best = weights.map((row) => {
    const n = Math.max(...row);
    return n > 0 ? row.indexOf(n) : -1;
  });
  const claimed = best.filter((i) => i >= 0);
  if (new Set(claimed).size === claimed.length) return best;
  const nr = Math.min(rows, cols),
    nc = Math.max(rows, cols);
  const u = new Float64Array(nr + 1),
    v = new Float64Array(nc + 1),
    owner = new Int32Array(nc + 1),
    from = new Int32Array(nc + 1);
  for (let i = 1; i <= nr; i++) {
    owner[0] = i;
    let j = 0;
    const min = new Float64Array(nc + 1).fill(Infinity),
      seen = new Uint8Array(nc + 1);
    do {
      seen[j] = 1;
      const a = owner[j];
      let delta = Infinity,
        next = 0;
      for (let b = 1; b <= nc; b++)
        if (!seen[b]) {
          const weight =
            rows <= cols ? weights[a - 1][b - 1] : weights[b - 1][a - 1];
          const cost = 1 - weight - u[a] - v[b];
          if (cost < min[b]) {
            min[b] = cost;
            from[b] = j;
          }
          if (min[b] < delta) {
            next = b;
            delta = min[b];
          }
        }
      for (let b = 0; b <= nc; b++) {
        if (seen[b]) {
          u[owner[b]] += delta;
          v[b] -= delta;
        } else min[b] -= delta;
      }
      j = next;
    } while (owner[j]);
    do {
      const b = from[j];
      owner[j] = owner[b];
      j = b;
    } while (j);
  }
  for (let j = 1; j <= nc; j++)
    if (owner[j]) {
      const [a, b] =
        rows <= cols ? [owner[j] - 1, j - 1] : [j - 1, owner[j] - 1];
      if (weights[a][b] > 0) match[a] = b;
    }
  return match;
}
