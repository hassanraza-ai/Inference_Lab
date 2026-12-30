import { useState } from "react";
import {
  Download,
  Trash2,
  NotebookPen,
  ChevronRight,
  Check,
} from "lucide-react";
import { download, type Run } from "./common";
import { labs, pad } from "./labs";
export type Entry = { prediction: string; note: string; done: boolean };
export type Book = { runs: Run[]; entries: Record<number, Entry> };
export const empty: Book = { runs: [], entries: {} };
export const newEntry: Entry = { prediction: "", note: "", done: false };
const json = (value: unknown) => JSON.stringify(value, null, 2);
function differences(a: Run, b: Run) {
  const left = a.params ?? a.trace?.config,
    right = b.params ?? b.trace?.config;
  if (!left || !right) return "Review the two runs below.";
  const keys = Object.keys(left).filter(
    (k) => k !== "prompt" && Reflect.get(left, k) !== Reflect.get(right, k),
  );
  return [
    a.mode !== b.mode || a.trace?.backend !== b.trace?.backend
      ? "Different sources. Compare timings cautiously."
      : "",
    keys.length
      ? "Changed: " + keys.join(", ")
      : "Same settings. Check repeatability.",
    keys.length > 1 ? "Change one variable to isolate the cause." : "",
  ].join(" ");
}
export function History({ runs }: { runs: Run[] }) {
  const [pair, set] = useState<number[]>([]);
  const selected =
    pair.length === 2
      ? runs.filter((r) => pair.includes(r.when))
      : runs.slice(0, 2);
  const keys = [...new Set(runs.flatMap((r) => Object.keys(r.metrics)))];
  return (
    <section className="panel history">
      <div className="panelhead">
        <h2>
          <NotebookPen />
          Run history · {runs.length}
        </h2>
        <button
          className="small"
          onClick={() => download("runs.json", json(runs))}
        >
          <Download /> JSON
        </button>
      </div>
      {selected.length === 2 && (
        <div className="note">
          {differences(selected[0], selected[1])} Select two rows to pin a
          comparison.
        </div>
      )}
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>Compare</th>
              <th>Settings</th>
              {keys.map((k) => (
                <th key={k}>{k}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {runs.map((r, i) => (
              <tr
                key={r.when}
                className={
                  selected.includes(r) && selected.length > 1 ? "chosen" : ""
                }
              >
                <td>
                  <input
                    type="checkbox"
                    aria-label={"Compare run " + (runs.length - i)}
                    checked={pair.includes(r.when)}
                    onChange={() =>
                      set(
                        pair.includes(r.when)
                          ? pair.filter((v) => v !== r.when)
                          : [...pair.slice(-1), r.when],
                      )
                    }
                  />{" "}
                  #{runs.length - i}
                </td>
                <td>
                  <details>
                    <summary>
                      {r.mode} · {r.name}
                    </summary>
                    <pre>{json(r)}</pre>
                  </details>
                </td>
                {keys.map((k) => (
                  <td key={k}>{r.metrics[k] ?? "—"}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
export function Notebook({ book, clear }: { book: Book; clear: () => void }) {
  const [status, setStatus] = useState("");
  function exportBook(type: string) {
    const rows = book.runs.map((r) => [
      r.lab,
      r.when,
      r.mode,
      r.name,
      json(r.metrics).replaceAll("\n", ""),
    ]);
    const csv = [
      ["lab", "time_epoch_ms", "source", "settings", "metrics"],
      ...rows,
    ]
      .map((row) =>
        row.map((x) => '"' + String(x).replaceAll('"', '""') + '"').join(","),
      )
      .join("\n");
    const report = labs
      .map(([title], i) => {
        const e = book.entries[i + 1];
        const rs = book.runs.filter((r) => r.lab === i + 1);
        if (!rs.length && !e) return "";
        return [
          "## " + title,
          e?.prediction,
          e?.note,
          ...rs.map(
            (r) =>
              "- " +
              r.mode +
              " · " +
              r.name +
              " · " +
              Object.entries(r.metrics)
                .map(([k, v]) => k + " " + v)
                .join(", "),
          ),
        ].join("\n\n");
      })
      .join("\n\n");
    download(
      "inference-lab." + type,
      type === "csv"
        ? csv
        : type === "md"
          ? "# Inference Lab\n\n" + report
          : json({
              schema: 1,
              runtime:
                "wllama 4.1.0 · Qwen2.5-0.5B-Instruct Q4_K_M unless Q8_0 indicated",
              ...book,
            }),
    );
  }
  return (
    <>
      <div className="hero">
        <div>
          <span className="eyebrow">LOCAL WORKSPACE</span>
          <h1>Notebook</h1>
          <p>
            {book.runs.length} runs saved in this browser. Export your work
            before clearing site data.
          </p>
        </div>
      </div>
      <section className="panel inner">
        <h2>
          <Download /> Export notebook
        </h2>
        <div className="wrap">
          {["md", "json", "csv"].map((t, i) => (
            <button key={t} onClick={() => exportBook(t)}>
              {["Report · Markdown", "All data · JSON", "Metrics · CSV"][i]}
            </button>
          ))}
        </div>
        <small>
          Exports include your notes where applicable. Custom prompt text and
          private responses are excluded.
        </small>
      </section>
      {labs.map(([name], i) => {
        const runs = book.runs.filter((r) => r.lab === i + 1),
          entry = book.entries[i + 1];
        if (!entry && !runs.length) return null;
        return (
          <div key={name}>
            <h2 className="booktitle">
              <a href={"#lab/" + (i + 1)}>
                {pad(i + 1)} · {name} <ChevronRight size={15} />
              </a>
              {entry?.done && <Check />}
            </h2>
            <p>{entry?.prediction}</p>
            <p>{entry?.note}</p>
            {!!runs.length && <History runs={runs} />}
          </div>
        );
      })}
      {!book.runs.length && (
        <a className="next" href="#lab/1">
          Run your first experiment →
        </a>
      )}
      <section className="panel inner">
        <h2>Local storage</h2>
        <div className="wrap">
          <button
            onClick={async () => {
              try {
                const runtime = await import("./runtime");
                await runtime.release();
                await runtime.clearWeights();
                setStatus("Model released and cached weights cleared.");
              } catch {
                setStatus(
                  "Could not clear weights. Check browser storage permissions.",
                );
              }
            }}
          >
            Release & clear model
          </button>
          <button
            onClick={() => {
              if (
                confirm(
                  "Permanently clear all run history, progress and notes?",
                )
              )
                clear();
            }}
          >
            <Trash2 size={15} /> Clear notebook
          </button>
        </div>
        {status}
      </section>
    </>
  );
}
