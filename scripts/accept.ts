import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { chromium, type Page } from "playwright";

import { sample } from "../src/demo";
import { edge } from "../src/pen";
import { Collection, type Report } from "../src/stats";
import { even, legacy, sidebar, sparse, sprinter, weekender } from "../tests/profiles";
import { crowdedHoles, cutAliases, lateReturn, oneDay, saturdays, tiedHour } from "../tests/skewed";

type Word = { text: string; box: [number, number, number, number]; size: number };
type Drawn = HTMLCanvasElement & { words?: Word[]; ink?: number; lost?: number };

mkdirSync("evidence", { recursive: true });
const { contributes } = await Bun.file("dist/wrapped/orca-plugin.json").json();
const panel = pathToFileURL(`dist/wrapped/${contributes.panels[0].entry}`).href;
const editorUrl = pathToFileURL(`dist/wrapped/${contributes.customEditors[0].entry}`).href;
const widths = [390, 1440];
const heightOf = (width: number) => (width < 1000 ? 844 : 900);
// Around the change between portrait and landscape art, and the sizes of small phones and panels.
const sizes = [
  [320, 568],
  [390, 667],
  [480, 600],
  [560, 750],
  [600, 750],
  [600, 800],
  [640, 750],
  [700, 800],
  [768, 780],
  [768, 1024],
  [820, 1180],
  [1024, 600],
  [1024, 768],
  // Short windows.
  [320, 480],
  [390, 520],
  [600, 520],
  [768, 520],
  [1440, 560],
];
const chapters = [
  "total",
  "handoff",
  "week",
  "project",
  "clock",
  "length",
  "task",
  "days",
  "numbers",
  "share",
];
const browser = await chromium.launch({ headless: true });

async function open(width: number, reducedMotion: "reduce" | "no-preference" = "reduce") {
  // A Japanese device must still get the English product.
  const page = await browser.newPage({
    viewport: { width, height: heightOf(width) },
    reducedMotion,
    offline: true,
    hasTouch: true,
    locale: "ja-JP",
  });
  page.setDefaultTimeout(5000);
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") problems.push(m.text());
  });
  page.on("request", (request) => {
    if (!request.url().startsWith("file:")) problems.push(`Outbound request ${request.url()}`);
  });
  await page.addInitScript(() => {
    localStorage.setItem("language", "ja");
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
    // Keep the type of the current frame, so its bounds and wording can be read back.
    const proto = CanvasRenderingContext2D.prototype,
      { fillText, fillRect } = proto;
    proto.fillRect = function (x, y, w, h) {
      if (!x && !y && w * this.getTransform().a >= this.canvas.width - 1 && this.globalAlpha === 1)
        Object.assign(this.canvas, { words: [], ink: 0, lost: 0 });
      else {
        const canvas = this.canvas as Drawn;
        if (!Number.isFinite(x + y + w + h)) canvas.lost = (canvas.lost ?? 0) + 1;
        else if (this.globalAlpha > 0.05) canvas.ink = (canvas.ink ?? 0) + 1;
      }
      fillRect.call(this, x, y, w, h);
    };
    proto.fillText = function (text, x, y) {
      const m = this.measureText(text),
        { a, d, e, f } = this.getTransform();
      if (this.globalAlpha > 0.05)
        (this.canvas as Drawn).words?.push({
          text,
          box: [
            (x - m.actualBoundingBoxLeft) * a + e,
            (y - m.actualBoundingBoxAscent) * d + f,
            (x + m.actualBoundingBoxRight) * a + e,
            (y + m.actualBoundingBoxDescent) * d + f,
          ],
          size: Number.parseFloat(this.font.match(/([\d.]+)px/)?.[1] ?? "0") * a,
        });
      fillText.call(this, text, x, y);
    };
  });
  await page.goto(panel);
  await page.locator(".home").waitFor();
  return { page, problems };
}
const sceneOf = (page: Page) => page.getAttribute("main", "data-scene");
const wordsOf = (page: Page, selector = "#art canvas") =>
  page.locator(selector).evaluate((c) => ((c as Drawn).words ?? []).map((w) => w.text).join("\n"));
