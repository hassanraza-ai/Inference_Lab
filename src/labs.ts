export const labs = [
  [
    "First response",
    "Does a shorter answer start sooner? Compare two output limits and check what gets lost.",
    "Run the 64-token baseline, then try 8 tokens. Compare first text, total time and JSON validity for the same ticket. Repeat with another ticket.",
    "First text includes prompt processing (prefill). An output limit mainly affects generation (decode). A fast but incomplete response may be useless.",
  ],
  [
    "Token budgets",
    "Fit a ticket into a limited context without losing the reference number.",
    "Compare the short and padded prompts. Can you fit the prompt and 64 reserved output tokens inside 160 tokens? Repeat on a Spanish ticket.",
    "Tokenization splits text into model-specific units. Count template overhead too. The exercise budget is smaller than the actual 2,048-token window.",
  ],
  [
    "Sampling",
    "Find settings that keep routing consistent but let a writer experiment.",
    "Compare high and low top-p with temperature fixed. Then compare greedy and sampled replies across three seeds. Count distinct answers and correct routes separately.",
    "Temperature changes the spread of probabilities. Top-p retains a set of likely options with a given cumulative mass. Greedy decoding picks the most likely token.",
  ],
  [
    "Output quality",
    "Separate well-formed JSON from correct decisions.",
    "Compare plain and constrained responses on billing, access and delivery. Inspect category and reference separately. Try the transfer ticket last.",
    "A JSON constraint controls syntax. Check the extracted values against the ticket, even if the parser accepts them.",
  ],
  [
    "The lunch rush",
    "See how one long job changes the wait for everyone behind it.",
    "Step through five tickets under FIFO and short-first. Meet four deadlines, then measure the extra wait for B. Repeat with a larger burst.",
    "First in, first out serves in arrival order. Short-first can starve long jobs. Aging promotes requests that have waited too long.",
  ],
  [
    "Model fit",
    "Estimate how weights and the attention cache compete for memory.",
    "Fit eight concurrent sequences on a 2 GiB device. Change precision and context independently. Compare your estimate with the actual 491 MB Q4 file.",
    "Weights scale with bits per parameter. Cached keys and values grow with live tokens. Quantization metadata, scratch buffers and allocator fragmentation also take space.",
  ],
  [
    "Prompt profiling",
    "Investigate where the time goes before the first visible word.",
    "Compare 0, 12 and 36 repeated messages. Hold output limit constant. Separate first text from the remaining time. Check the cache counter before blaming prompt length.",
    "Client start delay includes dispatch and sampling. It cannot isolate GPU time. Repeated prefixes can be reused by some engines. Prompt caching is disabled in this runtime.",
  ],
  [
    "Batch scheduling",
    "Increase useful throughput while protecting short requests.",
    "Replay the same arrivals under serial, fixed and continuous batching. Vary batch size and wait. Find a setting that improves goodput without raising p95 latency.",
    "Fixed batches wait for the slowest member to release slots. Continuous batches admit new sequences at decode steps. Larger batches can slow individual steps.",
  ],
  [
    "KV cache pressure",
    "Share a prefix, inspect wasted blocks and reclaim a cancelled sequence.",
    "Fit more sessions without increasing the pool. Compare block sizes. Cancel one sequence, then isolate tenants. Explain why some blocks remain allocated.",
    "Share only whole identical blocks in the same trust domain. Cancelling one owner does not free a prefix still in use. Partial final blocks waste space.",
  ],
  [
    "Demand control",
    "Protect slow customers when the queue fills up.",
    "Compare open arrivals to a fixed number of clients. Test bounded queues, aging and one retry. Keep both classes above 90% on time. Account for every rejection.",
    "Closed clients wait for a reply before sending more work. This can conceal overload. Retries consume capacity and can synchronize during a spike.",
  ],
  [
    "Capacity & cost",
    "Choose a replica policy for the burst and the idle period.",
    "Compare always-on capacity against reactive scaling. Tune warm-up, cooldown and routing. Spend fewer credits without losing useful completions.",
    "Idle and starting workers still cost credits. Treat a cheaper model that returns the wrong answer as a failure.",
  ],
  [
    "Canary incident",
    "Diagnose a regression during a model rollout and restore service.",
    "Inspect version results and the first failed requests. Choose a likely cause, limit exposure and roll back. Verify recovery on a second seed.",
    "Compare the same request class across versions. A ready worker may still serve the wrong template or run out of memory on long inputs.",
  ],
  [
    "Deploy & verify",
    "Bench a local server, roll back a candidate and verify cleanup.",
    "Use the deployment guide to start a pinned server you control. Import the bounded benchmark report, compare releases and check rollback and shutdown.",
    "Readiness and process health are different. Client timings include network overhead. Never publish credentials, private prompts or an unauthenticated endpoint.",
  ],
  [
    "Launch day",
    "Keep a ten-minute service within budget through a burst and a faulty rollout.",
    "Meet 95% overall and 90% per class within deadlines for at most 24 credits. Identify the regression, roll back and repeat on another seed. Explain the policy and remaining risk.",
    "Use the baseline to locate the problem before tuning. The 2 s and 8 s deadlines count queue time. The budget includes startup, idle time and drain.",
  ],
];
export const groups = [
  "Model fundamentals",
  "Serving systems",
  "Operations",
  "Capstone",
];
export const boundaries = [1, 5, 10, 14, 15];
export const pad = (n: number) => String(n).padStart(2, "0");
export const inference = (id: number) => id <= 4 || id === 7;
