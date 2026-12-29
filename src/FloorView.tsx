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
  const paths = tracks.map((track) => {
    const ps = track.points.map(project);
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
