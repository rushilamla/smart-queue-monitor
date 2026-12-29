import React, { useEffect, useState } from "react";
import type { Input } from "./feed";
const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));
export function Pair({
  connect,
  cancel,
}: {
  connect: (source: Input) => void;
  cancel: () => void;
}) {
  const [info, set] = useState<{ url: string; qr: string } | null>(null),
    [status, say] = useState("Preparing private link…");
  useEffect(() => {
    let disposed = false,
      handed = false,
      owner = "",
      answer = false;
    const pc = new RTCPeerConnection({ iceServers: [] });
    const headers = () => ({ Authorization: "Bearer " + owner });
    function release() {
      if (owner) {
        fetch("/api/pair", {
          method: "DELETE",
          headers: headers(),
          keepalive: true,
        }).catch(() => {});
        owner = "";
      }
    }
    const end = () => {
      disposed = true;
      release();
      if (!handed) pc.close();
    };
    window.addEventListener("pagehide", end);
    async function begin() {
      try {
        pc.addTransceiver("video", { direction: "recvonly" });
        await pc.setLocalDescription(await pc.createOffer());
        for (
          let i = 0;
          i < 50 && !disposed && pc.iceGatheringState !== "complete";
          i++
        )
          await delay(100);
        if (disposed) return;
        const res = await fetch("/api/pair", {
          method: "POST",
          headers: { "X-QueueIQ": "pair" },
          body: pc.localDescription!.sdp,
        });
        if (!res.ok)
          throw Error(
            res.status === 409
              ? (await res.json()).detail
              : "Pairing server unavailable.",
          );
        const data = await res.json();
        owner = data.owner;
        if (disposed) {
          release();
          return;
        }
        set({ url: data.url, qr: data.qr });
        const deadline = Date.now() + 120000;
        while (!disposed && Date.now() < deadline) {
          say(
            "Scan within " +
              Math.ceil((deadline - Date.now()) / 1000) +
              " seconds",
          );
          await delay(750);
          if (disposed) return;
          const poll = await fetch("/api/pair", {
            headers: headers(),
            cache: "no-store",
          });
          if (!poll.ok) break;
          const { sdp } = await poll.json();
          if (!sdp || disposed) continue;
          answer = true;
          set(null);
          say("Connecting to phone…");
          await pc.setRemoteDescription({ type: "answer", sdp });
          release();
          for (let i = 0; i < 150 && !disposed; i++) {
            if (pc.connectionState === "connected") {
              const stream = new MediaStream(
                pc.getReceivers().map((r) => r.track),
              );
              handed = true;
              connect({
                kind: "Phone",
                name: "Phone camera",
                stream,
                peer: pc,
              });
              return;
            }
            await delay(100);
          }
          break;
        }
        if (!disposed)
          throw Error(
            answer
              ? "Could not connect. Check network isolation."
              : "Code expired. Start a new pairing.",
          );
      } catch (e) {
        if (!disposed) {
          release();
          pc.close();
          set(null);
          say(e instanceof Error ? e.message : "Unable to pair.");
        }
      }
    }
    begin();
    return () => {
      window.removeEventListener("pagehide", end);
      end();
    };
  }, []);
  return (
    <div className="pair">
      <p role="status">{status}</p>
      {info && (
        <>
          <img alt="Phone pairing QR" width="220" height="220" src={info.qr} />
          <p>
            Use the same private Wi-Fi. Scan with your phone and tap Start
            camera. Only proceed on a trusted HTTPS connection.
          </p>
          <button
            onClick={() =>
              navigator.clipboard
                .writeText(info.url)
                .catch(() => say("Clipboard unavailable"))
            }
          >
            Copy pairing link
          </button>
          <details>
            <summary>Connection setup</summary>
            <p>
              Endpoint {new URL(info.url).origin}. If your phone does not trust
              this laptop’s certificate, use a trusted certificate as described
              in docs/PHONE.md. Keep the code private.
            </p>
          </details>
        </>
      )}
      <button onClick={cancel}>Cancel pairing</button>
    </div>
  );
}
