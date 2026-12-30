import { Activity } from "lucide-react";
import { useMemo } from "react";
import { clock, type useSource } from "./feed";
import { mean, type Sample } from "./domain";

type FeedState = Pick<ReturnType<typeof useSource>, "rows" | "seek" | "video">;
const lanes = ["In view", "Queue", "Service"];
const count = (row: Sample, lane: number) =>
  lane === 0 ? row.tracks.length : lane === 1 ? row.waiting : row.serving;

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
            feed.video.current?.pause();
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