const pixels = (page: Page, selector = "#art canvas") =>
  page.locator(selector).evaluate((c) => (c as HTMLCanvasElement).toDataURL());

// Every label must fit inside the artwork, stay clear of the others and remain readable.
async function checkArt(
  page: Page,
  name: string,
  { selector = "#art canvas", cut = false, ink = 0 } = {},
) {
  const faults = await page.locator(selector).evaluate(
    (element, { cut, ink }) => {
      const canvas = element as Drawn,
        words = canvas.words ?? [],
        ratio = canvas.width / canvas.clientWidth,
        found: string[] = [];
      // The gap between the artwork's edges and the nearest mark, in CSS pixels.
      if (canvas.closest("#art")) {
        const { width, height } = canvas,
          data = canvas.getContext("2d")?.getImageData(0, 0, width, height).data ?? [];
        const gap = { left: width, right: width, top: height, bottom: height };
        for (let i = 0; i < data.length; i += 4) {
          const away = Math.abs(data[i] - data[0]) + Math.abs(data[i + 1] - data[1]);
          if (away + Math.abs(data[i + 2] - data[2]) < 25) continue;
          const x = (i / 4) % width,
            y = Math.floor(i / 4 / width);
          gap.left = Math.min(gap.left, x);
          gap.right = Math.min(gap.right, width - 1 - x);
          gap.top = Math.min(gap.top, y);
          gap.bottom = Math.min(gap.bottom, height - 1 - y);
        }
        const wide = canvas.clientWidth >= 768;
        for (const [side, n] of Object.entries(gap)) {
          const least = wide && (side === "left" || side === "right") ? 32 : 16;
          if (n / ratio < least) found.push(`${side} margin is ${Math.round(n / ratio)} px`);
        }
      }
      if (words.length < 3) found.push("no type");
      if (canvas.lost) found.push(`${canvas.lost} marks without a place`);
      if ((canvas.ink ?? 0) < ink) found.push(`only ${canvas.ink} marks`);
      for (const [i, { text, box, size }] of words.entries()) {
        if (box[0] < -1 || box[1] < -1 || box[2] > canvas.width + 1 || box[3] > canvas.height + 1)
          found.push(`clipped: ${text}`);
        if (!cut && text.endsWith("…")) found.push(`cut: ${text}`);
        if (canvas.closest("#art") && size / ratio < 7.5) found.push(`small: ${text} ${size / ratio}`);
        for (const other of words.slice(i + 1)) {
          const w = Math.min(box[2], other.box[2]) - Math.max(box[0], other.box[0]),
            h = Math.min(box[3], other.box[3]) - Math.max(box[1], other.box[1]);
          if (w > 1 && h > 1) found.push(`overlap: ${text} / ${other.text}`);
        }
      }
      if (/[\u3040-\u30ff\u4e00-\u9fff]/.test(words.map((w) => w.text).join("")))
        found.push("Japanese label");
      return found;
    },
    { cut, ink },
  );
  assert.deepEqual(faults, [], `${name}: ${faults.join("; ")}`);
}
// Controls sit outside the artwork, on screen and in one row each.
async function checkChrome(page: Page, name: string) {
  const inset = edge(page.viewportSize()?.width ?? 0);
  const faults = await page.evaluate((inset) => {
    const found: string[] = [];
    if (document.documentElement.scrollWidth > innerWidth) found.push("horizontal overflow");
    if (document.querySelector("select")) found.push("select");
    if (document.getAnimations().length) found.push("animation");
    if (/[\u3040-\u30ff\u4e00-\u9fff]/.test(document.querySelector("main")?.textContent ?? ""))
      found.push("Japanese text");
    const art = document.querySelector("#art")?.getBoundingClientRect();
    for (const row of document.querySelectorAll("header,footer,aside"))
      for (const side of ["paddingLeft", "paddingRight"] as const)
        if (Math.abs(Number.parseFloat(getComputedStyle(row)[side]) - inset) > 0.5)
          found.push(`${row.localName} ${side} is not ${inset}`);
    for (const item of document.querySelectorAll<HTMLElement>("button,input,textarea,a,label")) {
      const box = item.getBoundingClientRect();
      if (!box.width) continue;
      if (box.left < 0 || box.right > innerWidth + 1) found.push(`off screen: ${item.id}`);
      if (art?.height && box.bottom > art.top + 1 && box.top < art.bottom - 1)
        found.push(`over artwork: ${item.id}`);
      if (item.matches("button") && item.scrollWidth > item.clientWidth + 1)
        found.push(`cut label: ${item.id}`);
    }
    return found;
  }, inset);
  assert.deepEqual(faults, [], `${name}: ${faults.join("; ")}`);
}
// The numbers are plain text. They must be readable to the last row and cut nothing.
async function checkNumbers(page: Page, name: string) {
  const faults = await page.locator("#numbers").evaluate((section) => {
    const found: string[] = [];
    if (section.scrollWidth > section.clientWidth) found.push("horizontal overflow");
    if (section.querySelectorAll("li").length < 6) found.push("missing measures");
    for (const item of section.querySelectorAll<HTMLElement>("li b,li small,dt,dd,h2")) {
      if (item.scrollWidth > item.clientWidth + 1 && getComputedStyle(item).display !== "inline")
        found.push(`cut: ${item.textContent}`);
      if (Number.parseFloat(getComputedStyle(item).fontSize) < 13)
        found.push(`small: ${item.textContent}`);
    }
    section.scrollTop = section.scrollHeight;
    const last = section.querySelector("div > section:last-child")?.getBoundingClientRect(),
      box = section.getBoundingClientRect();
    if (!last || last.bottom > box.bottom + 1) found.push("the last list is out of reach");
    section.scrollTop = 0;
    return found;
  });
  assert.deepEqual(faults, [], `${name}: ${faults.join("; ")}`);
}
async function openFile(page: Page, data: unknown) {
  if (await page.locator("#home").isVisible()) await page.click("#home");
  const picker = page.waitForEvent("filechooser");
  await page.click("#pick");
  await (await picker).setFiles({
    name: "local.wrapped",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(data)),
  });
}
async function walk(page: Page, name: string, demo = false) {
  const seen: string[] = [];
  for (;;) {
    const key = (await sceneOf(page)) ?? "";
    seen.push(key);
    await checkChrome(page, `${name} ${key}`);
    if (key === "share") return seen;
    if (key === "numbers") await checkNumbers(page, `${name} ${key}`);
    else
      await checkArt(page, `${name} ${key}`, {
        cut: name === "crowded",
        ink: demo && ["total", "days"].includes(key) ? 256 : 0,
      });
    await page.click("#next");
  }
}

