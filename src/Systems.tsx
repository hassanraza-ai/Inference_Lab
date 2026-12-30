import { useState, useEffect, useMemo } from "react";
import {
  download,
  Panel,
  Range,
  Toggle,
  Select,
  Buttons,
  MetricsRow,
  round,
  type Props,
  type Metrics,
} from "./common";
import {
  blocks,
  defaults,
  memory,
  simulate,
  causes,
  type Params,
} from "./simulation";
import { traces } from "./Model";
export function Systems({
  id,
  runs,
  save,
  history,
}: Props & { history: Props["runs"] }) {
  const [p, set] = useState(
      () => runs.find((r) => r.params)?.params ?? defaults(id),
    ),
    [applied, apply] = useState(p);
  const [profile, setProfile] = useState(
    runs.find((r) => r.params)?.profile ?? [],
  );
  const [tick, seek] = useState(-1),
    [playing, play] = useState(false),
    [filter, setFilter] = useState("All");
  const estimate = id === 6 || id === 9,
    canary = id === 12 || id === 14,
    scaling = id === 11 || id === 14,
    launch = id === 14;
  const live = history
    .filter((r) => r.mode === "Live" && r.trace)
    .map((r) => r.trace!.total);
  const r = useMemo(
    () => simulate(id, applied, profile),
    [id, applied, profile],
  );
  const end = r.timeline.length - 1;
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => seek((t) => (t >= end ? end : t + 1)), 120);
    return () => clearInterval(timer);
  }, [playing, end]);
  useEffect(() => {
    if (tick === end) play(false);
  }, [tick, end]);
  const point = r.timeline[tick < 0 ? end : tick];
  const max = Math.max(1, ...r.timeline.map((x) => x.queue + x.active));
  const path = (active: boolean) =>
    r.timeline
      .map(
        (x, i) =>
          (i * 600) / Math.max(1, end) +
          "," +
          (116 - ((x.queue + (active ? x.active : 0)) * 110) / max),
      )
      .join(" ");
  function update(key: keyof Params, v: string | boolean | number) {
    set({ ...p, [key]: v });
  }
  const range = (
    k: keyof Params,
    label: string,
    min: number,
    max: number,
    step = 1,
  ) => (
    <Range
      label={label}
      value={+p[k]}
      min={min}
      max={max}
      step={step}
      onChange={(x) => update(k, x)}
    />
  );
  const toggle = (k: keyof Params, label: string) => (
    <Toggle label={label} value={!!p[k]} onChange={(x) => update(k, x)} />
  );
  const select = (k: keyof Params, label: string, options: string[]) => (
    <Select
      label={label}
      value={String(p[k])}
      options={options}
      onChange={(x) => update(k, x)}
    />
  );
  function stats(q: Params, s: typeof r): Metrics {
    const m = memory(q),
      b = blocks(q);
    if (id === 6)
      return {
        "Weights MiB": round(m.weights),
        "KV MiB": round(m.kv),
        "Total MiB": round(m.total),
        Budget: m.fits ? "Fits" : "Over",
      };
    if (id === 9)
      return {
        "Used blocks": b.used,
        Reused: b.reused,
        "Waste tokens": b.waste,
        Released: b.released,
      };
    return {
      "On time": s.good + "/" + s.jobs.length,
      Success: round(s.overall) + "%",
      "Goodput / s": round(s.goodput),
      "Short OK": round(s.short) + "%",
      "Long OK": round(s.long) + "%",
      Credits: round(s.cost),
    };
  }
  function reset() {
    set(defaults(id));
    apply(defaults(id));
    setProfile([]);
    seek(-1);
    play(false);
    setFilter("All");
  }
  function run() {
    const sample =
      p.scenario === "Recorded times"
        ? traces.slice(0, 8).map((t) => t.total)
        : p.scenario === "My live times"
          ? live
          : [];
    const s = simulate(id, p, sample);
    apply(p);
    setProfile(sample);
    seek(-1);
    play(false);
    setFilter("All");
    save({
      mode: estimate ? "Estimated" : "Simulated",
      name:
        id === 6
          ? p.bits + " bit · " + p.context + " ctx"
          : id === 9
            ? p.sessions + " sessions · " + p.block + " block"
            : p.scenario + " · " + p.policy + " · " + p.batch + " · #" + p.seed,
      metrics: stats(p, s),
      params: p,
      profile: sample,
      detail: launch ? (s.pass ? "Targets met" : "Review targets") : undefined,
    });
  }
  const a = applied,
    m = memory(a),
    b = blocks(a);
  const launchScore =
    25 +
    (r.overall >= 95 ? 25 : 0) +
    (r.short >= 90 && r.long >= 90 ? 20 : 0) +
    (r.cost <= 24 ? 15 : 0) +
    (r.versions[1].n && r.recovery >= 95 && a.diagnosis === causes[a.fault - 1]
      ? 15
      : 0);
  const show = r.jobs.filter(
    (j) =>
      filter === "All" ||
      (filter === "Failures" ? j.status !== "on time" : filter === j.version),
  );
  const toy = a.scenario === "Five tickets";
  return (
    <div className="grid">
      <Panel title={estimate ? "Memory settings" : "Traffic controls"}>
        <div className="inner">
          {id === 6 ? (
            <>
              {range("bits", "Weight bits", 4, 16, 4)}
              {range("context", "Tokens per sequence", 512, 32768, 512)}
              {range("heads", "KV heads", 1, 16)}
              {range("sessions", "Sequences", 1, 32)}
              {range("budget", "Device GiB", 1, 16)}
            </>
          ) : id === 9 ? (
            <>
              {range("sessions", "Sessions", 2, 32)}
              {range("tokens", "Private tokens", 1, 512)}
              {range("prefix", "Identical prefix tokens", 0, 512)}
              {range("block", "Tokens per block", 8, 128, 8)}
              {range("pool", "Available blocks", 32, 512, 16)}
              {toggle("shared", "Reuse prefix")}
              {toggle("isolated", "Separate two tenants")}
              {toggle("cancel", "Cancel last sequence")}
            </>
          ) : (
            <>
              {!launch &&
                !canary &&
                select(
                  "scenario",
                  "Workload",
                  id === 5
                    ? [
                        "Five tickets",
                        "Burst",
                        "Recorded times",
                        ...(live.length ? ["My live times"] : []),
                      ]
                    : id === 10
                      ? ["Burst", "Closed clients"]
                      : ["Burst"],
                )}
              {p.scenario !== "Five tickets" && (
                <>
                  {range("seed", "Traffic seed", 1, 20)}
                  {!launch &&
                    (p.scenario === "Closed clients"
                      ? range("clients", "Concurrent clients", 1, 30)
                      : range("rps", "Target requests / s", 1, 10))}
                  {select("batch", "Batch mode", [
                    "Serial",
                    "Fixed",
                    "Continuous",
                  ])}
                  {p.batch !== "Serial" && (
                    <>
                      {range("slots", "Batch size", 1, 8)}
                      {range("wait", "Batch wait (ms)", 0, 500, 50)}
                    </>
                  )}
                  {range("queue", "Queue capacity", 1, 200)}
                  {id === 10 &&
                    toggle("retry", "Retry once with staggered backoff")}
                </>
              )}
              {select("policy", "Scheduling", ["FIFO", "Short first", "Aging"])}
              {(scaling || canary || id === 10) && (
                <>
                  {range("replicas", "Minimum replicas", 1, 3)}
                  {scaling && (
                    <>
                      {toggle("scale", "Scale up to three replicas")}
                      {p.scale && (
                        <>
                          {!launch && range("startup", "Startup (s)", 0, 40)}
                          {range("cooldown", "Cooldown (s)", 5, 120, 5)}
                        </>
                      )}
                      {toggle("fast", "Route short jobs to faster model")}
                    </>
                  )}
                </>
              )}
              {canary && (
                <>
                  {range("fault", "Incident case", 1, 3)}
                  {range("share", "Canary share (%)", 5, 100, 5)}
                  {range(
                    "rollback",
                    "Rollback after seconds (0 = never)",
                    0,
                    launch ? 120 : 25,
                    5,
                  )}
                  {select("diagnosis", "Suspected cause", [
                    "Unsure",
                    ...causes,
                  ])}
                </>
              )}
            </>
          )}
          <Buttons
            run={run}
            reset={reset}
            label={estimate ? "Calculate" : "Run simulation"}
          />
        </div>
      </Panel>
      <Panel
        results
        title={estimate ? "Memory breakdown" : "Service performance"}
        action={
          <span className="tag">{estimate ? "Estimated" : "Simulated"}</span>
        }
      >
        <div className="inner">
          {JSON.stringify(a) !== JSON.stringify(p) && (
            <div className="note">
              Settings changed. Run again to update results.
            </div>
          )}
          <MetricsRow metrics={stats(a, r)} />
          {estimate ? (
            <>
              <b>
                {id === 6
                  ? (m.fits ? "Fits budget" : "Over budget") +
                    " · " +
                    a.budget +
                    " GiB"
                  : b.used +
                    " / " +
                    a.pool +
                    " blocks · " +
                    (b.used > a.pool ? "over capacity" : "fits")}
              </b>
              <div className="bar">
                <i
                  style={{
                    width:
                      Math.min(
                        100,
                        100 *
                          (id === 6
                            ? m.total / (1024 * a.budget)
                            : b.used / a.pool),
                      ) + "%",
                  }}
                />
              </div>
              <p>
                {id === 6
                  ? "494M parameters × bits ÷ 8, plus keys and values for 24 layers × KV heads × 64 dimensions × 2 bytes × all tokens. Total includes 512 MiB for runtime overhead. Mixed-precision files can exceed ideal weight size."
                  : "Each session rounds its prefix plus private tokens up to whole blocks. Only complete prefix blocks can be shared. The two-tenant setting uses two independent copies. Disable isolation only with a single trusted tenant."}
              </p>
              {id === 6 && (
                <small>
                  Arithmetic estimate only. The estimator is independent of the
                  live model controls below.
                </small>
              )}
            </>
          ) : (
            <>
              {id === 11 && (
                <small>
                  Cost per on-time completion:{" "}
                  {r.good
                    ? (r.cost / r.good).toFixed(4) + " credits"
                    : "undefined"}
                </small>
              )}
              <div className="row">
                <b>In flight · peak {max}</b>
                <small>{point.time / 1000} s</small>
              </div>
              <svg
                className="chart"
                viewBox="0 0 600 120"
                preserveAspectRatio="none"
                aria-label="Stacked queued and active requests over time"
              >
                {[6, 61, 116].map((y) => (
                  <path key={y} d={"M0 " + y + "h600"} stroke="#e2e0eb" />
                ))}
                {[true, false].map((active) => (
                  <polygon
                    key={String(active)}
                    points={"0,116 " + path(active) + " 600,116"}
                    fill={active ? "#c3b4ff" : "#7052df"}
                  />
                ))}
                <path
                  d={
                    "M" +
                    (tick < 0 ? 600 : (tick * 600) / Math.max(1, end)) +
                    " 0v120"
                  }
                  stroke="#252437"
                  strokeWidth={2}
                />
              </svg>
              <div className="legend">
                <span>{point.queue} queued</span>
                <span>{point.active} active</span>
                <small>{point.workers} allocated</small>
              </div>
              <div className="row">
                <button
                  onClick={() => {
                    if (tick === end || tick < 0) seek(0);
                    play(!playing);
                  }}
                >
                  {playing ? "Pause" : "Play"}
                </button>
                <input
                  aria-label="Replay time"
                  type="range"
                  min={0}
                  max={end}
                  value={tick < 0 ? end : tick}
                  onChange={(e) => {
                    play(false);
                    seek(+e.target.value);
                  }}
                />
                <button
                  onClick={() => {
                    play(false);
                    seek(tick === end ? 0 : tick + 1);
                  }}
                >
                  Step
                </button>
              </div>
              {toy && (
                <div className="note">
                  At the selected time:{" "}
                  {r.jobs
                    .filter((j) => j.start <= point.time && j.end > point.time)
                    .map((j) => String.fromCharCode(65 + j.id))
                    .join(", ") || "none"}{" "}
                  in service · waiting:{" "}
                  {r.jobs
                    .filter(
                      (j) => j.arrival <= point.time && j.start > point.time,
                    )
                    .map((j) => String.fromCharCode(65 + j.id))
                    .join(", ") || "none"}
                </div>
              )}
              <div className="note">
                {r.rejected} rejected · {r.jobs.filter((j) => j.retries).length}{" "}
                retried · {r.jobs.length - r.rejected} served ·{" "}
                {r.windowMs / 1000}s window.{" "}
                {r.jobs.length - r.rejected >= 100
                  ? "p95 completion " + r.p95 + " ms."
                  : "Too few served for p95."}
              </div>
              {canary && (
                <>
                  <b>Version health · rollout at {launch ? "360" : "30"} s</b>
                  {r.versions.map((v) => (
                    <div key={v.version}>
                      {v.version} · {v.n} served · {round(v.success)}% on time
                    </div>
                  ))}
                  <span>
                    {a.rollback
                      ? "After rollback: " +
                        round(r.recovery) +
                        "% successful (served)"
                      : "No rollback yet"}
                  </span>
                  <strong>
                    {a.diagnosis === causes[a.fault - 1]
                      ? "Cause identified"
                      : "Check the failed cohort"}
                  </strong>
                  {launch && (
                    <div className="note">
                      <b>Run score · {launchScore} / 100</b>
                      <p>
                        25 for replayable settings, 25 for overall service, 20
                        for class targets, 15 for cost and 15 for diagnosis and
                        recovery. All targets are required.
                      </p>
                      {r.pass
                        ? "Targets met on this seed. Verify on a second seed."
                        : "Check 95% overall and after rollback, 90% per class, ≤24 credits, diagnosis and rollback."}
                    </div>
                  )}
                </>
              )}
              <Select
                label="Request log · milliseconds"
                value={filter}
                options={
                  canary ? ["All", "Failures", "v1", "v2"] : ["All", "Failures"]
                }
                onChange={setFilter}
              />
              <div className="scroll">
                <table>
                  <thead>
                    <tr>
                      {["Job", "Arrival", "Wait", "Finish", "Result"].map(
                        (h) => (
                          <th key={h}>{h}</th>
                        ),
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {show.slice(0, 100).map((j) => (
                      <tr key={j.id}>
                        <td>
                          {toy ? String.fromCharCode(65 + j.id) : j.id + 1} ·{" "}
                          {j.long ? "L" : "S"} {canary ? j.version : ""}
                        </td>
                        <td>{j.arrival}</td>
                        <td>{j.start < 0 ? "—" : j.start - j.arrival}</td>
                        <td>{j.end}</td>
                        <td>{j.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <small>
                Showing {Math.min(show.length, 100)} of {show.length}. S =
                short, L = long. All jobs drain before scoring.
              </small>
              <button
                onClick={() =>
                  download(
                    "simulation.json",
                    JSON.stringify(
                      {
                        mode: "Simulated",
                        schema: 1,
                        lab: id,
                        params: a,
                        profile,
                        ...r,
                      },
                      null,
                      2,
                    ),
                  )
                }
              >
                Export all simulated requests
              </button>
              <details>
                <summary>Simulation assumptions & data</summary>
                <p>
                  50 ms steps.{" "}
                  {toy
                    ? "Five fixed jobs, 500 ms deadlines."
                    : launch
                      ? "2 requests/s, 8/s from 240–360 s."
                      : "60 s workload. Open traffic doubles from 20–40 s. Arrivals rounded to the nearest step."}{" "}
                  {!toy &&
                    "20% long in expectation. Deadlines 2 s short and 8 s long. Short service 350 ms, long 1450 ms, ±25% jitter."}
                </p>
                {!!profile.length && (
                  <p>
                    Overrides service times using {profile.length} sampled
                    end-to-end durations with replacement, rounded up to a step.
                    Same distribution for both classes. New samples are not
                    independent measurements.
                  </p>
                )}
                <p>
                  Each extra active sequence adds 14% step time. Aging promotes
                  jobs after 1 s. Cost is 1 credit per allocated minute. Scale
                  up above twice the batch size. Fast routing saves 40% work but
                  mislabels every 17th eligible ID. These are illustrative
                  assumptions.
                </p>
                <div className="scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>ms</th>
                        <th>Queued</th>
                        <th>Active</th>
                      </tr>
                    </thead>
                    <tbody>
                      {r.timeline.map((x) => (
                        <tr key={x.time}>
                          <td>{x.time}</td>
                          <td>{x.queue}</td>
                          <td>{x.active}</td>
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
    </div>
  );
}
