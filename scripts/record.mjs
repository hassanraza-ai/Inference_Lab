import { chromium } from "playwright";
import { writeFileSync } from "node:fs";
const q8 = process.argv[3] === "Q8_0";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
try {
  const page = await browser.newPage();
  page.on("console", (m) => console.log(m.text().slice(0, 240)));
  page.on("pageerror", console.error);
  await page.route("**/Inference_Lab/", (r) =>
    r.fulfill({ contentType: "text/html", body: "<body></body>" }),
  );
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
  const n = await page.evaluate(async (q8) => {
    const r = await import("/Inference_Lab/src/runtime.ts");
    const f = await import("/Inference_Lab/src/fixtures.ts");
    const signal = new AbortController().signal;
    await r.prepare(
      false,
      signal,
      console.log,
      document.querySelector("#upload").files[0],
      q8 ? "Q8_0" : "Q4_K_M",
    );
    window.infer = (i) => r.generate(f.presets[i], signal, () => {});
    return q8 ? 1 : f.presets.length;
  }, q8);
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
  writeFileSync(
    q8 ? "src/q8.json" : "src/recordings.json",
    JSON.stringify(traces),
  );
} finally {
  await browser.close();
}
