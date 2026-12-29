import React, { useEffect, useState } from "react";
import { client } from "./cloud";
import { QRCodeSVG } from "qrcode.react";
import { publicKey } from "./pushKey";
async function request(
  desk_id: string,
  op: string,
  visitor_id: string | null,
  details: object = {},
) {
  const { data, error } = await client.rpc("queueiq_presence", {
    op,
    desk_id,
    visitor_id,
    details,
  });
  if (error)
    throw Error(
      error.code === "P0001" ? error.message : "Unable to update ticket",
    );
  return data;
}
export function Presence({ id, guest }: { id: string; guest: string | null }) {
  const [row, set] = useState<any>(),
    [note, say] = useState(""),
    [cams, list] = useState<{ id: string; site: string; label: string }[]>([]),
    [busy, lock] = useState(false);
  useEffect(() => {
    let alive = true;
    if (!guest)
      void client.rpc("queueiq_ops", { action: "read" }).then(({ data }) => {
        if (alive && data) list(data.cameras);
      });
    async function refresh() {
      const code = guest ? location.hash.split("/")[2] : null;
      try {
        const r = await request(
          id,
          guest ? (code ? "checkin" : "mine") : "summary",
          guest,
          code ? { code } : {},
        );
        if (alive) set(r);
      } catch (e) {
        if (alive) {
          say((e as Error).message);
          set(undefined);
        }
      } finally {
        if (code && alive) history.replaceState(null, "", "/#join/" + id);
      }
    }
    void refresh();
    const timer = setInterval(refresh, guest ? 30000 : 6000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [guest, id]);
  async function act(op: string, details: object = {}) {
    lock(true);
    say("");
    try {
      if (op === "subscribe") {
        if ((await Notification.requestPermission()) !== "granted")
          throw Error("Enable notifications for this site first.");
        await navigator.serviceWorker.register("/sw.js");
        const { pushManager } = await navigator.serviceWorker.ready;
        const sub =
          (await pushManager.getSubscription()) ??
          (await pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: publicKey,
          }));
        details = sub.toJSON();
      }
      set(await request(id, op, guest, details));
    } catch (e) {
      say((e as Error).message);
    } finally {
      lock(false);
    }
  }
  return (
    <div>
      {note && <p role="status">{note}</p>}
      {guest ? (
        <>
          {row?.present && (
            <button disabled={busy} onClick={() => act("away")}>
              Checked in · Leave physical line
            </button>
          )}
          {"PushManager" in window &&
            "serviceWorker" in navigator &&
            "Notification" in window &&
            row && (
              <>
                <button
                  disabled={busy}
                  onClick={() => act(row.push ? "unsubscribe" : "subscribe")}
                >
                  {row.push ? "Disable push" : "Enable Web Push"}
                </button>
                <small>
                  Optional · Sends this ticket call through your browser’s push
                  service even with the tab closed. Expires in 24 hours. Device
                  settings affect delivery.
                </small>
              </>
            )}
        </>
      ) : (
        row && (
          <>
            <label>
              On-site camera
              <select
                value={row.camera ?? ""}
                disabled={busy}
                onChange={(e) =>
                  act("pair", { camera: e.target.value || null })
                }
              >
                <option value="">No linked camera</option>
                {cams.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.site} / {c.label}
                  </option>
                ))}
              </select>
            </label>
            {row.camera && (
              <>
                <p>
                  <b>Unique waiting · {row.total ?? "Awaiting fresh counts"}</b>
                </p>
                <p>
                  {row.digital} digital · {row.physical ?? "—"} in view ·{" "}
                  {row.present} checked in
                </p>
                <QRCodeSVG
                  title="On-site check-in"
                  size={155}
                  value={location.origin + "/#join/" + id + "/" + row.code}
                />
                <a href={location.origin + "/#join/" + id + "/" + row.code}>
                  Check-in link
                </a>
                <p>
                  Display at the desk. Existing ticket holders scan with the
                  same browser to confirm physical presence for ten minutes. The
                  code rotates every two minutes. Only confirmed overlap is
                  deducted, up to the observed count.
                </p>
              </>
            )}
          </>
        )
      )}
    </div>
  );
}
