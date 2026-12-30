import React from "react";
import { ArrowRight } from "lucide-react";
import "./tour.css";
export function Tour({ go }: { go: (n: number) => void }) {
  return (
    <div className="tour">
      <section className="cover">
        <div>
          <small>60-SECOND TOUR</small>
          <h1>When should you open another counter?</h1>
          <p>
            Follow a visitor through a service desk, forecast arrivals and test
            a staffing plan. Explore without a camera or account.
          </p>
          <button className="primary" onClick={() => go(0)}>
            Explore tracking <ArrowRight />
          </button>
          <button onClick={() => go(5)}>Beat the AI</button>
        </div>
        <video
          controls
          playsInline
          preload="metadata"
          poster="/walkthrough.jpg"
          src="/walkthrough.webm"
          aria-label="Narrated QueueIQ walkthrough with staffing simulation and public demand benchmarks"
        >
          <track
            kind="captions"
            src="/tour.vtt"
            srcLang="en"
            label="English"
            default
          />
        </video>
      </section>
      <h2 className="chapterTitle">Explore the workflow</h2>
      <div className="chapters">
        {[
          [
            0,
            "Observe",
            "Inspect the clinic replay or choose a synthetic arrival pattern.",
          ],
          [
            1,
            "Detect",
            "Try on-device ONNX inference with a webcam or local clip.",
          ],
          [
            6,
            "Forecast",
            "Explore prediction ranges and chronological test errors.",
          ],
          [
            2,
            "Plan",
            "Compare staffing, counter breaks and walkouts over 30 trials.",
          ],
          [7, "Operate", "Compare locations and export a seven-day report."],
          [4, "Join", "Try a digital ticket in the practice queue."],
        ].map(([n, title, body], i) => (
          <button key={n} onClick={() => go(Number(n))}>
            <small>0{i + 1}</small>
            <h2>
              {title}
              <ArrowRight />
            </h2>
            <p>{body}</p>
          </button>
        ))}
      </div>
      <section className="card panel">
        <h3>How to read the evidence</h3>
        <p>
          The reception clip uses saved detections. The browser detector runs
          locally on your media. The benchmarks include labelled queue footage
          and public service requests. Staffing outcomes are simulated.
        </p>
        <button onClick={() => go(3)}>
          Review methodology and benchmarks <ArrowRight />
        </button>
      </section>
    </div>
  );
}
