import type { Draft } from "./reports";

const examples = {
  queue: [
    "how many people are waiting in line",
    "queue",
    "how many are waiting",
    "peak queue",
    "average queue",
    "summary",
    "queue size length average peak",
    "how busy is it",
    "summarize operations overview status",
  ],
  wait: [
    "how long is the wait",
    "wait time",
    "waiting time",
    "median wait",
    "p95 wait",
    "wait",
    "waiting time median p95",
    "compare waits delays",
  ],
  alert: [
    "why was congestion detected",
    "congestion alerts",
    "alerts",
    "congestion",
    "threshold",
    "alerts incidents threshold breaches",
    "bottleneck risk",
  ],
  flow: ["throughput service exits", "how many served completed"],
  staff: [
    "how many counters should I open",
    "staffing",
    "counters",
    "recommend a plan",
    "staffing recommendation",
    "what should I do next",
    "improve performance reduce delays",
  ],
  budget: [
    "hourly budget cost spend",
    "cost",
    "budget",
    "hourly cost",
    "can I afford this plan",
    "price savings",
  ],
};
type Intent = keyof typeof examples;
const terms = (s: string) =>
  new Set(
    (s.toLowerCase().match(/[a-z0-9]+/g) ?? [])
      .filter(
        (w) =>
          !/^(how|is|the|a|i|can|of|it|in|are|was|my|this|what|should|do|many|please|me|tell|about|our|current|to|and|for|now)$/.test(
            w,
          ),
      )
      .map((w) => w.replace(/s$/, "")),
  );
// Cosine nearest neighbour over binary word vectors. Abstain on weak or ambiguous matches.
const corpus = (Object.keys(examples) as Intent[]).flatMap((intent) =>
  examples[intent].map((s) => ({ intent, words: terms(s) })),
);
export function classify(q: string) {
  if (
    /\b(delete|send|change|update|tomorrow|yesterday|predict|forecast|identify|names?|email|other|next week|last week|revenue|password|export|paid|who|close|cancel)\b/i.test(
      q,
    )
  )
    return;
  const query = terms(q);
  const scores = new Map<Intent, number>();
  for (const { intent, words } of corpus) {
    const overlap = [...query].filter((w) => words.has(w)).length;
    if (overlap)
      scores.set(
        intent,
        Math.max(
          scores.get(intent) ?? 0,
          overlap / Math.sqrt(words.size * query.size),
        ),
      );
  }
  const [first, second] = [...scores].sort((a, b) => b[1] - a[1]);
  if (first && first[1] >= 0.55 && first[1] - (second?.[1] ?? 0) > 0.05)
    return first[0];
}
export type Evidence = Pick<Draft, "source" | "summary">;
export function answer(q: string, { source, summary: s }: Evidence) {
  const sim = source === "Simulation";
  const unsupported =
    "I can only explain the metrics in this view. Try one of the questions above.";
  const value = (key: string, unit = "") =>
    typeof s[key] === "number" ? s[key] + unit : "unavailable";
  const intent = classify(q);
  if (!intent) return unsupported;
  if (!sim && !s.Samples) return "No samples yet. Play the feed before asking.";
  switch (intent) {
    case "queue":
      return sim
        ? unsupported
        : (s.Waiting != null ? s.Waiting + " waiting at this frame. " : "") +
            "Peak queue " +
            value("Peak queue") +
            ", time-weighted average " +
            value("Avg queue") +
            ".";
    case "wait":
      return sim
        ? "Mean wait for served arrivals changed from " +
            value("Baseline wait (s)", "s") +
            " to " +
            value("Proposed wait (s)", "s") +
            " in the example run. Check target hits across runs before deciding."
        : s["P95 wait (s)"] == null
          ? "No completed waits in this window. Keep tracking through service entry."
          : "Median " +
            value("Median wait (s)", "s") +
            " and 95th percentile " +
            value("P95 wait (s)", "s") +
            " for completed waits. People still waiting are excluded.";
    case "flow":
      return sim
        ? value("Completed") +
            " services completed by the end of the simulated hour."
        : value("Observed exits") +
            " observed service exits in " +
            value("Observed seconds", "s") +
            ". Lost tracks are excluded.";
    case "alert":
      return sim
        ? unsupported
        : value("Alerts") +
            " alerts. The rule requires at least " +
            value("Alert threshold") +
            " waiting for " +
            value("Hold (s)", "s") +
            ". " +
            (s.Active === 1
              ? "Congestion is active. Check the zone and service desk."
              : s.Active === 0
                ? "No active alert."
                : "");
    case "budget":
      return sim
        ? "Proposed staffing costs ₹" +
            value("Hourly cost") +
            " per hour. " +
            (s.Budget != null && s["Hourly cost"] != null
              ? (s["Hourly cost"] > s.Budget ? "Over" : "Within") +
                " the ₹" +
                s.Budget +
                " budget."
              : "")
        : unsupported;
    case "staff":
      return sim
        ? value("Proposed counters") +
            " proposed counters met the five-minute P95 target in " +
            value("Target hits out of 30") +
            "/30 runs. " +
            (s.Recommended === undefined
              ? ""
              : s.Recommended
                ? "Lowest cost meeting 27/30 within budget uses " +
                  s.Recommended +
                  " counters."
                : "No tested plan meets 27/30 within budget. Try a larger budget or faster service.")
        : (s.Active
            ? "Verify the active alert and check for a stalled desk. "
            : "") +
            "Test staffing in Simulation lab using measured arrival and service rates. Queue counts alone cannot establish staffing needs.";
  }
}
