import { useState } from "react";
import { Panel, MetricsRow, repo, type Props } from "./common";
import sample from "./rollout.json";
export function parseReport(raw: string) {
  const d = JSON.parse(raw);
  const fail = () => {
    throw Error("Invalid report. Use the JSON from scripts/deploy.py.");
  };
  if (
    d.schema !== 1 ||
    !["llama.cpp", "vLLM"].includes(d.engine) ||
    d.stages?.length !== 3
  )
    fail();
  return {
    schema: 1,
    engine: String(d.engine),
    stages: sample.stages.map(({ name, cap }, i) => {
      const s = d.stages[i];
      if (
        s.name !== name ||
        s.cap !== cap ||
        typeof s.closed !== "boolean" ||
        !Array.isArray(s.samples) ||
        s.samples.length !== 3
      )
        fail();
      return {
        name,
        cap,
        closed: Boolean(s.closed),
        samples: s.samples.map(
          ({
            first,
            total,
            correct,
            truncated,
          }: (typeof sample.stages)[0]["samples"][0]) => {
            if (
              !Number.isSafeInteger(total) ||
              total < 0 ||
              (first !== null &&
                (!Number.isSafeInteger(first) || first < 0 || first > total)) ||
              typeof correct !== "boolean" ||
              typeof truncated !== "boolean"
            )
              fail();
            return { first, total, correct, truncated };
          },
        ) as (typeof sample.stages)[0]["samples"],
      };
    }),
  };
}
export function Server({ save }: Props) {
  const [data, set] = useState(sample),
    [error, setError] = useState("");
  const counts = data.stages.map(
    (s) => s.samples.filter((r) => r.correct).length,
  );
  const metrics = {
    Baseline: counts[0] + "/3",
    Candidate: counts[1] + "/3",
    Rollback: counts[2] + "/3",
  };
  const closed = data.stages.every((s) => s.closed);
  return (
    <div className="grid">
      <Panel title="Local deployment">
        <div className="inner">
          <p>
            Start with the recorded CPU rollout or run nine streaming requests
            on your own server. No server connection from this page is required.
          </p>
          <a
            className="primary"
            href={repo + "/blob/main/docs/DEPLOY.md"}
            target="_blank"
            rel="noreferrer"
          >
            Open deployment guide ↗
          </a>
          <label>
            Import report.json
            <input
              type="file"
              accept=".json"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                try {
                  if (file.size > 16384) throw Error("File too large");
                  set(parseReport(await file.text()));
                  setError("");
                } catch {
                  setError(
                    "Invalid report. Use the JSON from scripts/deploy.py.",
                  );
                }
              }}
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <button
            onClick={() => {
              set(sample);
              setError("");
            }}
          >
            Restore recording
          </button>
        </div>
      </Panel>
      <Panel
        title="Rollout results"
        results
        action={
          <span className="tag">
            {data === sample ? "Recorded" : "Imported"}
          </span>
        }
      >
        <div className="inner">
          <b>Exact reference matches · {data.engine}</b>
          <MetricsRow metrics={metrics} />
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Stage</th>
                  <th>Cap</th>
                  <th>First ms</th>
                  <th>Total ms</th>
                  <th>Check</th>
                </tr>
              </thead>
              <tbody>
                {data.stages.map((s) =>
                  s.samples.map((r, i) => (
                    <tr key={s.name + i}>
                      <td>{s.name}</td>
                      <td>{s.cap}</td>
                      <td>{r.first ?? "—"}</td>
                      <td>{r.total}</td>
                      <td>
                        {r.truncated
                          ? "Cut short"
                          : r.correct
                            ? "Pass"
                            : "Miss"}
                      </td>
                    </tr>
                  )),
                )}
              </tbody>
            </table>
          </div>
          <div className="note">
            {closed
              ? "All three ports confirmed closed."
              : "Check remaining processes."}{" "}
            {counts[0] === counts[2] && counts[0] > counts[1]
              ? "Rollback restored baseline accuracy."
              : "Check rollback accuracy."}
          </div>
          <button
            className="primary"
            onClick={() =>
              save({
                mode: data === sample ? "Recorded" : "Imported",
                name: data.engine + " rollout",
                metrics,
                report: data,
                detail: closed ? "Ports closed" : "Check cleanup",
              })
            }
          >
            Save rollout
          </button>
        </div>
      </Panel>
    </div>
  );
}
