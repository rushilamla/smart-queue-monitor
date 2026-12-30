import { polygon, vertices, conflict, type Point } from "./geometry";
import { discover } from "./discovery";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Maximize,
  Pause,
  Play,
  Scan,
  Flame,
  EyeOff,
  SquareDashed,
  RotateCcw,
  Check,
} from "lucide-react";
import {
  at,
  defaults,
  tracker,
  type Frame,
  type Zone,
  type Sample,
} from "./domain";

export type Input = {
  name: string;
  kind: "Replay" | "Webcam" | "Upload" | "Phone";
  stream?: MediaStream;
  peer?: RTCPeerConnection;
  file?: File;
};
export const demo: Input = { name: "Clinic reception", kind: "Replay" };
export const clock = (t: number) =>
  String(Math.floor(t / 60)).padStart(2, "0") +
  ":" +
  String(Math.floor(t % 60)).padStart(2, "0");
export const colors = ["#ffba54", "#66e5c4", "#d5e4ff"];
export function useSource(source: Input, zones: Zone[]) {
  const video = useRef<HTMLVideoElement>(null);
  const [time, tick] = useState(0),
    [duration, length] = useState(0),
    [playing, play] = useState(false);
  const [frames, set] = useState<Frame[]>([]),
    [error, fail] = useState(""),
    [aspect, ratio] = useState(16 / 9);
  const replay = source.kind === "Replay",
    live = source.kind === "Webcam" || source.kind === "Phone";
  useEffect(() => {
    const v = video.current!,
      controller = new AbortController(),
      signal = controller.signal;
    let stream: MediaStream | undefined,
      timer = 0,
      epoch = 0;
    const url = source.file
      ? URL.createObjectURL(source.file)
      : import.meta.env.MODE === "showcase"
        ? "https://raw.githubusercontent.com/rushilamla/smart-queue-monitor/ad286790ea2d0c9d06fd43e4653cdff266d03def/sample.mp4"
        : "/sample.mp4";
    const canvas = document.createElement("canvas");
    function reset() {
      epoch++;
      set([]);
    }
    async function scan() {
      if (signal.aborted) return;
      if (v.readyState >= 2 && (!v.paused || !timer) && !v.seeking) {
        const t = v.currentTime,
          version = epoch;
        const scale = Math.min(1, 960 / Math.max(v.videoWidth, v.videoHeight));
        canvas.width = v.videoWidth * scale;
        canvas.height = v.videoHeight * scale;
        canvas
          .getContext("2d")!
          .drawImage(v, 0, 0, canvas.width, canvas.height);
        try {
          if (import.meta.env.MODE === "showcase") return;
          const blob = await new Promise<Blob | null>((r) =>
            canvas.toBlob(r, "image/jpeg", 0.8),
          );
          const res = await fetch("/api/detect", {
            method: "POST",
            body: blob,
            signal,
          });
          if (!res.ok) throw Error();
          const { boxes } = await res.json();
          if (version === epoch && !signal.aborted)
            set((old) =>
              (old.at(-1)?.t ?? -1) < t
                ? [...old.slice(-1499), { t, boxes }]
                : old,
            );
        } catch {
          if (!signal.aborted)
            fail(
              "Inference unavailable. Start the local Python server and reconnect.",
            );
          return;
        }
      }
      if (!signal.aborted) timer = window.setTimeout(scan, 130);
    }
    async function start() {
      try {
        if (replay) {
          const res = await fetch(
            import.meta.env.MODE === "showcase"
              ? "/clinic-tracks.json"
              : "/replay.json",
            { signal },
          );
          if (!res.ok) throw Error();
          const rows = await res.json();
          if (!signal.aborted) set(rows);
        }
        if (live) {
          if (source.peer) {
            const pc = source.peer;
            pc.onconnectionstatechange = () => {
              if (
                ["failed", "disconnected", "closed"].includes(
                  pc.connectionState,
                ) &&
                !signal.aborted
              ) {
                fail("Phone disconnected. Pair again to resume.");
                pc.close();
                v.pause();
              }
            };
          }
          stream =
            source.stream ??
            (await navigator.mediaDevices.getUserMedia({
              video: true,
              audio: false,
            }));
          if (signal.aborted) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
          v.srcObject = stream;
        } else v.src = url;
        if (!replay) v.addEventListener("seeking", reset);
        if (!signal.aborted) {
          await v.play().catch(() => {});
          if (!replay) scan();
        }
      } catch {
        if (!signal.aborted)
          fail(
            live
              ? "Camera unavailable. Allow browser access or select a video."
              : "Could not load the recording or its detections.",
          );
      }
    }
    start();
    return () => {
      controller.abort();
      source.peer?.close();
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
      v.removeEventListener("seeking", reset);
      v.pause();
      v.srcObject = null;
      v.removeAttribute("src");
      v.load();
      if (source.file) URL.revokeObjectURL(url);
    };
  }, [source]);
  const rows = useMemo(() => frames.map(tracker(zones)), [frames, zones]);
  const now = at(rows, time);
  return {
    video,
    time,
    seek: (value: number) => {
      tick(value);
      video.current!.currentTime = value;
    },
    duration,
    playing,
    rows,
    now,
    error,
    aspect,
    replay,
    live,
    props: {
      onPlay: () => play(true),
      onPause: () => play(false),
      onTimeUpdate: (e: React.SyntheticEvent<HTMLVideoElement>) =>
        tick(e.currentTarget.currentTime),
      onLoadedMetadata: () => {
        const v = video.current!;
        length(live ? 0 : v.duration);
        ratio(v.videoWidth / v.videoHeight);
      },
      onError: () =>
        fail(
          import.meta.env.MODE === "showcase"
            ? "Recording unavailable. Select Animated scene above to continue."
            : "Video could not be played. Try an H.264 MP4 file.",
        ),
    },
  };
}

