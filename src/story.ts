import { ocean } from "./art";
import { idle, type Row, streak, type Year } from "./stats";
export const fmt = (n: number) => n.toLocaleString("en-US");
export const html = (s: string) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const unavailable = "記録なし";
export function monthShift(months: Row[][]) {
  for (let i = 1; i < months.length; i++) {
    const previous = months[i - 1],
      current = months[i];
    if (
      previous[0] &&
      current[0] &&
      previous[0][0] !== current[0][0] &&
      previous[0][1] !== previous[1]?.[1] &&
      current[0][1] !== current[1]?.[1]
    ) {
      return { month: i + 1, from: previous[0][0], to: current[0][0] };
    }
  }
}
const lead = (rows: Row[]) => (rows[0] ? html(rows[0][0]) : unavailable);
const tie = (rows: Row[]) => (rows[0] && rows[0][1] === rows[1]?.[1] ? " (同率)" : "");
function ranking(rows: Row[]) {
  return `<div class="ranking">${rows
    .slice(0, 4)
    .map(
      ([name, value], i) =>
        `<div class="rank"><span>0${i + 1}</span><strong>${html(name)}</strong><b>${fmt(value)}回</b><i style="width:${(100 * value) / rows[0][1]}%"></i></div>`,
    )
    .join("")}</div>`;
}
export function dayLabel(y: Year, index: number) {
  const date = new Date(y.year, 0, index + 1);
  return `${date.getMonth() + 1}月${date.getDate()}日 · ${y.days[index] ? `${fmt(y.days[index])}回` : unavailable}`;
}
function calendar(y: Year) {
  const high = Math.max(...y.days);
  const offset = new Date(y.year, 0, 1).getDay();
  const halves = [0, 26 * 7 - offset];
  return `<div class="calendar"><div class="ticks"><span>1月</span><span>4月</span><span>7月</span><span>10月</span></div><div class="weeks">${halves
    .map(
      (start, i) =>
        `<div class="half">${i ? "" : "<i></i>".repeat(offset)}${y.days
          .slice(start, halves[i + 1])
          .map(
            (n, k) =>
              `<i data-day="${k + start}" title="${dayLabel(y, k + start)}" style="opacity:${n ? 0.26 + 0.74 * Math.sqrt(n / high) : 0.08}"></i>`,
          )
          .join("")}</div>`,
    )
    .join(
      "",
    )}</div><div class="legend">記録なし <i></i><i></i><i></i><i></i> 多い</div><label><output>${dayLabel(y, y.days.indexOf(high))}</output><input aria-label="日別の記録" type="range" min="0" max="${y.days.length - 1}" value="${y.days.indexOf(high)}"></label></div>`;
}
function rays(y: Year, peak: number) {
  return `<svg class="rays" viewBox="-255 -255 510 510" aria-label="0時から時計回りに24時間の分布">${y.hours.map((n, i) => `<g transform="rotate(${i * 15})"><path d="M0 -86V-${94 + (120 * n) / y.hours[peak]}" stroke="${i === peak ? "var(--pop)" : "currentColor"}" stroke-opacity="${n ? 1 : 0.2}" stroke-width="16" stroke-linecap="round"/><text text-anchor="middle" font-weight="bold" font-size="16" fill="currentColor" transform="translate(0 -235) rotate(${-i * 15})">${i % 3 === 0 ? i : ""}</text></g>`).join("")}<circle r="65" fill="var(--pop)"/><path d="M-48 13Q-7 13 -22 -41Q8 -28 14 5L54 14Q0 2 -48 13" fill="#080d23"/></svg>`;
}
function monthGrid(y: Year) {
  return `<div class="months">${y.months.map((rows, i) => `<div><b>${i + 1}月</b><span>${lead(rows)}${tie(rows)}</span><strong>${rows.length ? `${fmt(rows[0][1])}回` : "—"}</strong></div>`).join("")}</div>`;
}
export type Scene = {
  theme: string;
  label: string;
  value: number | null;
  unit: string;
  title: string;
  copy: string;
  art: string;
};
export function scenesFor(y: Year, history: boolean): Scene[] {
  const active = y.days.filter(Boolean).length,
    most = Math.max(...y.days),
    peak = y.hours.indexOf(Math.max(...y.hours));
  const shift = monthShift(y.months);
  const pages: Scene[] = [];
  function add(
    theme: string,
    label: string,
    value: number | null,
    unit: string,
    title: string,
    copy: string,
    art?: string,
  ) {
    pages.push({ theme, label, value, unit, title, copy, art: art || ocean(value ?? 1) });
  }
  add(
    "blue",
    "THE YEAR",
    y.total,
    history ? "回" : "件",
    history ? "Orcaで始めたセッション" : "Orcaに送ったプロンプト",
    `活動は${active}日、最多は1日${fmt(most)}${history ? "回" : "件"}。`,
  );
  add(
    "lime",
    "STREAK",
    streak(y.days),
    "日",
    "いちばん長く続いた日々",
    `一番にぎやかな日${y.days.filter((n) => n === most).length > 1 ? "のひとつ" : ""}は${dayLabel(y, y.days.indexOf(most)).replace(" · ", "、")}。`,
    calendar(y),
  );
  add(
    "sky",
    "PEAK HOUR",
    peak,
    "時台",
    `いちばん活発な時間${y.hours.filter((n) => n === y.hours[peak]).length > 1 ? " (同率)" : ""}`,
    `この時間帯に${fmt(y.hours[peak])}回、${history ? "セッションを開始" : "プロンプトを送信"}。`,
    rays(y, peak),
  );
  if (!history) {
    add(
      "orange",
      "DEEP DIVE",
      y.longest,
      "分",
      "最長の集中時間 (推定)",
      `同じ会話の最初と最後の入力から推定。間隔が${idle}分を超えたら区切ります。${y.longest === null ? "続けて送った記録がありません。" : ""}`,
    );
    if (y.models.length) {
      add(
        "paper",
        "TOP MODELS",
        y.models[0][1],
        "回",
        lead(y.models) + tie(y.models),
        "モデルが分かる入力のうち、最もよく選んだ相棒です。",
        ranking(y.models),
      );
      add(
        "purple",
        "MONTH BY MONTH",
        shift?.month ?? y.months.filter((m) => m.length).length,
        shift ? "月" : "か月",
        shift ? "相棒が替わった月" : "モデルを記録した月",
        shift
          ? `月間首位が${html(shift.from)}から${html(shift.to)}へ。`
          : "月ごとの首位と、そのモデルを使った回数です。",
        monthGrid(y),
      );
    }
    if (y.categories.length)
      add(
        "green",
        "YOUR REQUESTS",
        y.categories[0][1],
        "件",
        `一番多い依頼は「${lead(y.categories)}」${tie(y.categories)}`,
        "入力に含まれる言葉から端末内で分類しました。",
        ranking(y.categories),
      );
    if (y.phrases.length)
      add(
        "lime",
        "SIGNATURE",
        y.phrases[0][1],
        "回",
        `「${lead(y.phrases)}」${tie(y.phrases)}`,
        "よく使った言い回し。あらかじめ決めた表現だけを数えました。",
        ranking(y.phrases),
      );
  }
  if (y.repos.length)
    add(
      "sky",
      "TOP REPOSITORIES",
      y.repos[0][1],
      "回",
      lead(y.repos) + tie(y.repos),
      `最も多く${history ? "セッションを始めた" : "入力した"}リポジトリです。`,
      ranking(y.repos),
    );
  if (y.commits !== null || y.prs !== null)
    add(
      "orange",
      "SHIPPED",
      y.commits ?? y.prs,
      y.commits !== null ? " commits" : " PRs",
      y.commits !== null && y.prs !== null
        ? `<span class="pulls">${fmt(y.prs)}</span> PRs`
        : y.commits !== null
          ? "積み重ねたコミット"
          : "作成したプルリクエスト",
      `${[y.commits !== null ? "Gitの作者メール" : "", y.prs !== null ? "GitHubの作成者" : ""].filter(Boolean).join("と")}で照合。指定した記録から重複を除きました。`,
    );
  const gaps = [
    !y.models.length && "モデル",
    !y.categories.length && "依頼分類",
    !y.phrases.length && "表現",
    !y.repos.length && "リポジトリ",
    history && "集中時間",
    y.prs === null && "PR",
    y.commits === null && "コミット",
  ].filter(Boolean);
  add(
    "blue",
    "SHARE YOUR YEAR",
    active,
    "日",
    "あなたの1年を、1枚に。",
    `数値だけを載せた共有用カードです。<br>${gaps.length ? `未取得 · ${gaps.join("、")}。` : ""}${history ? "<br>詳細分析にはローカル集計を開いてください。" : ""}`,
    '<canvas width="1080" height="1350" aria-label="匿名共有カード"></canvas>',
  );
  return pages;
}
