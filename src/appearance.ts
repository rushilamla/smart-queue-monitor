import type { Box } from "./domain";
// Coarse 4x4x4 clothing colours only. No image crops or persistent identifiers.
export function shirt(
  rgba: Uint8ClampedArray,
  stride: number,
  width: number,
  height: number,
  [x, y, w, h]: Box,
) {
  const bins = new Uint8Array(64);
  for (let j = 0; j < 8; j++)
    for (let i = 0; i < 8; i++) {
      const col = Math.min(
        width - 1,
        Math.max(0, Math.floor((x + w * (0.25 + i / 16)) * width)),
      );
      const row = Math.min(
        height - 1,
        Math.max(0, Math.floor((y + h * (0.25 + j / 24)) * height)),
      );
      const k = 4 * (row * stride + col);
      bins[(rgba[k] >> 6) * 16 + (rgba[k + 1] >> 6) * 4 + (rgba[k + 2] >> 6)]++;
    }
  return bins;
}
export function similarity(a: Uint8Array, b: Uint8Array) {
  let sum = 0;
  for (let i = 0; i < 64; i++) sum += Math.min(a[i], b[i]);
  return sum / 64;
}