async function story(width: number) {
  const { page, problems } = await open(width);
  const shot = (name: string) => page.screenshot({ path: `evidence/${name}-${width}.png` });
  assert.equal(await page.getAttribute("html", "lang"), "en");
  await page.locator(".brand img").evaluate((img) => (img as HTMLImageElement).decode());
  await checkChrome(page, "home");
  await shot("home");

  // With several years, the choice comes before playback and stays reachable.
  await page.click("#demo");
  assert.deepEqual(await page.locator("[data-year] b").allInnerTexts(), ["2026", "2025"]);
  await checkChrome(page, "years");
  await shot("years");
  await page.click("[data-year='1']");
  assert.match(await wordsOf(page), /^2025$/m);
  await page.click("#back");
  await page.click("[data-year='0']");
  assert.match(await wordsOf(page), /^2,065$/m);
  assert.match(await wordsOf(page), /^prompts on 256 active days\.$/m);
  await page.click("#home");
  await page.locator("[data-year='0']").waitFor();
  await page.click("[data-year='0']");

  for (const [i, key] of chapters.entries()) {
    assert.equal(await sceneOf(page), key);
    await checkChrome(page, key);
    await shot(key);
    if (key === "share") break;
    if (key === "numbers") {
      await checkNumbers(page, key);
      await page.click("#next");
      continue;
    }
    await checkArt(page, key, { ink: ["total", "days"].includes(key) ? 256 : 0 });
    const spoken = await page.locator(".spoken").innerText();
    assert(spoken.length > 20 && (await page.getAttribute("#art canvas", "aria-label")));
    if (key === "days") {
      const still = await pixels(page);
      await page.fill("#day", "19");
      assert.match(await page.locator("output").innerText(), /^Jan 20: /);
      assert.notEqual(await pixels(page), still);
      const before = await page.locator("output").innerText();
      const box = await page.locator("#art canvas").boundingBox();
      assert(box);
      await page.mouse.click(box.x + box.width * 0.8, box.y + box.height * 0.7);
      assert.notEqual(await page.locator("output").innerText(), before);
    }
    await page.click("#next");
    if (i === 0) {
      await page.keyboard.press("ArrowLeft");
      assert.equal(await sceneOf(page), "total");
      await page.locator("#play").click();
      await page.getByRole("button", { name: "Pause", exact: true }).click();
      await page.evaluate(() => {
        const swipe = (type: string, x: number) => {
          const t = new Touch({ identifier: 1, target: document.body, clientX: x });
          document
            .querySelector("#art canvas")
            ?.dispatchEvent(new TouchEvent(type, { bubbles: true, touches: [t], changedTouches: [t] }));
        };
        swipe("touchstart", 300);
        swipe("touchend", 40);
      });
    }
  }

  // Someone who opens the page of numbers by keyboard sees where the focus went.
  await page.click("#home");
  await page.click("[data-year='0']");
  await page.focus("#all");
  await page.keyboard.press("Enter");
  assert.equal(await sceneOf(page), "numbers");
  const ring = await page.locator("#numbers").evaluate((section) => {
    const { outlineStyle, outlineWidth } = getComputedStyle(section);
    return [document.activeElement === section, outlineStyle, outlineWidth];
  });
  assert.deepEqual(ring, [true, "solid", "3px"]);
  await page.click("#next");

  // Create is within reach without scrolling, and Replay does not compete with it.
  assert(!(await page.getAttribute("#next", "class"))?.includes("primary"));
  const create = await page.locator("#create").boundingBox();
  assert(create && create.y + create.height < heightOf(width), "Create is below the first screen");
  assert.equal(await page.locator(".extras :checked").count(), 0);
  assert.equal(await page.getAttribute("body", "data-url"), null);
  await checkArt(page, "card", { selector: "#share canvas", ink: 256 });
  await page.click("#png");
  await page.locator("#download").waitFor();
  const download = page.waitForEvent("download");
  await page.click("#download");
  const path = `evidence/poster-${width}.png`;
  await (await download).saveAs(path);
  const png = readFileSync(path);
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1080, 1350]);
  assert.equal((await pixels(page, "#share canvas")).split(",")[1], png.toString("base64"));
  await page.click("#copy");
  const copy = (await page.getAttribute("body", "data-copy")) ?? "";
  assert.match(copy, /^\[Demo\] Orca Wrapped 2026\n2,065 prompts · 256 active days · 18-day streak\n/);
  await page.click("#compose");
  const url = new URL((await page.getAttribute("body", "data-url")) ?? "");
  assert.equal(url.hostname, "x.com");
  assert.deepEqual([...url.searchParams], [["text", copy]]);
  await page.click("#next");
  assert.equal(await sceneOf(page), "total");

  assert.deepEqual(problems, []);
  await page.close();
  console.log(width, "story passed");
}

