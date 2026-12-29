import { waves } from "./art";
import { category, type Language, plural, words } from "./language";
import { chapters, type Recap } from "./recap";
import { coverage, period, unitFor } from "./share";
import { fmt } from "./story";
import type { Row } from "./stats";

export const duration = 12;
const ink = "#06121e",
  snow = "#effaff",
  mint = "#83ffd5",
  cyan = "#4ae0ff",
  dim = "#a1bdcc",
  rule = "#20394a";
const clamp = (n: number) => Math.min(1, Math.max(0, n));
const ease = (t: number) => 1 - (1 - clamp(t)) ** 3;

// Seconds on a deterministic timeline. At 12, hold the anonymous PNG end card.
export function draw(
  canvas: HTMLCanvasElement,
  film: Recap,
  lang: Language,
  logo: HTMLImageElement,
  seconds: number,
) {
  const context = canvas.getContext("2d");
  if (!context) throw Error("Canvas unavailable");
  const ctx = context;
  const scale = canvas.width / 1080;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.fillStyle = ink;
  ctx.fillRect(0, 0, 1080, 1350);
  const tr = words(lang),
    card = film.card,
    scenes = chapters(film);
  // Leave the final December rankings on screen for 1.5s and the end card for 2.5s.
  const rankingSeconds = scenes.includes("models") ? 2.75 : 0;
  const regular =
    (duration - 2.5 - rankingSeconds) /
    scenes.filter((name) => name !== "models" && name !== "end").length;
  let local = seconds,
    scene = "end",
    length = 2.5;
  for (const part of scenes) {
    length = part === "models" ? rankingSeconds : regular;
    if (local < length || part === "end") {
      scene = part;
      break;
    }
    local -= length;
  }
  const t = scene === "end" ? 1 : clamp(local / length);
  const progress = ease(t * 2);
  const text = (
    s: string,
    x: number,
    y: number,
    size: number,
    width: number,
    color = snow,
    mono = false,
  ) => {
    ctx.fillStyle = color;
    const font = mono
      ? "600 SIZEpx Menlo,Consolas,monospace"
      : '800 SIZEpx "Helvetica Neue",Arial,sans-serif';
    ctx.font = font.replace("SIZE", String(size));
    const fitted = Math.min(size, Math.floor((size * width) / Math.max(ctx.measureText(s).width, 1)));
    ctx.font = font.replace("SIZE", String(fitted));
    ctx.fillText(s, x, y);
  };
  function rect(x: number, y: number, w: number, h: number, color = rule) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  function tide(origin: number, height: number) {
    for (const [i, line] of waves(seconds * 0.8, 26).entries()) {
      ctx.strokeStyle = i < 9 ? mint : i < 18 ? cyan : "#448bbd";
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (const [x, y] of line) ctx.lineTo(x * 1080, origin + y * height);
      ctx.stroke();
    }
  }
  const label = (s: string) => text(s, 68, 273, 40, 940, mint, true);
  const number = (n: number) => text(fmt(n), 52, 506, 250, 960);
  const unit = (s: string) => text(s, 68, 641, 67, 942);
  const days = (n: number) => tr(plural(n, "day"), "日");
  function bars(rows: Row[], monthly?: number[][], other?: number) {
    const at = Math.max(1, Math.floor(clamp(local / 1.25) * 12));
    const cumulative = (series: number[]) => series.slice(0, at).reduce((sum, n) => sum + n, 0);
    const values = rows.map(([name, n], i) => {
      const value = monthly ? cumulative(monthly[i]) : n * ease(t * 2 - i * 0.08);
      return { name, value, i };
    });
    const high = Math.max(1, ...values.map((v) => v.value));
    if (monthly || (other && film.monthlyOther))
      text(
        tr(`THROUGH MONTH  ${String(at).padStart(2, "0")} / 12`, `${at}月までの累計`),
        68,
        408,
        36,
        930,
        dim,
        true,
      );
    if (other) {
      const n = film.monthlyOther ? cumulative(film.monthlyOther) : other;
      const y = rows.length ? 1120 : 650;
      rect(68, y - 85, 940, 3);
      text(tr("Other models combined", "その他のモデル合計"), 68, y, 46, 616, dim);
      text(fmt(n), 714, y, 49, 294, dim, true);
    }
    for (const [j, { name, value, i }] of values.sort((a, b) => b.value - a.value).entries()) {
      const y = (rows.length > 3 ? 463 : 552) + j * 181;
      text(name, 68, y, 55, 605);
      text(fmt(Math.round(value)), 714, y, 49, 294, dim, true);
      rect(68, y + 36, 940, 36);
      rect(68, y + 36, (940 * value) / high, 36, [mint, cyan, "#77aaff", dim][i]);
    }
  }
  if (logo.naturalWidth) ctx.drawImage(logo, 52, 46, 90, 90);
  text("Orca Wrapped", 154, 109, 53, 440);
  text((card.demo ? tr("DEMO  ", "デモ  ") : "") + period(card, lang), 636, 106, 38, 375, cyan, true);
  rect(68, 164, 944, 3);
  if (scene === "total" || scene === "end") {
    label(
      scene === "total" ? tr("MY YEAR WITH AI", "AIと歩んだ1年") : tr("YEAR IN REVIEW", "今年の記録"),
    );
    number(card.total);
    unit(unitFor(card, lang));
    tide(scene === "end" ? 700 : 775, scene === "end" ? 223 : 356);
    if (scene === "end") {
      text(tr("ACTIVE DAYS", "活動日数"), 68, 1015, 35, 430, mint, true);
      text(tr("LONGEST STREAK", "最長連続記録"), 555, 1015, 35, 450, mint, true);
      text(String(card.days) + tr("", "日"), 65, 1153, 131, 425);
      text(`${card.streak}${tr(" ", "")}${days(card.streak)}`, 550, 1153, 126, 455);
    }
  } else if (scene === "grid") {
    label(
      film.calendar
        ? tr("DAILY ACTIVITY", "日別の活動")
        : tr("ONE TILE PER ACTIVE DAY", "1マスにつき活動日1日"),
    );
    const cells = film.calendar ?? Array.from({ length: card.days }, () => 1);
    const peak = Math.max(...cells);
    const offset = new Date(card.year, 0, 1).getDay();
    const cols = film.calendar ? 27 : Math.min(24, Math.ceil(Math.sqrt(cells.length * 1.8)));
    const step = Math.min(112, 942 / cols, 485 / (film.calendar ? 14 : Math.ceil(cells.length / cols)));
    const count = Math.round(cells.length * progress);
    const active = cells.slice(0, count).filter(Boolean).length;
    number(active);
    unit(tr(plural(active, "active day"), "日間の活動"));
    cells.forEach((v, i) => {
      const k = film.calendar ? i + offset : i;
      const x = film.calendar ? Math.floor(k / 7) % cols : k % cols;
      const y = film.calendar ? (k % 7) + Math.floor(k / (7 * cols)) * 7 : Math.floor(k / cols);
      const color = i >= count || !v ? rule : v / peak > 0.75 ? mint : v / peak > 0.4 ? cyan : "#448bbd";
      rect(68 + x * step, 706 + y * step, step * 0.83, step * 0.83, color);
    });
  } else if (scene === "models") {
    label(tr("PROMPTS BY MODEL", "モデル別の入力数"));
    bars(film.models ?? [], film.monthly, film.otherModels);
  } else if (scene === "mix" && film.mix) {
    label(tr("ACTIVITY MIX  /  PROMPTS", "依頼の内訳  /  入力数"));
    bars(film.mix.map(([k, n]) => [category(k, lang), n]));
  } else if (scene === "streak") {
    label(tr("LONGEST STREAK", "最長連続記録"));
    const current = Math.round(card.streak * progress);
    number(current);
    unit(days(current));
    const ticks = Math.min(card.streak, 60);
    for (let i = 0; i < ticks; i++)
      rect(
        68 + (944 * i) / ticks,
        769,
        (944 / ticks) * 0.78,
        156,
        i < Math.round(progress * ticks) ? cyan : rule,
      );
    if (film.span)
      text(
        tr(`Longest chat span ≈ ${fmt(film.span)} min`, `最長の会話時間 約${fmt(film.span)}分`),
        68,
        1105,
        55,
        944,
      );
  } else if (scene === "git") {
    label(tr("MY CONTRIBUTIONS", "自分の変更記録"));
    let y = 500;
    for (const [v, name] of [
      [film.commits, tr("Commits authored", "コミット")],
      [film.prs, tr("PRs opened", "作成したPR")],
    ] as const) {
      if (v === undefined) continue;
      text(fmt(Math.round(v * progress)), 60, y, 167, 940);
      text(name, 68, y + 87, 56, 940, cyan);
      y += 374;
    }
  }
  rect(68, 1223, 944, 3);
  rect(68, 1223, (944 * seconds) / duration, 3, cyan);
  text(coverage(card, lang), 68, 1293, 33, 630, dim);
  text("#OrcaWrapped", 721, 1293, 37, 296, mint, true);
}
