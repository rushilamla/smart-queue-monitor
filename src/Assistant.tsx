import React, { useState } from "react";
import { Sparkles } from "lucide-react";
import { answer, type Evidence } from "./operations";
import "./ops.css";
export function Assistant({
  read,
  simulation = false,
}: {
  read: () => Evidence;
  simulation?: boolean;
}) {
  const [open, toggle] = useState(false);
  const [query, set] = useState(""),
    [result, show] = useState<{ q: string; text: string; data: Evidence }>();
  function ask(q: string) {
    const data = read();
    show({ q, text: answer(q, data), data });
    set("");
  }
  const prompts = simulation
    ? ["Staffing recommendation", "Compare waits", "Hourly cost", "Completed"]
    : [
        "Peak queue",
        "Wait time",
        "Congestion alerts",
        "Throughput",
        "What should I do next?",
      ];
  return (
    <section className="card panel ops">
      <h3>
        <Sparkles /> AI operations assistant
      </h3>
      <p>
        Ask about this {simulation ? "scenario" : "view"}. Questions stay on
        this device. Answers use a snapshot taken when you ask.
      </p>
      <div>
        {prompts.map((q) => (
          <button key={q} onClick={() => ask(q)}>
            {q}
          </button>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (query.trim()) ask(query.trim());
        }}
      >
        <input
          aria-label="Operations question"
          placeholder={
            simulation
              ? "How many counters should I open?"
              : "How long is the wait?"
          }
          maxLength={180}
          value={query}
          onChange={(e) => set(e.target.value)}
        />
        <button className="primary" disabled={!query.trim()}>
          Ask
        </button>
      </form>
      <div aria-live="polite">
        {result && (
          <div className="reply">
            <strong>{result.q}</strong>
            <p>{result.text}</p>
            <small>
              {result.data.source} ·{" "}
              {simulation
                ? "1 example hour + 30 staffing trials"
                : (result.data.summary.Samples ?? 0) +
                  " samples · " +
                  (result.data.summary["Observed seconds"] ?? 0) +
                  "s observed"}
            </small>
            <button aria-expanded={open} onClick={() => toggle(!open)}>
              Supporting metrics
            </button>
            {open && (
              <>
                {Object.entries(result.data.summary).map(([k, v]) => (
                  <div className="row" key={k}>
                    {k}
                    <b>{v ?? "—"}</b>
                  </div>
                ))}
              </>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