const fitted = (page: Page) =>
  page.waitForFunction(() => {
    const canvas = document.querySelector<HTMLCanvasElement>("#art canvas");
    return (
      canvas &&
      Math.abs(canvas.width - canvas.clientWidth * devicePixelRatio) <= 1 &&
      Math.abs(canvas.height - canvas.clientHeight * devicePixelRatio) <= 1
    );
  });
async function resized(list: number[][]) {
  const { page, problems } = await open(390);
  await page.click("#demo");
  await page.click("[data-year='0']");
  for (const [width, height] of list) {
    await page.setViewportSize({ width, height });
    if ((await sceneOf(page)) === "share") await page.click("#next");
    await fitted(page);
    assert.deepEqual(await walk(page, `demo at ${width}x${height}`, true), chapters);
  }
  assert.deepEqual(problems, []);
  await page.close();
}

// Pause holds the frame it was pressed on, and Play continues from that frame.
async function pause() {
  const { page, problems } = await open(390, "no-preference");
  const press = () => page.locator("#play").dispatchEvent("click");
  const hold = async (name: string) => {
    // Read the frame in the same task as the click, before any other frame can be drawn.
    const [before, after] = await page.evaluate(() => {
      const canvas = document.querySelector("#art canvas") as HTMLCanvasElement,
        frame = canvas.toDataURL();
      document.querySelector<HTMLElement>("#play")?.click();
      return [frame, canvas.toDataURL()];
    });
    assert.equal(await page.innerText("#play"), "Play");
    assert(before === after, `${name}: Pause changed the frame`);
    await page.waitForTimeout(400);
    assert((await pixels(page)) === before, `${name}: the frame moved while paused`);
    return before;
  };
  await page.click("#demo");
  await page.click("[data-year='0']");
  await page.waitForTimeout(4500);
  const settled = await pixels(page);
  await press();
  await page.waitForTimeout(300);
  assert((await pixels(page)) === settled, "Play restarted a finished scene");
  assert((await hold("finished scene")) === settled);

  // Stop halfway through a reveal, resume, and end on the same picture as an uninterrupted one.
  await page.click("#next");
  await press();
  await page.waitForTimeout(500);
  const half = await hold("reveal");
  await press();
  await page.waitForTimeout(100);
  const next = await pixels(page);
  assert(next !== half, "Play did not continue the reveal");
  await page.waitForTimeout(1500);
  await hold("resumed scene");
  const whole = await wordsOf(page);
  assert.match(whole, /^Jun–Dec$/m);
  assert.equal(await sceneOf(page), "handoff");

  // An inspected day survives Pause, and reading time carries over instead of starting again.
  while ((await sceneOf(page)) !== "days") await page.click("#next");
  await page.fill("#day", "19");
  await press();
  await page.waitForTimeout(5000);
  await hold("inspected day");
  assert.match(await page.locator("output").innerText(), /^Jan 20: /);
  await press();
  const start = Date.now();
  await page.locator('main[data-scene="numbers"]').waitFor();
  assert(Date.now() - start < 4500, "Play started the reading time again");
  // The numbers are for reading, so playback ends there.
  assert(await page.isHidden("#play"));
  assert.deepEqual(problems, []);
  await page.close();
  console.log("Pause passed");
}

