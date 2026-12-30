import React, { useState, useRef, useEffect } from "react";
import { Presence } from "./Presence";
import { QRCodeSVG } from "qrcode.react";
import {
  Copy,
  Ticket,
  ArrowRight,
  RefreshCw,
  Trash2,
  Users,
  Clock3,
} from "lucide-react";
import { client } from "./cloud";
import { useAccount } from "./Library";
import "./queues.css";

type Desk = { id: string; title: string; accepting: boolean };
type Status = Desk & {
  current: number | null;
  number: number | null;
  state: string | null;
  waiting: number;
  minutes: number;
  ahead: number | null;
  line: number[] | null;
};
const token = (n: number | null) =>
  n ? "A" + String(n).padStart(3, "0") : "—";
const link = (id: string) => location.origin + "/#join/" + id;
async function call(op: string, args: Record<string, unknown> = {}) {
  const { data, error } = await client.rpc("queueiq_line", { op, ...args });
  if (error)
    throw Error(
      error.code === "P0001"
        ? error.message
        : "Connection unavailable. Try again.",
    );
  return data;
}
const err = (e: unknown) => (e instanceof Error ? e.message : "Please retry.");
function identity(id: string) {
  const key = "queueiq.guest.ticket." + id;
  const value = localStorage.getItem(key) ?? crypto.randomUUID();
  localStorage.setItem(key, value);
  return value;
}
function Reconcile({ waiting }: { waiting: number }) {
  const [physical, count] = useState(0),
    [matched, match] = useState(0);
  return (
    <details>
      <summary>Reconcile walk-ins and tickets</summary>
      <p>
        Count people waiting in person, then confirm how many also hold a
        waiting ticket. Exclude the person being served.
      </p>
      <label>
        Physical queue
        <input
          type="number"
          min={0}
          max={1000}
          value={physical}
          onChange={(e) => {
            count(Math.max(0, Math.floor(+e.target.value)));
            match(0);
          }}
        />
      </label>
      <label>
        Verified overlap
        <input
          type="number"
          min={0}
          max={Math.min(physical, waiting)}
          value={matched}
          onChange={(e) =>
            match(
              Math.min(
                physical,
                waiting,
                Math.max(0, Math.floor(+e.target.value)),
              ),
            )
          }
        />
      </label>
      <p>Estimated unique waiting · {physical + waiting - matched}</p>
    </details>
  );
}
function Board({
  id,
  staff,
  back,
}: {
  id: string;
  staff: boolean;
  back: () => void;
}) {
  const [status, set] = useState<Status>(),
    [busy, lock] = useState(false),
    [error, fail] = useState(""),
    [notice, say] = useState("");
  const [notify, enable] = useState(false);
  const notified = useRef<number | null>(null);
  const latest = useRef(0),
    pending = useRef(false);
  async function act(op = "status", expected?: number | null) {
    if (pending.current) return;
    const seq = ++latest.current;
    if (op !== "status") {
      pending.current = true;
      lock(true);
    }
    try {
      const row = await call(op, {
        q: id,
        guest: staff ? null : identity(id),
        expected: expected ?? null,
      });
      if (seq !== latest.current) return;
      if (op === "delete") {
        back();
        return;
      }
      if (staff && !row.line)
        throw Error("Sign in with the queue owner account.");
      set(row);
      fail("");
      if (op === "next")
        void client.functions
          .invoke("queueiq-notify", { body: { desk: id, ticket: expected } })
          .then(({ error }) => {
            if (error) say("Ticket called. Push delivery unavailable.");
          });
    } catch (e) {
      if (seq === latest.current) fail(err(e));
    } finally {
      if (op !== "status") {
        pending.current = false;
        lock(false);
      }
    }
  }
  useEffect(() => {
    const poll = () => {
      if (!document.hidden || notify) void act();
    };
    poll();
    const timer = setInterval(poll, 5000);
    document.addEventListener("visibilitychange", poll);
    return () => {
      clearInterval(timer);
      latest.current++;
      document.removeEventListener("visibilitychange", poll);
    };
  }, [id, notify]);
  const s = status,
    active = s?.state === "waiting" || s?.state === "called";
  useEffect(() => {
    if (staff || !s) return;
    if (notify && s.state === "called" && s.number !== notified.current) {
      try {
        new Notification("Your turn · " + token(s.number), {
          body: "Please go to the service desk.",
          tag: "queueiq-" + id,
        });
        notified.current = s.number;
      } catch {
        enable(false);
        say("Notifications unavailable. Keep this tab visible.");
      }
    }
    const previous = document.title;
    if (s.state === "called") document.title = "Your turn · " + token(s.number);
    else if (s.state === "waiting")
      document.title = token(s.number) + " · " + s.ahead + " ahead";
    return () => {
      document.title = previous;
    };
  }, [s?.state, s?.ahead, s?.number, notify]);
  const ahead = s?.ahead ?? s?.waiting ?? 0;
  const minutes = (ahead + (s?.current ? 1 : 0)) * (s?.minutes ?? 0);
  return (
    <>
      <div className="bar queuebar">
        <button onClick={back}>← All queues</button>
        <button title="Refresh queue" onClick={() => act()}>
          <RefreshCw />
          Refresh
        </button>
      </div>
      {error && (
        <div className="tip" role="alert">
          {error} {s && "Showing last known status."}
        </div>
      )}
      {!s && !error && <p>Loading queue…</p>}
      {s && (
        <div className="grid deskGrid">
          <section className="card panel desk">
            <div className="bar">
              <h2>{s.title}</h2>
              <small>{s.accepting ? "Joining open" : "Joining paused"}</small>
            </div>
            {staff ? (
              <>
                <div className="ticketBanner">
                  <small>NOW SERVING</small>
                  <strong>{token(s.current)}</strong>
                  {s.current ? (
                    <div>
                      <button
                        className="primary"
                        disabled={busy}
                        onClick={() => act("done", s.current)}
                      >
                        Complete service
                      </button>{" "}
                      <button
                        disabled={busy}
                        onClick={() => act("skip", s.current)}
                      >
                        Skip ticket
                      </button>
                    </div>
                  ) : (
                    <button
                      className="primary"
                      disabled={busy || !s.waiting}
                      onClick={() => act("next", s.line?.[0])}
                    >
                      Call next {token(s.line?.[0] ?? null)} <ArrowRight />
                    </button>
                  )}
                </div>
                <div className="bar">
                  <h3>Waiting · {s.waiting}</h3>
                  <button
                    disabled={busy}
                    onClick={() => act(s.accepting ? "pause" : "open")}
                  >
                    {s.accepting ? "Pause joining" : "Open joining"}
                  </button>
                </div>
                <Presence id={id} guest={null} />
                <Reconcile key={s.waiting} waiting={s.waiting} />
                <div className="tokenList">
                  {s.line?.map((n) => (
                    <b key={n}>{token(n)}</b>
                  ))}
                </div>
                {!s.waiting && (
                  <p>Share the QR code or link to invite visitors.</p>
                )}
                {!s.accepting && !s.current && !s.waiting && (
                  <button
                    className="erase"
                    disabled={busy}
                    onClick={() => {
                      if (confirm("Delete this queue and its ticket history?"))
                        act("delete");
                    }}
                  >
                    <Trash2 />
                    Delete queue
                  </button>
                )}
              </>
            ) : (
              <>
                <div
                  className={
                    "ticketBanner " + (s.state === "called" ? "called" : "")
                  }
                  role="status"
                >
                  <small>
                    {active
                      ? "YOUR TICKET"
                      : s.state
                        ? "LAST TICKET"
                        : "NOW SERVING"}
                  </small>
                  <strong>{token(s.state ? s.number : s.current)}</strong>
                  {s.state === "called" ? (
                    <h2>Your turn · Go to the desk</h2>
                  ) : s.state === "waiting" ? (
                    <h3>
                      {s.ahead} ahead in line ·{" "}
                      {minutes ? "About " + minutes + " min" : "You’re next"}
                    </h3>
                  ) : (
                    <>
                      <span>
                        {
                          {
                            done: "Service complete",
                            skipped: "Ticket skipped",
                            cancelled: "Ticket cancelled",
                          }[s.state ?? ""]
                        }
                      </span>
                      <button
                        className="primary"
                        disabled={busy || !s.accepting || s.waiting >= 100}
                        onClick={() => act("join")}
                      >
                        <Ticket />
                        {s.waiting >= 100
                          ? "Queue full"
                          : s.accepting
                            ? "Join queue"
                            : "Joining paused"}
                      </button>
                    </>
                  )}
                </div>
                <div className="row">
                  Now serving<b>{token(s.current)}</b>
                </div>
                <div className="row">
                  <Users />
                  Waiting<b>{s.waiting}</b>
                </div>
                {!active && (
                  <div className="row">
                    <Clock3 />
                    Estimated wait<b>{minutes} min</b>
                  </div>
                )}
                {s.state === "waiting" && (
                  <Presence id={id} guest={identity(id)} />
                )}
                {s.state === "waiting" && "Notification" in window && (
                  <button
                    onClick={async () => {
                      if (notify) enable(false);
                      else if (
                        (await Notification.requestPermission()) === "granted"
                      )
                        enable(true);
                      else say("Notifications blocked. Keep this tab visible.");
                    }}
                  >
                    {notify ? "Disable tab alerts" : "Enable open-tab alerts"}
                  </button>
                )}
                {s.state === "waiting" && (
                  <button
                    disabled={busy}
                    className="erase"
                    onClick={() => {
                      if (confirm("Leave this queue and cancel your ticket?"))
                        act("cancel", s.number);
                    }}
                  >
                    Cancel ticket
                  </button>
                )}
              </>
            )}
            <p>
              Updates every 5 seconds while visible. Optional tab alerts need an
              open browser and background updates may be delayed. Estimates use{" "}
              {s.minutes} min per visitor, including a full slot for the current
              service.
            </p>
          </section>
          {staff ? (
            <section className="card panel shareDesk">
              <h3>Scan to join</h3>
              <QRCodeSVG
                value={link(id)}
                size={214}
                marginSize={3}
                title="Queue join QR code"
              />
              <a href={link(id)} target="_blank" rel="noopener noreferrer">
                Open visitor view ↗
              </a>
              <input
                aria-label="Visitor link"
                readOnly
                value={link(id)}
                onFocus={(e) => e.target.select()}
              />
              <button
                onClick={() =>
                  navigator.clipboard.writeText(link(id)).then(
                    () => say("Link copied"),
                    () => say("Select the link above to copy it."),
                  )
                }
              >
                <Copy />
                Copy link
              </button>
              <small role="status">{notice}</small>
              <p>
                Anyone with this link can join. No account or phone number
                needed.
              </p>
            </section>
          ) : (
            <section className="card panel">
              <h3>Keep your place</h3>
              <p>
                Leave this page open to see when you’re called. Return using the
                same link and browser to restore your ticket.
              </p>
              <p>
                Keep this browser’s site data until your visit ends. Sharing the
                public link lets others join with their own ticket.
              </p>
            </section>
          )}
        </div>
      )}
    </>
  );
}

