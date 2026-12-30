# Inference Lab · Draft development plan

[Overview](../README.md) / [Lab catalog and worked exercises](LABS.md)

## 1. What a learner should be able to do

Given an unfamiliar model, a workload and a service target, choose a configuration, run a fair benchmark, identify the bottleneck, and defend a deployment and recovery plan with evidence. Start with text generation and carry the same support-ticket workload from one request to a busy service. This gives a beginner a path in and an experienced engineer a problem worth measuring.

| Learner | Starting point | Evidence of progress |
| --- | --- | --- |
| Developer new to inference | Guided experiment with defaults and definitions beside the controls | Explains why a fast first response and a short total response are different |
| ML or systems practitioner | Free experiment with saved baselines, parameter sweeps and raw events | Reproduces a trade-off on a held-out workload and identifies confounders |
| Engineer on call | Timed incident with incomplete information and a budget | Diagnoses overload, restores service and shows who was affected |

**Proposed first release** — A free static GitHub Pages application. No account, API key, Python setup or rented GPU for the core path. A capable device runs real model weights. Other devices can explore the same lessons with clearly marked recordings. The opening release covers one small model, four labs and one queue challenge. The rest is a roadmap.

**Scope boundaries** — Leave model training, user-submitted executable code, arbitrary model uploads, leaderboards, paid infrastructure and multi-tenant hosting out of the first release. Later add a separate, opt-in real server track for deployment practice. A browser can be the control panel even when the model runs elsewhere.

## 2. The learning experience

1. **Choose a mission.** Show a concrete failure, workload, objective and constraints. Offer a two-minute orientation to tokens, context, prefill (processing the prompt) and decode (generating the answer).
2. **Predict.** Ask which metric should change and why. Save the prediction without penalizing a wrong guess.
3. **Run a baseline.** Check compatibility before downloads. Show model source, approximate transfer and storage, expected resource requirements, privacy boundary and a cancel button. Offer a recording immediately.
4. **Change one thing.** Pin the workload, highlight differences between A and B, and make invalid comparisons visible. Advanced mode exposes sweeps with an explicit run count and stop rule.
5. **Inspect.** Synchronize output, event timeline, quality checks and metrics. Select a slow request to see its prompt size, start delay, generation interval, finish reason and place in the queue where known.
6. **Explain and transfer.** Ask for a decision, evidence, a drawback and a condition that would reverse the decision. Reveal hints progressively. Test the decision on unseen examples, then export a report or retry from the baseline.

### Screen structure

- **Lab map** — prerequisites, approximate effort, device needs, saved progress and a challenge placement option.
- **Workbench** — mission and controls alongside streamed output, with a timeline and comparison drawer below. Keep Run, Stop, Reset and the execution mode visible. Stack panels on small screens.
- **Traffic console** — arrival chart, queue, active requests, rejected work, per-class latency and service target. Step, pause and replay a seeded scenario.
- **Notebook** — saved run pairs, raw events, prediction, conclusion, unresolved questions and export. Save locally by default. No public prompt links.

Use plain-language definitions on first encounter, keyboard-accessible controls, a table equivalent for every chart, reduced motion and throttled screen-reader updates. Make status distinguishable without color. A learner can finish a recording-based lesson without downloading a model. Live execution earns separate evidence.

## 3. What runs where

| Mode displayed on every chart and export | Source | Honest boundary |
| --- | --- | --- |
| Live · this device | A real quantized model in a Web Worker using WebGPU | Measures the browser and device together. Cannot establish server capacity |
| Recorded | Versioned event traces from documented real runs on synthetic prompts | Can inspect or replay existing variants only. Playback speed never changes recorded metrics |
| Simulated | A deterministic event engine with visible assumptions and seed | Can explore counterfactual demand and policy. Output remains simulated even with measured service times |
| Estimated | A formula with visible inputs, units and omissions | Useful for planning memory or cost. Never presented as actual allocation or billing |
| Live · server, later | A controlled learner-owned or isolated endpoint with a verified runtime | Report only exposed metrics. Distinguish client timing, network and server timestamps |

### First real model experiment

