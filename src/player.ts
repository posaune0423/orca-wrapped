import { sample } from "./demo";
import { monthOf } from "./findings";
import { count, fmt } from "./labels";
import { facts, type Table, tables } from "./numbers";
import { frameFor, seasons } from "./pen";
import { schema } from "./report";
import { period, unitName } from "./share";
import { loadType, Stage } from "./stage";
import { daysIn, type Report } from "./stats";
import { dayLabel, type Scene, scenesFor } from "./story";
import { studio } from "./studio";

declare global {
  interface Window {
    orca?: {
      files?: {
        saveAs(options: {
          suggestedName: string;
          mimeType: string;
          data: ArrayBuffer;
        }): Promise<{ status: string }>;
      };
      shell?: { openExternal(url: string): Promise<{ opened: boolean }> };
      plugin: { request(key: string): Promise<unknown> };
      document?: { get(): Promise<{ content: { text: string } }> };
    };
  }
}
const main = document.querySelector("main") as HTMLElement;
const icon = document.querySelector("body > img") as HTMLImageElement;
icon.remove();
icon.alt = "";
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const pace = 1700,
  dwell = 7500;
const html = (s: string) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const byId = <T extends HTMLElement = HTMLButtonElement>(id: string) =>
  document.getElementById(id) as T | null;

let report: Report | undefined;
let demo = false;
let generation = 0;
let dispose: (() => void) | undefined;
function leave() {
  dispose?.();
  dispose = undefined;
}

function scope(data: Report) {
  const history = data.source === "history";
  return (
    [
      history ? "Recent session starts" : "Local prompts",
      data.zone,
      data.truncated ? "Retrieval limit reached" : "Available records",
      data.undated && `Undated: ${data.undated}`,
      data.skipped && `${history ? "Unmatched workspaces" : "Unreadable"}: ${data.skipped}`,
      history && "May include automation",
    ]
      .filter(Boolean)
      // The dot stays with the item before it when the line wraps.
      .join("\u00a0· ")
  );
}

type Note = "empty" | "file" | "error" | "";
const notes = {
  empty: "No dated activity was found.",
  file: "Choose a valid .wrapped file up to 4 MB.",
  error: "Could not open history. Try a report or the demo.",
};
function home(note: Note = "") {
  generation++;
  leave();
  const years = report?.years ?? [];
  const listed = years.length > 0 && note !== "error" && note !== "file";
  const message = note ? notes[note] + (note === "empty" && report ? ` ${scope(report)}` : "") : "";
  main.className = "home";
  main.innerHTML = `<header><span class="brand"><strong>Orca Wrapped</strong></span><small>Runs on this device only</small></header>
 <section class="${listed ? "years" : "welcome"}">${
   listed && report
     ? `<h1>${years.length > 1 ? "Choose a year" : "Your year is ready"}</h1>${demo ? "<p>Synthetic demo data</p>" : ""}<ul>${years
         .map(
           (y, i) =>
             `<li><button data-year="${i}" aria-label="Play ${y.year}"><b>${y.year}</b><span>${count(y.total, unitName(report?.source === "history"))}</span><canvas width="1200" height="90"></canvas></button></li>`,
         )
         .join("")}</ul>`
     : `<div><h1>What changed in your year with AI?</h1><p role="status">${html(message)}</p><p>For prompts and models, run <code>bun import.js</code> in the extracted folder, then open your report.</p></div>${blankYear()}`
 }</section>
 <footer>${window.orca ? '<button id="reload">Reload history</button>' : ""}<button id="demo">Try demo</button><button class="primary" id="pick">Open .wrapped</button></footer>`;
  main.querySelector(".brand")?.prepend(icon);
  // One scale for every year: the same length of ink is the same number of records.
  const most = Math.max(...years.map((y) => y.total));
  for (const [i, canvas] of [...main.querySelectorAll("li canvas")].entries()) {
    const ctx = (canvas as HTMLCanvasElement).getContext("2d");
    if (!ctx) continue;
    let x = 0;
    for (const [day, n] of years[i].days.entries()) {
      const width = (n / most) * 1200;
      ctx.fillStyle = seasons[monthOf(years[i].year, day)];
      ctx.fillRect(x, 0, width * 0.86, 90);
      x += width;
    }
  }
}
// A year without ink. Nothing here is measured, so every day has the same thin line.
function blankYear() {
  const days = daysIn(new Date().getFullYear());
  let lines = "";
  for (let d = 0; d < days; d++) lines += `<rect x="${d * 2}" width="0.7" height="400"/>`;
  return `<svg aria-hidden="true" preserveAspectRatio="none" viewBox="0 0 ${days * 2} 400">${lines}</svg>`;
}

