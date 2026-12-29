import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";

import { sample } from "../src/demo";
import { Collection } from "../src/stats";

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
    const outbound: string[] = [];
    page.on("request", (request) => {
      if (!request.url().startsWith("file:")) outbound.push(request.url());
    });
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", {
        value: {
          writeText: async (text: string) => {
            document.body.dataset.copy = text;
          },
        },
      });
      window.open = (url) => {
        document.body.dataset.url = String(url);
        return null;
      };
    });
    await page.addInitScript(() => {
      const draw = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function (value, x, y) {
        const m = this.measureText(value);
        this.canvas.dataset.labels = `${this.canvas.dataset.labels ?? ""}${value}\n`;
        if (/^\d[\d,]*$/.test(value))
          this.canvas.dataset.numberEnd = String(y + m.actualBoundingBoxDescent);
        if (["セッション開始", "プロンプト"].includes(value))
          this.canvas.dataset.gap = String(
            y - m.actualBoundingBoxAscent - Number(this.canvas.dataset.numberEnd),
          );
        draw.call(this, value, x, y);
      };
    });
    await page.goto(pathToFileURL("dist/wrapped/index.html").href);
    await page.locator("#demo").click();
    await page.locator(".story").waitFor();
    await page.screenshot({ path: `evidence/story-${width}.png` });
    await page.keyboard.press("ArrowRight");
    assert(await page.getByText("STREAK").isVisible());
    await page.keyboard.press("ArrowLeft");
    await page.selectOption("select", "1");
    assert.equal(await page.locator("option:checked").textContent(), "2025");
    await page.selectOption("select", "0");
    await page.locator("#play").click();
    await page.getByRole("button", { name: "停止" }).click();
    assert(await page.getByText("THE YEAR").isVisible());
    await page.evaluate(() => {
      const swipe = (type: string, x: number) => {
        const t = new Touch({ identifier: 1, target: document.body, clientX: x });
        document
          .querySelector("section")
          ?.dispatchEvent(new TouchEvent(type, { bubbles: true, touches: [t], changedTouches: [t] }));
      };
      swipe("touchstart", 300);
      swipe("touchend", 40);
    });
    assert.equal(await page.locator("[data-day]").count(), 365);
    await page.locator("[data-day='19']").click();
    assert.match(await page.locator("output").innerText(), /1月20日/);
    for (const [index, label] of [
      "STREAK",
      "PEAK HOUR",
      "DEEP DIVE",
      "TOP MODELS",
      "MONTH BY MONTH",
      "YOUR REQUESTS",
      "SIGNATURE",
      "TOP REPOSITORIES",
      "SHIPPED",
      "SHARE YOUR YEAR",
    ].entries()) {
      if (index) await page.locator("#next").click();
      assert.equal(await page.locator("small").textContent(), label);
      assert(await page.evaluate(() => document.getAnimations().length === 0));
      await page.screenshot({ path: `evidence/${index + 2}-${width}.png`, fullPage: true });
      const overflow = await page.evaluate(() =>
        Array.from(document.querySelectorAll("h1,header,.story,footer,.calendar,.months,.ranking"))
          .filter((el) => el.scrollWidth > el.clientWidth + 1)
          .map((el) => el.tagName),
      );
      assert.deepEqual(overflow, [], `${label} overflow ${overflow}`);
    }
    assert.equal(await page.locator("body").getAttribute("data-url"), null);
    assert(Number(await page.locator("canvas").getAttribute("data-gap")) >= 20);
    const download = page.waitForEvent("download");
    await page.locator("#download").click();
    const path = `evidence/poster-${width}.png`;
    await (await download).saveAs(path);
    const png = readFileSync(path);
    assert.equal(png.readUInt32BE(16), 1080);
    assert.equal(png.readUInt32BE(20), 1350);
    assert.equal(
      await page.locator("canvas").evaluate((c) => (c as HTMLCanvasElement).toDataURL().split(",")[1]),
      png.toString("base64"),
    );
    await page.locator("#copy").click();
    const copy = await page.locator("body").getAttribute("data-copy");
    assert(copy?.includes("2,891"));
    await page.locator("#compose").click();
    const url = new URL((await page.locator("body").getAttribute("data-url")) ?? "");
    assert.equal(url.hostname, "twitter.com");
    assert.equal(url.searchParams.get("text"), copy);
    await page.locator("#next").click();
    assert(await page.getByText("THE YEAR").isVisible());
    async function openFile(data: unknown) {
      await page.locator("#home").click();
      const picker = page.waitForEvent("filechooser");
      await page.locator("#pick").click();
      await (await picker).setFiles({
        name: "local.wrapped",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(data)),
      });
      await page.locator(".story").waitFor();
    }
    const privateReport = sample();
    const y = privateReport.years[0];
    y.repos = [["PRIVATE_NAME<img src=x>", 1]];
    y.models = [["SECRET_MODEL", 1]];
    privateReport.zone = "PRIVATE_ZONE";
    await openFile(privateReport);
    for (let step = 0; step < 10; step++) await page.locator("#next").click();
    const privateCanvas = await page
      .locator("canvas")
      .evaluate((c) => (c as HTMLCanvasElement).toDataURL());
    assert(!/PRIVATE|SECRET|tide-pool/.test(await page.locator("textarea").inputValue()));
    y.repos = [["OTHER_REPO", 1]];
    y.models = [["OTHER_MODEL", 1]];
    await openFile(privateReport);
    for (let step = 0; step < 10; step++) await page.locator("#next").click();
    assert.equal(
      privateCanvas ===
        (await page.locator("canvas").evaluate((c) => (c as HTMLCanvasElement).toDataURL())),
      true,
    );
    const c = new Collection();
    c.add({ date: new Date(2026, 0, 1), session: "one" });
    const sparse = c.report("history");
    await openFile(sparse);
    assert(await page.getByText("Orcaで始めたセッション").isVisible());
    for (const size of [54321, 654321]) {
      const large = structuredClone(sparse);
      const yr = large.years[0];
      yr.total = yr.days[0] = yr.hours[0] = size;
      await openFile(large);
      assert(await page.locator("h1").evaluate((el) => el.clientWidth >= el.scrollWidth));
      for (let i = 0; i < 3; i++) await page.locator("#next").click();
      assert(Number(await page.locator("canvas").getAttribute("data-gap")) >= 20);
      assert((await page.locator("textarea").inputValue()).includes("セッション開始"));
    }
    await page.locator("#home").click();
    const invalid = page.waitForEvent("filechooser");
    await page.locator("#pick").click();
    await (await invalid).setFiles({
      name: "bad.wrapped",
      mimeType: "application/json",
      buffer: Buffer.from("{}"),
    });
    await page.getByText(/4MB/).waitFor();
    sparse.truncated = true;
    await page.addInitScript(
      ({ data, editor }) => {
        Object.assign(window, {
          orca: {
            document:
              location.search === "?editor"
                ? { get: async () => ({ content: { text: JSON.stringify(editor) } }) }
                : undefined,
            plugin: {
              request: async (name: string) => {
                if (name !== "wrapped.history") throw Error();
                return data;
              },
            },
            files: {
              saveAs: async ({
                data,
                mimeType,
                suggestedName,
              }: {
                data: ArrayBuffer;
                mimeType: string;
                suggestedName: string;
              }) => {
                if (
                  !navigator.userActivation.isActive ||
                  mimeType !== "image/png" ||
                  suggestedName !== "orca-wrapped-2026.png"
                )
                  throw Error();
                const file = await new Promise<string>((resolve) => {
                  const reader = new FileReader();
                  reader.onload = () => resolve(String(reader.result));
                  reader.readAsDataURL(new Blob([data], { type: mimeType }));
                });
                document.body.dataset.saved = String(
                  file === document.querySelector("canvas")?.toDataURL(),
                );
                return { status: "saved" };
              },
            },
            shell: {
              openExternal: async (url: string) => {
                document.body.dataset.intent = url;
                return { opened: true };
              },
            },
          },
        });
      },
      { data: sparse, editor: privateReport },
    );
    await page.reload();
    await page.getByText("Orcaで始めたセッション").waitFor();
    for (let i = 0; i < 3; i++) await page.locator("#next").click();
    assert.equal(await page.locator("body").getAttribute("data-intent"), null);
    assert.equal(await page.locator("body").getAttribute("data-saved"), null);
    await page.screenshot({ path: `evidence/capped-${width}.png`, fullPage: true });
    const labels = await page.locator("canvas").getAttribute("data-labels");
    assert.match(labels ?? "", /2026年の一部/);
    assert.match(labels ?? "", /取得上限あり/);
    await page.locator("#download").click();
    await page.locator('body[data-saved="true"]').waitFor();
    await page.locator("#compose").click();
    const draft = new URL((await page.locator("body").getAttribute("data-intent")) ?? "");
    assert.equal(draft.origin + draft.pathname, "https://twitter.com/intent/tweet");
    assert.equal(draft.searchParams.get("text"), await page.locator("textarea").inputValue());
    assert.match(draft.searchParams.get("text") ?? "", /2026年の一部.*取得上限あり/s);
    await page.goto(`${pathToFileURL("dist/wrapped/index.html").href}?editor`);
    await page.getByText("Orcaに送ったプロンプト").waitFor();
    assert.deepEqual(outbound, []);
    assert.deepEqual(errors, []);
    await page.close();
    console.log(width, "story passed");
  }
} finally {
  await browser.close();
}
