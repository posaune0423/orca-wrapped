import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { sample } from "../src/demo";

const browser = await chromium.launch({ headless: true, args: ["--renderer-process-limit=2"] });
try {
  const page = await browser.newPage({
    offline: true,
    reducedMotion: "reduce",
    viewport: { width: 390, height: 844 },
  });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => {
    if (!r.url().startsWith("file:")) errors.push("outbound request");
  });
  const url = pathToFileURL("dist/wrapped/index.html").href;
  await page.goto(url);
  await page.click("#demo");
  await page.click("#jump");
  assert.equal(await page.inputValue("#seek"), "12");
  await page.click("#preview");
  await page.waitForFunction(() => Number(document.querySelector<HTMLInputElement>("#seek")?.value) < 2);
  await page.click("#preview");
  await page.click("#gif");
  await page.click("#create");
  await page.click("#cancel");
  assert.match(await page.innerText('[role="status"]'), /Canceled/);
  assert(await page.isHidden("#download"));
  for (const name of ["calendar", "insights", "git"]) await page.check(`#${name}`);
  async function save(ext: string, path: string) {
    await page.click("#create");
    await page.waitForFunction(
      () =>
        !document.querySelector<HTMLButtonElement>("#download")?.hidden ||
        document.querySelector<HTMLButtonElement>("#create:enabled")?.textContent === "Retry",
    );
    assert(await page.isVisible("#download"), await page.innerText('[role="status"]'));
    const download = page.waitForEvent("download");
    await page.click("#download");
    const media = await download;
    assert.equal(media.suggestedFilename(), `orca-wrapped-2026.${ext}`);
    await media.saveAs(path);
    const bytes = readFileSync(path);
    assert(!/tide-pool|SECRET|PRIVATE|Please build|Asia\/Tokyo/.test(bytes.toString("latin1")));
    console.log(ext, bytes.length, "bytes");
    return bytes;
  }
  await page.screenshot({ path: "evidence/selected-390.png", fullPage: true });
  const gif = await save("gif", "evidence/recap.gif");
  assert(gif.includes("NETSCAPE2.0"));
  assert(gif.length < 5e6);
  if (await page.isEnabled("#mp4")) {
    await page.click("#mp4");
    assert(await page.isHidden("#download"));
    const mp4 = await save("mp4", "evidence/recap.mp4");
    assert(mp4.includes("avc1"));
    assert(mp4.indexOf("moov") < mp4.indexOf("mdat"));
    await page.evaluate(() => {
      window.orca = {
        plugin: { request: async () => undefined },
        files: {
          saveAs: async ({ data, mimeType, suggestedName }) => {
            if (
              !navigator.userActivation.isActive ||
              new TextDecoder().decode(data.slice(4, 8)) !== "ftyp"
            )
              throw Error();
            document.body.dataset.video = [mimeType, suggestedName, data.byteLength].join(":");
            return { status: "saved" };
          },
        },
      };
    });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.click("#mp4");
    await page.waitForFunction(
      () => Number(document.querySelector<HTMLInputElement>("#seek")?.value) < 3,
    );
    await page.click("#create");
    await page.click("#download");
    assert.match(
      (await page.getAttribute("body", "data-video")) ?? "",
      /^video\/mp4:orca-wrapped-2026\.mp4:\d+$/,
    );
    await page.locator("#download").blur();
    for (const key of ["Space", "ArrowRight", "ArrowLeft"]) await page.keyboard.press(key);
    assert(await page.isVisible("#download"));
    await page.emulateMedia({ reducedMotion: "reduce" });
  } else console.log("H.264 unavailable. Skipped MP4.");
  await page.addInitScript(() => {
    Object.defineProperty(window, "VideoEncoder", { value: undefined });
    Object.defineProperty(navigator, "canShare", { value: () => true });
    Object.defineProperty(navigator, "share", {
      value: async ({ files, text }: ShareData) => {
        if (!navigator.userActivation.isActive || !files?.length) throw Error();
        document.body.dataset.shared = [files[0].type, files[0].size, text].join(":");
      },
    });
  });

  for (const value of ["SECRET", "PRIVATE"]) {
    const report = sample(),
      y = report.years[0];
    y.months = y.months.map(() => []);
    y.months[0] = [
      [value, 1200],
      ["claude-opus-5-6", 400],
      ["gpt-5.2-codex", 280],
    ];
    y.months[6] = [
      ["anthropic/claude-opus-5-6", 300],
      ["openai/gpt-5.2-codex", 300],
      ["claude-fable-5-2", 411],
    ];
    y.models = y.months.flat();
    y.categories.push([value, 4]);
    y.phrases = y.repos = [[value, 6]];
    report.zone = value;
    await page.goto(url);
    const picker = page.waitForEvent("filechooser");
    await page.click("#pick");
    await (await picker).setFiles({
      name: "local.wrapped",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(report)),
    });
    await page.click("#jump");
    assert(await page.isDisabled("#mp4"));
    assert.equal(await page.getAttribute("#gif", "aria-pressed"), "true");
    await page.check("#insights");
    if (value === "SECRET") {
      // Force one encoder failure and recover without discarding the selection.
      await page.evaluate(() => {
        const original = CanvasRenderingContext2D.prototype.getImageData;
        CanvasRenderingContext2D.prototype.getImageData = () => {
          CanvasRenderingContext2D.prototype.getImageData = original;
          throw Error("synthetic failure");
        };
      });
      await page.click("#create");
      await page.getByText("Retry", { exact: true }).waitFor();
    }
    const data = await save("gif", `evidence/privacy-${value}.gif`);
    if (value === "PRIVATE") assert(data.equals(readFileSync("evidence/privacy-SECRET.gif")));
    assert.equal(await page.getAttribute("body", "data-shared"), null);
    await page.click("#send");
    assert.equal(
      await page.getAttribute("body", "data-shared"),
      `image/gif:${data.length}:${await page.inputValue("textarea")}`,
    );
  }
  // Exercise a real GIF with the same desktop bridge contract used by the packaged panel.
  await page.evaluate(() => {
    window.orca = {
      plugin: { request: async () => undefined },
      files: {
        saveAs: async ({ data, mimeType, suggestedName }) => {
          if (
            !navigator.userActivation.isActive ||
            new TextDecoder().decode(data.slice(0, 6)) !== "GIF89a"
          )
            throw Error();
          document.body.dataset.save = [mimeType, suggestedName, data.byteLength].join(":");
          return { status: "saved" };
        },
      },
    };
  });
  await page.selectOption("#language", "ja");
  assert.equal(await page.locator(".extras :checked").count(), 0);
  await page.check("#insights");
  await page.click("#create");
  await page.click("#download");
  assert.match(
    (await page.getAttribute("body", "data-save")) ?? "",
    /^image\/gif:orca-wrapped-2026\.gif:\d+$/,
  );
  await page.getByText("保存しました。").waitFor();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
