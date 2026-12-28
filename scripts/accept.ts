import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";

mkdirSync("evidence", { recursive: true });
const browser = await chromium.launch({ headless: true, args: ["--renderer-process-limit=2"] });
try {
  for (const width of [390, 1440]) {
    const page = await browser.newPage({
      viewport: { width, height: width === 390 ? 844 : 900 },
      reducedMotion: "reduce",
      offline: true,
      hasTouch: true,
    });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    page.setDefaultTimeout(3000);
    await page.goto(pathToFileURL("dist/wrapped/index.html").href);
    await page.locator("#demo").click();
    await page.locator(".story").waitFor();
    await page.screenshot({ path: `evidence/story-${width}.png` });
    await page.keyboard.press("ArrowRight");
    assert(await page.getByText("STREAK").isVisible());
    await page.keyboard.press("ArrowLeft");
    await page.selectOption("select", "1");
    assert.equal(await page.locator("option:checked").textContent(), "2025");
    assert.deepEqual(errors, []);
    await page.close();
    console.log(width, "story passed");
  }
} finally {
  await browser.close();
}
