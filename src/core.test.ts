import { describe, it, expect } from "vitest";
import { defaults, simulate, percentile, memory, blocks } from "./simulation";
import { inspect, presets, type Trace } from "./fixtures";
import recordings from "./recordings.json";
import { parseReport } from "./Server";
import sample from "./rollout.json";
const data = recordings as Trace[];
describe("recording provenance", () => {
  it("matches every supported preset, token cap and monotonic event time", () => {
    expect(data.map((t) => t.config)).toEqual(presets);
    for (const trace of data) {
      expect(trace.output).toBeLessThanOrEqual(trace.config.cap);
      expect(trace.input).toBeGreaterThan(0);
      const times = trace.events.map((e) => e[0]);
      expect(times).toEqual([...times].sort((a, b) => a - b));
      expect(times.at(-1)).toBeLessThanOrEqual(trace.total);
    }
  });
  it("checks syntax independently from exact values", () => {
    expect(inspect(data[0]).valid).toBe(false);
    expect(inspect(data[11])).toMatchObject({
      valid: true,
      category: false,
      reference: true,
    });
    expect(inspect(data[12]).correct).toBe(true);
    expect(data[1].finish).toBe("length");
  });
  it("does not count metadata or chunk boundaries as tokens", () => {
    expect(
      inspect({
        ...data[0],
        total: 1200,
        output: 12,
        events: [
          [40, ""],
          [320, "hello world"],
          [1100, "!"],
        ],
      }),
    ).toMatchObject({ first: 320, rate: 10 });
    expect(
      inspect({ ...data[0], total: 0, output: null, events: [] }),
    ).toMatchObject({ first: null, rate: null });
  });
});
describe("virtual service", () => {
  it("matches the hand calculation", () => {
    const a = simulate(5, defaults(5)),
      b = simulate(5, { ...defaults(5), policy: "Short first" });
    expect(a.jobs.map((j) => j.end)).toEqual([300, 1000, 1100, 1200, 1300]);
    expect(b.jobs.map((j) => j.end)).toEqual([300, 1300, 400, 500, 600]);
    expect([a.good, b.good]).toEqual([1, 4]);
  });
  it.each(["Serial", "Fixed", "Continuous"])(
    "conserves work under %s",
    (batch) => {
      for (const seed of [1, 9, 20])
        for (const scenario of ["Burst", "Closed clients"]) {
          const params = {
            ...defaults(10),
            batch,
            scenario,
            seed,
            slots: 4,
            queue: 4,
            retry: true,
          };
          const r = simulate(10, params);
          expect(
            r.jobs.every(
              (j) =>
                j.end >= j.arrival &&
                (j.status === "rejected" ||
                  (j.start >= j.arrival && j.start <= j.end)) &&
                j.retries <= 1,
            ),
          ).toBe(true);
          expect(r.timeline.every((t) => t.active <= 4 && t.queue <= 4)).toBe(
            true,
          );
          expect(r.jobs.filter((j) => j.status === "on time").length).toBe(
            r.good,
          );
        }
    },
  );
  it("holds traffic stable across policies", () => {
    const jobs = (policy: string) =>
      simulate(10, { ...defaults(10), policy }).jobs.map((j) => [
        j.arrival,
        j.long,
        j.duration,
      ]);
    expect(jobs("FIFO")).toEqual(jobs("Short first"));
  });
  it("keeps measured simulations separate and configurable", () => {
    expect(
      simulate(
        5,
        { ...defaults(5), scenario: "Recorded times" },
        [317],
      ).jobs.every((j) => j.duration === 350),
    ).toBe(true);
  });
  it("includes a failing baseline and feasible recovery across launch seeds", () => {
    expect(simulate(14, defaults(14)).pass).toBe(false);
    for (const seed of [1, 2, 11]) {
      const r = simulate(14, {
        ...defaults(14),
        seed,
        replicas: 2,
        batch: "Continuous",
        slots: 5,
        rollback: 10,
        diagnosis: "Template mismatch",
      });
      expect(r.jobs.length).toBe(1920);
      expect(r.pass).toBe(true);
    }
  });
  it("computes nearest-rank and empty percentiles", () => {
    expect(percentile([], 0.95)).toBe(null);
    expect(
      percentile(
        Array.from({ length: 100 }, (_, i) => 100 - i),
        0.95,
      ),
    ).toBe(95);
  });
});
it("shares only whole blocks per trust domain", () => {
  const p = {
    ...defaults(9),
    sessions: 4,
    block: 32,
    prefix: 65,
    tokens: 1,
    shared: true,
  };
  expect(blocks(p)).toEqual({ used: 8, waste: 120, reused: 4, released: 0 });
  expect(blocks({ ...p, cancel: true }).released).toBe(1);
  expect(blocks({ ...p, isolated: false }).used).toBe(6);
  expect(memory(defaults(6)).kv).toBe(384);
});
it("sanitizes imported server evidence and rejects malformed reports", () => {
  expect(parseReport(JSON.stringify({ ...sample, secret: "private" }))).toEqual(
    sample,
  );
  expect(() => parseReport("{}")).toThrow();
  expect(() =>
    parseReport(JSON.stringify(sample).replace('"total":605', '"total":-1')),
  ).toThrow();
});
import { evaluate } from "./evidence";
import type { Run } from "./common";
it("requires a controlled comparison, including equal source", () => {
  const run = (i: number, mode = "Recorded") =>
    ({ mode, trace: data[i] }) as Run;
  expect(evaluate(1, [run(0), run(1)])[0]).toBe(true);
  expect(evaluate(1, [run(0), run(2)])[0]).toBe(false);
  expect(evaluate(1, [run(0), run(1, "Live")])[0]).toBe(false);
});
it("requires launch targets on two different seeds of one policy", () => {
  const run = (seed: number, slots = 4) =>
    ({
      params: { ...defaults(14), seed, slots },
      detail: "Targets met",
    }) as Run;
  expect(evaluate(14, [run(1), run(1)])[0]).toBe(false);
  expect(evaluate(14, [run(1), run(2, 6)])[0]).toBe(false);
  expect(evaluate(14, [run(1), run(2)])[0]).toBe(true);
});
