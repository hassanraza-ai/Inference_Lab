export function defaults(id: number) {
  return {
    scenario: id === 5 ? "Five tickets" : id === 14 ? "Launch" : "Burst",
    policy: "FIFO",
    seed: 1,
    rps: 5,
    slots: 1,
    batch: "Serial",
    wait: 0,
    queue: 100,
    clients: 6,
    retry: false,
    replicas: 1,
    scale: false,
    startup: 30,
    cooldown: 60,
    fast: false,
    share: 50,
    rollback: 0,
    fault: 1,
    diagnosis: "Unsure",
    bits: 4,
    context: 4096,
    sessions: 8,
    heads: 2,
    budget: 2,
    block: 32,
    prefix: 128,
    shared: false,
    isolated: true,
    cancel: false,
    pool: 128,
    tokens: 299,
  };
}
export type Params = ReturnType<typeof defaults>;
export function memory(p: Params) {
  const weights = (494e6 * p.bits) / 8 / 2 ** 20;
  const kv = (2 * 24 * p.heads * 64 * 2 * p.context * p.sessions) / 2 ** 20;
  const total = weights + kv + 512;
  return { weights, kv, total, fits: total <= p.budget * 1024 };
}
export function blocks(p: Params): {
  used: number;
  reused: number;
  waste: number;
  released: number;
} {
  const n = p.sessions - Number(p.cancel),
    groups = p.isolated ? Math.min(n, 2) : Math.min(n, 1);
  const reused = p.shared ? Math.floor(p.prefix / p.block) * (n - groups) : 0;
  const per = Math.ceil((p.tokens + p.prefix) / p.block);
  return {
    used: n * per - reused,
    reused,
    waste: n * (per * p.block - p.tokens - p.prefix),
    released: p.cancel
      ? blocks({ ...p, cancel: false }).used - (n * per - reused)
      : 0,
  } as { used: number; reused: number; waste: number; released: number };
}
export type Job = {
  id: number;
  arrival: number;
  long: boolean;
  duration: number;
  deadline: number;
  start: number;
  end: number;
  status: string;
  version: string;
  retries: number;
  worker: number;
  left: number;
};
export function percentile(values: number[], q: number) {
  return values.length
    ? [...values].sort((a, b) => a - b)[Math.ceil(q * values.length) - 1]
    : null;
}
export const causes = ["Template mismatch", "Memory pressure", "Cold start"];
export function simulate(id: number, p: Params, profile: number[] = []) {
  let seed = p.seed;
  const rand = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296;
  const toy = p.scenario === "Five tickets",
    launch = p.scenario === "Launch",
    closed = p.scenario === "Closed clients";
  const horizon = toy ? 0 : launch ? 600000 : 60000,
    step = 50,
    incident = id === 12 || id === 14,
    release = launch ? 360000 : 30000;
  const jobs: Job[] = [],
    queue: Job[] = [],
    timeline: {
      time: number;
      queue: number;
      active: number;
      workers: number;
    }[] = [];
  const arrivals = new Map<number, Job[]>();
  function enqueue(j: Job, t: number) {
    if (!arrivals.has(t)) arrivals.set(t, []);
    arrivals.get(t)!.push(j);
  }
  function add(t: number) {
    const i = jobs.length,
      long = toy ? i === 1 : rand() < 0.2;
    const base = toy
      ? [300, 700, 100, 100, 100][i]
      : profile.length
        ? profile[Math.floor(rand() * profile.length)]
        : (long ? 1450 : 350) * (0.75 + rand() * 0.5);
    const j = {
      id: i,
      arrival: t,
      long,
      duration: Math.max(50, Math.ceil(base / step) * step),
      deadline: toy ? 500 : long ? 8000 : 2000,
      start: -1,
      end: -1,
      status: "waiting",
      version: "v1",
      retries: 0,
      worker: -1,
      left: 0,
    };
    jobs.push(j);
    enqueue(j, t);
  }
  if (toy) for (let i = 0; i < 5; i++) add(i * 100);
  else if (closed) for (let i = 0; i < p.clients; i++) add(0);
  else
    for (let t = 0, exact = 0; t < horizon;) {
      add(t);
      const spike = launch
        ? t >= 240000 && t < 360000
        : t >= 20000 && t < 40000;
      const rate = launch ? (spike ? 8 : 2) : p.rps * (spike ? 2 : 1);
      exact += 1000 / rate;
      t = step * Math.round(exact / step);
    }
  const workers = Array.from({ length: 3 }, (_, i) => ({
    active: [] as Job[],
    ready: i < p.replicas ? 0 : Infinity,
    idle: 0,
  }));
  const seats = p.batch === "Serial" ? 1 : p.slots;
  let cost = 0,
    done = 0,
    t = 0;
  function finish(j: Job, status: string) {
    j.status = status;
    j.end = t;
    done++;
    if (closed && t + step < horizon) add(t + step);
  }
  for (; t < horizon || done < jobs.length; t += step) {
    for (const w of workers) {
      for (const j of w.active) {
        j.left -= step / (1 + (w.active.length - 1) * 0.14);
        if (j.left <= 0.001)
          finish(
            j,
            j.status === "running"
              ? t - j.arrival <= j.deadline
                ? "on time"
                : "late"
              : j.status,
          );
      }
      w.active = w.active.filter((j) => j.end < 0);
    }
    for (const j of arrivals.get(t) ?? []) {
      if (queue.length >= p.queue) {
        if (p.retry && !j.retries) {
          j.retries++;
          enqueue(j, t + 200 + (j.id % 5) * step);
        } else finish(j, "rejected");
      } else queue.push(j);
    }
    if (p.scale && queue.length > seats * 2) {
      const free = workers.find((w) => w.ready === Infinity);
      if (free && !workers.some((w) => w.ready > t && isFinite(w.ready)))
        free.ready = t + p.startup * 1000;
    }
    for (const [i, w] of workers.entries()) {
      if (t < w.ready) continue;
      if (w.active.length || queue.length) w.idle = t;
      else if (p.scale && i >= p.replicas && t - w.idle >= p.cooldown * 1000) {
        w.ready = Infinity;
        continue;
      }
      if (p.batch === "Fixed" && w.active.length) continue;
      if (
        !w.active.length &&
        queue.length &&
        queue.length < seats &&
        t - queue[0].arrival < p.wait
      )
        continue;
      while (queue.length && w.active.length < seats) {
        let idx = 0;
        if (
          p.policy !== "FIFO" &&
          !(p.policy === "Aging" && t - queue[0].arrival >= 1000)
        ) {
          idx = Math.max(
            0,
            queue.findIndex((j) => !j.long),
          );
        }
        const j = queue.splice(idx, 1)[0];
        j.start = t;
        j.worker = i;
        j.left = j.duration;
        j.status = "running";
        const route = (Math.imul(j.id + 1, 2654435761) >>> 0) / 4294967296;
        if (p.fast && !j.long) {
          j.left *= 0.6;
          if (j.id % 17 === 0) j.status = "wrong label";
        }
        if (
          incident &&
          t >= release &&
          (!p.rollback || t < release + p.rollback * 1000) &&
          route < p.share / 100
        ) {
          j.version = "v2";
          if (p.fault === 1 && !j.long) j.status = "invalid schema";
          if (p.fault === 2 && j.long) j.status = "out of memory";
          if (p.fault === 3) j.left += 2500;
        }
        w.active.push(j);
      }
    }
    const allocated = workers.filter((w) => isFinite(w.ready)).length;
    if (t < horizon || done < jobs.length) cost += (allocated * step) / 60000;
    if (t % (toy ? 50 : launch ? 5000 : 500) === 0)
      timeline.push({
        time: t,
        queue: queue.length,
        active: workers.reduce((s, w) => s + w.active.length, 0),
        workers: allocated,
      });
  }
  const windowMs = Math.max(horizon, t - step);
  const completed = jobs.filter((j) => j.start >= 0),
    good = jobs.filter((j) => j.status === "on time");
  const percent = (list: Job[]) =>
    list.length
      ? (100 * list.filter((j) => j.status === "on time").length) / list.length
      : 0;
  const overall = percent(jobs),
    short = percent(jobs.filter((j) => !j.long)),
    long = percent(jobs.filter((j) => j.long));
  const p95 = percentile(
    completed.map((j) => j.end - j.arrival),
    0.95,
  );
  const versions = ["v1", "v2"].map((version) => {
    const set = completed.filter((j) => j.version === version);
    return { version, n: set.length, success: percent(set) };
  });
  const recovery = completed.filter(
    (j) => p.rollback && j.start >= release + p.rollback * 1000,
  );
  return {
    jobs,
    timeline,
    windowMs,
    cost,
    overall,
    short,
    long,
    p95,
    versions,
    recovery: percent(recovery),
    good: good.length,
    rejected: jobs.length - completed.length,
    goodput: (good.length * 1000) / windowMs,
    pass:
      overall >= 95 &&
      short >= 90 &&
      long >= 90 &&
      cost <= 24 &&
      versions[1].n > 0 &&
      percent(recovery) >= 95 &&
      p.diagnosis === causes[p.fault - 1],
  };
}
