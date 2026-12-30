"""Run a bounded rollout on loopback. Python 3.10+, standard library only."""
import argparse
import hashlib
import json
import socket
import subprocess
import time
import urllib.request
from pathlib import Path

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("server", type=Path, help="llama-server binary or vllm executable")
parser.add_argument("model", type=Path, help="Qwen GGUF or local Qwen HF directory for vLLM")
parser.add_argument("--vllm", action="store_true")
parser.add_argument("--output", default="report.json", type=Path)
args = parser.parse_args()
binary, model = str(args.server.resolve()), str(args.model.resolve())
if not args.vllm:
    with open(model, "rb") as f:
        sha = hashlib.sha256()
        for block in iter(lambda: f.read(1024 * 1024), b""):
            sha.update(block)
    if sha.hexdigest() != "74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db":
        raise SystemExit("Expected the Qwen2.5-0.5B-Instruct Q4_K_M artifact in the guide")
opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
report = {"schema": 1, "engine": "vLLM" if args.vllm else "llama.cpp", "stages": []}

def port_open(port):
    with socket.socket() as sock:
        sock.settimeout(1)
        return sock.connect_ex(("127.0.0.1", port)) == 0

for stage, limit in [("baseline", 32), ("candidate", 2), ("rollback", 32)]:
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    base = f"http://127.0.0.1:{port}"
    options = ["--host", "127.0.0.1", "--port", str(port)]
    command = ([binary, "serve", model, "--served-model-name", stage,
                "--max-model-len", "2048", "--max-num-seqs", "1",
                "--gpu-memory-utilization", "0.5"] if args.vllm else
               [binary, "-m", model, "-c", "2048", "-np", "1", "-t", "2",
                "--alias", stage, "-ngl", "0"])
    proc = subprocess.Popen(command + options)
    samples = []
    try:
        deadline = time.monotonic() + 180
        while time.monotonic() < deadline:
            if proc.poll() is not None:
                raise SystemExit("Server exited before readiness")
            try:
                with opener.open(base + "/v1/models", timeout=3) as resp:
                    if stage in [m["id"] for m in json.load(resp)["data"]]:
                        break
            except OSError:
                pass
            time.sleep(1)
        else:
            raise SystemExit("Readiness timeout")
        for ref in ["AB-1842", "CD-2931", "EF-3150"]:
            body = {"model": stage, "temperature": 0, "max_tokens": limit,
                    "messages": [{"role": "user", "content": "Return only this reference: " + ref}],
                    "stream": True}
            req = urllib.request.Request(base + "/v1/chat/completions",
                                         json.dumps(body).encode(),
                                         {"Content-Type": "application/json"})
            start = time.monotonic()
            first, text, finish = None, "", None
            with opener.open(req, timeout=45) as resp:
                for line in resp:
                    if not line.startswith(b"data: ") or line.strip().endswith(b"[DONE]"):
                        continue
                    choices = json.loads(line[6:])["choices"]
                    if choices:
                        text += choices[0]["delta"].get("content") or ""
                        if text and first is None:
                            first = round(1000 * (time.monotonic() - start))
                        finish = choices[0]["finish_reason"] or finish
            samples.append({"first": first, "total": round(1000 * (time.monotonic() - start)),
                            "correct": text.strip() == ref, "truncated": finish == "length"})
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=30)
        except subprocess.TimeoutExpired:
            proc.kill()
            proc.wait()
    report["stages"].append({"name": stage, "cap": limit, "samples": samples,
                             "closed": not port_open(port)})
args.output.write_text(json.dumps(report, indent=2))
