import { chromium } from "playwright";
import { writeFileSync } from "node:fs";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
try {
  const page = await browser.newPage();
  page.on("console", (m) => console.log(m.text().slice(0, 240)));
  page.on("pageerror", console.error);
  await page.goto("http://localhost:5173/Inference_Lab/");
  await page.evaluate(() => {
    document.body.append(
      Object.assign(document.createElement("input"), {
        type: "file",
        id: "upload",
      }),
    );
  });
  await page.locator("#upload").setInputFiles(process.argv[2]);
  const n = await page.evaluate(async () => {
    const r = await import("/Inference_Lab/src/runtime.ts");
    const f = await import("/Inference_Lab/src/fixtures.ts");
    const signal = new AbortController().signal;
    await r.prepare(
      false,
      signal,
      console.log,
      document.querySelector("#upload").files[0],
    );
    window.infer = (i) => r.generate(f.presets[i], signal, () => {});
    return f.presets.length;
  });
  const traces = [];
  for (let i = 0; i < n; i++) {
    const t = await page.evaluate((i) => window.infer(i), i);
    console.log(
      i,
      t.input,
      t.output,
      t.finish,
      t.total,
      t.events.map((e) => e[1]).join(""),
    );
    traces.push(t);
  }
  writeFileSync("src/recordings.json", JSON.stringify(traces));
} finally {
  await browser.close();
}
