# Practical labs · Draft curriculum

[Development plan](PLAN.md) / [Overview](../README.md)

Follow one fictional support service from a laptop experiment to a production incident. The assistant routes tickets, extracts a reference number and sometimes drafts longer replies. Synthetic data keeps expected answers inspectable and safe to share. A learner may use different personal examples in free practice.

## Learning path

Labs 01–05 form the first release. Complete 01 before 02–04, then use 02 and 04 for 05. The remaining tracks can follow in parallel once the learner understands timing and correctness. A live exercise can have an equivalent recorded walkthrough, with separate completion labels.

| Lab and mode | Experiment | Practical pass condition |
| --- | --- | --- |
| 01 · First response · live device | Load a model, stream an answer, stop it, restart, then change only the output limit | Distinguish preparation, first content and completion. Catch incomplete answers and explain whether the change helped |
| 02 · Token budgets · live device | Compare short, long and multilingual prompts. Use the model tokenizer, count template overhead and reserve output space | Fit a request inside the effective context window without removing a required fact. Show actual token counts or explicitly labeled estimates |
| 03 · Decoding · live device | Compare greedy and sampled generation. Sweep temperature and top-p separately on a routing task and a writing task | Measure label consistency and answer diversity across repeats. Choose different settings where justified and distinguish consistency from accuracy |
| 04 · Quality under constraints · live device | Evaluate routing accuracy, reference extraction and JSON validity with a fixed prompt, then change one instruction or use constrained decoding if available | Find a valid but incorrect answer, report truncation separately and test the change on unexposed tickets |
| 05 · The lunch rush · simulation from measured runs | Replay a burst through a single worker. Compare arrival rate, waiting time, service time, deadlines and queue limits | Reconcile every arrival, explain why fast model output may coexist with long waits and identify the cost of rejection |
| 06 · Model fit · live device + estimates | Compare weight precision on the same checkpoint where artifacts permit. Vary context independently. Estimate weight and key/value (KV) cache footprint | Predict whether a workload fits, test safely and explain the gap between theoretical size, transferred bytes and runtime memory |
| 07 · Profiling · live device + server traces | Hold output length roughly constant while varying input, then reverse. Compare isolated requests with repeated prefixes | Separate observed start delay from instrumented prefill. Explain whether prefix reuse, short answers or a smaller model addresses the evidence |
| 08 · Batching · simulation + server trace | Compare individual, fixed-batch and continuous serving on mixed lengths. Sweep batch wait and token budget | Plot useful throughput against tail latency and locate the first configuration that violates the target. Show where long jobs block short ones |
| 09 · Cache pressure · simulation | Allocate KV blocks to growing sequences, cancel a long job and vary shared prefixes, block size and eviction | Account for live, shared, wasted and released blocks. Explain a stall and prevent reuse across isolation boundaries |
| 10 · Demand control · simulation | Compare open-loop arrivals with fixed client concurrency. Add bounded queues, admission limits, per-tenant fairness, deadlines and retry backoff | Expose overload hidden by self-throttling clients. Improve on-time work without starving long requests or hiding dropped traffic |
| 11 · Capacity and cost · simulation + estimates | Tune replicas, scale-up delay, cooldown and routing between small and large models under a burst and idle period | Choose the least costly tested policy that meets quality and latency goals. Include idle time and failed requests |
| 12 · On-call incident · simulated rollout | Canary a new version. Diagnose a tokenizer mismatch, memory failure, cold replica or retry storm from logs and metrics | Identify the failing cohort, apply a reversible mitigation, verify recovery and write a short incident review |
| 13 · Deploy and verify · live server | Launch a pinned server, check health and readiness, send a known prompt, benchmark within limits, compare a candidate, roll back and stop resources | Import the report, show the version serving traffic before and after rollback and verify cleanup. Recorded track awards analysis credit only |

## Worked lesson 01 · Will shorter answers fix a slow start?

**Mission** — Users dislike waiting for the first word. A teammate wants to lower the output limit. Decide whether the evidence supports the change. Allow 10–15 minutes after model preparation.

**Fixture** — Give the model the same instruction and ticket on both runs.

> Route the ticket to billing, access or delivery. Return only a JSON object with keys category and reference. Copy the reference exactly.
>
> I was charged twice for order AB-1842. Can you check?

Expected fields are `category = billing` and `reference = AB-1842`. Match fields after parsing. Ignore key order and whitespace. Include a second example about a missing parcel and a third about a locked account. Use a separate unseen ticket for transfer.

1. Predict which of start delay, completion time and correctness will change. Inspect the download notice and choose live or recorded.
2. Prepare the model and warm it up once outside the comparison. Use fresh conversations, the same model, template and greedy settings. Record any cache reuse that cannot be disabled.
3. Try output caps of 64 and 8 new tokens. Run each of the three tickets once at both limits, alternating which version goes first. Count actual generated tokens where available. A cap is an upper bound.
4. Compare paired start and total times, finish reason, valid JSON and correct fields. Expand one timeline and inspect the raw stream. If both versions fail, inspect the instruction and try a documented new baseline.
5. Decide whether to ship the lower cap. If start delay looks unchanged, propose a next test, such as trimming irrelevant prompt text while preserving the ticket. If results are noisy, collect more pairs. Never force the expected direction.
6. Apply the recommendation to an unseen ticket. Save the prediction, table and a two-sentence explanation. A successful answer may reject both settings.

