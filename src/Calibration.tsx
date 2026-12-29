import React, { useState } from "react";
import { mean } from "./domain";
import type { Observation } from "./estimate";
type Entry = { id: number; source: string; saved: string };
export function Calibration({ apply }: { apply: (seconds: number) => void }) {
  const [items, list] = useState<Entry[]>([]),
    [hint, note] = useState(""),
    [busy, set] = useState(false);
  async function load(id?: number) {
    set(true);
    try {
      const result = await fetch("/api/sessions" + (id ? "/" + id : ""), {
        cache: "no-store",
      });
      if (!result.ok) throw Error();
      const data = await result.json();
      if (!id) {
        list(data);
        note(
          data.length
            ? "Choose a session to import its mean service time."
            : "Save a session under Analytics first.",
        );
        return;
      }
      const values = (data.rows as Observation[]).flatMap((r) => r.services);
      const seconds = Math.round(mean(values));
      if (values.length < 5 || seconds < 30 || seconds > 300) {
        note(
          "Need 5 measured service exits and a mean of 30–300 seconds. Settings unchanged.",
        );
        return;
      }
      apply(seconds);
      note(
        "Imported " +
          seconds +
          " s from " +
          values.length +
          " exits in session #" +
          id +
          ". Demand remains simulated.",
      );
    } catch {
      note("Unable to read saved sessions.");
    } finally {
      set(false);
    }
  }
  return (
    <div>
      <button disabled={busy} onClick={() => load()}>
        Load observed service time
      </button>
      {items.length > 0 && (
        <select
          style={{ maxWidth: "100%" }}
          aria-label="Service calibration session"
          value=""
          disabled={busy}
          onChange={(e) => load(+e.target.value)}
        >
          <option value="" disabled>
            Select a session
          </option>
          {items.map((r) => (
            <option key={r.id} value={r.id}>
              #{r.id} · {r.source} · {r.saved} UTC
            </option>
          ))}
        </select>
      )}
      <small style={{ display: "block" }} role="status">
        {hint}
      </small>
    </div>
  );
}
