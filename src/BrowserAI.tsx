import { Play } from "lucide-react";
const PublishCount = React.lazy(() =>
  import("./Enterprise").then((m) => ({ default: m.PublishCount })),
);
import { estimate, summarise } from "./estimate";
import { Insights } from "./Insights";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  Upload,
  ShieldCheck,
  Square,
  Users,
  ScanLine,
  UserRoundCheck,
  Timer,
} from "lucide-react";
import { Feed, type Input } from "./feed";
import { at, defaults, tracker, type Zone, type Frame } from "./domain";
import { Metrics, Analytics } from "./main";
import "./wall.css";
import { SourceArt } from "./SourceArt";
import { size } from "./yolox";

function Analysis({
  source,
  stop,
}: {
  source: Input & {
    url?: string;
    gpu?: boolean;
    tile?: boolean;
    device?: string;
  };
  stop: () => void;
}) {
  const [zones, save] = useState<Zone[]>(defaults);
  const video = useRef<HTMLVideoElement>(null);
  const [appearance, compareColors] = useState(false);
  const [history, update] = useState<Frame[]>([]),
    [error, fail] = useState(""),
    [duration, length] = useState(0),
    [time, tick] = useState(0),
    [playing, play] = useState(false),
    [aspect, ratio] = useState(16 / 9),
    [timings, latency] = useState<{ ms: number; t: number }[]>([]),
    [status, say] = useState("Loading YOLOX-Nano and ONNX Runtime…");
  const live = source.kind === "Webcam";
  useEffect(() => {
    const v = video.current!,
      worker = new Worker(new URL("./inference.worker.ts", import.meta.url), {
        type: "module",
      });
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const context = canvas.getContext("2d", { willReadFrequently: true })!;
    const url = source.file ? URL.createObjectURL(source.file) : source.url;
    let closed = false,
      epoch = 0,
      timer = 0,
      last = -1,
      ready = false,
      started = false;
    let stream: MediaStream | undefined;
    const timeout = window.setTimeout(
      () => problem("Model load timed out. Stop this feed and retry."),
      45000,
    );
    function close() {
      closed = true;
      clearTimeout(timeout);
      clearTimeout(timer);
      worker.terminate();
      stream?.getTracks().forEach((track) => track.stop());
      v.pause();
    }
    function problem(reason: string) {
      if (!closed) {
        close();
        fail(reason);
        say("Analysis stopped");
      }
    }
    function reset() {
      epoch++;
      last = -1;
      update([]);
      latency([]);
    }
    function capture() {
      if (closed) return;
      if (
        v.seeking ||
        v.readyState < 2 ||
        v.currentTime === last ||
        !v.videoWidth
      ) {
        timer = window.setTimeout(capture, 80);
        return;
      }
      try {
        const scale = size / Math.max(v.videoWidth, v.videoHeight);
        const width = Math.max(1, Math.round(v.videoWidth * scale)),
          height = Math.max(1, Math.round(v.videoHeight * scale));
        context.fillStyle = "#727272";
        context.fillRect(0, 0, size, size);
        context.drawImage(v, 0, 0, width, height);
        const rgba = context.getImageData(0, 0, size, size).data;
        last = v.currentTime;
        worker.postMessage({ epoch, t: last, width, height, rgba }, [
          rgba.buffer,
        ]);
      } catch {
        problem("Frame unavailable. Try a browser-compatible MP4.");
      }
    }
    async function start() {
      if (!ready || closed || started || (!stream && !url)) return;
      started = true;
      say("Starting detection…");
      if (stream) v.srcObject = stream;
      else {
        if (source.url) v.crossOrigin = "anonymous";
        v.src = url!;
      }
      await v.play().catch(() => {
        if (!closed) say("Press play to analyse this source.");
      });
      if (!closed) capture();
    }
    const unavailable = () =>
      problem(
        "Could not run the model. Check your connection and try a current browser with WebAssembly SIMD.",
      );
    worker.onerror = unavailable;
    worker.onmessage = ({ data }) => {
      if (closed) return;
      if (data.failed) {
        unavailable();
        return;
      }
      if (data.ready) {
        clearTimeout(timeout);
        ready = true;
        if (live && !stream) say("Waiting for camera permission…");
        start();
        return;
      }
      if (data.epoch === epoch) {
        const { t, boxes, colors } = data;
        update((prev) => [
          ...prev.slice(source.tile ? -149 : -1499),
          { t, boxes, colors },
        ]);
        latency((prev) => [...prev.slice(-59), { ms: data.ms, t }]);
        tick(v.currentTime);
        say("YOLOX-Nano · " + data.backend);
      }
      timer = window.setTimeout(capture, source.tile ? 240 : 40);
    };
    worker.postMessage({ init: true, gpu: source.gpu });
    const badVideo = () =>
      problem("This video cannot be decoded. Try an H.264 MP4.");
    v.addEventListener("seeking", reset);
    v.addEventListener("error", badVideo);
    const hide = () => {
      if (live) problem("Camera stopped. Select the webcam again to resume.");
    };
    window.addEventListener("pagehide", hide);
    if (live) {
      if (!navigator.mediaDevices?.getUserMedia)
        problem("Camera access is unavailable. Try uploading a video.");
      else
        navigator.mediaDevices
          .getUserMedia({
            video: {
              ...(source.device ? { deviceId: { exact: source.device } } : {}),
              width: { ideal: 960 },
              height: { ideal: 540 },
            },
            audio: false,
          })
          .then((s) => {
            if (closed) {
              s.getTracks().forEach((t) => t.stop());
              return;
            }
            stream = s;
            s.getVideoTracks()[0].onended = hide;
            start();
          })
          .catch(() =>
            problem(
              "Camera unavailable. Allow camera access or choose a video.",
            ),
          );
    }
    return () => {
      window.removeEventListener("pagehide", hide);
      v.removeEventListener("seeking", reset);
      v.removeEventListener("error", badVideo);
      close();
      v.srcObject = null;
      v.removeAttribute("src");
      v.load();
      if (url && source.file) URL.revokeObjectURL(url);
    };
  }, [source]);
  const rows = useMemo(
    () =>
      (appearance
        ? history
        : history.map(({ t, boxes }) => ({ t, boxes }))
      ).map(tracker(zones)),
    [history, zones, appearance],
  );
  const now = at(rows, time);
  const ms = timings.map((r) => r.ms).sort((a, b) => a - b),
    span = (timings.at(-1)?.t ?? 0) - (timings[0]?.t ?? 0);
  const fps = span > 0 ? ((ms.length - 1) / span).toFixed(1) : "—";
  const model = useMemo(() => estimate(summarise(rows)), [rows]);
  const feed = {
    video,
    time,
    seek: (n: number) => {
      tick(n);
      video.current!.currentTime = n;
    },
    duration,
    playing,
    rows,
    now,
    error,
    aspect,
    replay: false,
    live,
    props: {
      onPlay: () => play(true),
      onPause: () => play(false),
      onTimeUpdate: (e: React.SyntheticEvent<HTMLVideoElement>) =>
        tick(e.currentTarget.currentTime),
      onLoadedMetadata: () => {
        const v = video.current!;
        ratio(v.videoWidth / v.videoHeight);
        length(live || !Number.isFinite(v.duration) ? 0 : v.duration);
      },
      onError: () => {},
    },
  };
  if (source.tile)
    return (
      <>
        <Feed {...{ feed, source, zones, save }} />
        <div className="bar">
          <b>
            {rows.length
              ? now.waiting + " waiting · " + now.serving + " in service"
              : status}
          </b>
          <button onClick={stop}>Remove feed</button>
        </div>
        <small>
          {status} · {fps} fps
        </small>
      </>
    );
  return (
    <>
      <Metrics
        values={[
          [
            Users,
            "People in view",
            rows.length ? now.tracks.length : "—",
            "Detected",
          ],
          [ScanLine, "In queue", rows.length ? now.waiting : "—", "Amber zone"],
          [
            UserRoundCheck,
            "At service",
            rows.length ? now.serving : "—",
            "Teal zone",
          ],
          [
            Timer,
            "Inference",
            ms.length ? ms[Math.ceil(ms.length / 2) - 1] + " ms" : "—",
            "Median · " + ms.length + " samples",
          ],
        ]}
      />
      <Insights source={live ? "Webcam" : "Video"} rows={rows} zones={zones}>
        <div className="grid">
          <Feed {...{ feed, source, zones, save }} />
          <section className="card panel aiPanel">
            <div className="bar">
              <h3>{live ? "Webcam" : "Local video"}</h3>
              <button className="primary" onClick={stop}>
                <Square />
                Stop
              </button>
            </div>
            <p role="status">{status}</p>
            <label>
              <input
                type="checkbox"
                checked={appearance}
                onChange={(e) => compareColors(e.target.checked)}
              />{" "}
              Experimental clothing colour matching
            </label>
            <p>
              Recalculates track IDs after brief gaps. Similar outfits can
              confuse matches. Colour summaries stay in this tab.
            </p>
            {live && rows.length > 0 && import.meta.env.VITE_SUPABASE_URL && (
              <React.Suspense fallback={null}>
                <PublishCount waiting={now.waiting} serving={now.serving} />
              </React.Suspense>
            )}
            <p>
              {fps} analysed frames/s of video · P95 worker time{" "}
              {ms.length ? ms[Math.ceil(ms.length * 0.95) - 1] + " ms" : "—"}
            </p>
            <p>
              <b>1. Set your zones</b>
              <br />
              Use the dashed square above the video. Draw the queue in amber and
              the service area in teal. Try Suggest queue for a stationary line.
              Review before applying.
            </p>
            <p>
              <b>2. Follow the tracks</b>
              <br />A person’s feet determine zone membership. Enable the flame
              icon to see recent occupancy. The eye button blurs the whole
              preview only.
            </p>
            <p>
              <b>3. Review results</b>
              <br />
              Open analytics below to export the latest 1,500 samples. Seeking
              clears the current window.
            </p>
            <p>
              {live
                ? "Pause keeps camera access active. Stop releases it."
                : "Video stays in this browser. Detection samples depend on device speed."}
            </p>
          </section>
        </div>
      </Insights>
      <details className="card panel archive">
        <summary>Session analytics and CSV · {rows.length} samples</summary>
        <div className="tip">
          <b>
            {model.next === null
              ? "Wait estimate withheld"
              : "Estimated wait for a new arrival · " +
                Math.round(model.next) +
                " s"}
          </b>
          <p>
            {model.count} usable journeys · {model.tests} chronological checks.{" "}
            {model.next === null
              ? "Needs 20 complete journeys, five checks and a previously observed queue range."
              : (model.learned ? "Queue regression" : "Historical mean") +
                " selected using prior completed waits."}
          </p>
        </div>
        <Analytics stats={rows} replay={false} />
      </details>
    </>
  );
}

