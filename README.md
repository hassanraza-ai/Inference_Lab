# Inference Lab

Run a real language model in a browser, debug a slow response, and operate a simulated service under load. Follow a support ticket through **13 labs and a launch capstone**. No API key or hosted backend required.

[Lab catalog](docs/LABS.md) · [Server exercise](docs/DEPLOY.md) · [Implementation notes](docs/VALIDATION.md) · [Original plan](docs/PLAN.md)

![Inference Lab workbench comparing a response timeline and JSON output](docs/workbench.png)

## Start locally

Use Node.js 24 and npm.

```bash
npm ci
npm run dev
```

Open [Inference Lab locally](http://localhost:5173/Inference_Lab/). On the first screen, open **Lab guide**, write a prediction, replay 64 tokens, then replay 8. Compare first text, total time and whether the output parses. Check **Run history** and record your recommendation.

- **Recorded** replays real runs at accelerated playback speed. Metrics use the original timestamps. No model download.
- **Live** runs Qwen2.5-0.5B-Instruct in a worker using wllama. Choose CPU or experimental WebGPU. The first run fetches the selected GGUF from Hugging Face (491 MB Q4, 676 MB Q8), verifies SHA-256 and caches it locally where available. You can supply the matching file instead. Use a current desktop Chromium browser on HTTPS or localhost.
- **Simulated** uses deterministic virtual time. The lunch rush can sample a recorded or live run history. Other scenarios model batching, queue limits, scaling and failed rollouts.
- **Estimated** calculates memory using transparent assumptions. **Imported** analyzes sanitized local rollout reports from [Lab 13](docs/DEPLOY.md).

## Learning path

| Labs | Practice |
| --- | --- |
| 01–04 | Visible latency, token budgets, decoding, task quality and structured generation |
| 05–09 | Queues, weight precision, prefill vs generation, batching and KV memory |
| 10–13 | Admission control, backoff, replica cost, canaries, rollback and local serving |
| 14 | Handle 1,920 arrivals, a fourfold spike and a bad release within 24 credits. Repeat on another seed |

Completion requires specific experimental evidence and a written reflection. Reflection quality is self-assessed. Completing a recorded lesson is not proof of having operated real hardware.

## Privacy and portability

Progress and runs stay in IndexedDB on this browser origin. The notebook exports Markdown, JSON and CSV. Custom prompt text and responses are omitted from storage and reports. Notes and predictions are included, so review them before sharing. Downloading weights contacts Hugging Face. There is no analytics client or API key field. The notebook can clear learning history and model files separately.

## Verify and deploy

```bash
npm test
npm run build
npx playwright install chromium
npm run e2e
npm run preview
```

Set `CHROMIUM_PATH` to use an existing Chromium installation. The production build in `dist/` expects the path `/Inference_Lab/`. Hash routes support direct links such as `/Inference_Lab/#lab/5`. See [validation and hosting](docs/VALIDATION.md) for release details.