export function Feed({
  extra,
  highlight,
  feed,
  source,
  zones,
  save,
}: {
  extra?: React.ReactNode;
  highlight?: number;
  feed: ReturnType<typeof useSource>;
  source: Input;
  zones: Zone[];
  save: (z: Zone[]) => void;
}) {
  const {
    video,
    time,
    duration,
    playing,
    rows,
    now,
    error,
    aspect,
    replay,
    live,
    props,
  } = feed;
  const [blur, mask] = useState(false);
  const [boxes, show] = useState(true),
    [heat, burn] = useState(false),
    [edit, choose] = useState(-1);
  const [draft, draw] = useState(zones),
    start = useRef<number[] | null>(null);
  const [hint, message] = useState("");
  const [points, add] = useState<Point[] | null>(null);
  const candidate = points && polygon(points);
  const coords = (ps: Point[]) =>
    ps.map(([x, y]) => x * 1000 + "," + y * 1000).join(" ");
  const current = edit >= 0 ? draft : zones;
  function point(e: React.PointerEvent) {
    const b = e.currentTarget.getBoundingClientRect();
    return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height].map(
      (v) => Math.min(1, Math.max(0, v)),
    );
  }
  const style = ([x, y, w, h]: number[]) => ({
    left: x * 100 + "%",
    top: y * 100 + "%",
    width: w * 100 + "%",
    height: h * 100 + "%",
  });
  const v = () => video.current!;
  const [a, b] = draft;
  const invalid =
    draft.some((r) => r[2] < 0.04 || r[3] < 0.04) || conflict(a, b);
  return (
    <section className="card feed">
      <div className="bar">
        <h3>{source.name}</h3>
        <div className="tools">
          <button
            title="Blur entire preview"
            aria-pressed={blur}
            onClick={() => mask(!blur)}
          >
            <EyeOff />
          </button>
          <button
            title="Tracking boxes"
            aria-pressed={boxes}
            onClick={() => show(!boxes)}
          >
            <Scan />
          </button>
          <button
            title="Occupancy heatmap"
            aria-pressed={heat}
            onClick={() => burn(!heat)}
          >
            <Flame />
          </button>
          <button
            title="Edit zones"
            aria-pressed={edit >= 0}
            onClick={() => {
              v().pause();
              message("");
              add(null);
              draw(zones);
              choose(edit < 0 ? 0 : -1);
            }}
          >
            <SquareDashed />
          </button>
          {extra}
          <button
            title="Fullscreen"
            onClick={() =>
              document.fullscreenElement
                ? document.exitFullscreen()
                : video.current?.closest("section")?.requestFullscreen()
            }
          >
            <Maximize />
          </button>
        </div>
      </div>
      {edit >= 0 && (
        <div className="editor">
          <button aria-pressed={points === null} onClick={() => add(null)}>
            Rectangle
          </button>
          <button aria-pressed={!!points} onClick={() => add([])}>
            Polygon
          </button>
          {points ? (
            <>
              <span>Tap corners · {points.length}/24</span>
              <button
                disabled={!points.length}
                onClick={() => add(points.slice(0, -1))}
              >
                Undo
              </button>
              <button
                disabled={!candidate}
                onClick={() => {
                  if (candidate) {
                    draw(draft.map((z, i) => (i === edit ? candidate : z)));
                    add(null);
                  }
                }}
              >
                Finish polygon
              </button>
              {points.length >= 3 && !candidate && (
                <small>Use a larger shape without crossing edges.</small>
              )}
            </>
          ) : (
            <span>Drag to draw</span>
          )}
          <button
            onClick={() => {
              add(null);
              const suggested = discover(
                rows.filter((r) => r.t <= time),
                draft[1],
              );
              if (suggested) {
                draw([suggested, draft[1]]);
                choose(0);
              }
              message(
                suggested
                  ? "Possible line found. Review the amber area before applying."
                  : "No clear line. Look for 3 or more aligned people staying still for 2 seconds, or draw manually.",
              );
            }}
          >
            Suggest queue
          </button>
          {["Queue", "Service"].map((s, i) => (
            <button
              key={s}
              aria-pressed={edit === i}
              onClick={() => {
                choose(i);
                add(null);
              }}
            >
              {s}
            </button>
          ))}
          <button
            title="Restore defaults"
            onClick={() => {
              draw(defaults);
              add(null);
            }}
          >
            <RotateCcw />
          </button>
          <button
            disabled={invalid || !!points}
            className="primary"
            onClick={() => {
              save(draft);
              choose(-1);
            }}
          >
            <Check /> Apply
          </button>
          <button onClick={() => choose(-1)}>Cancel</button>
          {hint && <small role="status">{hint}</small>}
          {invalid && (
            <small>Use separate areas at least 4% wide and tall.</small>
          )}
        </div>
      )}
      <div className="screen">
        <div
          className={"scene " + (edit >= 0 ? "drawing" : "")}
          style={{
            aspectRatio: aspect,
            width: "min(100%, " + aspect * 62 + "vh)",
          }}
          onPointerDown={(e) => {
            if (edit >= 0) {
              if (points) {
                if (points.length < 24) add([...points, point(e) as Point]);
                return;
              }
              e.currentTarget.setPointerCapture(e.pointerId);
              start.current = point(e);
            }
          }}
          onPointerMove={(e) => {
            if (!start.current || edit < 0) return;
            const [x, y] = point(e),
              [l, t] = start.current;
            draw(
              draft.map((z, i) =>
                i === edit
                  ? [
                      Math.min(x, l),
                      Math.min(y, t),
                      Math.abs(x - l),
                      Math.abs(y - t),
                    ]
                  : z,
              ),
            );
          }}
          onPointerUp={() => (start.current = null)}
          onPointerCancel={() => (start.current = null)}
        >
          <video
            ref={video}
            {...props}
            style={{ filter: blur ? "blur(20px)" : undefined }}
            muted
            playsInline
            loop={replay}
          />
          <svg
            viewBox="0 0 1000 1000"
            preserveAspectRatio="none"
            style={{ width: "100%", height: "100%", inset: 0 }}
          >
            {current.map((z, i) =>
              points && i === edit ? null : (
                <polygon
                  key={i}
                  points={coords(vertices(z))}
                  stroke={colors[i]}
                  fill={colors[i] + "18"}
                  strokeWidth="2"
                  strokeDasharray="6 4"
                  vectorEffect="non-scaling-stroke"
                />
              ),
            )}
            {points && (
              <>
                <polyline
                  points={coords(points)}
                  stroke={colors[edit]}
                  fill={colors[edit] + "22"}
                  strokeWidth="4"
                />
                {points.map(([x, y], i) => (
                  <circle
                    key={i}
                    cx={1000 * x}
                    cy={1000 * y}
                    r="9"
                    fill="white"
                    stroke={colors[edit]}
                    strokeWidth="4"
                  />
                ))}
              </>
            )}
          </svg>
          {heat && <Heat rows={rows} time={time} />}
          {boxes &&
            edit < 0 &&
            now.tracks.map((p) => (
              <div
                className="box"
                data-focus={
                  highlight === undefined ? undefined : highlight === p.id
                }
                key={p.id}
                style={{
                  ...style(p.box),
                  color: colors[p.zone < 0 ? 2 : p.zone],
                }}
              >
                <b style={{ background: colors[p.zone < 0 ? 2 : p.zone] }}>
                  #{String(p.id).padStart(2, "0")}
                </b>
              </div>
            ))}
          <span className="tag">
            <i />
            {replay ? "REPLAY" : live ? "CAMERA" : "VIDEO"}
          </span>
          {error && <div className="problem">{error}</div>}
        </div>
      </div>
      <div className="controls">
        <button
          title={playing ? "Pause" : "Play"}
          onClick={() =>
            playing
              ? v().pause()
              : v()
                  .play()
                  .catch(() => {})
          }
        >
          {playing ? (
            <Pause fill="currentColor" />
          ) : (
            <Play fill="currentColor" />
          )}
        </button>
        <code>{clock(time)}</code>
        {!live && (
          <>
            <input
              aria-label="Seek video"
              type="range"
              min={0}
              max={duration}
              step=".01"
              value={time}
              onChange={(e) => feed.seek(Number(e.target.value))}
            />
            <code>{clock(duration)}</code>
            <select
              aria-label="Playback speed"
              defaultValue="1"
              onChange={(e) => (v().playbackRate = +e.target.value)}
            >
              {[0.5, 1, 2, 5].map((x) => (
                <option value={x} key={x}>
                  {x}×
                </option>
              ))}
            </select>
          </>
        )}
        {live && <span>Use Stop or change source to end capture</span>}
      </div>
    </section>
  );
}
function Heat({ rows, time }: { rows: Sample[]; time: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!.getContext("2d")!;
    c.clearRect(0, 0, 640, 360);
    for (const row of rows.filter((r) => r.t <= time).slice(-80))
      for (const {
        box: [x, y, w, h],
      } of row.tracks) {
        const a = (x + w / 2) * 640,
          b = (y + h) * 360,
          g = c.createRadialGradient(a, b, 0, a, b, 68);
        g.addColorStop(0, "#ff330027");
        g.addColorStop(0.55, "#ffbf0009");
        g.addColorStop(1, "#ffe00000");
        c.fillStyle = g;
        c.fillRect(a - 68, b - 68, 136, 136);
      }
  }, [rows, time]);
  return <canvas ref={ref} width="640" height="360" />;
}
