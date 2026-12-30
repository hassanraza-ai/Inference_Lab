import { defineConfig } from "vitest/config";
export default defineConfig({
  base: "/Inference_Lab/",
  test: { include: ["src/**/*.test.ts"] },
});
