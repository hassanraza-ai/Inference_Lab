import { useState, useRef, useEffect } from "react";
import {
  Cpu,
  Disc,
  Radio,
  ChevronDown,
  CircleCheck,
  CircleAlert,
} from "lucide-react";
import {
  Panel,
  Range,
  Toggle,
  Select,
  Buttons,
  Copy,
  MetricsRow,
  round,
  type Props,
} from "./common";
import { settings, tickets, inspect, type Trace } from "./fixtures";
import { artifacts, type Precision } from "./catalog";
import data from "./recordings.json";
import q8 from "./q8.json";
export const traces = [...data, ...q8] as Trace[];
const labels = ["Billing", "Delivery", "Access", "Transfer", "Spanish"];
const name = (t: Trace) => {
  const c = t.config;
  return [
    t.backend.includes("Q8_0") ? "Q8" : "Q4",
    c.writing ? "Reply" : labels[c.ticket],
    c.cap + " tokens",
    c.padding ? c.padding + " repeats" : "",
    c.strict ? "JSON mode" : "",
    c.temp ? "T " + c.temp + " · p " + c.p : "Greedy",
    c.seed !== 42 ? "#" + c.seed : "",
  ]
    .filter(Boolean)
    .join(" · ");
};
const time = (ms: number | null) =>
  ms === null ? "—" : (ms / 1000).toFixed(2) + " s";
