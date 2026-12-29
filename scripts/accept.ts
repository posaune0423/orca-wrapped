import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";

import { sample } from "../src/demo";
import { Collection } from "../src/stats";

mkdirSync("evidence", { recursive: true });
const { contributes } = await Bun.file("dist/wrapped/orca-plugin.json").json();
const panel = pathToFileURL(`dist/wrapped/${contributes.panels[0].entry}`).href;
const editorUrl = pathToFileURL(`dist/wrapped/${contributes.customEditors[0].entry}`).href;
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
        if (
          [
            "session starts",
            "session start",
            "prompts",
            "prompt",
            "セッション開始",
            "プロンプト",
          ].includes(value)
        )
          this.canvas.dataset.gap = String(
            y - m.actualBoundingBoxAscent - Number(this.canvas.dataset.numberEnd),
          );
        draw.call(this, value, x, y);
      };
    });
    await page.goto(panel);
    assert.equal(await page.locator("html").getAttribute("lang"), "en");
    assert(await page.getByText("Try demo").isVisible());
    await page.locator(".brand img").evaluate((img) => (img as HTMLImageElement).decode());
    async function checkChoices() {
      for (const zoom of [1, 1.25, 1.5, 2]) {
        const boxes = await page.evaluate((scale) => {
          document.documentElement.style.zoom = String(scale);
          return Array.from(document.querySelectorAll("select"), (field) => {
            const icon = field.parentElement?.querySelector("svg");
            if (!icon) throw Error("Missing indicator");
            const box = field.getBoundingClientRect(),
              mark = icon.getBoundingClientRect();
            const ctx = document.createElement("canvas").getContext("2d");
            if (!ctx) throw Error();
            const css = getComputedStyle(field);
            ctx.font = css.font;
            const label = ctx.measureText(field.selectedOptions[0].text).width;
            const textEnd = box.left + (parseFloat(css.paddingLeft) + label + 1) * scale;
            return [
              field.id,
              Math.abs(box.top + box.height / 2 - mark.top - mark.height / 2),
              box.right - mark.right,
              mark.left - textEnd,
              field.matches(":enabled") &&
                document.elementFromPoint(mark.left + mark.width / 2, mark.top + mark.height / 2) ===
                  field,
            ] as const;
          });
        }, zoom);
        assert(boxes.length);
        for (const [id, offset, inset, gap, clickable] of boxes)
          assert(
            offset < 1 && inset >= 5 * zoom && gap >= 2 * zoom && clickable,
            JSON.stringify({ width, zoom, id, offset, inset, gap, clickable }),
          );
      }
      await page.evaluate(() => (document.documentElement.style.zoom = ""));
    }
    await checkChoices();
    await page.selectOption("#language", "ja");
    assert(await page.getByText("デモ", { exact: true }).isVisible());
    await checkChoices();
    await page.selectOption("#language", "en");
    await page.screenshot({ path: `evidence/home-${width}.png` });
    await page.locator("#demo").click();
    await page.locator(".story").waitFor();
    await checkChoices();
    await page.selectOption("#language", "ja");
    await checkChoices();
    await page.selectOption("#language", "en");
    for (const size of [320, 375, 390, 480, 768, 1440]) {
      if (width !== 390) break;
      await page.setViewportSize({ width: size, height: 844 });
      for (const locale of ["ja", "en"]) {
        await page.selectOption("#language", locale);
        assert(
          await page.evaluate(() => {
            const play = document.querySelector("#play")?.getBoundingClientRect();
            const home = document.querySelector("#home")?.getBoundingClientRect();
            return home && play && Math.abs(home.top + home.height / 2 - play.top - play.height / 2) < 1;
          }),
          `Header wrapped at ${size} in ${locale}`,
        );
        if (size === 320) await checkChoices();
      }
    }
    if (width === 390) await page.setViewportSize({ width, height: 844 });
    await page.locator("#language").blur();
    await page.mouse.move(1, 1);
    await page.screenshot({ path: `evidence/story-${width}.png` });
    await page.keyboard.press("ArrowRight");
    assert(await page.getByText("LONGEST STREAK").isVisible());
    await page.keyboard.press("ArrowLeft");
    await page.selectOption("#year", "1");
    assert.equal(await page.locator("#year option:checked").textContent(), "2025");
    await page.selectOption("#year", "0");
    await page.locator("#play").click();
    await page.getByRole("button", { name: "Pause" }).click();
    assert(await page.getByText("PROMPTS", { exact: true }).isVisible());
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
    assert.match(await page.locator("output").innerText(), /Jan 20/);
    for (const [index, label] of [
      "LONGEST STREAK",
      "PEAK HOUR",
      "LONGEST SESSION SPAN",
      "TOP MODELS",
      "CHANGE AT THE TOP",
      "ACTIVITY MIX",
      "SIGNATURE PHRASE",
      "PROJECTS",
      "YOUR CONTRIBUTIONS",
      "SHARE",
    ].entries()) {
      if (index) await page.locator("#next").click();
      assert.equal(await page.locator("small").textContent(), label);
      assert(await page.evaluate(() => document.getAnimations().length === 0));
      await page.mouse.move(1, 1);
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
    await page.locator("#png").click();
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
    assert.match(
      copy ?? "",
      /\[Demo\] Orca Wrapped 2026\n2,891 prompts · 241 active days · 9-day streak/,
    );
    await page.locator("#compose").click();
    const url = new URL((await page.locator("body").getAttribute("data-url")) ?? "");
    assert.equal(url.hostname, "x.com");
    assert.equal(url.searchParams.get("text"), copy);
    await page.locator("#next").click();
    assert(await page.getByText("PROMPTS", { exact: true }).isVisible());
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
    assert(await page.getByText("SESSION STARTS", { exact: true }).isVisible());
    for (const size of [54321, 654321]) {
      const large = structuredClone(sparse);
      const yr = large.years[0];
      yr.total = yr.days[0] = yr.hours[0] = size;
      await openFile(large);
      assert(await page.locator("h1").evaluate((el) => el.clientWidth >= el.scrollWidth));
      for (let i = 0; i < 3; i++) await page.locator("#next").click();
      assert(Number(await page.locator("canvas").getAttribute("data-gap")) >= 20);
      assert((await page.locator("textarea").inputValue()).includes("session starts"));
    }
    await page.locator("#home").click();
    const invalid = page.waitForEvent("filechooser");
    await page.locator("#pick").click();
    await (await invalid).setFiles({
      name: "bad.wrapped",
      mimeType: "application/json",
      buffer: Buffer.from("{}"),
    });
    await page.getByText(/4 MB/).waitFor();
    sparse.truncated = true;
    await page.addInitScript(
      ({ data, editor, editorUrl }) => {
        // Orca classifies every URL declared as a custom editor as an editor, even in a panel.
        Object.assign(window, {
          orca: {
            document:
              location.href === editorUrl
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
                if (!document.body.dataset.attempt) {
                  document.body.dataset.attempt = "1";
                  return { opened: false };
                }
                document.body.dataset.intent = url;
                return { opened: true };
              },
            },
          },
        });
      },
      { data: sparse, editor: privateReport, editorUrl },
    );
    await page.reload();
    await page.getByText("SESSION STARTS", { exact: true }).waitFor();
    for (let i = 0; i < 3; i++) await page.locator("#next").click();
    assert.equal(await page.locator("body").getAttribute("data-intent"), null);
    assert.equal(await page.locator("body").getAttribute("data-saved"), null);
    await page.screenshot({ path: `evidence/capped-${width}.png`, fullPage: true });
    const labels = await page.locator("canvas").getAttribute("data-labels");
    assert.match(labels ?? "", /Partial 2026/);
    assert.match(labels ?? "", /Retrieval limit reached/);
    await page.locator("#png").click();
    await page.locator("#download").click();
    await page.locator('body[data-saved="true"]').waitFor();
    await page.locator("#compose").click();
    await page.getByText(/Could not open X/).waitFor();
    await page.locator("#compose").click();
    await page.getByText(/Draft opened/).waitFor();
    const draft = new URL((await page.locator("body").getAttribute("data-intent")) ?? "");
    assert.equal(draft.origin + draft.pathname, "https://x.com/intent/tweet");
    assert.equal(draft.searchParams.get("text"), await page.locator("textarea").inputValue());
    assert.match(draft.searchParams.get("text") ?? "", /Partial 2026.*Retrieval limit reached/s);
    await page.selectOption("#language", "ja");
    assert.match(await page.locator("textarea").inputValue(), /2026年の一部.*取得上限あり/s);
    assert.match(
      (await page.locator("canvas").getAttribute("data-labels")) ?? "",
      /2026年の一部.*取得上限あり/s,
    );
    await page.locator("#compose").click();
    assert.equal(
      new URL((await page.locator("body").getAttribute("data-intent")) ?? "").searchParams.get("text"),
      await page.locator("textarea").inputValue(),
    );
    await page.goto(editorUrl);
    await page.getByText("PROMPTS", { exact: true }).waitFor();
    assert.deepEqual(outbound, []);
    assert.deepEqual(errors, []);
    await page.close();
    console.log(width, "story passed");
  }
} finally {
  await browser.close();
}
