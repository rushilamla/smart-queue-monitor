import React, { useEffect, useMemo, useState } from "react";
import { Archive, Trash2, Save, Download, Timer } from "lucide-react";
import { mean, type Sample } from "./domain";
import { estimate, summarise, type Observation } from "./estimate";
import type { Input } from "./feed";

type Entry = {
  id: number;
  saved: string;
  source: string;
  samples: number;
  peak: number;
  elapsed: number;
};
const base = "/api/sessions";
const fmt = (n: number) => n.toFixed(1) + " s";
async function api(path: string, init?: RequestInit) {
  const response = await fetch(base + path, { cache: "no-store", ...init });
  if (!response.ok) throw new Error();
  return response.status === 204 ? null : response.json();
}
function exportRows(rows: Observation[]) {
  const a = document.createElement("a");
  const csv = [
    "media_seconds,detected,queue,service,wait_seconds,service_seconds",
    ...rows.map((r) =>
      [
        r.t,
        r.detected,
        r.waiting,
        r.serving,
        r.waits.join("|"),
        r.services.join("|"),
      ].join(","),
    ),
  ].join("\n");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.download = "queueiq-history.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
export function History({
  stats,
  source,
}: {
  stats: Sample[];
  source: Input["kind"];
}) {
  const [list, set] = useState<Entry[]>([]),
    [notice, say] = useState(""),
    [busy, lock] = useState(false);
  const [selected, view] = useState<{
    entry: Entry;
    rows: Observation[];
  } | null>(null);
  const current = useMemo(() => summarise(stats), [stats]);
  const rows = selected?.rows ?? current;
  const model = useMemo(() => estimate(rows), [rows]);
  const waits = rows.flatMap((r) => r.waits);
  const refresh = async () => set(await api(""));
  async function run(action: () => Promise<void>) {
    lock(true);
    say("");
    try {
      await action();
    } catch {
      say("Local history unavailable. Check the Python server and try again.");
    } finally {
      lock(false);
    }
  }
  useEffect(() => {
    void run(refresh);
  }, []);
  function save() {
    void run(async () => {
      const result = await api("", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source, rows: current }),
      });
      await refresh();
      view(null);
      say(
        result.created
          ? "Session saved on this computer."
          : "This snapshot is already saved.",
      );
    });
  }
  return (
    <>
      <section className="card panel archive">
        <div className="bar">
          <h3>
            <Archive /> Local history
          </h3>
          <button
            className="primary"
            disabled={busy || !current.length}
            onClick={save}
          >
            <Save />
            Save session
          </button>
        </div>
        <p>
          Save the current analysis window on this computer. Only counts, media
          times and durations are stored. Snapshots remain until deleted.
        </p>
        <p role="status">{notice}</p>
        {list.length === 0 ? (
          <p>No sessions saved yet.</p>
        ) : (
          <div className="table">
            <table>
              <thead>
                <tr>
                  <th>Source · saved locally</th>
                  <th>Span</th>
                  <th>Peak queue</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {list.map((e) => (
                  <tr key={e.id}>
                    <td>
                      {e.source} ·{" "}
                      {new Date(
                        e.saved.replace(" ", "T") + "Z",
                      ).toLocaleString()}
                    </td>
                    <td>{fmt(e.elapsed)}</td>
                    <td>{e.peak}</td>
                    <td>
                      <button
                        disabled={busy}
                        aria-pressed={selected?.entry.id === e.id}
                        onClick={() =>
                          run(async () => {
                            const data = await api("/" + e.id);
                            view({ entry: e, rows: data.rows });
                          })
                        }
                      >
                        Review
                      </button>
                      <button
                        disabled={busy}
                        title={"Delete session " + e.id}
                        onClick={() => {
                          if (
                            confirm(
                              "Delete this saved snapshot from this computer?",
                            )
                          )
                            void run(async () => {
                              await api("/" + e.id, { method: "DELETE" });
                              if (selected?.entry.id === e.id) view(null);
                              await refresh();
                              say("Session deleted.");
                            });
                        }}
                      >
                        <Trash2 />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <section className="card panel archive">
        <div className="bar">
          <h3>
            <Timer /> Wait analysis
          </h3>
          {selected && (
            <button onClick={() => view(null)}>Back to current</button>
          )}
        </div>
        <p>
          {selected
            ? "Saved " + selected.entry.source + " #" + selected.entry.id
            : "Current " + source}{" "}
          · {rows.length} samples · {waits.length} observed waits{" "}
          {waits.length > 0 && " · Mean " + fmt(mean(waits))}
        </p>
        {selected && (
          <button onClick={() => exportRows(rows)}>
            <Download />
            Download saved CSV
          </button>
        )}
        <div className="tip">
          <b>
            {model.next === null
              ? "Estimate withheld"
              : "Estimated wait for the next arrival · " + fmt(model.next)}
          </b>
          <div>
            {model.count} usable journeys · {model.tests} chronological checks ·{" "}
            {model.queue} waiting at the end of this window
          </div>
          {model.next === null ? (
            <div>
              Requires 20 complete journeys, five checks and a queue length
              within the observed range.
            </div>
          ) : (
            <div>
              Selected{" "}
              {model.learned ? "queue-length regression" : "historical mean"}{" "}
              using recent errors.
            </div>
          )}
        </div>
        {model.tests > 0 && (
          <p>
            Mean absolute error · Queue-length model {fmt(model.mae)} ·
            Historical mean {fmt(model.naive)}
          </p>
        )}
        <details>
          <summary>How this works</summary>
          <p>
            Each observed wait is matched to the number waiting just before
            arrival. The last quarter of arrivals is checked using only earlier
            completed journeys. The lower-error method estimates the next wait.
            This is an experimental comparison within one window. Overlapping
            snapshots are never combined. Estimates depend on accurate zones and
            tracking.
          </p>
        </details>
      </section>
    </>
  );
}
