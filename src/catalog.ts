const base =
  "https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/9217f5db79a29953eb74d5343926648285ec7e67/qwen2.5-0.5b-instruct-";
export const artifacts = {
  Q4_K_M: {
    url: base + "q4_k_m.gguf",
    size: 491400032,
    hash: "74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db",
  },
  Q8_0: {
    url: base + "q8_0.gguf",
    size: 675710816,
    hash: "ca59ca7f13d0e15a8cfa77bd17e65d24f6844b554a7b6c12e07a5f89ff76844e",
  },
};
export type Precision = keyof typeof artifacts;
