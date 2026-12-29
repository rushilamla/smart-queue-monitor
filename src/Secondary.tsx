import React, { useState } from "react";
import { Feed, useSource, type Input } from "./feed";
import { defaults } from "./domain";
export function Secondary({ source }: { source: Input }) {
  const [zones, save] = useState(defaults);
  const feed = useSource(source, zones);
  const { now, rows, error } = feed;
  return (
    <div className="secondary">
      <Feed {...{ source, zones, save, feed }} />
      <div className="summary" role="status">
        {error ? (
          "Feed unavailable"
        ) : !rows.length ? (
          "Waiting for detections…"
        ) : (
          <>
            <b>Feed 2</b>
            <span>{now.tracks.length} in view</span>
            <span>{now.waiting} in queue</span>
            <span>{now.serving} at service</span>
          </>
        )}
      </div>
    </div>
  );
}
