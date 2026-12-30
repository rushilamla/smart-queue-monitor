import React, { useEffect, useState, useRef } from "react";
import { client } from "./cloud";
import { useAccount } from "./Library";
import { Building2, Download, Maximize, Radio, Printer } from "lucide-react";
import "./enterprise.css";
type Hour = [string, number, number, number, number];
type Camera = {
  id: string;
  label: string;
  site: string;
  capacity: number;
  waiting: number | null;
  serving: number | null;
  observed: string | null;
  origin: string;
  paired: boolean;
  hours: Hour[];
};
type Board = {
  role: string;
  cameras: Camera[];
  members: { id: string; role: string }[];
};
async function rpc(action: string, args: Record<string, unknown> = {}) {
  const { data, error } = await client.rpc("queueiq_ops", { action, args });
  if (error)
    throw Error(
      error.code === "P0001"
        ? error.message
        : "Check your access, account ID and camera details.",
    );
  return data;
}
function demo(t: number): Board {
  const cameras = ["Reception", "Pharmacy", "Admissions", "Cafeteria"].map(
    (label, i) => {
      const wave = (h: number) =>
        Math.max(0, Math.round(4 + i + 3 * Math.sin(h * 0.35 + i)));
      const hours = Array.from({ length: 168 }, (_, j): Hour => {
        const h = Math.floor(t / 3600000) - 167 + j,
          v = wave(h);
        return [
          new Date(h * 3600000).toISOString(),
          12,
          v * 12,
          v + 2,
          v >= 6 ? 6 : 0,
        ];
      });
      return {
        id: String(i),
        label,
        site: i < 2 ? "North campus" : "South campus",
        capacity: 7,
        origin: "simulated",
        paired: false,
        hours,
        waiting: wave(Math.floor(t / 12000)),
        serving: (i % 2) + 1,
        observed: new Date(t - (i === 3 ? 180000 : 0)).toISOString(),
      };
    },
  );
  return { cameras, role: "demo", members: [] };
}
function aggregate(hours: Hour[]) {
  let n = 0,
    total = 0,
    peak = 0,
    alerts = 0;
  for (const [, samples, sum, p, b] of hours) {
    n += samples;
    total += sum;
    peak = Math.max(peak, p);
    alerts += b;
  }
  return {
    n,
    avg: n ? (total / n).toFixed(1) : "—",
    peak: n ? peak : "—",
    alerts,
  };
}
function csv(cameras: Camera[]) {
  const safe = (v: string) =>
    '"' + (/^[\s]*[=+@-]/.test(v) ? "'" : "") + v.replaceAll('"', '""') + '"';
  const rows = cameras.flatMap((c) =>
    c.hours.map((h) => [safe(c.site), safe(c.label), ...h].join(",")),
  );
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(
      [
        [
          "site,camera,hour_utc,samples,queue_sum,peak,threshold_hits",
          ...rows,
        ].join("\n"),
      ],
      { type: "text/csv" },
    ),
  );
  a.download = "queueiq-week.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export function Enterprise() {
  const [uid, user] = useState(""),
    [team, select] = useState(""),
    [teams, list] = useState<string[]>([]);
  const account = useAccount();
  useEffect(() => {
    const { data } = client.auth.onAuthStateChange((_, s) =>
      user(s?.user.id ?? ""),
    );
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    let ok = true;
    select("");
    list([]);
    if (uid)
      rpc("teams")
        .then((t) => {
          if (ok) list(t);
        })
        .catch(() => {});
    return () => {
      ok = false;
    };
  }, [uid]);
  const org = teams.includes(team) ? team : uid;
  return (
    <div className="enterprise">
      <div className="bar noPrint">
        {uid ? (
          <>
            <label>
              Workspace{" "}
              <select value={org} onChange={(e) => select(e.target.value)}>
                {[...new Set([uid, ...teams])].map((id) => (
                  <option key={id} value={id}>
                    {id === uid ? "My organisation" : "Team " + id.slice(0, 8)}
                  </option>
                ))}
              </select>
            </label>
            <button onClick={() => navigator.clipboard.writeText(uid)}>
              Copy my account ID
            </button>
          </>
        ) : (
          <>
            <p>
              Interactive sample · All locations and readings are simulated.
            </p>
            <button className="primary" onClick={() => account?.()}>
              Sign in to manage sites
            </button>
          </>
        )}
      </div>
      <Wall key={uid + org} team={org} />
    </div>
  );
}
function Wall({ team }: { team: string }) {
  const [now, clock] = useState(Date.now()),
    [board, set] = useState<Board>(),
    [error, fail] = useState(""),
    [status, connection] = useState("Connecting"),
    [site, filter] = useState(""),
    [edit, choose] = useState<Camera>(),
    [secret, reveal] = useState(""),
    [busy, lock] = useState(false);
  const version = useRef(0),
    wall = useRef<HTMLDivElement>(null);
  async function refresh() {
    const seq = ++version.current;
    try {
      const b = await rpc("read", { team });
      if (seq === version.current) {
        set(b);
        clock(Date.now());
      }
    } catch (e) {
      if (seq === version.current) {
        set(undefined);
        reveal("");
        fail((e as Error).message);
      }
    }
  }
  useEffect(() => {
    const tick = setInterval(() => clock(Date.now()), 5000);
    if (!team) return () => clearInterval(tick);
    void refresh();
    let timer = 0;
    const channel = client
      .channel("ops-" + team)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "queueiq_signals",
          filter: "tenant=eq." + team,
        },
        () => {
          if (!timer)
            timer = window.setTimeout(() => {
              timer = 0;
              void refresh();
            }, 800);
        },
      )
      .subscribe((s) =>
        connection(
          s === "SUBSCRIBED" ? "Realtime connected" : "Polling fallback",
        ),
      );
    const fallback = setInterval(() => void refresh(), 15000);
    return () => {
      version.current++;
      clearInterval(tick);
      clearTimeout(timer);
      clearInterval(fallback);
      void client.removeChannel(channel);
    };
  }, [team]);
  async function act(action: string, args: Record<string, unknown>) {
    lock(true);
    fail("");
    reveal("");
    try {
      const v = await rpc(action, { ...args, team });
      if (action === "rotate")
        reveal(
          "CAMERA=" +
            args.camera +
            "\nDEVICE_KEY=" +
            v +
            "\nPUBLISHABLE_KEY=" +
            import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        );
      if (["add", "edit", "remove"].includes(action)) {
        choose(undefined);
        filter("");
      }
      await refresh();
    } catch (e) {
      fail((e as Error).message);
    } finally {
      lock(false);
    }
  }
  const [attention, review] = useState(false);
  const b = team ? board : demo(now);
  if (!b) return <p role="status">{error || "Loading workspace…"}</p>;
  const owner = b.role === "owner",
    write = owner || b.role === "operator";
  const sites = Array.from(new Set(b.cameras.map((c) => c.site)));
  const cameras = b.cameras.filter(
    (c) => !sites.includes(site) || c.site === site,
  );
  const fresh = (c: Camera) =>
    !!c.observed && now - Date.parse(c.observed) < 65000;
  const online = cameras.filter(fresh),
    hot = online.filter((c) => c.waiting! >= c.capacity);
  const previous = (c: Camera) =>
    aggregate(
      c.hours.filter(
        ([t]) =>
          Date.parse(t) < Math.floor(now / 3600000) * 3600000 - 23 * 3600000,
      ),
    );
  const recent = (c: Camera) =>
    aggregate(
      c.hours.filter(
        ([t]) =>
          Date.parse(t) >= Math.floor(now / 3600000) * 3600000 - 23 * 3600000,
      ),
    );
  const worst = [...online].sort(
    (a, b) => b.waiting! / b.capacity - a.waiting! / a.capacity,
  )[0];
  return (
    <>
      <div className="bar">
        <h3>
          <Building2 />
          {team ? status + " · " + b.role : "Camera wall"}
        </h3>
        <select
          aria-label="Filter location"
          value={site}
          onChange={(e) => filter(e.target.value)}
        >
          <option value="">All locations</option>
          {sites.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <button
          className="noPrint"
          onClick={() => wall.current?.requestFullscreen?.()}
        >
          <Maximize />
          Full screen
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      <section className="wall" ref={wall}>
        <div className="bar">
          <h2>
            {online.length}/{cameras.length} reporting · {hot.length} at
            capacity
          </h2>
          <button
            className="reviewOnly noPrint"
            aria-pressed={attention}
            onClick={() => review(!attention)}
          >
            Needs attention · {cameras.length - online.length + hot.length}
          </button>
          <button
            onClick={() =>
              document.fullscreenElement && document.exitFullscreen()
            }
            className="exitwall"
          >
            Exit
          </button>
        </div>
        {attention &&
          online.length === cameras.length &&
          !hot.length &&
          cameras.length > 0 && (
            <p role="status">All cameras are reporting below capacity.</p>
          )}
        <div className="camgrid">
          {cameras
            .filter((c) => !attention || !fresh(c) || hot.includes(c))
            .map((c) => {
              const ok = fresh(c),
                alert = hot.includes(c);
              return (
                <article className="sensor" key={c.id}>
                  <div className="bar">
                    <span>{c.site}</span>
                    <b className={ok ? (alert ? "danger" : "ok") : "stale"}>
                      {ok
                        ? alert
                          ? "At capacity"
                          : "Reporting"
                        : c.observed
                          ? "Stale"
                          : "Awaiting data"}
                    </b>
                  </div>
                  <h3>{c.label}</h3>
                  <strong>{ok ? c.waiting : "—"}</strong> waiting ·{" "}
                  {ok ? c.serving : "—"} in service
                  <div
                    className="hourBars"
                    role="img"
                    aria-label="Average queue by hour, last 24 hours"
                  >
                    {Array.from({ length: 24 }, (_, i) => {
                      const t = Math.floor(now / 3600000) - 23 + i;
                      const h = c.hours.find(
                        ([date]) =>
                          Math.floor(Date.parse(date) / 3600000) === t,
                      );
                      const avg = h ? h[2] / h[1] : null;
                      return (
                        <i
                          key={i}
                          title={
                            new Date(t * 3600000).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            }) +
                            " · " +
                            (avg === null
                              ? "No samples"
                              : avg.toFixed(1) + " waiting")
                          }
                          data-hit={avg !== null && avg >= c.capacity}
                          style={{
                            height:
                              avg === null
                                ? 1
                                : Math.min(
                                    100,
                                    Math.max(5, (avg / c.capacity) * 75),
                                  ) + "%",
                          }}
                        />
                      );
                    })}
                  </div>
                  <small>Hourly average · 24h</small>
                  <meter
                    min={0}
                    max={c.capacity}
                    value={ok ? Math.min(c.capacity, c.waiting!) : 0}
                    aria-label="Queue capacity"
                  />
                  <small>
                    Limit {c.capacity} ·{" "}
                    {c.observed
                      ? c.origin +
                        " · " +
                        Math.max(
                          0,
                          Math.floor((now - Date.parse(c.observed)) / 1000),
                        ) +
                        "s ago"
                      : "No samples"}
                  </small>
                  {write && (
                    <details className="noPrint">
                      <summary>Update camera</summary>
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          void act("manual", {
                            camera: c.id,
                            ...Object.fromEntries(
                              new FormData(e.currentTarget),
                            ),
                          });
                        }}
                      >
                        <label>
                          Waiting
                          <input
                            name="waiting"
                            type="number"
                            required
                            min={0}
                            max={1000}
                          />
                        </label>
                        <label>
                          In service
                          <input
                            name="serving"
                            type="number"
                            required
                            min={0}
                            max={1000}
                          />
                        </label>
                        <button disabled={busy}>Log count</button>
                      </form>
                      {owner && (
                        <>
                          <button onClick={() => choose(c)}>Edit</button>
                          <button
                            disabled={busy}
                            onClick={() => {
                              if (
                                !c.paired ||
                                confirm("Replace the existing edge key?")
                              )
                                void act("rotate", { camera: c.id });
                            }}
                          >
                            {c.paired ? "Rotate key" : "Pair edge"}
                          </button>
                          {c.paired && (
                            <button
                              disabled={busy}
                              onClick={() =>
                                act("disconnect", { camera: c.id })
                              }
                            >
                              Revoke key
                            </button>
                          )}
                          <button
                            disabled={busy}
                            onClick={() => {
                              if (
                                confirm(
                                  "Remove this camera and its count history?",
                                )
                              )
                                void act("remove", { camera: c.id });
                            }}
                          >
                            Remove
                          </button>
                        </>
                      )}
                    </details>
                  )}
                </article>
              );
            })}
        </div>
        {!cameras.length && (
          <p>Add a camera below. A site is created with its first camera.</p>
        )}
      </section>
      {secret && (
        <section className="card panel noPrint">
          <b>One-time edge configuration · keep private</b>
          <p>
            Copy into .local/edge.env on your private worker. Add SOURCE and
            ZONES there.
          </p>
          <textarea readOnly value={secret} />
          <button onClick={() => reveal("")}>Hide key</button>
        </section>
      )}
      <section className="card panel">
        <div className="bar">
          <h3>Weekly operations report</h3>
          <div className="noPrint">
            <button onClick={() => csv(cameras)}>
              <Download />
              Weekly CSV
            </button>
            <button onClick={() => window.print()}>
              <Printer />
              Print / PDF
            </button>
          </div>
        </div>
        <p>
          {team ? "Workspace" : "Synthetic data"} ·{" "}
          {new Date(now).toLocaleString()} · Last 168 hourly buckets. Averages
          use submitted samples. Breaches count readings at or above the
          configured limit.
        </p>
        <div className="table">
          <table>
            <thead>
              <tr>
                {[
                  "Site / camera",
                  "Samples",
                  "Avg queue",
                  "Peak",
                  "Breaches",
                  "Last 24h avg",
                  "Prior 6d avg",
                ].map((t) => (
                  <th key={t}>{t}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {cameras.map((c) => {
                const r = aggregate(c.hours);
                return (
                  <tr key={c.id}>
                    <td>
                      {c.site} / {c.label}
                    </td>
                    <td>{r.n}</td>
                    <td>{r.avg}</td>
                    <td>{r.peak}</td>
                    <td>{r.alerts}</td>
                    <td>{recent(c).avg}</td>
                    <td>{previous(c).avg}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p>
          {worst
            ? "Highest current load · " +
              worst.site +
              " / " +
              worst.label +
              " at " +
              Math.round((worst.waiting! * 100) / worst.capacity) +
              "% of its queue limit."
            : "No recent readings."}{" "}
          Stale after 65 seconds. Counts can overlap between cameras.
        </p>
      </section>
      {owner && (
        <div className="manage noPrint">
          <section className="card panel">
            <h3>{edit ? "Edit camera" : "Add camera"}</h3>
            <form
              key={edit?.id ?? "new"}
              onSubmit={(e) => {
                e.preventDefault();
                const f = e.currentTarget;
                void act(edit ? "edit" : "add", {
                  camera: edit?.id,
                  ...Object.fromEntries(new FormData(f)),
                });
              }}
            >
              <label>
                Location
                <input
                  required
                  name="site"
                  maxLength={48}
                  defaultValue={edit?.site}
                />
              </label>
              <label>
                Camera name
                <input
                  required
                  name="label"
                  maxLength={48}
                  defaultValue={edit?.label}
                />
              </label>
              <label>
                Queue limit
                <input
                  required
                  name="capacity"
                  type="number"
                  min={1}
                  max={500}
                  defaultValue={edit?.capacity ?? 6}
                />
              </label>
              <button className="primary" disabled={busy}>
                {edit ? "Save changes" : "Register camera"}
              </button>
              {edit && (
                <button type="button" onClick={() => choose(undefined)}>
                  Cancel
                </button>
              )}
            </form>
          </section>
          <section className="card panel">
            <h3>Team access</h3>
            <p>
              Ask a signed-in colleague to copy their account ID here. Operators
              can submit counts. Viewers can read and export.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void act(
                  "grant",
                  Object.fromEntries(new FormData(e.currentTarget)),
                );
              }}
            >
              <label>
                Account ID
                <input name="member" required pattern="[0-9a-fA-F-]{36}" />
              </label>
              <select aria-label="Access level" name="role">
                <option>viewer</option>
                <option>operator</option>
              </select>
              <button disabled={busy}>Grant access</button>
            </form>
            {b.members.map((m) => (
              <p key={m.id}>
                {m.id} · {m.role}
                <button
                  disabled={busy}
                  onClick={() => act("revoke", { member: m.id })}
                >
                  Revoke
                </button>
              </p>
            ))}
          </section>
        </div>
      )}
    </>
  );
}
export function PublishCount({
  waiting,
  serving,
}: {
  waiting: number;
  serving: number;
}) {
  const [cameras, set] = useState<Camera[]>([]),
    [note, say] = useState(""),
    [camera, choose] = useState("");
  useEffect(() => {
    const { data } = client.auth.onAuthStateChange((_, s) => {
      set([]);
      choose("");
      say("");
      if (s)
        void rpc("read")
          .then((b) => set(b.cameras))
          .catch(() => {});
    });
    return () => data.subscription.unsubscribe();
  }, []);
  if (!cameras.length) return null;
  return (
    <div>
      <select
        aria-label="Publish to camera"
        value={camera}
        onChange={(e) => choose(e.target.value)}
      >
        <option value="">Select registered camera</option>
        {cameras.map((c) => (
          <option key={c.id} value={c.id}>
            {c.site} / {c.label}
          </option>
        ))}
      </select>
      <button
        disabled={!camera}
        onClick={() =>
          rpc("browser", { camera, waiting, serving })
            .then(() => say("Counts shared with workspace"))
            .catch((e) => say(e.message))
        }
      >
        <Radio />
        Share counts only
      </button>
      <small>{note}</small>
    </div>
  );
}