function Tile({
  number,
  gpu,
  devices,
}: {
  number: number;
  gpu: boolean;
  devices: MediaDeviceInfo[];
}) {
  const [item, set] = useState<Input & { device?: string }>(),
    [device, pick] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const source = useMemo(
    () => (item ? { ...item, tile: true, gpu } : null),
    [item, gpu],
  );
  return (
    <article>
      {source ? (
        <Analysis source={source} stop={() => set(undefined)} />
      ) : (
        <div className="tileSelect">
          <h3>Feed {number}</h3>
          <p>Choose a source and draw its queue and service zones.</p>
          <input
            type="file"
            hidden
            ref={input}
            accept="video/*"
            aria-label={"File for feed " + number}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) set({ name: file.name, kind: "Upload", file });
            }}
          />
          <button onClick={() => input.current?.click()}>Local video</button>
          <select
            aria-label={"Camera for feed " + number}
            value={device}
            onChange={(e) => pick(e.target.value)}
          >
            <option value="">Default camera</option>
            {devices
              .filter((d) => d.deviceId)
              .map((d, i) => (
                <option key={d.deviceId} value={d.deviceId}>
                  {d.label || "Camera " + (i + 1)}
                </option>
              ))}
          </select>
          <button
            onClick={() =>
              set({ name: "Camera " + number, kind: "Webcam", device })
            }
          >
            Start camera
          </button>
        </div>
      )}
    </article>
  );
}
function VideoWall({ gpu, close }: { gpu: boolean; close: () => void }) {
  const [devices, set] = useState<MediaDeviceInfo[]>([]);
  const wall = useRef<HTMLElement>(null);
  function refresh() {
    navigator.mediaDevices
      ?.enumerateDevices()
      .then((ds) => set(ds.filter((d) => d.kind === "videoinput")))
      .catch(() => set([]));
  }
  useEffect(refresh, []);
  return (
    <section className="streams" ref={wall}>
      <div className="bar">
        <b>Private video wall · up to four local inputs</b>
        <button onClick={refresh}>Refresh cameras</button>
        <button
          onClick={() =>
            document.fullscreenElement
              ? document.exitFullscreen()
              : wall.current?.requestFullscreen?.()
          }
        >
          Toggle full screen
        </button>
        <button onClick={close}>Stop all feeds</button>
      </div>
      <div className="tiles">
        {[1, 2, 3, 4].map((n) => (
          <Tile key={n} number={n} devices={devices} gpu={gpu} />
        ))}
      </div>
    </section>
  );
}
export function BrowserAI() {
  const [drag, mark] = useState(false);
  const [dropError, notice] = useState("");
  const [wall, show] = useState(location.hash === "#wall");
  const [source, choose] = useState<
    (Input & { url?: string; gpu?: boolean }) | null
  >(null);
  const [gpu, prefer] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  if (wall)
    return (
      <VideoWall
        gpu={gpu}
        close={() => {
          show(false);
          history.replaceState(null, "", "#live");
        }}
      />
    );
  if (source) return <Analysis source={source} stop={() => choose(null)} />;
  return (
    <section className="card panel chooser">
      <div className="sourceTitle">
        <h3>Choose a video source</h3>
        <label>
          <input
            type="checkbox"
            checked={gpu}
            onChange={(e) => prefer(e.target.checked)}
          />
          Prefer WebGPU with WASM fallback
        </label>
      </div>

      <div className="aiOptions">
        <button
          className="dropVideo"
          data-over={drag}
          onDragOver={(e) => {
            e.preventDefault();
            mark(true);
          }}
          onDragLeave={() => mark(false)}
          onDrop={(e) => {
            e.preventDefault();
            mark(false);
            const f = e.dataTransfer.files[0];
            if (f?.type.startsWith("video/")) {
              notice("");
              choose({ gpu, kind: "Upload", file: f, name: f.name });
            } else notice("Drop a video file from this device.");
          }}
          onClick={() => file.current?.click()}
        >
          <SourceArt type="video" />
          <b>Upload video</b>
          <small>Drop a video here or browse files</small>
        </button>
        <input
          hidden
          ref={file}
          type="file"
          accept="video/*"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) choose({ gpu, kind: "Upload", file: f, name: f.name });
          }}
        />
        <button onClick={() => choose({ gpu, kind: "Webcam", name: "Webcam" })}>
          <SourceArt type="camera" />
          <b>Use webcam</b>
          <small>No audio recorded</small>
        </button>
        <button
          aria-describedby="wall-help"
          onClick={() => {
            show(true);
            history.replaceState(null, "", "#wall");
          }}
        >
          <SourceArt type="wall" />
          <b>Open multi-camera wall</b>
          <small id="wall-help">Up to four separate feeds</small>
        </button>
      </div>
      <p>
        <ShieldCheck /> Your browser processes the frames locally. No footage is
        sent to a server. Use only video you have permission to analyse.
      </p>
      {dropError && <p role="alert">{dropError}</p>}
      <h3 className="clipsTitle">Try a sample video</h3>
      <p>Stream a pedestrian scene from Wikimedia Commons.</p>
      <div>
        <button
          onClick={() =>
            choose({
              gpu,
              kind: "Upload",
              name: "Street crossing",
              url: "https://upload.wikimedia.org/wikipedia/commons/d/d2/People_waiting_to_cross_the_street.webm",
            })
          }
        >
          <Play size={15} />
          Street crossing · 15s
        </button>
        <a href="https://commons.wikimedia.org/wiki/File:People_waiting_to_cross_the_street.webm">
          Amada44
        </a>{" "}
        ·{" "}
        <a href="https://creativecommons.org/licenses/by-sa/3.0/">
          CC BY-SA 3.0
        </a>
      </div>
      <div>
        <button
          onClick={() =>
            choose({
              gpu,
              kind: "Upload",
              name: "Shibuya",
              url: "https://upload.wikimedia.org/wikipedia/commons/5/53/Shibuya_Crossing%2C_Tokyo%2C_Japan_%28video%29.webm",
            })
          }
        >
          <Play size={15} />
          Shibuya · 59s
        </button>
        <a href="https://commons.wikimedia.org/wiki/File:Shibuya_Crossing,_Tokyo,_Japan_(video).webm">
          Basile Morin
        </a>{" "}
        ·{" "}
        <a href="https://creativecommons.org/licenses/by-sa/4.0/">
          CC BY-SA 4.0
        </a>
      </div>
      <p>
        The first run downloads the model and runtime. Performance varies by
        device. <a href="/credits.txt">Model credits</a>
      </p>
    </section>
  );
}
