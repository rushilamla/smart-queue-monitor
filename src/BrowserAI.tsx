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
import { size } from "./yolox";

function Analysis({ source, stop }: { source: Input; stop: () => void }) {
  const [zones, save] = useState<Zone[]>(defaults);
  const video = useRef<HTMLVideoElement>(null);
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
    const url = source.file ? URL.createObjectURL(source.file) : null;
    let closed = false,
      epoch = 0,
      timer = 0,
      last = -1,
      ready = false,
      started = false;
    let stream: MediaStream | undefined;
    function close() {
      closed = true;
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
      else v.src = url!;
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
        ready = true;
        if (live && !stream) say("Waiting for camera permission…");
        start();
        return;
      }
      if (data.epoch === epoch) {
        const { t, boxes } = data;
        update((prev) => [...prev.slice(-1499), { t, boxes }]);
        latency((prev) => [...prev.slice(-59), { ms: data.ms, t }]);
        tick(v.currentTime);
        say("YOLOX-Nano · ONNX Runtime Web");
      }
      timer = window.setTimeout(capture, 40);
    };
    worker.postMessage({ init: true });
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
            video: { width: { ideal: 960 }, height: { ideal: 540 } },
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
      if (url) URL.revokeObjectURL(url);
    };
  }, [source]);
  const rows = useMemo(() => history.map(tracker(zones)), [history, zones]);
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

export function BrowserAI() {
  const [source, choose] = useState<Input | null>(null);
  const file = useRef<HTMLInputElement>(null);
  if (source) return <Analysis source={source} stop={() => choose(null)} />;
  return (
    <section className="card panel chooser">
      <h3>Choose a video source</h3>
      <div className="aiOptions">
        <button onClick={() => file.current?.click()}>
          <Upload />
          <b>Upload video</b>
          <small>Open a file on this device</small>
        </button>
        <input
          hidden
          ref={file}
          type="file"
          accept="video/*"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) choose({ kind: "Upload", file: f, name: f.name });
          }}
        />
        <button onClick={() => choose({ kind: "Webcam", name: "Webcam" })}>
          <Camera />
          <b>Use webcam</b>
          <small>Camera permission required · No audio</small>
        </button>
      </div>
      <p>
        <ShieldCheck /> Your browser processes the frames locally. No footage is
        sent to a server. Use only video you have permission to analyse.
      </p>
      <p>
        The first run downloads about 15 MB of model and runtime files.
        Performance varies by device. <a href="/credits.txt">Model credits</a>
      </p>
    </section>
  );
}
