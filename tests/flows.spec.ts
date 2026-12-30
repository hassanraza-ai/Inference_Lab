import { test, expect } from "@playwright/test";
import { labs } from "../src/labs";
test("predict, compare, reflect and recover evidence", async ({ page }) => {
  await page.goto("./");
  await page.getByText("Lab guide", { exact: false }).first().click();
  await page
    .getByPlaceholder("What will change, and why?")
    .fill("I expect a quicker finish.");
  const replay = page.getByRole("button", { name: "Replay run" });
  await replay.click();
  await expect(page.locator(".history")).toBeVisible();
  await page.getByRole("button", { name: "8 tokens", exact: true }).click();
  await replay.click();
  await expect(page.locator(".history tbody tr")).toHaveCount(2);
  await expect(page.locator(".history")).toContainText("Changed: cap");
  await page
    .getByPlaceholder("Use the results", { exact: false })
    .fill("The response was shorter but incomplete.");
  await page.getByRole("button", { name: "Mark complete" }).click();
  await expect(page.getByText("1 / 14", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.locator(".history tbody tr")).toHaveCount(2);
  await page.getByRole("link", { name: "Notebook" }).click();
  await expect(
    page.getByText("The response was shorter but incomplete."),
  ).toBeVisible();
  const downloaded = page.waitForEvent("download");
  await page.getByText("All data · JSON").click();
  expect((await downloaded).suggestedFilename()).toBe("inference-lab.json");
});
test("mobile routes run and fit without page scrolling sideways", async ({
  page,
}) => {
  test.setTimeout(90000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 375, height: 760 });
  for (let i = 1; i <= 14; i++) {
    await page.goto("./#lab/" + i);
    await expect(page.locator("h1")).toHaveText(labs[i - 1][0]);
    await page.locator(".grid button.primary").first().click();
    await expect(page.locator(".history")).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      labs[i - 1][0],
    ).toBeLessThanOrEqual(375);
  }
  expect(errors).toEqual([]);
});
test("queue simulation and replay", async ({ page }) => {
  await page.goto("./#lab/5");
  await expect(page.locator(".metrics")).toContainText("1/5");
  await page.getByLabel("Scheduling").selectOption("Short first");
  await page.getByText("Run simulation").click();
  await expect(page.locator(".metrics")).toContainText("4/5");
  await page.getByRole("button", { name: "Step", exact: true }).click();
  await expect(page.getByLabel("Replay time")).toHaveValue("0");
});
test("rollback report handles malformed and valid imports", async ({
  page,
}) => {
  await page.goto("./#lab/13");
  const upload = page.locator("input[type=file]");
  await upload.setInputFiles("package.json");
  await expect(page.getByRole("alert")).toBeVisible();
  await upload.setInputFiles("src/rollout.json");
  await expect(page.getByText("Imported", { exact: true })).toBeVisible();
  await page.getByText("Save rollout").click();
  await expect(page.locator(".history")).toContainText("Imported");
});
test("unsupported GPU and invalid weights do not require a download", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "gpu", { value: undefined }),
  );
  await page.goto("./");
  await page.getByRole("button", { name: "Live", exact: true }).click();
  await page.getByLabel("Backend").selectOption("WebGPU");
  await page.getByRole("button", { name: "Run on device" }).click();
  await expect(page.getByText(/WebGPU unavailable/)).toBeVisible();
  await page.getByLabel("Backend").selectOption("CPU · WebAssembly");
  await page.locator("input[type=file]").setInputFiles("package.json");
  await page.getByRole("button", { name: "Run on device" }).click();
  await expect(page.getByText(/checksum mismatch/)).toBeVisible();
});
test("compares actual Q4 and Q8 traces independently from estimates", async ({
  page,
}) => {
  await page.goto("./#lab/6");
  await page.getByText("Calculate", { exact: true }).click();
  const presets = page.getByLabel("Recorded configuration");
  await presets.selectOption({ index: 1 });
  await page.getByRole("button", { name: "Replay run" }).click();
  await expect(page.locator(".history")).toHaveCount(2);
  await expect(page.getByText(/Trace details.*Q8_0/)).toBeVisible();
});
test("launch requires diagnosis, rollback and repeatable service targets", async ({
  page,
}) => {
  await page.goto("./#lab/14");
  await page.getByLabel("Batch mode").selectOption("Continuous");
  const setRange = async (label: string, value: number) => {
    const control = page.getByRole("slider", { name: new RegExp(label) });
    await control.press("Home");
    for (let i = 0; i < value; i++) await control.press("ArrowRight");
  };
  await setRange("Batch size", 4);
  await setRange("Minimum replicas", 1);
  await setRange("Rollback after", 2);
  await page.getByLabel("Suspected cause").selectOption("Template mismatch");
  await page.getByText("Run simulation").click();
  await expect(
    page.getByText("Targets met on this seed.", { exact: false }),
  ).toBeVisible();
  await setRange("Traffic seed", 1);
  await page.getByText("Run simulation").click();
  await page
    .getByPlaceholder("Use the results", { exact: false })
    .fill("The two replicas recovered after restoring the original template.");
  await expect(
    page.getByRole("button", { name: "Mark complete" }),
  ).toBeEnabled();
});
