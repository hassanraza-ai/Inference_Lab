import { Wllama } from "@wllama/wllama";
import wasm from "@wllama/wllama/esm/wasm/wllama.wasm?url";
import { get, set, del } from "idb-keyval";
import type { Config, Trace } from "./fixtures";
import { artifacts, type Precision } from "./catalog";
let engine: Wllama | undefined,
  backend = "";
export const clearWeights = () =>
  Promise.all(Object.values(artifacts).map((a) => del(a.hash)));
export async function release() {
  const e = engine;
  engine = undefined;
  await e?.exit();
}
export async function prepare(
  gpu: boolean,
  signal: AbortSignal,
  status: (s: string) => void,
  file?: Blob,
  precision: Precision = "Q4_K_M",
) {
  const artifact = artifacts[precision],
    { hash, url: modelURL } = artifact;
  const next = (gpu ? "WebGPU requested" : "WASM CPU") + " · " + precision;
  if (engine && backend === next && !file) return "Warm engine";
  await release();
  if (gpu && !(await (navigator as any).gpu?.requestAdapter()))
    throw Error("WebGPU unavailable. Choose CPU.");
  let blob = file ?? (await get<Blob>(hash).catch(() => undefined));
  const cached = !!blob && !file;
  if (!blob) {
    status("Connecting to Hugging Face…");
    const r = await fetch(modelURL, { signal });
    if (!r.ok || !r.body)
      throw Error("Model download failed. Try the verified local file option.");
    const reader = r.body.getReader(),
      chunks: BlobPart[] = [];
    let size = 0;
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.length;
      if (size > artifact.size) throw Error("Unexpected file size");
      chunks.push(part.value);
      status("Downloading " + Math.floor((100 * size) / artifact.size) + "%");
    }
    blob = new Blob(chunks);
    chunks.length = 0;
  }
  signal.throwIfAborted();
  if (blob.size !== artifact.size)
    throw Error("Model checksum mismatch. Wrong file size.");
  status("Verifying weights…");
  const digest = Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", await blob.arrayBuffer()),
    ),
    (n) => n.toString(16).padStart(2, "0"),
  ).join("");
  if (digest !== hash) {
    if (cached) await del(hash);
    throw Error("Model checksum mismatch. Retry with the linked file.");
  }
  let source = cached ? "Cached weights" : file ? "Local file" : "Downloaded";
  if (!cached)
    await set(hash, blob).catch(() => {
      source += " · cache unavailable";
    });
  signal.throwIfAborted();
  status("Starting model…");
  const e = new Wllama({ default: wasm }, { suppressNativeLog: true });
  try {
    await e.loadModel([blob], {
      n_ctx: 2048,
      n_parallel: 1,
      n_threads: 1,
      n_gpu_layers: gpu ? 99 : 0,
    });
    signal.throwIfAborted();
    status("Warming up…");
    await e.createChatCompletion({
      messages: [{ role: "user", content: "Hi" }],
      max_tokens: 1,
      abortSignal: signal,
      cache_prompt: false,
    });
    signal.throwIfAborted();
    engine = e;
    backend = next;
    return source;
  } catch (err) {
    await e.exit().catch(() => {});
    throw err;
  }
}
export async function generate(
  config: Config,
  signal: AbortSignal,
  display: (text: string) => void,
): Promise<Trace> {
  if (!engine) throw Error("Load the model first");
  const { prompt, cap, temp, p, strict, seed } = config;
  const trace: Trace = {
    config,
    backend,
    events: [],
    finish: "unknown",
    total: 0,
    input: null,
    output: null,
    hidden: document.hidden,
    cache: null,
  };
  let text = "";
  const start = performance.now(),
    elapsed = () => Math.round(performance.now() - start);
  const stream = await engine.createChatCompletion({
    messages: [{ role: "user", content: prompt }],
    max_tokens: cap,
    temperature: temp,
    top_p: p,
    seed,
    stream: true,
    abortSignal: signal,
    cache_prompt: false,
    ...(strict ? { response_format: { type: "json_object" as const } } : {}),
  });
  for await (const chunk of stream) {
    signal.throwIfAborted();
    trace.hidden ||= document.hidden;
    const choice = chunk.choices[0],
      delta = choice?.delta.content;
    if (delta) {
      trace.events.push([elapsed(), delta]);
      text += delta;
      display(text);
    }
    if (choice?.finish_reason) trace.finish = choice.finish_reason;
    if (chunk.timings) {
      trace.input = chunk.timings.prompt_n + chunk.timings.cache_n;
      trace.cache = chunk.timings.cache_n;
      trace.output = chunk.timings.predicted_n;
    }
    if (chunk.usage) {
      trace.input = chunk.usage.prompt_tokens;
      trace.output = chunk.usage.completion_tokens;
    }
  }
  signal.throwIfAborted();
  trace.total = elapsed();
  return trace;
}