function metrics(t: Trace) {
  const v = inspect(t);
  return {
    "First text": time(v.first),
    "Total time": time(t.total),
    "Output tokens": t.output ?? "—",
    "Effective tok/s": v.rate === null ? "—" : round(v.rate),
    "Input tokens": t.input ?? "—",
    Result: t.config.writing
      ? "Review"
      : v.correct
        ? "Correct"
        : v.valid
          ? "Wrong fields"
          : "Invalid JSON",
  };
}
function Results({
  trace,
  text,
  status,
  mode,
  id,
}: {
  trace: Trace;
  text: string | null;
  status: string;
  mode: string;
  id: number;
}) {
  const v = inspect(trace),
    t = trace,
    c = t.config,
    partial = text !== null;
  const checks: [string, boolean][] = [
    [v.valid ? "Valid JSON" : "Invalid JSON", v.valid],
    ...(v.valid
      ? ([
          [v.category ? "Category correct" : "Wrong category", v.category],
          [v.reference ? "Reference correct" : "Wrong reference", v.reference],
        ] as [string, boolean][])
      : []),
  ];
  const first = v.first ?? 0;
  return (
    <Panel
      title="Run results"
      results
      action={
        <span className="tag">
          <i />
          {partial ? "Running" : mode}
        </span>
      }
    >
      <div className="inner results">
        <MetricsRow
          metrics={
            partial
              ? { "First text": "…", "Total time": "…", "Output tokens": "…" }
              : Object.fromEntries(Object.entries(metrics(t)).slice(0, 3))
          }
        />
        <div>
          <div className="row">
            <b>Response timeline</b>
            <small>{partial ? "" : time(t.total)}</small>
          </div>
          <div
            className={"timeline " + (partial ? "pulse" : "")}
            role="img"
            aria-label={
              "First content at " + time(v.first) + ", total " + time(t.total)
            }
          >
            {!partial && (
              <>
                <div
                  style={{ width: (first / Math.max(t.total, 1)) * 100 + "%" }}
                />
                {t.events.map(([ms], i) => (
                  <i
                    key={i}
                    style={{ left: (ms / Math.max(t.total, 1)) * 100 + "%" }}
                  />
                ))}
              </>
            )}
          </div>
          <div className="legend">
            <span>Waiting for text</span>
            <span>Generating</span>
          </div>
        </div>
        <div>
          <div className="row">
            <b>Model output</b>
            <Copy text={text ?? v.text} />
          </div>
          <pre>
            {text ?? v.text}
            {partial && <span className="cursor">▍</span>}
          </pre>
        </div>
        {status && (
          <div role="status" className="note">
            {status}
          </div>
        )}
        {!partial && (
          <>
            {!c.writing && (
              <div className="checks">
                {checks.map(([title, ok]) => (
                  <span className={ok ? "ok" : "warn"} key={title}>
                    {ok ? <CircleCheck /> : <CircleAlert />}
                    {title}
                  </span>
                ))}
              </div>
            )}
            {id === 2 && (
              <div className="note">
                Input + reserved output ={" "}
                {t.input === null
                  ? "unknown"
                  : t.input +
                    c.cap +
                    " / 160 tokens · " +
                    (t.input + c.cap <= 160 ? "fits" : "over budget")}
              </div>
            )}
            {!c.writing && v.valid && (!v.category || !v.reference) && (
              <small>
                Expected {tickets[c.ticket][1]} and {tickets[c.ticket][2]}.
                Values are case-sensitive.
              </small>
            )}
            {!c.writing && !v.valid && (
              <small>
                Field checks skipped. The response must parse without Markdown
                or extra text.
              </small>
            )}
            <details>
              <summary>
                Trace details · {t.finish} · {t.backend}
              </summary>
              <p>
                {name(t)} · {t.input ?? "?"} input tokens ·{" "}
                {metrics(t)["Effective tok/s"]} effective tok/s including wait ·{" "}
                {t.cache ?? "unknown"} cached tokens
                {t.hidden ? " · tab hidden during run" : ""}
              </p>
              <p>
                First text measures the first non-empty chunk. A chunk can
                contain multiple tokens. Times use the original request clock.
              </p>
              <pre>{c.prompt}</pre>
              <div className="scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Elapsed (ms)</th>
                      <th>Content chunk</th>
                    </tr>
                  </thead>
                  <tbody>
                    {t.events.map(([ms, s], i) => (
                      <tr key={i}>
                        <td>{ms}</td>
                        <td>
                          <code>{JSON.stringify(s)}</code>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </>
        )}
      </div>
    </Panel>
  );
}
export function Model({ id, runs, save }: Props) {
  const last = runs.find((r) => r.trace);
  const [precision, setPrecision] = useState<Precision>(
    last?.trace?.backend.includes("Q8_0") ? "Q8_0" : "Q4_K_M",
  );
  const recordingIds: Record<number, number[]> = {
    1: [0, 1, 2, 3, 4, 5, 6, 7],
    2: [0, 9, 10, 8, 7],
    3: [0, ...traces.map((_, i) => i).slice(15, 27)],
    6: [0, 27],
    4: [0, 11, 3, 12, 4, 13, 7, 14, 8],
    7: [0, 9, 10],
  };
  const choices = recordingIds[id].map((i) => traces[i]).filter(Boolean);
  const [live, setLive] = useState(runs.find((r) => r.trace)?.mode === "Live"),
    [index, setIndex] = useState(
      Math.max(
        0,
        choices.findIndex((t) => last?.trace && name(t) === name(last.trace)),
      ),
    ),
    [gpu, setGpu] = useState(!!last?.trace?.backend.includes("WebGPU")),
    [file, setFile] = useState<File>(),
    [repeat, setRepeat] = useState(false);
  const [cfg, setCfg] = useState(last?.trace?.config ?? settings()),
    [custom, setCustom] = useState("");
  const [result, setResult] = useState(runs.find((r) => r.trace)),
    [text, setText] = useState<string | null>(null),
    [status, setStatus] = useState("");
  const current = useRef<AbortController | null>(null);
  useEffect(() => () => current.current?.abort(), []);
  const selected = choices[index],
    busy = text !== null;
  const config = live ? cfg : selected.config;
  function change(patch: Partial<typeof cfg>) {
    const c = { ...cfg, ...patch };
    setCfg(
      settings(
        c.ticket,
        c.cap,
        c.temp,
        c.p,
        c.strict,
        c.padding,
        c.seed,
        c.writing,
      ),
    );
  }
  function reset() {
    setIndex(0);
    setCfg(settings());
    setCustom("");
    setStatus("");
    setRepeat(false);
    setGpu(false);
    setPrecision("Q4_K_M");
    setFile(undefined);
    setResult(undefined);
  }
  async function run() {
    const ctl = new AbortController();
    current.current = ctl;
    const signal = ctl.signal;
    setText("");
    setStatus("");
    let preparation = "";
    try {
      const runtime = live ? await import("./runtime") : null;
      if (runtime) {
        const start = performance.now();
        const source = await runtime.prepare(
          gpu,
          signal,
          setStatus,
          file,
          precision,
        );
        setFile(undefined);
        preparation =
          source + " · preparation " + time(performance.now() - start);
      }
      for (let i = 0; i < (repeat && live ? 3 : 1); i++) {
        let t = selected;
        if (runtime) {
          setStatus(
            preparation +
              " · generating" +
              (repeat ? " " + (i + 1) + "/3" : ""),
          );
          setText("");
          const c = { ...cfg, seed: cfg.seed + i };
          if (custom.trim()) {
            c.prompt = custom;
            c.writing = true;
            c.strict = false;
          }
          t = await runtime.generate(c, signal, setText);
        } else {
          let str = "",
            last = 0;
          for (const [ms, s] of t.events) {
            await new Promise((r) =>
              setTimeout(r, (ms - last) * Math.min(0.25, 3500 / t.total)),
            );
            signal.throwIfAborted();
            last = ms;
            str += s;
            setText(str);
          }
        }
        signal.throwIfAborted();
        const local = live && !!custom.trim();
        const record = {
          mode: live ? "Live" : "Recorded",
          name: local ? "Private prompt" : name(t),
          metrics: metrics(t),
          detail: preparation,
          trace: local ? undefined : t,
        };
        setResult({
          ...record,
          trace: t,
          lab: id,
          when: Date.now(),
          prediction: "",
        });
        save(record);
      }
      setStatus(preparation);
    } catch (e) {
      setStatus(
        signal.aborted
          ? "Stopped. Incomplete runs are excluded from comparisons."
          : String(e) + " Try CPU, a local file, or Recorded mode.",
      );
    } finally {
      setText(null);
      current.current = null;
    }
  }
  return (
    <div className="grid">
      <Panel
        title="Experiment"
        action={
          <div className="segment">
            {["Recorded", "Live"].map((x, i) => (
              <button
                key={x}
                disabled={busy}
                aria-pressed={live === !!i}
                onClick={() => {
                  if (live !== !!i) {
                    reset();
                    setLive(!!i);
                  }
                }}
              >
                {i ? <Radio /> : <Disc />}
                {x}
              </button>
            ))}
          </div>
        }
      >
        <fieldset className="inner" disabled={busy}>
          <div>
            <b>Model</b>
            <div className="model">
              <Cpu /> Qwen2.5-0.5B-Instruct{" "}
              <code>
                {live
                  ? precision
                  : selected.backend.includes("Q8_0")
                    ? "Q8_0"
                    : "Q4_K_M"}
              </code>
            </div>
          </div>
          {live ? (
            <>
              <div className="note">
                Runs on this device. First run downloads{" "}
                <a
                  href="https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF"
                  target="_blank"
                  rel="noreferrer"
                >
                  {Math.round(artifacts[precision].size / 1e6)} MB of weights
                </a>{" "}
                and caches them if possible. Allow ~2 GB free memory. Prompts
                stay local.
              </div>
              <Select
                label="Weight precision"
                value={precision}
                options={Object.keys(artifacts)}
                onChange={(v) => {
                  setPrecision(v as Precision);
                  setFile(undefined);
                }}
              />
              <Select
                label="Backend"
                value={gpu ? "WebGPU" : "CPU · WebAssembly"}
                options={["CPU · WebAssembly", "WebGPU"]}
                onChange={(s) => setGpu(s === "WebGPU")}
              />
              <Select
                label="Ticket"
                value={labels[cfg.ticket]}
                options={labels}
                onChange={(s) => change({ ticket: labels.indexOf(s) })}
              />
              <Range
                label="Max output tokens"
                min={4}
                max={128}
                step={4}
                value={cfg.cap}
                onChange={(cap) => change({ cap })}
              />
              <Range
                label="Temperature"
                min={0}
                max={1.5}
                step={0.1}
                value={cfg.temp}
                onChange={(temp) => change({ temp })}
              />
              <Range
                label="Top-p"
                min={0.1}
                max={1}
                step={0.1}
                value={cfg.p}
                onChange={(p) => change({ p })}
              />
              <Range
                label="Prior messages"
                min={0}
                max={60}
                value={cfg.padding}
                onChange={(padding) => change({ padding })}
              />
              <Toggle
                label="Write a reply"
                value={cfg.writing}
                onChange={(writing) => change({ writing, strict: false })}
              />
              {!cfg.writing && (
                <Toggle
                  label="Constrain to JSON"
                  value={cfg.strict}
                  onChange={(strict) => change({ strict })}
                />
              )}
              <Toggle
                label="Repeat 3 times · seeds 42–44"
                value={repeat}
                onChange={setRepeat}
              />
              <details>
                <summary>Custom prompt or local weights</summary>
                <textarea
                  maxLength={500}
                  placeholder="Optional private prompt. Replaces ticket and disables JSON checks. Only metrics are saved."
                  value={custom}
                  onChange={(e) => setCustom(e.target.value)}
                />
                <label>
                  Optional {precision} GGUF file
                  <input
                    key={precision}
                    type="file"
                    accept=".gguf"
                    onChange={(e) => setFile(e.target.files?.[0])}
                  />
                </label>
                <a href={artifacts[precision].url}>
                  Download verified model file
                </a>
              </details>
            </>
          ) : id === 1 ? (
            <>
              <Select
                label="Support ticket"
                options={labels.slice(0, 4)}
                value={labels[config.ticket]}
                onChange={(s) =>
                  setIndex(
                    choices.findIndex(
                      (t) =>
                        t.config.ticket === labels.indexOf(s) &&
                        t.config.cap === config.cap,
                    ),
                  )
                }
              />
              <div>
                <b>Max output tokens</b>
                <div className="caps">
                  {[8, 64].map((cap) => (
                    <button
                      key={cap}
                      aria-pressed={config.cap === cap}
                      onClick={() =>
                        setIndex(
                          choices.findIndex(
                            (t) =>
                              t.config.ticket === config.ticket &&
                              t.config.cap === cap,
                          ),
                        )
                      }
                    >
                      {cap} tokens
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <Select
              label="Recorded configuration"
              value={name(selected)}
              options={choices.map(name)}
              onChange={(s) =>
                setIndex(choices.findIndex((t) => name(t) === s))
              }
            />
          )}
          {id === 6 && (
            <div className="note">
              Q4_K_M is 491 MB. Q8_0 is 676 MB. Keep the prompt fixed. Single
              runs cannot establish which is faster.
            </div>
          )}
          <div>
            <b>Prompt</b>
            <div className="prompt">
              {live && custom.trim() ? custom : config.prompt}
            </div>
          </div>
        </fieldset>
        <div className="foot">
          {!live &&
            JSON.stringify(config) !==
              JSON.stringify(result?.trace?.config ?? traces[0].config) && (
              <small>Settings changed. Replay to update results.</small>
            )}
          <Buttons
            run={run}
            reset={reset}
            label={live ? "Run on device" : "Replay run"}
            stop={busy ? () => current.current?.abort() : undefined}
          />
          {!live && <small>Real CPU recording · accelerated playback</small>}
        </div>
      </Panel>
      {result?.trace || !live || busy ? (
        <Results
          trace={result?.trace ?? traces[0]}
          mode={result?.mode ?? "Baseline · recorded"}
          text={text}
          status={status}
          id={id}
        />
      ) : (
        <Panel title="Run results" results>
          <div className="inner">
            <Cpu size={36} />
            <p role="status">
              {status ||
                "Choose settings, then run on device. Model preparation is timed separately from generation."}
            </p>
          </div>
        </Panel>
      )}
    </div>
  );
}
