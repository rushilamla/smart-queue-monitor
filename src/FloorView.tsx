import React, { useState } from "react";
import { rectify, crossings } from "./floor";
import type { Point, Zone } from "./geometry";
export function FloorView({
  zone,
  tracks,
}: {
  zone: Zone;
  tracks: { id: number; points: Point[] }[];
}) {
  const [active, show] = useState(false),
    [line, move] = useState(50);
  const project = rectify(zone);
  if (!project)
    return <small>Floor view requires a convex four-corner queue zone.</small>;
  if (!active)
    return <button onClick={() => show(true)}>Open floor view</button>;
  let f = 0,
    r = 0;
  const cells = Array(24).fill(0) as number[];
  const paths = tracks.map((track) => {
    const ps = track.points.map(project);
    for (const p of ps)
      if (p)
        cells[
          Math.min(3, Math.floor(Math.max(0, p[1]) * 4)) * 6 +
            Math.min(5, Math.floor(Math.max(0, p[0]) * 6))
        ]++;
    const counts = crossings(ps, line / 100);
    f += counts.forward;
    r += counts.reverse;
    return ps
      .map((p, i) =>
        p ? (ps[i - 1] ? "L" : "M") + p[0] * 600 + " " + p[1] * 240 : "",
      )
      .join(" ");
  });
  return (
    <div>
      <button onClick={() => show(false)}>Close floor view</button>
      <p>
        For a rectangular floor, draw the amber zone from the top left
        clockwise. The four corners map to a normalised rectangle. Crossings use
        the selected trail window and track filter.
      </p>
      <svg
        className="flowmap"
        viewBox="0 0 600 240"
        role="img"
        aria-label="Rectified queue zone and counting line"
      >
        <rect width="600" height="240" fill="#142642" />
        {cells.map((n, i) => (
          <rect
            key={i}
            x={(i % 6) * 100}
            y={Math.floor(i / 6) * 60}
            width={99}
            height={59}
            fill="#2c94ff"
            opacity={0.06 + (0.68 * n) / Math.max(1, ...cells)}
          />
        ))}
        {paths.map((d, i) => (
          <path key={i} d={d} stroke="#76f0cb" strokeWidth="4" fill="none" />
        ))}
        <path
          d={"M" + line * 6 + " 0v240"}
          stroke="#ffbf5e"
          strokeDasharray="8 4"
          strokeWidth="3"
        />
      </svg>
      <p>
        Brighter cells show more sampled foot positions after perspective
        correction. {cells.reduce((a, b) => a + b, 0)} samples inside the zone.
        Sampling rate affects intensity.
      </p>
      <label>
        Counting line · {line}%{" "}
        <input
          type="range"
          value={line}
          min={5}
          max={95}
          onChange={(e) => move(+e.target.value)}
        />
      </label>
      <p>
        Left to right · {f} &nbsp; Right to left · {r}. Repeat crossings count
        separately.
      </p>
    </div>
  );
}