function list({ title, note, rows }: Table) {
  const high = Math.max(...rows.map((r) => r[1]), 1);
  return `<section><h2>${html(title)}</h2>${note ? `<p>${html(note)}</p>` : ""}<dl>${rows
    .map(
      ([name, n]) =>
        `<div style="--share:${((100 * n) / high).toFixed(1)}%"><dt>${html(name)}</dt><dd>${fmt(n)}</dd></div>`,
    )
    .join("")}</dl></section>`;
}
const numbers = (y: Report["years"][number], history: boolean) =>
  `<h1>${y.year} in numbers</h1><ul>${facts(y, history)
    .map(
      ({ name, value, detail }) =>
        `<li><span>${html(name)}</span><b>${html(value)}</b><small>${html(detail ?? "")}</small></li>`,
    )
    .join("")}</ul><div>${tables(y).map(list).join("")}</div>`;

function show(data: unknown, isDemo = false) {
  report = schema.parse(data);
  demo = isDemo;
  if (!report.years.length) home("empty");
  else if (report.years.length > 1) home();
  else play(0);
}

function play(selected: number) {
  if (!report) return;
  generation++;
  leave();
  const data = report,
    y = data.years[selected];
  const scenes = scenesFor(y, data.source === "history");
  const all = scenes.length,
    share = all + 1;
  let page = 0,
    playing = false,
    timer = 0,
    frame = 0,
    // Where the scene stands: its reveal from 0 to 1, then its reading time.
    beat = 1,
    left = dwell,
    since = 0,
    day: number | undefined,
    stage: Stage | undefined,
    from: Scene | undefined,
    closeStudio: (() => void) | undefined;

  main.className = "playing";
  main.innerHTML = `<header><ol aria-hidden="true">${"<li></li>".repeat(share + 1)}</ol><button id="play"></button></header>
 <section id="art"><canvas role="img"></canvas><div class="spoken" aria-live="polite"></div></section>
 <section id="numbers" tabindex="-1"></section>
 <section id="share"></section>
 <aside><span>${html(scope(data))}</span><label hidden><input id="day" aria-label="Inspect a day" type="range" min="0" max="${y.days.length - 1}"><output for="day"></output></label><button id="all">All numbers</button><button id="home"></button></aside>
 <footer><button id="back">Back</button><button class="primary" id="next"></button><button id="jump">Share</button></footer>`;
  const art = byId<HTMLElement>("art") as HTMLElement,
    canvas = art.querySelector("canvas") as HTMLCanvasElement,
    spoken = art.querySelector(".spoken") as HTMLElement,
    slider = byId<HTMLInputElement>("day") as HTMLInputElement,
    output = main.querySelector("output") as HTMLOutputElement;
  const homeButton = byId("home") as HTMLButtonElement;
  homeButton.textContent = data.years.length > 1 ? "All years" : "Home";

  function paint() {
    if (page < all) stage?.draw(scenes[page].plate, beat, from?.plate, day);
  }
  // Runs the reveal from wherever it stands.
  function animate() {
    cancelAnimationFrame(frame);
    if (motion.matches) beat = 1;
    if (beat >= 1) return paint();
    const speed = scenes[page].plate.pace ?? pace,
      start = performance.now() - beat * speed;
    const tick = (now: number) => {
      beat = Math.min(1, Math.max(0, now - start) / speed);
      paint();
      if (beat < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  }
  function complete() {
    cancelAnimationFrame(frame);
    beat = 1;
    paint();
  }
  function wait() {
    window.clearTimeout(timer);
    since = performance.now();
    timer = window.setTimeout(() => {
      playing = page + 1 < all;
      go(page + 1, scenes[page]);
    }, left);
  }
  function label() {
    (byId("play") as HTMLButtonElement).textContent = playing ? "Pause" : "Play";
  }
  function resize() {
    const { clientWidth, clientHeight } = art;
    if (!clientWidth || !clientHeight) return;
    const ratio = Math.min(3, Math.max(1, devicePixelRatio));
    canvas.width = Math.round(clientWidth * ratio);
    canvas.height = Math.round(clientHeight * ratio);
    stage = new Stage(
      canvas,
      frameFor(clientWidth, clientHeight),
      { year: period({ year: y.year, truncated: data.truncated }), demo },
      icon,
    );
    paint();
  }
  function inspect(index: number) {
    day = index;
    slider.value = String(index);
    output.value = dayLabel(y, index);
    slider.setAttribute("aria-valuetext", output.value);
  }
  function go(next: number, previous?: Scene) {
    window.clearTimeout(timer);
    cancelAnimationFrame(frame);
    closeStudio?.();
    closeStudio = undefined;
    page = next;
    from = previous;
    day = undefined;
    const last = page === share,
      text = page === all,
      scene = scenes[page];
    main.classList.toggle("sharing", last);
    main.classList.toggle("reading", text);
    [...main.querySelectorAll("ol li")].forEach((item, i) => {
      item.className = i < page ? "past" : i === page ? "now" : "";
    });
    const next_ = byId("next") as HTMLButtonElement;
    next_.textContent = last ? "Replay" : "Next";
    next_.classList.toggle("primary", !last);
    (byId("jump") as HTMLButtonElement).hidden = last;
    label();
    (byId("play") as HTMLButtonElement).hidden = last || text;
    (byId("all") as HTMLButtonElement).hidden = text;
    main.dataset.scene = last ? "share" : text ? "numbers" : scene.key;
    const calendar = scene?.key === "days";
    (main.querySelector("aside label") as HTMLElement).hidden = !calendar;
    (main.querySelector("aside span") as HTMLElement).hidden = calendar;
    if (last) {
      closeStudio = studio(byId<HTMLElement>("share") as HTMLElement, y, data, demo, icon);
      return;
    }
    (byId("share") as HTMLElement).textContent = "";
    if (text) {
      const section = byId<HTMLElement>("numbers") as HTMLElement;
      section.innerHTML = numbers(y, data.source === "history");
      section.scrollTop = 0;
      section.focus();
      return;
    }
    if (calendar) {
      const high = y.days.indexOf(Math.max(...y.days));
      inspect(high);
      day = undefined;
    }
    const words = [scene.title, scene.copy, scene.detail].filter(Boolean);
    canvas.setAttribute("aria-label", words.join(" "));
    spoken.innerHTML = `<h1>${html(scene.title)}</h1>${words
      .slice(1)
      .map((text) => `<p>${html(text)}</p>`)
      .join("")}`;
    beat = 0;
    left = dwell + (scene.plate.pace ?? pace) - pace;
    animate();
    if (playing) wait();
  }
  const move = (next: number) => {
    playing = false;
    go(next, next < all && next > 0 ? scenes[page] : undefined);
  };
  homeButton.onclick = () => home();
  (byId("play") as HTMLButtonElement).onclick = () => {
    // The scene stays as it is. Pause holds the frame and Play continues from it.
    playing = !playing;
    label();
    if (playing) {
      animate();
      wait();
      return;
    }
    window.clearTimeout(timer);
    cancelAnimationFrame(frame);
    left = Math.max(0, left - (performance.now() - since));
  };
  (byId("next") as HTMLButtonElement).onclick = () => move(page === share ? 0 : page + 1);
  (byId("back") as HTMLButtonElement).onclick = () => (page ? move(page - 1) : home());
  (byId("jump") as HTMLButtonElement).onclick = () => move(share);
  (byId("all") as HTMLButtonElement).onclick = () => move(all);
  slider.oninput = () => {
    inspect(Number(slider.value));
    complete();
  };
  canvas.onclick = (event) => {
    if (scenes[page]?.key !== "days") return;
    const box = canvas.getBoundingClientRect();
    const index = stage?.pick(
      scenes[page].plate,
      (event.clientX - box.left) / box.width,
      (event.clientY - box.top) / box.height,
    );
    if (index === undefined) return;
    inspect(index);
    complete();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(art);
  resize();
  dispose = () => {
    window.clearTimeout(timer);
    cancelAnimationFrame(frame);
    observer.disconnect();
    closeStudio?.();
  };
  go(0);
}

const picker = document.createElement("input");
picker.type = "file";
picker.accept = ".wrapped";
picker.onchange = async () => {
  const file = picker.files?.[0];
  if (!file) return;
  picker.value = "";
  try {
    if (file.size > 4e6) throw Error();
    show(JSON.parse(await file.text()));
  } catch {
    home("file");
  }
};
main.addEventListener("click", (e) => {
  const button = (e.target as HTMLElement).closest("button");
  if (button?.dataset.year) play(Number(button.dataset.year));
  else if (button?.id === "reload") void start();
  else if (button?.id === "demo") show(sample(), true);
  else if (button?.id === "pick") picker.click();
});
document.addEventListener("keydown", (e) => {
  const target = e.target instanceof HTMLElement ? e.target : undefined;
  if (target?.matches("input,select,textarea") || !main.classList.contains("playing")) return;
  const space = e.code === "Space" && !target?.matches("button");
  // The numbers page scrolls with Space, like any text.
  if (main.classList.contains("reading") && space) return;
  if (main.classList.contains("sharing")) {
    const preview = main.querySelector<HTMLButtonElement>(".transport:not([hidden]) #preview");
    if (space && preview) {
      e.preventDefault();
      preview.click();
    }
    return;
  }
  const id = e.key === "ArrowRight" ? "next" : e.key === "ArrowLeft" ? "back" : space ? "play" : "";
  if (id) {
    e.preventDefault();
    byId(id)?.click();
  }
});
let swipe: number | undefined;
main.addEventListener(
  "touchstart",
  (e) => {
    swipe = (e.target as HTMLElement).closest("#art") ? e.touches[0]?.clientX : undefined;
  },
  { passive: true },
);
main.addEventListener("touchend", (e) => {
  if (swipe === undefined) return;
  const delta = e.changedTouches[0].clientX - swipe;
  swipe = undefined;
  if (Math.abs(delta) > 60) byId(delta < 0 ? "next" : "back")?.click();
});
async function start() {
  const current = ++generation;
  const host = window.orca;
  if (!host) return home();
  main.className = "loading";
  main.textContent = "Loading history…";
  try {
    const data = host.document
      ? JSON.parse((await host.document.get()).content.text)
      : await host.plugin.request("wrapped.history");
    if (current === generation) show(data);
  } catch {
    if (current === generation) home("error");
  }
}
// Canvas type is measured on first use, so the face has to be ready before a story starts.
void Promise.allSettled([loadType(), icon.decode()]).then(start);
