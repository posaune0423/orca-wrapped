import { ocean } from "./art";
import { sample } from "./demo";
import { schema } from "./report";
import { type Report, streak } from "./stats";

declare global {
  interface Window {
    orca?: {
      plugin: { request(key: string): Promise<unknown> };
      document?: { get(): Promise<{ content: { text: string } }> };
    };
  }
}
const main = document.querySelector("main") as HTMLElement;
const fmt = (n: number) => n.toLocaleString("en-US");
const html = (s: string) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
let report: Report;
let demo = false;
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
      `集計できる日付がありません。日時不明 ${report.undated}件 / 読み取り不可 ${report.skipped}件${report.truncated ? " / 取得上限あり" : ""}`,
    );
    return;
  }
  render();
}
function home(note = "") {
  reset();
  main.className = "blue";
  main.innerHTML = `<header>ORCA / WRAPPED <span>LOCAL ONLY</span></header><section><div><small>YEAR IN REVIEW</small><h1>Orca<br>Wrapped<span>.</span></h1><h2>あなたの1年を、ひと潜り。</h2><p role="status">${html(note)}</p></div>${ocean(2048)}</section><footer><button id="demo">デモ</button><button class="primary" id="pick">.wrappedを開く ↗</button></footer>`;
}
function render() {
  window.clearTimeout(timer);
  const y = report.years[selected],
    history = report.source === "history";
  const noun = history ? "セッション" : "プロンプト";
  const active = y.days.filter(Boolean).length;
  const peak = y.hours.indexOf(Math.max(...y.hours));
  const scenes = [
    [
      "blue",
      "THE YEAR",
      y.total,
      history ? "回" : "件",
      history ? "Orcaで始めたセッション" : "Orcaに送ったプロンプト",
      `記録があったのは${active}日。最も多い日は${fmt(Math.max(...y.days))}回でした。`,
    ],
    [
      "lime",
      "STREAK",
      streak(y.days),
      "日",
      "いちばん長く続いた日々",
      `${noun}があった日を、現地の日付で数えました。`,
    ],
    [
      "sky",
      "PEAK HOUR",
      peak,
      "時台",
      "いちばん活発な時間",
      `この1時間帯に${fmt(y.hours[peak])}回の${history ? "開始" : "入力"}がありました。`,
    ],
  ] as const;
  const [theme, label, value, unit, title, copy] = scenes[page];
  const last = page === scenes.length - 1;
  main.className = theme;
  main.innerHTML = `<header><button id="home" aria-label="ホーム">◒ WRAPPED</button><select aria-label="年">${report.years.map((item, i) => `<option value="${i}" ${i === selected ? "selected" : ""}>${item.year}</option>`).join("")}</select><span>${demo ? "DEMO · " : ""}0${page + 1} / 0${scenes.length}</span><button id="play" aria-label="${playing ? "停止" : "自動再生"}">${playing ? "Ⅱ" : "▶"}</button></header>
 <section><div class="story"><small>${label}</small><h1><b>${fmt(value)}</b><em>${unit}</em></h1><h2>${title}</h2><p>${copy}</p></div>${ocean(value)}</section>
 <aside>${history ? "Orca履歴 · 開始日" : "ローカル履歴 · 入力日"} / ${html(report.zone)} · ${report.truncated ? "取得上限あり" : "一部の記録"}${report.undated ? ` · 日時不明${report.undated}件を除外` : ""}</aside>
 <footer><button id="back" aria-label="戻る">←</button><button class="primary" id="next">${last ? "もう一度 ↻" : "次へ →"}</button></footer>`;
  const counter = main.querySelector("b");
  if (counter && !motion.matches) {
    const start = performance.now();
    function frame(time: number) {
      if (!counter?.isConnected) return;
      const t = Math.min(1, Math.max(0, (time - start) / 680));
      counter.textContent = fmt(Math.round(value * (1 - (1 - t) ** 4)));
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
  if (e.target instanceof HTMLSelectElement) return;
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
async function start() {
  const host = window.orca;
  if (!host) return home();
  main.textContent = "記録を読み込んでいます…";
  try {
    if (host.document) show(JSON.parse((await host.document.get()).content.text));
    else show(await host.plugin.request("wrapped.history"));
  } catch {
    home("履歴を開けませんでした。ローカル集計かデモをお試しください。");
  }
}
void start();
