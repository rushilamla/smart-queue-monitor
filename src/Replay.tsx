import { Activity } from "lucide-react";
import { useMemo, useState } from "react";
import { clock, type useSource } from "./feed";
import { mean, at, type Sample } from "./domain";

type FeedState = Pick<
  ReturnType<typeof useSource>,
  "rows" | "duration" | "time" | "seek"
> &
  Partial<Pick<ReturnType<typeof useSource>, "video">>;
const lanes = ["In view", "Queue", "Service"];
const count = (row: Sample, lane: number) =>
  lane === 0 ? row.tracks.length : lane === 1 ? row.waiting : row.serving;

export function Timeline({ feed }: { feed: FeedState }) {
  const { rows, time, duration } = feed;
  const [hover, preview] = useState<number>();
  const bars = useMemo(() => {
    if (!duration || !rows.length) return null;
    const bins = 120;
    const data = Array.from({ length: bins }, (_, i) =>
      at(rows, (duration * i) / bins),
    );
    return lanes.map((label, i) => {
      const max = Math.max(1, ...rows.map((r) => count(r, i)));
      return (
        <div className="lane" key={label}>
          <span>{label}</span>
          <svg
            viewBox={"0 0 " + bins + " 20"}
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {data.map((r, j) => {
              const h = (count(r, i) * 19) / max;
              return <rect key={j} x={j} y={20 - h} width=".79" height={h} />;
            })}
          </svg>
        </div>
      );
    });
  }, [rows, duration]);
  if (!bars) return null;
  const row = hover === undefined ? null : at(rows, hover);
  return (
    <section className="timeline" aria-label="Replay counts by time">
      <div className="ruler">
        {Array.from({ length: 7 }, (_, i) => (
          <span key={i}>{clock((i * duration) / 6)}</span>
        ))}
      </div>
      {bars}
      <div className="scrub">
        <i style={{ left: Math.min(time / duration, 1) * 100 + "%" }} />
        <input
          type="range"
          min={0}
          max={duration}
          value={time}
          step=".05"
          aria-label="Inspect replay time"
          aria-valuetext={clock(time) + " of " + clock(duration)}
          onChange={(e) => {
            feed.video?.current?.pause();
            feed.seek(+e.target.value);
          }}
          onPointerMove={(e) => {
            const b = e.currentTarget.getBoundingClientRect();
            preview(
              Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)) *
                duration,
            );
          }}
          onPointerLeave={() => preview(undefined)}
          onPointerUp={() => preview(undefined)}
        />
        {row && hover !== undefined && (
          <output
            style={{
              left: "clamp(92px," + (hover / duration) * 100 + "%,100% - 92px)",
            }}
          >
            {clock(hover)} · {row.waiting} waiting · {row.serving} at desk
          </output>
        )}
      </div>
    </section>
  );
}

export function Changes({ feed }: { feed: FeedState }) {
  const events = useMemo(
    () =>
      feed.rows.flatMap((r, i, rows) => {
        const prev = rows[i - 1];
        if (!prev) return [{ t: r.t, text: "Start of replay" }];
        return [1, 2].flatMap((lane) => {
          const n = count(r, lane),
            old = count(prev, lane);
          return n === old
            ? []
            : [{ t: r.t, text: lanes[lane] + " count  " + old + " → " + n }];
        });
      }),
    [feed.rows],
  );
  return (
    <div className="eventLog">
      <p>Choose a count change to pause the replay there.</p>
      {events.map((event, i) => (
        <button
          key={i}
          onClick={() => {
            feed.video?.current?.pause();
            feed.seek(event.t);
          }}
        >
          <code>
            {clock(event.t)}.{Math.floor(event.t * 10) % 10}
          </code>
          {event.text}
        </button>
      ))}
    </div>
  );
}

export function Readout({
  now,
  time,
  waits,
  ready = true,
}: {
  now: Sample;
  time: number;
  waits: number[];
  ready?: boolean;
}) {
  return (
    <div className="readout">
      <div className="bar">
        <h3>
          <Activity size={15} />
          Occupancy
        </h3>
        <code>{clock(time)}</code>
      </div>
      <div className="readValues">
        {[
          ["In view", now.tracks.length],
          ["Queue", now.waiting],
          ["Service", now.serving],
        ].map(([label, value]) => (
          <div key={label}>
            <strong>{ready ? value : "—"}</strong>
            <span>{label}</span>
          </div>
        ))}
      </div>
      <div className="waitLine">
        <span>Mean wait</span>
        <b>{waits.length ? mean(waits).toFixed(1) + "s" : "—"}</b>
        <small>
          {waits.length ? waits.length + " completed" : "No completed waits"}
        </small>
      </div>
    </div>
  );
}