const single = (report: Report) => ({ ...report, years: report.years.slice(0, 1) });
function session() {
  const c = new Collection();
  c.add({ date: new Date(2024, 1, 29), session: "one" });
  return c.report("history");
}
function large() {
  const report = session(),
    y = report.years[0];
  delete y.detail;
  y.total = y.days[59] = 654321;
  y.hours = y.hours.map((n) => (n ? 654321 : 0));
  return report;
}
// Long names, big counts, older Japanese labels and no monthly model data in a single year.
function crowded() {
  const report = sample(),
    y = report.years[0],
    by = 37;
  delete y.detail;
  report.years = [y];
  report.truncated = true;
  y.total *= by;
  y.days = y.days.map((n) => n * by);
  y.hours = y.hours.map((n) => n * by);
  y.models = [
    ["claude-opus-5-6", 43068],
    ["vendor/some-long-private-model-name-2026-preview", 34114],
    ["GPT-5.1-Codex-Max", 14541],
  ];
  y.months = y.months.map(() => []);
  y.categories = y.categories.map(([name, n], i) => [i ? name : "実装", n * by]);
  y.repos = Array.from({ length: 9 }, (_, i) => [`a-very-long-repository-name-${i}`, 4000 - i * 430]);
  y.phrases = [
    ["〜してください", 900],
    ["〜できる？", 20],
  ];
  y.longest = 4900;
  y.commits = 12345;
  y.prs = 0;
  return report;
}
// The contrasting synthetic years of the unit tests, on real type at the sizes that differ most.
async function contrasts(list: [string, Report][]) {
  const { page, problems } = await open(390);
  for (const [name, report] of list)
    for (const [width, height] of [
      [320, 480],
      [390, 844],
      [768, 780],
      [1024, 600],
      [1440, 900],
    ]) {
      await page.setViewportSize({ width, height });
      await openFile(page, report);
      await page.locator(".playing").waitFor();
      await fitted(page);
      const seen = await walk(page, `${name} at ${width}x${height}`);
      if (width === 390) console.log(name, seen.join(" "));
      assert.deepEqual([seen[0], ...seen.slice(-3)], ["total", "days", "numbers", "share"]);
      await sampleFilm(page, name);
    }
  assert.deepEqual(problems, []);
  await page.close();
}
function everyDay() {
  const report = sample(),
    y = report.years[0];
  delete y.detail;
  report.years = [y];
  y.days = y.days.map(() => 8);
  y.total = 8 * 365;
  y.hours = y.hours.map((_, i) => (i < 16 ? 122 : 121));
  y.commits = null;
  y.prs = 3;
  y.longest = 2;
  return report;
}
async function sampleFilm(page: Page, name: string) {
  for (const id of ["calendar", "insights", "git"])
    if (await page.locator(`#${id}`).isVisible()) await page.check(`#${id}`);
  const first = await seek(page, 0);
  // The end of each chapter, with every mark in place.
  for (const seconds of [2.7, 5.1, 7.5, 9.9, 12.3, 15]) {
    await seek(page, seconds);
    await checkArt(page, `${name} film at ${seconds} s`, {
      selector: "#share canvas",
      cut: name === "crowded",
    });
  }
  // The last frame equals the first, so the loop has no cut.
  assert.equal(await seek(page, 15), first);
}
async function seek(page: Page, seconds: number) {
  await page.fill("#seek", String(seconds));
  return pixels(page, "#share canvas");
}

