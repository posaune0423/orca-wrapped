import { type Language, words } from "./language";
import { ocean } from "./art";
import { sample } from "./demo";
import { schema } from "./report";
import { caption, intent, poster, summary } from "./share";
import type { Report } from "./stats";
import { dayLabel, fmt, html, scenesFor } from "./story";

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
let report: Report;
let lang: Language = "en";
const tr = (en: string, ja: string) => words(lang)(en, ja);
const icon = document.querySelector("body > img") as HTMLImageElement;
icon.remove();
const brand = "<strong>WRAPPED</strong>";
function selector(id: string, label: string, options: string) {
  return `<label class="choice"><select id="${id}" aria-label="${label}">${options}</select><svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12"><path d="M2 4L6 8L10 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></label>`;
}
const language = () =>
  selector(
    "language",
    tr("Language", "言語"),
    `<option value="en" ${lang === "en" ? "selected" : ""}>EN</option><option value="ja" ${lang === "ja" ? "selected" : ""}>日本語</option>`,
  );
function scope(data: Report) {
  const history = data.source === "history";
  return [
    data.truncated
      ? tr("Retrieval limit reached", "取得上限あり")
      : tr("Available records", "一部の記録"),
    data.undated && tr(`Undated: ${data.undated}`, `日時不明${data.undated}件`),
    data.skipped &&
      `${history ? tr("Unmatched workspaces", "作業場所不明") : tr("Unreadable", "読み取り不可")} · ${data.skipped}`,
    history && tr("May include automation", "自動実行を含む場合あり"),
  ]
    .filter(Boolean)
    .join(" · ");
}
type Note = "empty" | "file" | "error" | "";
let homeNote: Note = "";
let demo = false;
let generation = 0;
let selected = 0;
let page = 0;
let playing = false;
let timer: number | undefined;
const motion = matchMedia("(prefers-reduced-motion: reduce)");
function reset() {
  window.clearTimeout(timer);
  playing = false;
  selected = page = 0;
}
function show(data: unknown, isDemo = false) {
  reset();
  report = schema.parse(data);
  demo = isDemo;
  if (!report.years.length) return home("empty");
  render();
}
function home(note: Note = "") {
  generation++;
  reset();
  homeNote = note;
  const message =
    note === "empty"
      ? tr("No dated activity. ", "日付のある記録がありません。") + scope(report)
      : note === "file"
        ? tr("Choose a valid .wrapped file up to 4 MB.", "4MB以内の.wrappedファイルを選んでください。")
        : note === "error"
          ? tr(
              "Could not open history. Try a report or the demo.",
              "履歴を開けませんでした。ローカル集計かデモをお試しください。",
            )
          : "";
  main.className = "blue";
  main.innerHTML = `<header><div class="brand">${brand}</div><span>${tr("LOCAL ONLY", "端末内のみ")}</span>${language()}</header>
 <section><div><small>${tr("COMMUNITY PLUGIN", "コミュニティ製プラグイン")}</small><h1>Orca<br>Wrapped<span>.</span></h1><h2>${tr("Your year in code.", "Orcaで過ごした1年。")}</h2><p role="status">${html(message)}</p>${window.orca ? `<button id="reload">${tr("Reload history", "履歴を読み直す")}</button>` : ""}<p class="help">${tr("For prompt insights, run <code>bun import.js</code> in the extracted folder and open your report.", "詳細分析は配布物の<code>bun import.js</code>で集計し、作成されたファイルを開きます。")}</p></div>${ocean(2048)}</section>
 <footer><button id="demo">${tr("Try demo", "デモ")}</button><button class="primary" id="pick">${tr("Open .wrapped", ".wrappedを開く")} ↗</button></footer>`;
  main.querySelector(".brand")?.prepend(icon);
}
main.addEventListener("change", (event) => {
  const field = event.target;
  if (!(field instanceof HTMLSelectElement)) return;
  if (field.id === "language") {
    lang = field.value === "ja" ? "ja" : "en";
    document.documentElement.lang = lang;
    if (main.querySelector("#demo")) home(homeNote);
    else render();
  } else if (field.id === "year") {
    reset();
    selected = Number(field.value);
    render();
  }
  document.getElementById(field.id)?.focus({ preventScroll: true });
});
function render() {
  window.clearTimeout(timer);
  const y = report.years[selected],
    history = report.source === "history";
  const scenes = scenesFor(y, history, lang);
  const { theme, label, value, unit, title, copy, art } = scenes[page];
  const last = page === scenes.length - 1;
  main.className = theme + (last ? " sharing" : "");
  const pad = (n: number) => String(n).padStart(2, "0");
  const count = value === null ? tr("N/A", "推定不可") : fmt(value);
  const scale = value === null ? 0.54 : Math.min(1, 4.5 / (count.length + unit.length * 0.32));
  const card = summary(y, report, demo);
  const details = `<div class="actions"><button id="download">${tr("Save PNG", "PNGを保存")} ↓</button><button id="copy">${tr("Copy text", "文章をコピー")}</button><button id="compose">${tr("Draft on X", "Xで下書き")} ↗</button></div><p class="help" role="status">${tr("Attach the PNG yourself. Nothing posts automatically.", "画像は保存後に自分で添付できます。自動投稿はしません。")}</p><textarea readonly aria-label="${tr("Share text", "共有テキスト")}">${caption(card, lang)}</textarea>`;
  const year = selector(
    "year",
    tr("Year", "年"),
    report.years
      .map((item, i) => `<option value="${i}" ${i === selected ? "selected" : ""}>${item.year}</option>`)
      .join(""),
  );
  main.innerHTML = `<header><button id="home" class="brand" aria-label="${tr("Home", "ホーム")}">${brand}</button>${year}${language()}<span>${demo ? tr("DEMO · ", "デモ · ") : ""}${pad(page + 1)} / ${pad(scenes.length)}</span><button id="play" aria-label="${playing ? tr("Pause", "停止") : tr("Play", "自動再生")}">${playing ? "Ⅱ" : "▶"}</button></header>
 <section><div class="story"><small>${label}</small>${last ? "" : `<h1 style="--scale:${scale}"><b>${count}</b><em>${value === null ? "" : unit}</em></h1>`}<h2>${title}</h2><p>${copy}</p>${last ? details : ""}</div>${art}</section>
 <aside>${history ? tr("Recent session starts", "Orcaの直近履歴 · 開始日") : tr("Local prompts", "ローカル履歴 · 入力日")} · ${html(report.zone)} · ${html(scope(report))}</aside>
 <footer><button id="back" aria-label="${tr("Back", "戻る")}">←</button><button class="primary" id="next">${last ? tr("Replay ↻", "もう一度 ↻") : tr("Next →", "次へ →")}</button></footer>`;
  main.querySelector(".brand")?.prepend(icon);
  if (last) {
    const canvas = main.querySelector("canvas") as HTMLCanvasElement;
    poster(canvas, card, lang);
    const status = main.querySelector('[role="status"]') as HTMLElement;
    const button = main.querySelector("#download") as HTMLButtonElement;
    button.disabled = true;
    canvas.toBlob(async (blob) => {
      if (!blob) {
        status.textContent = tr("Could not create the image.", "画像を作成できませんでした。");
        return;
      }
      const data = await blob.arrayBuffer();
      button.disabled = false;
      button.onclick = async () => {
        const suggestedName = `orca-wrapped-${card.year}.png`;
        try {
          if (window.orca) {
            if (!window.orca.files) throw Error();
            const result = await window.orca.files.saveAs({
              suggestedName,
              mimeType: "image/png",
              data: data.slice(0),
            });
            status.textContent =
              result.status === "saved"
                ? tr("Saved.", "保存しました。")
                : tr("Save canceled.", "保存をキャンセルしました。");
          } else {
            const link = document.createElement("a");
            link.href = URL.createObjectURL(blob);
            link.download = suggestedName;
            link.click();
            setTimeout(() => URL.revokeObjectURL(link.href), 1000);
          }
        } catch {
          status.textContent = tr(
            "Could not save. Try Orca Desktop.",
            "保存できません。Orcaのデスクトップ版でお試しください。",
          );
        }
      };
    }, "image/png");
    main.querySelector("#copy")?.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(caption(card, lang));
        status.textContent = tr("Copied.", "コピーしました。");
      } catch {
        main.querySelector("textarea")?.select();
        status.textContent = tr(
          "Copy the selected text manually.",
          "選択した文章を手動でコピーしてください。",
        );
      }
    });
    main.querySelector("#compose")?.addEventListener("click", async () => {
      try {
        if (window.orca) {
          if (!window.orca.shell) throw Error();
          const result = await window.orca.shell.openExternal(intent(card, lang));
          if (!result.opened)
            status.textContent = tr("Draft did not open.", "下書きを開きませんでした。");
        } else window.open(intent(card, lang), "_blank", "noopener,noreferrer");
      } catch {
        status.textContent = tr(
          "Could not open X. Copy the text instead.",
          "Xを開けません。文章をコピーしてお使いください。",
        );
      }
    });
  }
  const slider = main.querySelector<HTMLInputElement>("[type=range]");
  const output = main.querySelector("output");
  if (slider && output) {
    slider.oninput = () => {
      output.value = dayLabel(y, Number(slider.value), lang);
    };
    main.querySelector(".calendar")?.addEventListener("click", (e) => {
      const index = (e.target as HTMLElement).dataset.day;
      if (index) {
        slider.value = index;
        output.value = dayLabel(y, Number(index), lang);
      }
    });
  }
  const counter = main.querySelector("h1 b");
  if (counter && value !== null && !motion.matches) {
    const start = performance.now();
    function frame(time: number) {
      if (!counter?.isConnected) return;
      const t = Math.min(1, Math.max(0, (time - start) / 680));
      counter.textContent = fmt(Math.round((value ?? 0) * (1 - (1 - t) ** 4)));
      if (t < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  if (playing)
    timer = window.setTimeout(() => {
      page++;
      playing = page < scenes.length - 1;
      render();
    }, 6500);
  main.querySelector("#play")?.addEventListener("click", () => {
    playing = !playing;
    if (last) page = 0;
    render();
  });
  main.querySelector("#next")?.addEventListener("click", () => {
    playing = false;
    page = last ? 0 : page + 1;
    render();
  });
  main.querySelector("#back")?.addEventListener("click", () => {
    playing = false;
    if (page === 0) home();
    else {
      page--;
      render();
    }
  });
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
  switch ((e.target as HTMLElement).closest("button")?.id) {
    case "reload":
      void start();
      break;
    case "demo":
      show(sample(), true);
      break;
    case "pick":
      picker.click();
      break;
    case "home":
      home();
  }
});
document.addEventListener("keydown", (e) => {
  if (e.target instanceof HTMLElement && e.target.matches("input,select,textarea")) return;
  const id =
    e.key === "ArrowRight"
      ? "next"
      : e.key === "ArrowLeft"
        ? "back"
        : e.code === "Space" && !(e.target instanceof HTMLButtonElement)
          ? "play"
          : "";
  if (id) {
    e.preventDefault();
    document.getElementById(id)?.click();
  }
});
let swipe: number | undefined;
main.addEventListener(
  "touchstart",
  (e) => {
    swipe = (e.target as HTMLElement).closest("input,textarea,button,select")
      ? undefined
      : e.touches[0]?.clientX;
  },
  { passive: true },
);
main.addEventListener("touchend", (e) => {
  if (swipe === undefined) return;
  const delta = e.changedTouches[0].clientX - swipe;
  swipe = undefined;
  if (Math.abs(delta) > 60) document.getElementById(delta < 0 ? "next" : "back")?.click();
});
async function start() {
  const current = ++generation;
  const host = window.orca;
  if (!host) return home();
  main.textContent = tr("Loading history…", "記録を読み込んでいます…");
  try {
    const data = host.document
      ? JSON.parse((await host.document.get()).content.text)
      : await host.plugin.request("wrapped.history");
    if (current === generation) show(data);
  } catch {
    home("error");
  }
}
void start();
