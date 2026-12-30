import { useEffect, useRef, useState } from "react";
import { Search, ArrowUpRight, X, CornerDownLeft } from "lucide-react";

export function Find({
  pages,
  go,
}: {
  pages: (string | null)[];
  go: (i: number) => void;
}) {
  const box = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const [query, filter] = useState("");
  const [active, point] = useState(0);
  const [sections, collect] = useState<HTMLElement[]>([]);
  function open() {
    if (document.querySelector("dialog[open]")) return;
    collect(
      Array.from(
        document.querySelectorAll<HTMLElement>(
          "main h2,main h3,main summary,main .ops h3",
        ),
      ).filter((el) => el.offsetWidth && el.textContent?.trim()),
    );
    filter("");
    point(0);
    box.current?.showModal();
    field.current?.focus();
  }
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (
        (e.metaKey || e.ctrlKey) &&
        e.key.toLowerCase() === "k" &&
        !document.querySelector("dialog[open]")
      ) {
        e.preventDefault();
        open();
      }
    }
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, []);
  const results = [
    ...sections.map((el) => ({
      label: el.textContent!.trim(),
      local: true,
      select: () => {
        if (!el.isConnected) return;
        if (el.tagName === "SUMMARY")
          (el.parentElement as HTMLDetailsElement).open = true;
        el.tabIndex = -1;
        el.focus({ preventScroll: true });
        el.scrollIntoView({ block: "center" });
      },
    })),
    ...pages.flatMap((label, i) =>
      label ? [{ label, local: false, select: () => go(i) }] : [],
    ),
  ].filter((item) =>
    item.label.toLowerCase().includes(query.trim().toLowerCase()),
  );
  function choose(i: number) {
    if (results[i]) {
      box.current?.close();
      results[i].select();
    }
  }
  return (
    <>
      <button
        className="finder"
        title="Find a page or section"
        aria-label="Search pages and sections"
        aria-keyshortcuts="Control+k Meta+k"
        onClick={open}
      >
        <Search size={17} />
        <span>Search</span>
      </button>
      <dialog
        className="finderBox"
        aria-label="Find a page or section"
        ref={box}
        onClick={(e) => {
          if (e.target === box.current) box.current.close();
        }}
      >
        <div>
          <div className="searchBar">
            <Search size={18} />
            <input
              type="search"
              aria-label="Search workspace"
              placeholder="Find a page or section"
              ref={field}
              autoComplete="off"
              value={query}
              onChange={(e) => {
                filter(e.target.value);
                point(0);
                box.current?.querySelector(".results")?.scrollTo(0, 0);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  choose(active);
                }
                if (
                  results.length &&
                  ["ArrowUp", "ArrowDown"].includes(e.key)
                ) {
                  e.preventDefault();
                  const next =
                    (active +
                      (e.key === "ArrowDown" ? 1 : -1) +
                      results.length) %
                    results.length;
                  point(next);
                  box.current
                    ?.querySelectorAll(".results button")
                    [next]?.scrollIntoView({ block: "nearest" });
                }
              }}
            />
            <button
              aria-label="Close search"
              onClick={() => box.current?.close()}
            >
              <X size={18} />
            </button>
          </div>
          <div className="results">
            {results.map((item, i) => (
              <div key={i}>
                {results[i - 1]?.local !== item.local && (
                  <small>{item.local ? "On this page" : "Workspace"}</small>
                )}
                <button data-current={active === i} onClick={() => choose(i)}>
                  {item.label}
                  {item.local ? (
                    <CornerDownLeft size={14} />
                  ) : (
                    <ArrowUpRight size={14} />
                  )}
                </button>
              </div>
            ))}
            {!results.length && <p>No matching page or section.</p>}
          </div>
        </div>
      </dialog>
    </>
  );
}