async function states(width: number) {
  const { page, problems } = await open(width);
  const reports: [string, Report, RegExp][] = [
    ["session", session(), /^1 session start ·/m],
    ["large", large(), /^654,321 session starts ·/m],
    ["crowded", crowded(), /Partial 2026\n76,405 prompts .*\nRetrieval limit reached/],
    ["every day", everyDay(), /365 active days · 365-day streak/],
  ];
  for (const [name, report, caption] of reports) {
    await openFile(page, report);
    // A single year needs no choice.
    await page.locator(".playing").waitFor();
    assert.equal(await page.innerText("#home"), "Home");
    await walk(page, name);
    assert.match(await page.inputValue("textarea"), caption);
    await sampleFilm(page, name);
  }
  assert(!/Partial/.test(await wordsOf(page, "#share canvas")));

  const secret = sample(),
    y = secret.years[0];
  secret.years = [y];
  const cards: string[] = [];
  for (const value of ["PRIVATE_NAME<img src=x>", "SECRET_VALUE"]) {
    y.repos = y.models = y.phrases = [[value, 1]];
    y.categories = [[value, 1]];
    if (y.detail) {
      y.detail.projects.names[0] = value;
      y.detail.tasks.models[0] = value;
    }
    y.months = y.months.map(() => [[value, 1]]);
    secret.zone = value;
    await openFile(page, secret);
    await page.click("#jump");
    assert(!/PRIVATE|SECRET/.test(await page.inputValue("textarea")));
    for (const id of ["calendar", "insights", "git"]) await page.check(`#${id}`);
    let frames = "";
    for (let seconds = 0; seconds <= 15; seconds += 0.5) frames += await seek(page, seconds);
    cards.push(frames);
  }
  assert(cards[0] === cards[1], "A private value changed the film");

  await page.click("#home");
  const invalid = page.waitForEvent("filechooser");
  await page.click("#pick");
  await (await invalid).setFiles({
    name: "bad.wrapped",
    mimeType: "application/json",
    buffer: Buffer.from("{}"),
  });
  await page.getByText(/4 MB/).waitFor();
  await desktop(page, width);
  assert.deepEqual(problems, []);
  await page.close();
  console.log(width, "states passed");
}

