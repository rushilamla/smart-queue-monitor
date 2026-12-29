import type { Box } from "./domain";
export const size = 416;
// YOLOX COCO export uses planar BGR at the original 0–255 scale.
export function planes(rgba: Uint8ClampedArray) {
  const n = size * size,
    input = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    input[i] = rgba[i * 4 + 2];
    input[n + i] = rgba[i * 4 + 1];
    input[n * 2 + i] = rgba[i * 4];
  }
  return input;
}
function iou([x, y, w, h]: Box, [l, t, a, b]: Box) {
  const area =
    Math.max(0, Math.min(x + w, l + a) - Math.max(x, l)) *
    Math.max(0, Math.min(y + h, t + b) - Math.max(y, t));
  return area / (w * h + a * b - area);
}
export function decode(data: Float32Array, width: number, height: number) {
  if (data.length !== 3549 * 85) throw Error("Unexpected YOLOX output");
  const candidates: Box[] = [];
  let offset = 0;
  for (const stride of [8, 16, 32]) {
    const n = size / stride;
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++, offset += 85) {
        const confidence = data[offset + 4] * data[offset + 5];
        if (!(confidence >= 0.22)) continue;
        const cx = (x + data[offset]) * stride,
          cy = (y + data[offset + 1]) * stride,
          w = Math.exp(data[offset + 2]) * stride,
          h = Math.exp(data[offset + 3]) * stride;
        const l = Math.max(0, (cx - w / 2) / width),
          t = Math.max(0, (cy - h / 2) / height);
        const r = Math.min(1, (cx + w / 2) / width),
          b = Math.min(1, (cy + h / 2) / height);
        if (r > l && b > t) candidates.push([l, t, r - l, b - t, confidence]);
      }
  }
  const result: Box[] = [];
  for (const box of candidates.sort((a, b) => b[4] - a[4])) {
    if (!result.some((prev) => iou(prev, box) > 0.45)) result.push(box);
    if (result.length === 100) break;
  }
  return result;
}
