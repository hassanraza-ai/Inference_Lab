# Deploy, benchmark and roll back

Lab 13 lets you inspect real recorded results without installing a server. For independent evidence, use an isolated local machine you control and run the following drill. No workloads are sent to third-party endpoints. You need Python 3.10+ and a local model server binary.

## CPU path tested on Linux x86-64

1. Get [llama.cpp build b13815](https://github.com/ggml-org/llama.cpp/releases/tag/b13815). We tested the Ubuntu x64 archive on Debian 13. Its SHA-256 was `db354ecef7315d0533835cd1c39cbd8ae2fece6976b3e6af6a8f0871075920ec`. Verify the archive and extract it with its shared libraries intact. The server should report build 13815.
2. Download [Qwen2.5-0.5B-Instruct Q4_K_M](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/9217f5db79a29953eb74d5343926648285ec7e67/qwen2.5-0.5b-instruct-q4_k_m.gguf). The script checks the file hash. Keep model files outside your repository.
3. From the root of this checkout, run the command below with the paths to those files. Keep the terminal open until all three stages finish. Pick an unused output file.

```bash
python3 scripts/deploy.py /path/to/llama-server /path/to/model.gguf --output report.json
```

The drill starts three successive loopback servers with one request slot, a 2,048-token context and two CPU threads. Each stage checks its model alias via the models endpoint before sending three fixed reference-copy tasks. The script captures first visible content and total time in milliseconds on the client. It checks the exact reference, records truncation, stops its own process and checks that the port has closed. The candidate changes the application output limit from 32 to 2. Rollback restores 32. The weights stay constant. This is a controlled configuration deployment.

4. Open **Deploy & verify** in the app. Import the JSON, inspect the sample table and save the rollout. The browser accepts only the three expected stages, their numeric measurements and checks. Files are processed locally.
5. Compare accuracy, output length limits and latency. Decide whether to keep the candidate. A fast wrong response fails. Verify all ports closed and check your process list before releasing hardware. Keep data from failed runs separate. Never open a public port for this exercise.

## Optional GPU path

For an existing isolated [vLLM](https://docs.vllm.ai/en/stable/serving/online_serving/) environment, use the vLLM executable and a **local Hugging Face model directory**, not the GGUF file. The proposed target is v0.36.0 with Qwen2.5-0.5B-Instruct. This path requires independent validation on a supported GPU. Review memory availability first. The script requests a 50% GPU memory utilization target and one sequence. Use only hardware you are authorized to occupy.

```bash
python3 scripts/deploy.py /path/to/vllm /path/to/local-qwen-directory --vllm --output gpu-report.json
```

The same client performs bounded checks. Record your own runtime, model revision and hardware in lab notes. The importer does not authenticate reports. If readiness times out or cleanup fails, inspect the terminal before retrying. Stopping the process does not stop billing on a rented machine.
