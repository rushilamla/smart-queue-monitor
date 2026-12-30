import React, { useState } from "react";
import { Trophy } from "lucide-react";
import { match, price, shifts } from "./game";
export function Challenge() {
  const [index, choose] = useState(0),
    [round, next] = useState(0),
    [counters, set] = useState(3),
    [separate, split] = useState(false),
    [result, show] = useState<ReturnType<typeof match>>();
  const shift = shifts[index],
    max = shift.budget / price;
  const gap = result ? +(result.you.score - result.ai.score).toFixed(2) : 0;
  return (
    <div className="arena">
      <section className="card panel">
        <h3>Choose your shift</h3>
        <div>
          {shifts.map((s, i) => (
            <button
              key={i}
              aria-pressed={index === i}
              onClick={() => {
                choose(i);
                set(Math.min(counters, s.budget / price));
                show(undefined);
                next(0);
              }}
            >
              {s.name}
            </button>
          ))}
        </div>
        <p>
          {shift.rate} arrivals/hour · {shift.service}s mean service ·{" "}
          {shift.rush ? "Double arrivals in minutes 20–29" : "Steady demand"}
        </p>
        <label>
          Open counters · ₹{price} each{" "}
          <select
            value={counters}
            onChange={(e) => {
              set(+e.target.value);
              show(undefined);
            }}
          >
            {Array.from({ length: max }, (_, i) => (
              <option key={i}>{i + 1}</option>
            ))}
          </select>
        </label>
        <div>
          {["Shared line", "Shortest line"].map((name, i) => (
            <button
              key={name}
              aria-pressed={separate === !!i}
              onClick={() => {
                split(!!i);
                show(undefined);
              }}
            >
              {name}
            </button>
          ))}
        </div>
        <div className="budgetStrip" aria-hidden="true">
          {Array.from({ length: max }, (_, i) => (
            <i key={i} data-used={i < counters} />
          ))}
        </div>
        <p>
          Hourly spend{" "}
          <strong>
            ₹{counters * price} / ₹{shift.budget}
          </strong>
        </p>
        <button
          className="primary"
          onClick={() => show(match(shift, { counters, separate }, round))}
        >
          Run challenge
        </button>
      </section>
      <section className="card panel duel" aria-live="polite">
        <h3>
          <Trophy /> Round {round + 1} ·{" "}
          {result
            ? gap === 0
              ? "Draw"
              : gap > 0
                ? "You win"
                : "AI wins"
            : "You vs QueueIQ"}
        </h3>
        {result ? (
          <>
            {[result.you, result.ai].map((r, i) => (
              <div key={i} className="score">
                <strong>
                  {i ? "AI" : "You"} · {r.counters} counters ·{" "}
                  {r.separate ? "Shortest" : "Shared"} · ₹{r.spend}
                </strong>
                <h2>{r.score.toFixed(2)} pts</h2>
                <div className="outcomes">
                  <i
                    style={{
                      width:
                        (100 * (r.total - r.left - r.late)) / r.total + "%",
                    }}
                  />
                  <i style={{ width: (100 * r.late) / r.total + "%" }} />
                </div>
                <p>
                  {r.total - r.left - r.late} on time · {r.late} late · {r.left}{" "}
                  walkouts · {r.wait ?? "—"}s mean served wait
                </p>
              </div>
            ))}
            <p>
              {gap === 0
                ? "Matched the optimiser. Try a new round."
                : (gap > 0 ? "You lead" : "AI leads") +
                  " by " +
                  Math.abs(gap).toFixed(2) +
                  " points. " +
                  (result.you.spend > result.ai.spend
                    ? "Try cutting a counter to recover staffing points."
                    : result.you.left > result.ai.left
                      ? "Try more capacity to prevent walkouts."
                      : "Compare line policies at the same spend.")}
            </p>
            <button
              onClick={() => {
                next(round + 1);
                show(undefined);
              }}
            >
              New round
            </button>
          </>
        ) : (
          <>
            <div
              className="counterSketch"
              aria-label={
                counters +
                " counters, " +
                (separate ? "separate lines" : "shared line")
              }
              role="img"
            >
              <svg viewBox="0 0 360 104">
                {Array.from({ length: counters }, (_, i) => {
                  const x = 180 + (i - (counters - 1) / 2) * 45;
                  return (
                    <g key={i}>
                      <path
                        d={"M" + x + " 42 V52 L" + (separate ? x : 180) + " 68"}
                        stroke="#8aafe9"
                        strokeWidth="1.6"
                        fill="none"
                        strokeDasharray="3 3"
                      />
                      <rect
                        x={x - 19}
                        y={8}
                        width="38"
                        height="32"
                        rx="6"
                        fill="#225ce4"
                      />
                      <text
                        x={x}
                        y="28"
                        textAnchor="middle"
                        fontSize="12"
                        fill="white"
                      >
                        C{i + 1}
                      </text>
                    </g>
                  );
                })}
                {Array.from(
                  { length: separate ? Math.min(9, counters * 3) : 9 },
                  (_, i) => (
                    <circle
                      key={i}
                      r="5"
                      cx={
                        180 +
                        (separate
                          ? ((i % counters) - (counters - 1) / 2) * 45
                          : (i - 4) * 16)
                      }
                      cy={separate ? 67 + Math.floor(i / counters) * 12 : 78}
                      fill="#5878aa"
                    />
                  ),
                )}
              </svg>
            </div>
            <h2>Serve more people within five minutes.</h2>
            <p>
              Pick a staffing level and a line policy. The optimiser tests every
              affordable combination over six simulated hours.
            </p>
            <p>
              Both plans then face the same 20 unseen hours. Change your plan to
              replay those hours or start a new round for fresh arrivals.
            </p>
          </>
        )}
      </section>
      <section className="card panel">
        <h3>How to score</h3>
        <p>
          Earn 1 point per percentage point served within five minutes and half
          credit for later service. People leave after ten minutes and earn
          zero. Every ₹50 spent per hour costs 1 point. Scores include every
          arrival, even if service starts after closing.
        </p>
      </section>
    </div>
  );
}
