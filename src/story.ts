import { ocean } from "./art";
import { category, type Language, plural, words } from "./language";
import { idle, type Row, longestRun, type Year } from "./stats";
export const fmt = (n: number) => n.toLocaleString("en-US");
export const html = (s: string) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function dateLabel(y: Year, index: number, lang: Language) {
  const d = new Date(y.year, 0, index + 1);
  return words(lang)(`${months[d.getMonth()]} ${d.getDate()}`, `${d.getMonth() + 1}月${d.getDate()}日`);
}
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
const tied = (rows: Row[]) => rows[0]?.[1] === rows[1]?.[1];
function ranking(rows: Row[], mix = false) {
  return `<div class="ranking${mix ? " mix" : ""}">${rows
    .slice(0, mix ? 10 : 4)
    .map(
      ([name, value], i) =>
        `<div class="rank"><span>${String(i + 1).padStart(2, "0")}</span><strong>${html(name)}</strong><b>${fmt(value)}</b><i style="width:${(100 * value) / rows[0][1]}%"></i></div>`,
    )
    .join("")}</div>`;
}
export function dayLabel(y: Year, index: number, lang: Language = "en") {
  return `${dateLabel(y, index, lang)} · ${y.days[index] ? fmt(y.days[index]) : words(lang)("No record", "記録なし")}`;
}
function calendar(y: Year, lang: Language) {
  const tr = words(lang);
  const high = Math.max(...y.days);
  const offset = new Date(y.year, 0, 1).getDay();
  const halves = [0, 26 * 7 - offset];
  return `<div class="calendar"><div class="ticks">${[0, 3, 6, 9].map((i) => `<span>${tr(months[i], `${i + 1}月`)}</span>`).join("")}</div><div class="weeks">${halves
    .map(
      (start, i) =>
        `<div class="half">${i ? "" : "<i></i>".repeat(offset)}${y.days
          .slice(start, halves[i + 1])
          .map(
            (n, k) =>
              `<i data-day="${k + start}" title="${dayLabel(y, k + start, lang)}" style="opacity:${n ? 0.26 + 0.74 * Math.sqrt(n / high) : 0.08}"></i>`,
          )
          .join("")}</div>`,
    )
    .join(
      "",
    )}</div><div class="legend">${tr("No record", "記録なし")} <i></i><i></i><i></i><i></i> ${tr("More", "多い")}</div><label><output>${dayLabel(y, y.days.indexOf(high), lang)}</output><input aria-label="${tr("Daily activity", "日別の記録")}" type="range" min="0" max="${y.days.length - 1}" value="${y.days.indexOf(high)}"></label></div>`;
}
function rays(y: Year, peak: number, lang: Language) {
  return `<svg class="rays" viewBox="-255 -255 510 510" aria-label="${words(lang)("Activity by hour, clockwise from midnight", "0時から時計回りに24時間の分布")}">${y.hours.map((n, i) => `<g transform="rotate(${i * 15})"><path d="M0 -86V-${94 + (120 * n) / y.hours[peak]}" stroke="${i === peak ? "var(--pop)" : "currentColor"}" stroke-opacity="${n ? 1 : 0.2}" stroke-width="16" stroke-linecap="round"/><text text-anchor="middle" font-weight="bold" font-size="16" fill="currentColor" transform="translate(0 -235) rotate(${-i * 15})">${i % 3 === 0 ? i : ""}</text></g>`).join("")}<circle r="65" fill="var(--pop)"/><path d="M-48 13Q-7 13 -22 -41Q8 -28 14 5L54 14Q0 2 -48 13" fill="#080d23"/></svg>`;
}
function monthGrid(y: Year, lang: Language) {
  const tr = words(lang);
  return `<div class="months">${y.months.map((rows, i) => `<div><b>${tr(months[i], `${i + 1}月`)}</b><span>${rows.length ? html(rows[0][0]) + (tied(rows) ? tr(" (tie)", " (同率)") : "") : tr("No record", "記録なし")}</span><strong>${rows.length ? fmt(rows[0][1]) : "—"}</strong></div>`).join("")}</div>`;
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
export function scenesFor(y: Year, history: boolean, lang: Language = "en"): Scene[] {
  const tr = words(lang);
  const active = y.days.filter(Boolean).sort((a, b) => a - b);
  const n = active.length,
    high = active[n - 1],
    median = (active[Math.floor((n - 1) / 2)] + active[Math.floor(n / 2)]) / 2;
  const peaks = active.filter((v) => v === high).length;
  const date = (index: number) => dateLabel(y, index, lang);
  const peakDate = date(y.days.indexOf(high));
  const run = longestRun(y.days);
  const runCount = y.days.slice(run.start, run.end + 1).reduce((sum, count) => sum + count, 0);
  const peak = y.hours.indexOf(Math.max(...y.hours)),
    atPeak = y.hours[peak];
  const hourTies = y.hours.filter((v) => v === atPeak).length;
  const metric = (v: number) => (history ? plural(v, "session start") : plural(v, "prompt"));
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
  const peakText =
    peaks === 1
      ? tr(`You peaked at ${fmt(high)} on ${peakDate}.`, `最多は${peakDate}の${fmt(high)}回。`)
      : tr(
          `You hit your peak of ${fmt(high)} on ${peaks} days.`,
          `最多の${fmt(high)}回を記録した日は${peaks}日。`,
        );
  add(
    "blue",
    history ? tr("SESSION STARTS", "セッション開始") : tr("PROMPTS", "プロンプト"),
    y.total,
    "",
    tr(`You were active on ${n} ${plural(n, "day")}.`, `Orcaを使ったのは${n}日間。`),
    n === 1
      ? tr(`All recorded activity was on ${peakDate}.`, `記録があるのは${peakDate}だけです。`)
      : `${peakText}${tr(` Your median was ${fmt(median)} per active day.`, `活動日の中央値は${fmt(median)}回です。`)}`,
  );
  add(
    "lime",
    tr("LONGEST STREAK", "最長連続記録"),
    run.length,
    tr(plural(run.length, "day"), "日"),
    run.length > 1
      ? tr(
          `${fmt(runCount)} ${metric(runCount)} during your streak.`,
          `この間の${history ? "開始" : "入力"}は${fmt(runCount)}回。`,
        )
      : tr("One day at a time.", "1日ずつ、着実に。"),
    run.length > 1
      ? tr(
          `You showed up every day from ${date(run.start)} to ${date(run.end)}.`,
          `${date(run.start)}から${date(run.end)}まで、毎日記録がありました。`,
        )
      : tr("No consecutive dates in these records.", "この記録には連続した日付がありません。"),
    calendar(y, lang),
  );
  add(
    "sky",
    tr("PEAK HOUR", "ピークの時間帯"),
    lang === "en" ? peak % 12 || 12 : peak,
    tr(peak < 12 ? "am" : "pm", "時台"),
    hourTies > 1
      ? tr(`${hourTies} hours tied for first.`, `${hourTies}つの時間帯が同率首位。`)
      : tr("Your busiest hour.", "いちばん活発だった時間。"),
    tr(
      `${fmt(atPeak)} of your ${fmt(y.total)} ${metric(y.total)} fell in this hour.`,
      `全${fmt(y.total)}回のうち${fmt(atPeak)}回がこの時間帯に集中しました。`,
    ),
    rays(y, peak, lang),
  );
  if (!history) {
    add(
      "orange",
      tr("LONGEST SESSION SPAN", "最長の入力区間"),
      y.longest,
      y.longest === null ? "" : tr("min", "分"),
      y.longest === null
        ? tr("No span to estimate.", "時間は推定できません。")
        : tr("Your longest stretch in one chat.", "ひとつの会話に続けて入力。"),
      tr(
        `First prompt to last, with no gap over ${idle} minutes. This estimates elapsed time.`,
        `最初の入力から最後までの推定時間です。間隔が${idle}分を超えたら区切ります。`,
      ),
    );
    if (y.models.length) {
      const [name, count] = y.models[0];
      add(
        "paper",
        tr("TOP MODELS", "よく使ったモデル"),
        count,
        "",
        tr(
          `${html(name)} ${tied(y.models) ? "tied for first" : "led the way"}.`,
          `${html(name)}が${tied(y.models) ? "同率" : ""}首位。`,
        ),
        tr(
          `You used this model for ${fmt(count)} of ${fmt(y.total)} prompts. Only identified models are ranked.`,
          `このモデルへの入力は${fmt(count)}回。モデルが分かる入力だけを順位に反映しました。`,
        ),
        ranking(y.models),
      );
      const shift = monthShift(y.months);
      const recorded = y.months.filter((m) => m.length).length;
      if (shift) {
        const i = shift.month - 1,
          current = y.months[i][0][1],
          previous = y.months[i - 1][0][1];
        add(
          "purple",
          tr("CHANGE AT THE TOP", "月間首位の交代"),
          current,
          "",
          tr(
            `${html(shift.to)} took the lead in ${new Date(y.year, i, 1).toLocaleString("en-US", { month: "long" })}.`,
            `${shift.month}月、${html(shift.to)}が首位に。`,
          ),
          tr(
            `${fmt(current)} ${plural(current, "prompt")} went to ${html(shift.to)}. ${html(shift.from)} led ${months[i - 1]} with ${fmt(previous)}.`,
            `この月の入力は同モデルに${fmt(current)}回。前月の首位は${html(shift.from)}の${fmt(previous)}回でした。`,
          ),
          monthGrid(y, lang),
        );
      } else
        add(
          "purple",
          tr("MONTH BY MONTH", "月別の記録"),
          recorded,
          tr(plural(recorded, "month"), "か月"),
          tr("Your monthly leaders.", "月ごとによく使ったモデル。"),
          tr(
            "Each month shows the highest recorded prompt count for a model.",
            "モデルの記録がある月だけ首位と入力数を表示します。",
          ),
          monthGrid(y, lang),
        );
    }
    if (y.categories.length) {
      const rows = y.categories.map(([name, count]): Row => [category(name, lang), count]);
      const [lead, count] = rows[0];
      add(
        "green",
        tr("ACTIVITY MIX", "依頼の内訳"),
        count,
        "",
        tr(
          `${html(lead)} ${tied(rows) ? "tied for first" : "was your top category"}.`,
          `最多の分類は「${html(lead)}」${tied(rows) ? "(同率)" : ""}。`,
        ),
        tr(
          `${fmt(count)} of ${fmt(y.total)} ${metric(y.total)}. Each prompt gets one label based on keywords.`,
          `全${fmt(y.total)}件中${fmt(count)}件。キーワードで1件ずつ分類し、一致しない入力は「その他」にまとめました。`,
        ),
        ranking(rows, true),
      );
    }
    if (y.phrases.length) {
      const [phrase, count] = y.phrases[0];
      add(
        "lime",
        tr("SIGNATURE PHRASE", "よく使う言い回し"),
        count,
        "",
        tr(
          `“${html(phrase)}” ${tied(y.phrases) ? "tied for first" : "was your go-to"}.`,
          `よく使ったのは「${html(phrase)}」${tied(y.phrases) ? "(同率)" : ""}。`,
        ),
        tr(
          `${fmt(count)} ${plural(count, "prompt")} matched this pattern from a fixed list.`,
          `定型表現のリストで、この言い回しに一致した入力は${fmt(count)}件でした。`,
        ),
        ranking(y.phrases),
      );
    }
  }
  if (y.repos.length) {
    const [repo, count] = y.repos[0];
    add(
      "sky",
      tr("PROJECTS", "プロジェクト"),
      count,
      "",
      tr(
        `${html(repo)} ${tied(y.repos) ? "tied for first" : "led your projects"}.`,
        `いちばん使ったのは${html(repo)}${tied(y.repos) ? "(同率)" : ""}。`,
      ),
      tr(
        `${fmt(count)} of ${fmt(y.total)} ${metric(y.total)} ${y.total === 1 ? "was" : "were"} linked to this repository.`,
        `全${fmt(y.total)}回のうち${fmt(count)}回がこのリポジトリでした。`,
      ),
      ranking(y.repos),
    );
  }
  if (y.commits !== null || y.prs !== null) {
    const count = y.commits ?? y.prs ?? 0;
    add(
      "orange",
      tr("YOUR CONTRIBUTIONS", "作成した記録"),
      count,
      "",
      y.commits === null
        ? tr(`${plural(count, "Pull request", "Pull requests")} you opened.`, "作成したプルリクエスト。")
        : tr(`${plural(count, "Commit", "Commits")} you authored.`, "あなたのコミット。"),
      [
        y.commits === null
          ? ""
          : tr("Matched by author email on local branches.", "ローカルブランチの作者メールで照合。"),
        y.prs === null
          ? ""
          : tr(
              `Your GitHub export shows ${fmt(y.prs)} ${plural(y.prs, "PR")} opened.`,
              `指定した一覧であなたが作成したPRは${fmt(y.prs)}件です。`,
            ),
      ]
        .filter(Boolean)
        .join(tr(" ", "")),
    );
  }
  add(
    "blue",
    tr("SHARE", "共有"),
    n,
    "",
    tr("Your year in 12 seconds.", "1年を12秒で。"),
    tr(
      "Totals and streak only by default. Add details to your film below.",
      "初期設定は年・回数・活動日数・最長連続日数のみ。動画に追加する項目を選べます。",
    ),
    `<div class="preview"><canvas width="1080" height="1350" aria-label="${tr("Share card preview", "共有カードのプレビュー")}"></canvas><div class="transport"><button id="preview"></button><input id="seek" aria-label="${tr("Preview time", "再生位置")}" type="range" min="0" max="12" step="0.01"><span id="time"></span></div></div>`,
  );
  return pages;
}
