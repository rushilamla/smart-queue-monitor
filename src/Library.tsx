import { Comparison } from "./Comparison";
import { Assistant } from "./Assistant";
import React, {
  useState,
  useRef,
  useContext,
  createContext,
  useEffect,
} from "react";
import {
  FolderClosed,
  X,
  Download,
  Trash2,
  Save,
  Cloud,
  HardDrive,
} from "lucide-react";
import {
  localSave,
  localRemove,
  localReports,
  type Draft,
  type Report,
} from "./reports";
import "./library.css";
const enabled = !!(
  import.meta.env.VITE_SUPABASE_URL &&
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
);
const LibraryContext = createContext<((item?: Draft) => void) | null>(null);
export function SaveReport({
  make,
  disabled = false,
}: {
  make: () => Draft;
  disabled?: boolean;
}) {
  const open = useContext(LibraryContext);
  return open ? (
    <button
      className="saveReport"
      disabled={disabled}
      onClick={() => open(make())}
    >
      <Save />
      Save report
    </button>
  ) : null;
}
export function useAccount() {
  return useContext(LibraryContext);
}
export function ReportButton() {
  const open = useContext(LibraryContext);
  return (
    <button className="myReports" onClick={() => open?.()}>
      <FolderClosed />
      My reports
    </button>
  );
}
type Connection = typeof import("./cloud");
type User = { id: string; email?: string };
type Mode = "Sign in" | "Create account" | "Reset password" | "New password";
export function Library({ children }: { children: React.ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, stage] = useState<Draft>(),
    [cloud, connect] = useState<Connection>(),
    [user, auth] = useState<User>(),
    [mode, form] = useState<Mode>();
  const [items, set] = useState<Report[]>([]),
    [busy, lock] = useState(false),
    [message, say] = useState(""),
    [problem, fail] = useState(""),
    [local, device] = useState(true);
  const uid = local ? undefined : user?.id;
  const version = useRef(0);
  async function refresh() {
    const ticket = ++version.current;
    try {
      const next = uid && cloud ? await cloud.list(uid) : localReports();
      if (version.current === ticket) set(next);
    } catch {
      if (ticket === version.current)
        fail("Reports could not be loaded. Try again.");
    }
  }
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    lock(true);
    fail("");
    say("");
    try {
      await fn();
    } catch (e) {
      fail(
        e instanceof Error && e.name.startsWith("Auth")
          ? e.message
          : "Operation failed. Check your connection or available storage and try again.",
      );
    } finally {
      lock(false);
    }
  }
  useEffect(() => {
    if (!enabled) return;
    let active = true,
      unsubscribe = () => {};
    import("./cloud")
      .then((c) => {
        if (!active) return;
        connect(c);
        const { data } = c.client.auth.onAuthStateChange((event, session) => {
          if (event === "TOKEN_REFRESHED") return;
          const next = session?.user;
          auth(next);
          device(!next);
          set([]);
          version.current++;
          if (event === "PASSWORD_RECOVERY") {
            form("New password");
            dialog.current?.showModal();
          }
          if (event === "SIGNED_OUT") form(undefined);
        });
        unsubscribe = () => data.subscription.unsubscribe();
      })
      .catch(() => fail("Cloud connection unavailable."));
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);
  useEffect(() => {
    set([]);
    if (dialog.current?.open) void refresh();
  }, [uid, cloud, user]);
  function open(item?: Draft) {
    form(undefined);
    stage(item);
    fail("");
    say("");
    dialog.current?.showModal();
    void refresh();
  }
  async function authenticate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget),
      email = String(fields.get("email") || "").trim(),
      password = String(fields.get("password") || "");
    if (!cloud || !mode) return;
    const api = cloud.client.auth;
    const redirectTo = location.origin + "/";
    await run(async () => {
      if (mode === "Reset password") {
        const { error } = await api.resetPasswordForEmail(email, {
          redirectTo,
        });
        if (error) throw error;
        say("Check your inbox for a reset link if this address is registered.");
      } else if (mode === "New password") {
        const { error } = await api.updateUser({ password });
        if (error) throw error;
        say("Password updated.");
      } else if (mode === "Create account") {
        const { data, error } = await api.signUp({
          email,
          password,
          options: { emailRedirectTo: redirectTo },
        });
        if (error) throw error;
        say(
          data.session
            ? "Signed in."
            : "Check your inbox. Open the confirmation link on this device, then sign in.",
        );
      } else {
        const { error } = await api.signInWithPassword({ email, password });
        if (error) throw error;
        say("Signed in.");
      }
      form(undefined);
    });
  }
  function persist(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const title = String(new FormData(e.currentTarget).get("title")).trim();
    if (!draft || !title) return;
    const item = {
      ...draft,
      title,
      id: crypto.randomUUID(),
      created_at: new Date().toISOString(),
    };
    void run(async () => {
      if (uid && cloud) await cloud.save(uid, item);
      else localSave(item);
      stage(undefined);
      say(
        uid ? "Saved to your private cloud library." : "Saved in this browser.",
      );
      await refresh();
    });
  }
  function exportFile(r: Report) {
    void run(async () => {
      const data =
        uid && cloud
          ? await cloud.download(uid, r.id)
          : new Blob([r.csv], { type: "text/csv" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(data);
      a.download = "queueiq-" + r.id + ".csv";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    });
  }
  function remove(r: Report) {
    if (!confirm("Permanently delete this report and its CSV?")) return;
    void run(async () => {
      if (uid && cloud) await cloud.remove(uid, r.id);
      else localRemove(r.id);
      await refresh();
      say("Report deleted.");
    });
  }
  return (
    <LibraryContext.Provider value={open}>
      {children}
      <dialog
        className="library"
        ref={dialog}
        onClose={() => {
          stage(undefined);
          form(undefined);
          set([]);
          version.current++;
        }}
      >
        <div className="bar">
          <h2>{mode ?? (draft ? "Save report" : "My reports")}</h2>
          <button
            aria-label="Close reports"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
        </div>
        {mode ? (
          <form key={mode} onSubmit={authenticate}>
            {mode !== "New password" && (
              <label>
                Email
                <input
                  type="email"
                  name="email"
                  required
                  autoComplete="email"
                />
              </label>
            )}
            {mode !== "Reset password" && (
              <label>
                Password
                <input
                  type="password"
                  name="password"
                  required
                  minLength={mode === "Sign in" ? 1 : 8}
                  autoComplete={
                    mode === "Sign in" ? "current-password" : "new-password"
                  }
                />
              </label>
            )}
            <button className="primary" disabled={busy}>
              {mode}
            </button>
            {mode === "Sign in" && (
              <button type="button" onClick={() => form("Reset password")}>
                Forgot password?
              </button>
            )}
            <button type="button" onClick={() => form(undefined)}>
              Back
            </button>
          </form>
        ) : (
          <>
            {cloud && (
              <div className="bar authline">
                {user ? (
                  <>
                    <small>{user.email}</small>
                    <button
                      disabled={busy}
                      onClick={() =>
                        run(async () => {
                          const { error } = await cloud.client.auth.signOut({
                            scope: "local",
                          });
                          if (error) throw error;
                          say("Signed out.");
                        })
                      }
                    >
                      Sign out
                    </button>
                  </>
                ) : (
                  <>
                    <button onClick={() => form("Sign in")}>Sign in</button>
                    <button onClick={() => form("Create account")}>
                      Create account
                    </button>
                  </>
                )}
              </div>
            )}
            {user && (
              <div className="dest">
                <button
                  disabled={busy}
                  aria-pressed={!local}
                  onClick={() => device(false)}
                >
                  <Cloud />
                  Cloud
                </button>
                <button
                  disabled={busy}
                  aria-pressed={local}
                  onClick={() => device(true)}
                >
                  <HardDrive />
                  This device
                </button>
              </div>
            )}
            <p>
              {uid
                ? "Private to your account."
                : "Stored in this browser. Other people using this browser profile can see these reports."}{" "}
              Reports contain metrics and a CSV. Video and camera frames stay
              out of reports.
            </p>
            {draft ? (
              <form onSubmit={persist}>
                <label>
                  Report name
                  <input
                    required
                    maxLength={80}
                    name="title"
                    defaultValue={
                      draft.source + " · " + new Date().toLocaleString()
                    }
                  />
                </label>
                <button className="primary" disabled={busy}>
                  {uid ? "Save to cloud" : "Save on device"}
                </button>
                <button type="button" onClick={() => stage(undefined)}>
                  Cancel
                </button>
              </form>
            ) : null}
          </>
        )}
        {message && <p role="status">{message}</p>}
        {problem && <p role="alert">{problem}</p>}
        {!mode && !draft && (
          <>
            {!items.length && !problem && (
              <p>
                {busy
                  ? "Working…"
                  : "No saved reports yet. Use Save report on a monitor or in Simulation lab."}
              </p>
            )}
            <Comparison items={items} />
            {items.map((r) => (
              <details id={"report-" + r.id} key={r.id}>
                <summary>{r.title}</summary>
                <p>
                  {r.source} · {new Date(r.created_at).toLocaleString()}
                </p>
                {Object.entries(r.summary).map(([k, v]) => (
                  <div className="row" key={k}>
                    {k}
                    <b>{typeof v === "number" ? v : "—"}</b>
                  </div>
                ))}
                <Assistant
                  simulation={r.source === "Simulation"}
                  read={() => ({ source: r.source, summary: r.summary })}
                />
                <button disabled={busy} onClick={() => exportFile(r)}>
                  <Download />
                  Download CSV
                </button>
                {user && local && (
                  <button
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        await cloud!.save(user.id, {
                          ...r,
                          id: crypto.randomUUID(),
                        });
                        say("Copied to cloud.");
                      })
                    }
                  >
                    <Cloud />
                    Copy to cloud
                  </button>
                )}
                <button disabled={busy} onClick={() => remove(r)}>
                  <Trash2 />
                  Delete
                </button>
              </details>
            ))}
          </>
        )}
      </dialog>
    </LibraryContext.Provider>
  );
}