Start with [Qwen2.5-0.5B-Instruct](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct) and the WebLLM artifact `Qwen2.5-0.5B-Instruct-q4f16_1-MLC`. Test the q4f32 variant on devices lacking half-precision support. Both are listed in the [WebLLM model registry](https://github.com/mlc-ai/web-llm/blob/1cb0d599d09b13b9af53cb2c5b30b26f83405773/src/config.ts). These are candidates. Verify download size, actual device fit, quality on short tasks and effective context before choosing a default. Do not infer download size from a memory estimate or assume the upstream context limit applies to the compiled artifact.

Use [WebLLM streaming](https://webllm.mlc.ai/docs/user/basic_usage.html) and its [worker interface](https://github.com/mlc-ai/web-llm#use-web-worker). Pin compatible package, compiled library, tokenizer, chat template and weight revisions together. Check model and artifact licenses, notices, distribution terms, fetch permissions and integrity before release. Host the interface and small fixtures on Pages, fetch approved weights separately on demand given [Pages size and bandwidth limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits). Never silently switch to a paid API.

Spike acceptance requires actual generation, repeated warm runs, token accounting, interruption, restart and a clean failure path. If the model fails the task consistently, simplify the workload or test a larger optional model before publishing a graded exercise. If the runtime lacks an observable, mark it unavailable or change the exercise.

## 4. Implementation design

**Suggested stack** — TypeScript, Vite and React for the static interface, standard Web Workers for inference and simulation, IndexedDB for progress and run records, accessible SVG charts with matching tables, Vitest for deterministic tests and Playwright for browser flows. Deploy a production build under `/Inference_Lab/` with hash routes so refreshed lesson links work on Pages. Verify worker and asset paths under that prefix. Choose a separate host later if a backend or special response headers become necessary.

| Module | Owns | Key rule |
| --- | --- | --- |
| Lab definitions | Versioned lessons, allowed controls, fixture IDs, prerequisite skills, hints, evaluators | Validate schema and references during build. Lesson content cannot run arbitrary code |
| Model catalog | Approved artifacts, licenses, capability requirements, download manifest | Check device adapter, features, storage and model availability. Allow only explicit download actions |
| Runtime adapters | Prepare, generate, stream, cancel, unload, report capabilities | One live job at a time initially. Terminate and recreate the worker if cancellation stalls |
| Experiment runner | Baselines, repeats, randomization, timeouts, run IDs and event collection | Reject stale worker events after reset. Preserve failures and partial results |
| Metric and evaluation library | Pure calculations, quality validators, confidence warnings | Use the same functions for charts, grading, replay and export |
| Scenario engine | Virtual clock, arrivals, queues, service profiles, policies, faults | Seeded and independent from page rendering speed. Keep simulated and observed events distinct |
| Local notebook | Versioned records, migration, redaction, deletion and JSON/CSV export | Store configuration and metrics by default. Prompt/output persistence requires opt-in for custom text |

**Run record** — Include schema and lab version, mode, run and comparison IDs, model and runtime revisions, effective settings, workload version, seed if supported, cache state, coarse device class, warm-up status, relative event timestamps, input/output token counts and their source, finish reason, checks, error category and evaluator version. A derived simulation links to its source run IDs and stores assumptions. Use one monotonic clock per timing series. Never subtract timestamps from unrelated clocks.

**Recovery** — Track idle, preparing, ready, running, stopping, completed, cancelled and failed states. Handle unsupported WebGPU, insufficient storage, interrupted downloads, GPU loss, context overflow, quota eviction, offline startup and hidden tabs. Show actionable recovery such as shorten context, retry a failed download, release the model or open a recording. Keep notes available even if weights disappear. Provide separate controls to clear weights and learning history.

## 5. Measurement contract

| Question | Definition | Pitfall to teach |
| --- | --- | --- |
| How long before the model is usable? | Report artifact transfer, initialization and warm-up separately when observable. Label combined preparation otherwise | An empty artifact cache, a new engine and a fresh conversation are different states |
| When does the user see text? | First non-empty content receipt minus submit for client-visible start delay. Measure first render separately if available | Metadata and empty chunks are not tokens. Only label true time to first token (TTFT) when token events exist |
| When does the request finish? | Terminal event minus submit. Also record last content and finish reason | A low output cap can look fast by truncating the answer |
| How fast is generation? | With exact token times and N > 1, (N − 1) / (last token time − first token time) in seconds | Stream chunks may group tokens. Without token events report total output tokens / end-to-end seconds as effective rate, with its own label |
| How much traffic is useful? | Count correct, successful, on-time requests per second over a declared window (goodput). Also show offered, admitted, completed, failed, rejected and unfinished counts | Dropping slow users can improve latency for survivors. Track success against **all offered** requests |
| Did quality hold? | Check schema, allowed labels, required facts and task correctness separately. Use blinded human review for open-ended quality | Valid JSON can contain the wrong answer |
| What did it cost? | Declared compute rate × allocated time, or separate input and output token tariffs. Divide by useful completions when nonzero | Include idle capacity and failed work. Local runs have no measured cloud bill |

Start with paired experiments, identical fixtures and interleaved A/B order. Separate warm-up, repeat runs and flag background tabs or runtime changes. Show raw observations and median for small samples. For the traffic track, publish window, sample count and nearest-rank p95 with at least 100 completed observations as a teaching guardrail, not a guarantee of precision. Report timeouts and cuts separately. Only use server-reported queue, prefill, decode or cache metrics when actually available. Show uncertain outcomes as inconclusive.

## 6. From browser experiments to deployment

1. **Calibrate a virtual service.** Sample service times by prompt and output length from saved local runs or shipped traces. Start with one first-in-first-out worker. Replay constant, bursty and mixed demand. Compare bounded queues, deadlines and fair scheduling using the same arrivals. State when a workload is outside calibration.
2. **Model serving behavior.** Add request-level batching, then token-step continuous scheduling, cache block allocation, prefix reuse, cancellations and scaling delays. Fit speed curves to measured batch shapes where possible. Label illustrative assumptions explicitly. Do not extrapolate linear GPU speedup from single-request runs.
3. **Run an actual service.** Supply a versioned, resource-bounded local or learner-controlled [vLLM server](https://docs.vllm.ai/en/stable/serving/online_serving/) exercise. Launch, check readiness, stream a test request, use a bounded [serving benchmark](https://docs.vllm.ai/en/stable/cli/bench/serve/), inspect metrics, roll back and tear down. First support importing sanitized benchmark reports into the browser. This works without giving a public page access to a private service.
4. **Optional managed sandbox.** Only after demand and budget are known, consider short-lived isolated deployments behind an authenticated gateway with server-side credentials, allowed targets, quotas, maximum concurrency, request deadlines, spend limits and automatic cleanup. Never ship secrets in the static bundle. Only generate traffic against authorized lab instances.

## 7. Milestones and release gates

Estimates are planning ranges for one experienced developer, assuming access to test hardware. Re-estimate after the first spike. No hosted compute budget is assumed.

| Stage | Effort | Deliverable and exit test |
| --- | --- | --- |
| 0 · Feasibility | 2–4 days | On two device classes test a cold download, cached restart, streamed answer, stop and recovery. Document missing observables. On an unsupported device reach a real recorded lesson |
| 1 · One complete lesson | 1–2 weeks | From a fresh Pages link complete Lab 01, inspect evidence, refresh and recover the notebook, export and reproduce a comparison |
| 2 · Core experiments | 1–2 weeks | Labs 02–04 run on a shared engine. Publish versioned synthetic fixtures, recorded alternatives and checked metric examples |
| 3 · Demand challenge | 1–2 weeks | Lab 05 replays a measured profile, passes queue invariants and grades a new traffic seed. Pilot with learners before expanding |
| 4 · Serving and incidents | 3–5 weeks | Labs 06–12 add policy, quality, capacity and failure scenarios. Validate each simplification against a documented trace or explicit reference calculation |
| 5 · Real deployment | Separate estimate | Lab 13 and capstone verified on an owned server. Confirm teardown, cost controls and reproducible benchmark import before considering hosted access |

**Public MVP = stages 0–3.** If time is constrained, keep the complete first experiment and the demand challenge. Defer extra models, dashboards and account features.

### Verification before release

- Unit-test timing boundaries, zero/one-token responses, grouped chunks, unknown counts, invalid JSON, percentiles, zero useful completions and cancelled jobs. Use hand-calculated event fixtures.
- Property-test queue conservation, nonnegative waits, concurrency limits, deterministic replay and starvation cases. Keep the same traffic when comparing policies.
- Run browser tests with deterministic recorded events on every change. Manually verify real WebGPU generation on integrated and discrete GPU devices for each runtime update. Check a no-WebGPU browser, small viewport, throttled network, storage denial and stale cache.
- Validate keyboard-only completion, accessible chart tables, contrast and understandable error messages. Render model output as untrusted text. Test that local prompts stay on device, exports omit custom text by default and no telemetry is enabled by default.
- Build and smoke-test the Pages subpath in CI. Version app, model manifest and lesson fixtures together. Keep the previous build available for rollback. Do not invalidate saved work silently.
- Pilot with five learners. Proposed gate: four can complete the first comparison unaided and explain the difference between start delay and completion time on a new case. All five should identify which numbers were simulated. Record where learners stall and revise before adding more labs.

## 8. Decisions to revisit after the pilot

- Which devices should count as supported for live inference? Use measured download, time-to-ready, failure and memory results to publish a compatibility matrix.
- Is the next priority deeper GPU optimization or operating a busy endpoint? Use the mistakes in learner reports to choose.
- Is a hosted GPU worth funding? Keep the core free and use learner-owned infrastructure until there is a concrete access gap and spending limit.

**First implementation ticket** — Build a disposable one-page feasibility probe for the selected artifact. Collect a small, shareable trace with synthetic text, report what timing and token data actually exist, and demonstrate cancel/reload and a no-GPU path. Use those results to finalize Lab 01 before building shared UI.