**Metric test fixture, invented for arithmetic only** — Submit at 0 ms, receive metadata at 40 ms, first text at 320 ms, last text at 1,100 ms and completion at 1,200 ms. Usage reports 12 output tokens. The client saw a 320 ms start delay and 1.2 s completion time, or 10 output tokens/s end to end. The trace cannot establish individual token intervals or pure GPU time.

**Hints** — First reveal the difference between a start marker and a finish marker. Then reveal the finish reason. Finally show the paired comparison. A learner who says only “B is faster” should be asked which clock and which quality check support that claim.

## Worked lesson 05 · Who waits behind a long job?

**Mission** — Keep as many tickets as possible within a 500 ms completion deadline. Explain who loses under the policy you choose.

Begin with a hand-checkable simulation, then replace service durations with samples from learner runs. One worker, no preemption, no setup overhead. At each completion include arrivals at that same instant before dispatch. The short-first policy uses a known job class, with arrival order breaking ties. The following values are invented test inputs, in milliseconds.

| Ticket | Arrival | Class | Service | FIFO finish | Short-first finish |
| --- | ---: | --- | ---: | ---: | ---: |
| A | 0 | Short | 300 | 300 | 300 |
| B | 100 | Long | 700 | 1,000 | 1,300 |
| C | 200 | Short | 100 | 1,100 | 400 |
| D | 300 | Short | 100 | 1,200 | 500 |
| E | 400 | Short | 100 | 1,300 | 600 |

Completion latency equals finish minus arrival. FIFO meets the deadline for **1 of 5** tickets. Short-first meets it for **4 of 5** but delays B. FIFO starts B at 300 ms and short-first at 600 ms. B waits **300 ms more**, and its completion latency rises from 900 to 1,200 ms. Both policies finish the same five jobs by 1,300 ms.

**Next experiments**

- Add a continuous stream of short requests. Introduce priority aging or a reserved share and measure the longest wait per class.
- Limit the queue and replay identical arrivals. Report rejections as well as latency. Check that offered equals completed plus failed, rejected, cancelled and still outstanding, using mutually exclusive final states.
- Replace the toy inputs with at least 100 arrivals from a seeded schedule. Draw durations from measured runs by class with replacement. Display the number of distinct source runs. Reusing five observations does not create 100 independent measurements.
- Switch to a fixed number of clients that wait for a response before sending again. Explain why the observed arrival rate falls when the service slows down.

## Engineering deep dives

- **Memory worksheet** — Approximate raw weight bytes as parameter count × bits per weight ÷ 8. Approximate unshared dense KV bytes as 2 × layers × KV heads × head dimension × bytes per element × total cached tokens across active sequences. Include an explicit allowance for metadata, scratch space, fragmentation and runtime overhead. Show how grouped-query attention changes the KV head count. State when sliding windows or shared blocks invalidate the simple estimate.
- **Capacity worksheet** — With stable arrivals and consistent boundaries, compare average in-flight requests against arrival rate × average time in system (Little’s law). Discuss why a growing queue during a burst breaks a steady-state shortcut. Sweep demand until useful throughput stops growing.
- **Advanced electives after validation** — Speculative decoding with acceptance and verification cost, chunked prefill, tensor versus pipeline parallelism, communication overhead, disaggregated prefill/decode, and accelerator profiling. Teach these with real server traces before adding simulator controls. Later extend to embedding inference, reranking and vision workloads if there is demand.

## Capstone · Ship the support service

**Brief** — Serve a reproducible mix of short routing tasks and long replies. Begin with a baseline, survive a launch spike, then react to a bad deployment. Submit a configuration, a benchmark report and a rollback decision.

Proposed scenario values below are synthetic teaching inputs. Validate that at least one feasible solution and one tempting failure exist before publishing. The server track needs independently calibrated targets.

- Use a ten-minute open-loop workload at 2 requests/s, rising to 8 requests/s in minutes 5 and 6. Use 80% routing and 20% longer work. Freeze the arrival trace across policies and allow a drain period.
- Offer at most three virtual replicas with a 30-second startup delay. Charge 1 credit per allocated replica-minute, including startup and drain, with a 24-credit budget.
- Require at least 95% correct, on-time completions across all offered requests and at least 90% for each class. Deadlines are 2 s for routing and 8 s for longer work. Grade long replies against explicit required facts. Track p95 start delay separately.
- At minute 7 introduce a candidate version with a regression in one class. Require a canary decision, evidence of recovery and an accounting of dropped work. Repeat on an unseen traffic seed.

**Scoring** — 25 points for reproducibility and measurement, 25 for quality and deadlines, 20 for fairness and capacity, 15 for budget and 15 for diagnosis and recovery. Proposed pass is 80/100 with mandatory disclosure of result sources, failures, budget use and any missed target. Distinguish a good diagnosis from a successful deployment. Missing a hard service target requires another attempt before awarding the deployment milestone.

**Portfolio output** — A readable report plus machine-readable run records containing the problem, baseline, controlled changes, plots with units, quality failures, policy decision, uncertainties and rollback trigger. Include the execution mode on every figure. A reviewer should be able to reconstruct the scenario without private prompts or credentials.
