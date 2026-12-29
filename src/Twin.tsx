import React from "react";
import type { simulate } from "./domain";
type Person = ReturnType<typeof simulate>["people"][number];
export function Twin({
  people,
  n,
  separate,
  t,
}: {
  people: Person[];
  n: number;
  separate: boolean;
  t: number;
}) {
  const waiting = people.filter((p) => p.enter <= t && t < p.start);
  const busy = people.filter((p) => !p.left && p.start <= t && p.end > t);
  const exited = people.filter((p) => p.end <= t);
  const lanes = Array.from({ length: n }, (_, i) =>
    waiting.filter((p) => p.lane === i),
  );
  const x = (i: number) => 64 + ((i + 0.5) * 672) / n;
  const shown = waiting.filter((p, i) =>
    separate ? lanes[p.lane].indexOf(p) < 7 : i < 48,
  );
  const pos = (p: Person) => {
    if (busy.includes(p)) return [x(p.lane), 102];
    if (separate) return [x(p.lane), 148 + lanes[p.lane].indexOf(p) * 32];
    const i = waiting.indexOf(p),
      row = Math.floor(i / 12);
    return [105 + 50 * (row % 2 ? 11 - (i % 12) : i % 12), 155 + row * 53];
  };
  return (
    <div className="twin">
      <div className="bar">
        <h3>Facility twin</h3>
        <small>{separate ? "Shortest line" : "Shared FIFO"} · Simulated</small>
      </div>
      <svg
        viewBox="0 0 800 420"
        role="img"
        aria-label={
          waiting.length + " waiting and " + busy.length + " being served"
        }
      >
        <defs>
          <pattern
            id="tiles"
            width="32"
            height="32"
            patternUnits="userSpaceOnUse"
          >
            <path d="M32 0H0V32" fill="none" stroke="#223858" />
          </pattern>
        </defs>
        <rect width="800" height="420" fill="url(#tiles)" />
        <path
          d="M50 356V22H750V356 M50 356H308 M492 356H750"
          fill="none"
          stroke="#4a6386"
          strokeWidth="4"
        />
        <text x="400" y="396">
          ↑ ENTRANCE
        </text>
        <text x="770" y="235" transform="rotate(-90 770 235)">
          EXIT →
        </text>
        {lanes.map((lane, i) => {
          const active = busy.find((p) => p.lane === i);
          return (
            <g key={i} transform={"translate(" + x(i) + " 0)"}>
              <rect
                x="-36"
                y="34"
                width="72"
                height="45"
                rx="9"
                fill={active ? "#12685f" : "#2c4264"}
              />
              <text y="61">C{i + 1}</text>
              {active && (
                <rect
                  x="-31"
                  y="69"
                  width={
                    (62 * (t - active.start)) / (active.end - active.start)
                  }
                  height="4"
                  fill="#4ef2cd"
                />
              )}
              {separate && (
                <>
                  <path
                    d="M-30 133V332M30 133V332"
                    stroke="#50688a"
                    strokeDasharray="6 5"
                  />
                  <text y="352">{lane.length}</text>
                </>
              )}
            </g>
          );
        })}
        {!separate && (
          <path
            d="M84 181H628 M684 234H135 M84 287H628"
            stroke="#637e9e"
            strokeWidth="4"
            strokeLinecap="round"
          />
        )}
        {[...shown, ...busy].map((p) => {
          const [cx, cy] = pos(p),
            serving = p.start <= t;
          return (
            <g
              key={p.enter}
              style={{
                transform: "translate(" + cx + "px," + cy + "px)",
                transition: "transform .18s ease",
              }}
            >
              <title>
                {serving ? "In service" : "Waiting"} · {Math.floor(t - p.enter)}
                s since arrival
              </title>
              <ellipse
                cy="3"
                rx="15"
                ry="9"
                fill={serving ? "#2dd4bf" : "#638dff"}
              />
              <circle
                cy="-3"
                r="8"
                fill={serving ? "#bffff2" : "#d9e6ff"}
                stroke="#132547"
                strokeWidth="2"
              />
            </g>
          );
        })}
      </svg>
      <div className={separate ? "lanes" : "summary"}>
        <b>{waiting.length} waiting</b>
        <span>{busy.length} in service</span>
        <span>{exited.filter((p) => !p.left).length} served</span>
        <span>{exited.filter((p) => p.left).length} left</span>
      </div>
      {waiting.length > shown.length && (
        <small>
          +{waiting.length - shown.length} waiting beyond the visible floor
        </small>
      )}
    </div>
  );
}