function Practice() {
  const [called, next] = useState(41),
    [joined, take] = useState(false);
  const mine = 44,
    ahead = Math.max(0, mine - called - 1);
  return (
    <section className="card panel desk practice">
      <div className="bar">
        <h2>Practice desk</h2>
        <small>Simulation · No account needed</small>
      </div>
      <p>
        Try both sides of a three-minute service desk. Join as a visitor, then
        advance the line as staff.
      </p>
      <ol className="ticketPath" aria-label="Practice queue order">
        {[41, 42, 43, ...(joined ? [mine] : [])].map((n) => (
          <li
            key={n}
            data-mine={n === mine}
            aria-current={called === n ? "step" : undefined}
          >
            <b>{token(n)}</b>
            <small>
              {n < called
                ? "Served"
                : n === called
                  ? "At desk"
                  : n === mine
                    ? "Your ticket"
                    : "Waiting"}
            </small>
          </li>
        ))}
      </ol>
      <div className="practiceGrid">
        <div className="ticketBanner">
          <small>STAFF · NOW SERVING</small>
          <strong>{token(called)}</strong>
          <button
            className="primary"
            disabled={called >= (joined ? 44 : 43)}
            onClick={() => next(called + 1)}
          >
            Finish & call next
          </button>
        </div>
        <div
          className={"ticketBanner " + (called === mine ? "called" : "")}
          role="status"
        >
          <small>VISITOR · YOUR TICKET</small>
          <strong>{joined ? token(mine) : "—"}</strong>
          {joined ? (
            <h3>
              {called === mine
                ? "Your turn · Go to the desk"
                : ahead +
                  " ahead in line · About " +
                  (mine - called) * 3 +
                  " min"}
            </h3>
          ) : (
            <button className="primary" onClick={() => take(true)}>
              Join practice queue
            </button>
          )}
        </div>
      </div>
      <button
        onClick={() => {
          next(41);
          take(false);
        }}
      >
        <RefreshCw />
        Reset practice
      </button>
    </section>
  );
}
export function Queues() {
  const [uid, auth] = useState<string>(),
    [desks, list] = useState<Desk[]>([]),
    [best, recommend] = useState<Status>(),
    [selected, view] = useState(""),
    [error, fail] = useState(""),
    [busy, lock] = useState(false);
  const account = useAccount();
  const join = location.hash.match(
    /^#join\/([a-f0-9-]{36})(?:\/[a-f0-9-]{36})?$/i,
  )?.[1];
  useEffect(() => {
    const { data } = client.auth.onAuthStateChange((_event, s) =>
      auth(s?.user.id),
    );
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    let alive = true;
    list([]);
    recommend(undefined);
    fail("");
    if (uid && !selected && !join)
      call("list")
        .then((r) => {
          if (alive) {
            list(r);
            const eta = (s: Status) =>
              (s.waiting + Number(!!s.current)) * s.minutes;
            void Promise.all(
              r
                .filter((d: Desk) => d.accepting)
                .map((d: Desk) => call("status", { q: d.id })),
            )
              .then((rows) => {
                if (alive)
                  recommend(
                    rows
                      .filter((s) => s.accepting && s.waiting < 100)
                      .sort((a, b) => eta(a) - eta(b))[0],
                  );
              })
              .catch(() => {});
          }
        })
        .catch((e) => {
          if (alive) fail(err(e));
        });
    return () => {
      alive = false;
    };
  }, [uid, selected, join]);
  async function create(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    lock(true);
    fail("");
    try {
      const d = await call("create", {
        label: String(f.get("desk")).trim(),
        mins: Number(f.get("mins")),
      });
      view(d.id);
    } catch (e) {
      fail(err(e));
    } finally {
      lock(false);
    }
  }
  if (join)
    return (
      <Board
        key={join}
        staff={false}
        id={join}
        back={() => {
          location.hash = "queues";
        }}
      />
    );
  if (uid && selected)
    return (
      <Board key={selected + uid} staff id={selected} back={() => view("")} />
    );
  return (
    <>
      {!uid && <Practice />}
      <div className="grid deskGrid">
        <section className="card panel desk">
          <h2>Run a service desk</h2>
          <p>
            Create a queue, share its QR code and call tickets in arrival order.
            Each queue has one serving position.
          </p>
          {uid ? (
            <form onSubmit={create}>
              <label>
                Queue name
                <input
                  required
                  name="desk"
                  maxLength={60}
                  placeholder="Campus café"
                />
              </label>
              <label>
                Minutes per visitor
                <input
                  required
                  name="mins"
                  type="number"
                  min="1"
                  max="60"
                  defaultValue="3"
                />
              </label>
              <button className="primary" disabled={busy}>
                Create queue
              </button>
            </form>
          ) : (
            <button className="primary" onClick={() => account?.()}>
              Sign in to manage queues
            </button>
          )}
          {error && <p role="alert">{error}</p>}
        </section>
        <section className="card panel desk">
          <h3>{uid ? "Your queues" : "Joining as a visitor?"}</h3>
          {uid && best && desks.length > 1 && (
            <button onClick={() => view(best.id)}>
              Shortest estimated wait at refresh · {best.title} ·{" "}
              {(best.waiting + Number(!!best.current)) * best.minutes} min
            </button>
          )}
          {uid ? (
            desks.length ? (
              desks.map((d) => (
                <button
                  className="deskLink"
                  key={d.id}
                  onClick={() => view(d.id)}
                >
                  {d.title}
                  <small>{d.accepting ? "Open" : "Paused"}</small>
                  <ArrowRight />
                </button>
              ))
            ) : (
              <p>No queues yet.</p>
            )
          ) : (
            <p>
              Scan the desk’s QR code or open its join link. Tap Join queue to
              get a digital ticket and see your position without signing in.
            </p>
          )}
        </section>
      </div>
    </>
  );
}
