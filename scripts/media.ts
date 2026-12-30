import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { chromium, type Page } from "playwright";
import { sample } from "../src/demo";

mkdirSync("evidence", { recursive: true });
const url = pathToFileURL("dist/wrapped/index.html").href;
const browser = await chromium.launch({ headless: true });

async function open() {
  const page = await browser.newPage({
    offline: true,
    reducedMotion: "reduce",
    viewport: { width: 390, height: 844 },
  });
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("request", (r) => {
    if (!r.url().startsWith("file:")) problems.push("outbound request");
  });
  return { page, problems };
}
async function shareDemo(page: Page) {
  await page.goto(url);
  await page.click("#demo");
  await page.click("[data-year='0']");
  await page.click("#jump");
}
async function save(page: Page, ext: string, path: string) {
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
  console.log(path, bytes.length, "bytes");
  return bytes;
}
const position = (page: Page) => page.inputValue("#seek").then(Number);

async function gif() {
  const { page, problems } = await open();
  await shareDemo(page);
  // Reduced motion opens on the still card. Playback starts only on request.
  assert.equal(await position(page), 15);
  await page.click("#preview");
  await page.waitForFunction(() => Number(document.querySelector<HTMLInputElement>("#seek")?.value) < 2);
  await page.click("#preview");
  await page.click("#gif");
  await page.click("#create");
  await page.click("#cancel");
  assert.match(await page.innerText('[role="status"]'), /Canceled/);
  assert(await page.isHidden("#download"));
  for (const name of ["calendar", "insights", "git"]) await page.check(`#${name}`);
  await page.screenshot({ path: "evidence/selected-390.png" });
  const data = await save(page, "gif", "evidence/recap.gif");
  assert(data.includes("NETSCAPE2.0"));
  assert(data.length < 5e6);
  assert.deepEqual(problems, []);
  await page.close();
}

async function mp4() {
  const { page, problems } = await open();
  await shareDemo(page);
  // Detection is asynchronous. The button is enabled or explains why it is not.
  await page.locator("#mp4:enabled,#mp4[title]").waitFor();
  if (!(await page.isEnabled("#mp4"))) {
    console.log("H.264 unavailable. Skipped MP4.");
    return page.close();
  }
  await page.click("#mp4");
  for (const name of ["calendar", "insights", "git"]) await page.check(`#${name}`);
  const data = await save(page, "mp4", "evidence/recap.mp4");
  assert(data.includes("avc1"));
  assert(data.indexOf("moov") < data.indexOf("mdat"));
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
  for (const name of ["calendar", "insights", "git"]) await page.uncheck(`#${name}`);
  await page.waitForFunction(() => Number(document.querySelector<HTMLInputElement>("#seek")?.value) < 3);
  await page.click("#create");
  await page.click("#download");
  assert.match(
    (await page.getAttribute("body", "data-video")) ?? "",
    /^video\/mp4:orca-wrapped-2026\.mp4:\d+$/,
  );
  await page.locator("#download").blur();
  for (const key of ["Space", "ArrowRight", "ArrowLeft"]) await page.keyboard.press(key);
  assert(await page.isVisible("#download"));
  assert.deepEqual(problems, []);
  await page.close();
}

// A host without video encoding, two reports that differ only in private text.
async function hostile(value: string) {
  const { page, problems } = await open();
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
  const report = sample(),
    y = report.years[0];
  report.years = [y];
  y.months = y.months.map(() => []);
  y.months[0] = [
    [value, 1200],
    ["claude-opus-5-6", 400],
    ["gpt-5.2-codex", 280],
  ];
  y.months[6] = [
    ["anthropic/claude-opus-5-6", 100],
    ["openai/gpt-5.2-codex", 200],
    ["claude-fable-5-2", 299],
  ];
  y.models = y.months.flat();
  y.categories.push([value, 4]);
  y.phrases = y.repos = [[value, 6]];
  if (!y.detail) throw Error("Missing detail");
  y.detail.projects.names[0] = value;
  y.detail.tasks.models[0] = value;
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
    assert(await page.isChecked("#insights"));
  }
  const data = await save(page, "gif", `evidence/privacy-${value}.gif`);
  assert.equal(await page.getAttribute("body", "data-shared"), null);
  await page.click("#send");
  assert.equal(
    await page.getAttribute("body", "data-shared"),
    `image/gif:${data.length}:${await page.inputValue("textarea")}`,
  );
  if (value === "PRIVATE") {
    // The same desktop bridge contract as the packaged panel, with a real GIF.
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
    await page.uncheck("#insights");
    await page.click("#create");
    await page.click("#download");
    assert.match(
      (await page.getAttribute("body", "data-save")) ?? "",
      /^image\/gif:orca-wrapped-2026\.gif:\d+$/,
    );
    await page.getByText("Saved.").waitFor();
  }
  assert.deepEqual(problems, []);
  await page.close();
  return data;
}

try {
  const [secret, hidden] = await Promise.all([hostile("SECRET"), hostile("PRIVATE"), gif(), mp4()]);
  assert(secret.equals(hidden), "A private value changed the GIF");
  console.log("Exports passed");
} finally {
  await browser.close();
}
