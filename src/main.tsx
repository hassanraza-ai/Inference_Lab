import { useState, useEffect, memo } from "react";
import { createRoot } from "react-dom/client";
import { get, set } from "idb-keyval";
import {
  BookOpen,
  NotebookPen,
  ChevronRight,
  ChevronLeft,
  Menu,
  X,
  Check,
  Lightbulb,
  FlaskConical,
  Clock3,
  ExternalLink,
  GraduationCap,
  ArrowRight,
} from "lucide-react";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "./style.css";
import { labs, groups, boundaries, pad, inference } from "./labs";
import { repo, type Props } from "./common";
import {
  Notebook,
  History,
  empty,
  newEntry,
  type Book,
  type Entry,
} from "./Notebook";
import { Model } from "./Model";
import { Systems } from "./Systems";
import { evaluate } from "./evidence";
import { Server } from "./Server";

const Wave = memo(function Wave() {
  const band = (k: number) =>
    Array.from({ length: 101 }, (_, i) => {
      const x = i * 5,
        t = k / 34;
      const y =
        116 +
        54 * t -
        105 * Math.exp(-(((x - 292 - t * 114) / 79) ** 2)) -
        62 * Math.exp(-(((x - 142 + t * 58) / 60) ** 2)) +
        15 * Math.sin(x / 50 + 5 * t);
      return x + "," + y.toFixed(1);
    }).join(" ");
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 500 185"
      preserveAspectRatio="none"
      className="wave"
    >
      <defs>
        <linearGradient id="tone">
          <stop stopColor="#8454ef" stopOpacity="0" />
          <stop offset=".3" stopColor="#aa86fc" />
          <stop offset=".73" stopColor="#6833d2" />
          <stop offset="1" stopColor="#ad8dff" />
        </linearGradient>
      </defs>
      {Array.from({ length: 35 }, (_, i) => (
        <polyline
          key={i}
          points={band(i)}
          stroke="url(#tone)"
          strokeWidth="1.1"
          fill="none"
          opacity={0.5 + i / 85}
        />
      ))}
    </svg>
  );
});
function route() {
  return location.hash === "#notebook"
    ? 0
    : Math.max(1, Math.min(14, parseInt(location.hash.split("/")[1]) || 1));
}
function App({ initial, offline }: { initial: Book; offline: boolean }) {
  const [id, go] = useState(route),
    [drawer, open] = useState(false),
    [book, update] = useState(initial),
    [volatile, warn] = useState(offline);
  useEffect(() => {
    const nav = () => {
      go(route());
      open(false);
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", nav);
    return () => window.removeEventListener("hashchange", nav);
  }, []);
  useEffect(() => {
    set("notebook-v1", book).catch(() => warn(true));
  }, [book]);
  useEffect(() => {
    document.title = (id ? labs[id - 1][0] : "Notebook") + " · Inference Lab";
  }, [id]);
  const entry = book.entries[id] ?? newEntry;
  function edit(delta: Partial<Entry>) {
    update((prev) => ({
      ...prev,
      entries: {
        ...prev.entries,
        [id]: { ...(prev.entries[id] ?? newEntry), ...delta },
      },
    }));
  }
  const done = Object.values(book.entries).filter((e) => e.done).length;
  const runs = book.runs.filter((r) => r.lab === id);
  const save: Props["save"] = (r) =>
    update((prev) => ({
      ...prev,
      runs: [
        { ...r, lab: id, when: Date.now(), prediction: entry.prediction },
        ...prev.runs,
      ],
    }));
  const [title, mission, task, hint] = labs[id - 1] ?? [];
  const group = groups[boundaries.findLastIndex((i) => i <= id)];
  const props = { id, runs, save };
  const duration = id < 5 ? 10 : id === 13 || id === 14 ? 30 : 15;
  const [pass, requirement] = evaluate(id, runs);
  return (
    <>
      <header>
        <button
          className="mobile"
          aria-label="Toggle lab list"
          onClick={() => open(!drawer)}
        >
          {drawer ? <X /> : <Menu />}
        </button>
        <a href="#lab/1" className="brand">
          <svg width="31" height="32" viewBox="0 0 32 32" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <path
                key={i}
                d={"M2 " + (21 - i * 6) + "l14 -8 14 8-14 8z"}
                fill={["#4221b8", "#7744eb", "#a88aff"][i]}
                stroke="white"
                strokeWidth="1.2"
              />
            ))}
          </svg>
          Inference Lab
        </a>
        <nav>
          <a
            className={id ? "active" : ""}
            href={"#lab/" + (id || book.runs[0]?.lab || 1)}
          >
            <FlaskConical />
            Labs
          </a>
          <a className={!id ? "active" : ""} href="#notebook">
            <NotebookPen />
            Notebook
          </a>
        </nav>
        <a className="external" href={repo} target="_blank" rel="noreferrer">
          GitHub <ExternalLink size={14} />
        </a>
      </header>
      {drawer && <div className="backdrop" onClick={() => open(false)} />}
      <aside className={drawer ? "visible" : ""}>
        <div className="progress">
          <div className="row">
            <h2>
              <BookOpen />
              Curriculum
            </h2>
            <small>{done} / 14</small>
          </div>
          <div className="bar">
            <i style={{ width: (done / 14) * 100 + "%" }} />
          </div>
        </div>
        {groups.map((name, i) => (
          <div className="group" key={name}>
            <h3>{name}</h3>
            {labs
              .slice(boundaries[i] - 1, boundaries[i + 1] - 1)
              .map(([label], j) => {
                const n = boundaries[i] + j;
                return (
                  <a
                    href={"#lab/" + n}
                    onClick={() => open(false)}
                    aria-current={id === n ? "page" : undefined}
                    key={n}
                  >
                    <span>
                      {book.entries[n]?.done ? <Check size={14} /> : pad(n)}
                    </span>
                    {label}
                    {id === n && <ChevronRight size={15} />}
                  </a>
                );
              })}
          </div>
        ))}
      </aside>
      <main>
        <article key={id}>
          {volatile && (
            <div role="alert" className="note">
              Storage unavailable. Export your notebook before closing this tab.
            </div>
          )}
          {!id ? (
            <Notebook book={book} clear={() => update(empty)} />
          ) : (
            <>
              <div className="crumbs">
                <span>{group}</span>
                <ChevronRight size={15} />
                <strong>{title}</strong>
                <div className="pager">
                  {id > 1 && (
                    <a aria-label="Previous lab" href={"#lab/" + (id - 1)}>
                      <ChevronLeft />
                    </a>
                  )}
                  {id < 14 && (
                    <a aria-label="Next lab" href={"#lab/" + (id + 1)}>
                      <ChevronRight />
                    </a>
                  )}
                </div>
              </div>
              <div className="hero">
                <Wave />
                <div>
                  <div className="meta">
                    <span className="eyebrow">
                      {id === 14 ? "CAPSTONE" : "LAB " + pad(id)}
                    </span>
                    <span>
                      <Clock3 />
                      {duration} min
                    </span>
                  </div>
                  <h1>{title}</h1>
                  <p>{mission}</p>
                </div>
              </div>
              <details className="guide">
                <summary>
                  <GraduationCap />
                  Lab guide <span>Instructions & prediction</span>
                  <ChevronRight />
                </summary>
                <div className="inner">
                  <p>{task}</p>
                  <div className="note">{requirement}</div>
                  <label>
                    Your prediction
                    <textarea
                      value={entry.prediction}
                      onChange={(e) => edit({ prediction: e.target.value })}
                      placeholder="What will change, and why?"
                    />
                  </label>
                  <details>
                    <summary>
                      <Lightbulb />
                      Show hint
                    </summary>
                    <p>{hint}</p>
                  </details>
                </div>
              </details>
              {inference(id) ? (
                <Model {...props} />
              ) : id === 13 ? (
                <Server {...props} />
              ) : (
                <>
                  <Systems {...props} history={book.runs} />
                  {id === 6 && (
                    <>
                      <h2>Compare actual model files</h2>
                      <Model {...props} runs={runs.filter((r) => r.trace)} />
                    </>
                  )}
                </>
              )}
              {!!runs.length &&
                (id === 6 ? (
                  <>
                    {[
                      runs.filter((r) => r.trace),
                      runs.filter((r) => !r.trace),
                    ].map((rs, i) =>
                      rs.length ? <History key={i} runs={rs} /> : null,
                    )}
                  </>
                ) : (
                  <History runs={runs} />
                ))}
              <section className="panel inner reflection">
                <h2>
                  <NotebookPen />
                  Lab notes
                </h2>
                <label>
                  What would you recommend?
                  <textarea
                    value={entry.note}
                    onChange={(e) => edit({ note: e.target.value })}
                    placeholder="Use the results to explain your decision, a trade-off and what you would test next."
                  />
                </label>
                <small>
                  {entry.done
                    ? "Reflection complete · self-assessed"
                    : pass
                      ? "Evidence collected. Add your recommendation to complete the lab."
                      : requirement}
                </small>
                <div className="row">
                  <button
                    disabled={!entry.done && (!entry.note.trim() || !pass)}
                    onClick={() => edit({ done: !entry.done })}
                  >
                    <Check size={16} />
                    {entry.done ? "Reopen lab" : "Mark complete"}
                  </button>
                  <a
                    href={id === 14 ? "#notebook" : "#lab/" + (id + 1)}
                    className="next"
                  >
                    {id === 14 ? "Notebook" : "Next lab"}{" "}
                    <ArrowRight size={16} />
                  </a>
                </div>
              </section>
            </>
          )}
        </article>
      </main>
    </>
  );
}
const root = createRoot(document.getElementById("root")!);
get<Book>("notebook-v1")
  .then((initial) =>
    root.render(<App initial={initial ?? empty} offline={false} />),
  )
  .catch(() => root.render(<App initial={empty} offline />));
