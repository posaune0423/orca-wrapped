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
  if (!report.years.length) {
    home(
      `集計できる日付がありません。日時不明 ${report.undated}件 / ${report.source === "history" ? "作業場所不明" : "読み取り不可"} ${report.skipped}件${report.truncated ? " / 取得上限あり" : ""}`,
    );
    return;
  }
  render();
}
function home(note = "") {
  generation++;
  reset();
  main.className = "blue";
  main.innerHTML = `<header>ORCA / WRAPPED <span>LOCAL ONLY</span></header><section><div><small>YEAR IN REVIEW</small><h1>Orca<br>Wrapped<span>.</span></h1><h2>あなたの1年を、ひと潜り。</h2><p role="status">${html(note)}</p>${window.orca ? '<button id="reload">履歴を読み直す</button>' : ""}<p class="help">詳細分析は配布物の <code>bun import.js</code> で集計し、作成されたファイルを開きます。</p></div>${ocean(2048)}</section><footer><button id="demo">デモ</button><button class="primary" id="pick">.wrappedを開く ↗</button></footer>`;
}
function render() {
  window.clearTimeout(timer);
  const y = report.years[selected],
    history = report.source === "history";
  const scenes = scenesFor(y, history);
  const { theme, label, value, unit, title, copy, art } = scenes[page];
  const last = page === scenes.length - 1;
  main.className = theme + (last ? " sharing" : "");
  const pad = (n: number) => String(n).padStart(2, "0");
  const count = value === null ? "推定不可" : fmt(value);
  const scale = value === null ? 0.54 : Math.min(1, 4.5 / (count.length + unit.length * 0.32));
  const card = summary(y, history, demo);
  const details = `<div class="actions"><button id="download">PNGを保存 ↓</button><button id="copy">文章をコピー</button><button id="compose">Xで下書き ↗</button></div><p class="help" role="status">画像は保存後に自分で添付できます。自動投稿はしません。</p><textarea readonly aria-label="共有テキスト">${caption(card)}</textarea>`;
  main.innerHTML = `<header><button id="home" aria-label="ホーム">◒ WRAPPED</button><select aria-label="年">${report.years.map((item, i) => `<option value="${i}" ${i === selected ? "selected" : ""}>${item.year}</option>`).join("")}</select><span>${demo ? "DEMO · " : ""}${pad(page + 1)} / ${pad(scenes.length)}</span><button id="play" aria-label="${playing ? "停止" : "自動再生"}">${playing ? "Ⅱ" : "▶"}</button></header>
 <section><div class="story"><small>${label}</small>${last ? "" : `<h1 style="--scale:${scale}"><b>${count}</b><em>${value === null ? "" : unit}</em></h1>`}<h2>${title}</h2><p>${copy}</p>${last ? details : ""}</div>${art}</section>
 <aside>${history ? "Orcaの直近履歴 · 開始日" : "ローカル履歴 · 入力日"} / ${html(report.zone)} · ${report.truncated ? "取得上限あり" : "一部の記録"}${report.undated ? ` · 日時不明${report.undated}件を除外` : ""}${report.skipped ? ` · ${history ? "作業場所不明" : "読み取り不可"}${report.skipped}件` : ""}${history ? " · 自動実行を含む場合あり" : ""}</aside>
 <footer><button id="back" aria-label="戻る">←</button><button class="primary" id="next">${last ? "もう一度 ↻" : "次へ →"}</button></footer>`;
  if (last) {
    const canvas = main.querySelector("canvas") as HTMLCanvasElement;
    poster(canvas, card);
    const status = main.querySelector('[role="status"]') as HTMLElement;
    const button = main.querySelector("#download") as HTMLButtonElement;
    button.disabled = true;
    canvas.toBlob(async (blob) => {
      if (!blob) {
        status.textContent = "画像を作成できませんでした。";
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
              result.status === "saved" ? "保存しました。" : "保存をキャンセルしました。";
          } else {
            const link = document.createElement("a");
            link.href = URL.createObjectURL(blob);
            link.download = suggestedName;
            link.click();
            setTimeout(() => URL.revokeObjectURL(link.href), 1000);
          }
        } catch {
          status.textContent = "保存できません。Orcaのデスクトップ版でお試しください。";
        }
      };
    }, "image/png");
    main.querySelector("#copy")?.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(caption(card));
        status.textContent = "コピーしました。";
      } catch {
        main.querySelector("textarea")?.select();
        status.textContent = "選択した文章を手動でコピーしてください。";
      }
    });
    main.querySelector("#compose")?.addEventListener("click", async () => {
      try {
        if (window.orca) {
          if (!window.orca.shell) throw Error();
          const result = await window.orca.shell.openExternal(intent(card));
          if (!result.opened) status.textContent = "下書きを開きませんでした。";
        } else window.open(intent(card), "_blank", "noopener,noreferrer");
      } catch {
        status.textContent = "Xを開けません。文章をコピーしてお使いください。";
      }
    });
  }
  const slider = main.querySelector<HTMLInputElement>("[type=range]");
  const output = main.querySelector("output");
  if (slider && output) {
    slider.oninput = () => {
      output.value = dayLabel(y, Number(slider.value));
    };
    main.querySelector(".calendar")?.addEventListener("click", (e) => {
      const index = (e.target as HTMLElement).dataset.day;
      if (index) {
        slider.value = index;
        output.value = dayLabel(y, Number(index));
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
  main.querySelector("select")?.addEventListener("change", (e) => {
    reset();
    selected = Number((e.target as HTMLSelectElement).value);
    render();
  });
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
    home("4MB以内の.wrappedファイルを選んでください。");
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
  main.textContent = "記録を読み込んでいます…";
  try {
    const data = host.document
      ? JSON.parse((await host.document.get()).content.text)
      : await host.plugin.request("wrapped.history");
    if (current === generation) show(data);
  } catch {
    home("履歴を開けませんでした。ローカル集計かデモをお試しください。");
  }
}
void start();