async function desktop(page: Page, width: number) {
  const history = session();
  history.truncated = true;
  const editor = sample();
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
            saveAs: async (file: { data: ArrayBuffer; mimeType: string; suggestedName: string }) => {
              if (
                !navigator.userActivation.isActive ||
                file.mimeType !== "image/png" ||
                file.suggestedName !== "orca-wrapped-2024.png"
              )
                throw Error();
              const url = await new Promise<string>((resolve) => {
                const reader = new FileReader();
                reader.onload = () => resolve(String(reader.result));
                reader.readAsDataURL(new Blob([file.data], { type: file.mimeType }));
              });
              const canvas = document.querySelector<HTMLCanvasElement>("#share canvas");
              document.body.dataset.saved = String(url === canvas?.toDataURL());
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
    { data: history, editor, editorUrl },
  );
  await page.goto(panel);
  await page.locator(".playing").waitFor();
  assert.match(await wordsOf(page), /session start\s+on 1 active day\./);
  await page.click("#jump");
  assert.equal(await page.getAttribute("body", "data-intent"), null);
  assert.equal(await page.getAttribute("body", "data-saved"), null);
  await page.screenshot({ path: `evidence/capped-${width}.png` });
  assert.match(await wordsOf(page, "#share canvas"), /^Partial 2024$/m);
  assert.match(await wordsOf(page, "#share canvas"), /^Retrieval limit reached$/m);
  await page.click("#png");
  await page.click("#download");
  await page.locator('body[data-saved="true"]').waitFor();
  await page.click("#compose");
  await page.getByText(/Could not open X/).waitFor();
  await page.click("#compose");
  await page.getByText(/Draft opened/).waitFor();
  const draft = new URL((await page.getAttribute("body", "data-intent")) ?? "");
  assert.equal(draft.origin + draft.pathname, "https://x.com/intent/tweet");
  assert.equal(draft.searchParams.get("text"), await page.inputValue("textarea"));
  assert.match(draft.searchParams.get("text") ?? "", /Partial 2024.*Retrieval limit reached/s);
  await page.click("#home");
  await page.locator("#reload").click();
  await page.locator(".playing").waitFor();
  await page.goto(editorUrl);
  await page.click("[data-year='0']");
  assert.match(await wordsOf(page), /^2,065$/m);
}

try {
  // Each run has its own page, so all of them can share the time. Names given as arguments pick some.
  const half = Math.ceil(sizes.length / 2),
    picked = process.argv.slice(2);
  const groups: Record<string, () => Promise<void>[]> = {
    story: () => widths.map(story),
    states: () => widths.map(states),
    sizes: () => [resized(sizes.slice(0, half)), resized(sizes.slice(half))],
    contrasts: () => [
      contrasts([
        ["weekender", weekender()],
        ["sprinter", sprinter()],
      ]),
      contrasts([
        ["sidebar", sidebar()],
        ["even", even()],
        ["sparse", sparse()],
        ["0.3.1 report", single(legacy(sample()))],
      ]),
      contrasts([
        ["one day", oneDay()],
        ["blank months", crowdedHoles()],
        ["late return", lateReturn()],
      ]),
      contrasts([
        ["saturdays", saturdays()],
        ["tied hour", tiedHour()],
        ["cut lists", cutAliases()],
      ]),
    ],
  };
  const wanted = (name: string) => !picked.length || picked.includes(name);
  const runs = await Promise.allSettled(
    Object.entries(groups).flatMap(([name, run]) => (wanted(name) ? run() : [])),
  );
  // Pause stops a reveal partway by the clock, so it runs without the other pages.
  if (wanted("pause")) runs.push(...(await Promise.allSettled([pause()])));
  // Report every failing run, not only the first.
  const failed = runs.flatMap((run) => (run.status === "rejected" ? [run.reason] : []));
  for (const error of failed) console.error(error instanceof Error ? error.message : error);
  assert.equal(failed.length, 0, `${failed.length} runs failed`);
  console.log(picked.length ? picked.join(", ") : "Every run", "passed");
} finally {
  await browser.close();
}
