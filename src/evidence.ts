import type { Run } from "./common";
import { inspect } from "./fixtures";
import { simulate, blocks, memory } from "./simulation";

export function evaluate(id: number, runs: Run[]): [boolean, string] {
  const traces = runs.flatMap((r) => (r.trace ? [r.trace] : []));
  const params = runs.flatMap((r) => (r.params ? [r.params] : []));
  const count = (values: unknown[]) => new Set(values).size;
  const distinct =
    params.length >= 2 && count(params.map((p) => JSON.stringify(p))) > 1;
  switch (id) {
    case 1: {
      const paired = runs.some(
        (a) =>
          a.trace &&
          runs.some(
            (b) =>
              b.trace &&
              b.mode === a.mode &&
              b.trace.backend === a.trace?.backend &&
              b.trace.config.cap !== a.trace.config.cap &&
              JSON.stringify({ ...a.trace.config, cap: 0 }) ===
                JSON.stringify({ ...b.trace.config, cap: 0 }),
          ),
      );
      return [
        paired,
        "Compare two output caps with the same ticket, source and sampling settings.",
      ];
    }
    case 2:
      return [
        traces.some((t) => t.input !== null && t.input + t.config.cap > 160) &&
          traces.some((t) => t.input !== null && t.input + t.config.cap <= 160),
        "Show one over-budget request and one that fits into 160 tokens.",
      ];
    case 3:
      return [
        count(traces.map((t) => t.config.temp + "," + t.config.p)) > 1,
        "Compare at least two sampling configurations. You have " +
          count(traces.map((t) => inspect(t).text)) +
          " distinct outputs.",
      ];
    case 4:
      return [
        traces.some(
          (t) =>
            t.config.strict &&
            traces.some(
              (b) => b.config.ticket === t.config.ticket && !b.config.strict,
            ),
        ),
        "Compare constrained and plain output for the same ticket. " +
          traces.filter((t) => inspect(t).correct).length +
          " of " +
          traces.length +
          " responses passed both field checks.",
      ];
    case 5:
      return [
        count(
          params
            .filter((p) => p.scenario === "Five tickets")
            .map((p) => p.policy),
        ) > 1,
        "Compare two scheduling policies on the five-ticket trace.",
      ];
    case 6:
      return [
        distinct &&
          params.some((p) => memory(p).fits) &&
          params.some((p) => !memory(p).fits),
        "Save a configuration above the memory limit and another that fits.",
      ];
    case 7:
      return [
        count(traces.map((t) => t.config.padding)) >= 2,
        "Vary the number of prior messages and inspect first text delay.",
      ];
    case 8:
      return [
        count(params.map((p) => p.batch)) > 1,
        "Compare at least two batching modes.",
      ];
    case 9:
      return [
        distinct &&
          params.some((p) => blocks(p).reused > 0) &&
          params.some((p) => !blocks(p).reused),
        "Compare sharing with no reuse. Keep tenant isolation enabled for separate customers.",
      ];
    case 10:
      return [
        count(params.map((p) => p.scenario)) > 1,
        "Compare burst arrivals with a closed client pool.",
      ];
    case 11:
      return [
        count(params.map((p) => p.scale)) > 1,
        "Compare reactive scaling with a fixed replica count.",
      ];
    case 12:
      return [
        distinct &&
          params.some((p) => {
            const r = simulate(id, p);
            return r.pass;
          }),
        "Save a baseline and restore service with the correct diagnosis. Aim for 95% overall and after rollback, 90% per class. Try continuous batching with multiple slots.",
      ];
    case 13:
      return [
        runs.length > 0,
        "Save a rollout. Recorded evidence counts for analysis only.",
      ];
    default: {
      const passed = runs.filter((r) => r.detail === "Targets met");
      const verified = passed.some((a) =>
        passed.some(
          (b) =>
            a.params?.seed !== b.params?.seed &&
            JSON.stringify({ ...a.params, seed: 0 }) ===
              JSON.stringify({ ...b.params, seed: 0 }),
        ),
      );
      return [
        verified,
        "Meet targets twice with the same policy, changing only the traffic seed.",
      ];
    }
  }
}
