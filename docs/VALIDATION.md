# Implementation and verification

## Architecture

The Vite and React app has two execution paths. The inference page lazily imports wllama and its WebAssembly binary. Its worker loads a hash-checked GGUF, warms up on a separate task and streams chunks. Recorded mode uses the same response inspector. The deterministic simulator runs bounded workloads locally, independently of the wall-clock speed of the replay controls. Lab definitions, evidence checks, report parsing and numerical algorithms are separate modules in `src/`.

The original [plan](PLAN.md) is a design reference. The shipped runtime uses wllama in place of the proposed WebLLM so users without WebGPU can run the same quantized files on CPU. Simulation calculations run synchronously on demand. Chart playback uses an independent timer. No managed GPU service is provisioned.

## What was measured

- Headless Chromium 156, Linux x86-64 CPU, one wllama thread and one slot. Qwen2.5-0.5B-Instruct, 2,048-token context, bundled chat template, prompt caching disabled. [Artifact manifest](../src/catalog.ts) pins both SHA-256 digests and the Hugging Face revision. The [model repository](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF) identifies the license as Apache-2.0. Weights are not redistributed in the app.
- 27 Q4 runs and one Q8 comparison. The recordings are genuine browser-generated text, including mistakes and truncated answers. Q4 traces without a precision suffix use Q4_K_M. The Q8 comparison is a separate session. No performance ranking should be inferred from one pair.
- One production-build Q4 run including download and warm-up took 49.03 s to prepare, then 7.70 s to first content and 11.00 s to finish. A separate exercise verified local-file load, interrupt, warm retry and cached reload. These are smoke checks from this machine, not latency promises.
- One loopback llama.cpp rollout used three exact matches in baseline, zero in candidate, three after rollback and three closed ports. See [the report](../src/rollout.json). No cloud GPU or paid endpoint was used.

## Reproduce evidence

Use a separate browser profile. Run the development server on port 5173. Supply the corresponding model files outside the checkout. These commands replace the checked-in recording fixtures with new measurements.

```bash
node scripts/record.mjs /path/to/q4_k_m.gguf
node scripts/record.mjs /path/to/q8_0.gguf Q8_0
npm test
```

Run `npm run build` before `npm run e2e`. Automated Chromium tests replay fixtures, exercise all routes at 375px width, compare simulation policies, save and recover progress, test report imports, verify the Q8 alternative, test invalid model files and exercise capstone recovery. Browser tests do not download model weights. Unit tests cover simulated work conservation, event timing, output checks, report filtering, policy comparisons and scoring.

## Measurement limits

First text is first non-empty content receipt minus submit. Stream chunks are not assumed to be individual tokens. Effective throughput includes the wait before generation. Preparation combines download or cache read, hash checking, initialization and warm-up. Hidden tabs and load from other applications can distort results.

The simulation uses 50 ms steps, class-specific service times and an illustrative batching slowdown. Its deadlines and success rates include rejected users. The p95 uses served jobs only and is hidden below 100 observations. Memory assumes a dense cache and a 512 MiB runtime reserve. The launch fault is a controlled simulation. Real server deployment credit needs a separate operator review.

## Release checklist

1. Run the checks in the README. Keep app, fixtures and manifest at the same revision. Deploy the contents of `dist/` at the repository subpath. Only browser assets belong there.
2. For workflow deployment, enable GitHub Actions as the publishing source under Settings → Pages. Run the Pages workflow on main. Open the root and a direct lab link. Verify recorded playback and the live worker asset under the project path.
3. If a release fails, restore the last verified build from a known good commit and redeploy. The notebook uses the key `notebook-v1`. Export before testing storage migrations. Never clear users' learning data during a rollback.
4. Before declaring broad compatibility, repeat live downloads on integrated and discrete GPU hardware, verify WebGPU device loss and quota recovery, test assistive technologies and run the five-person pilot in the plan. WebGPU and the optional vLLM path remain unverified on physical acceleration hardware.
