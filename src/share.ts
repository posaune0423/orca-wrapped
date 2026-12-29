import { type Language, words, plural } from "./language";
import { ocean } from "./art";
import { type Report, streak, type Year } from "./stats";
import { fmt } from "./story";

export function summary(y: Year, report: Pick<Report, "source" | "truncated">, demo: boolean) {
  return {
    year: y.year,
    total: y.total,
    days: y.days.filter(Boolean).length,
    streak: streak(y.days),
    history: report.source === "history",
    truncated: report.truncated,
    demo,
  };
}
type Card = ReturnType<typeof summary>;
const period = (card: Card, lang: Language) =>
  card.truncated ? words(lang)(`Partial ${card.year}`, `${card.year}年の一部`) : String(card.year);
const coverage = (card: Card, lang: Language) =>
  card.truncated
    ? words(lang)("Retrieval limit reached", "取得上限あり · 記録のある範囲で集計")
    : words(lang)("Based on available records", "記録のある範囲で集計");
function unitFor(card: Card, lang: Language) {
  const tr = words(lang);
  return card.history
    ? tr(plural(card.total, "session start"), "セッション開始")
    : tr(plural(card.total, "prompt"), "プロンプト");
}
export function caption(card: Card, lang: Language = "en") {
  const tr = words(lang),
    unit = unitFor(card, lang);
  const line = tr(
    `${fmt(card.total)} ${unit} · ${card.days} active ${plural(card.days, "day")} · ${card.streak}-day streak`,
    `${unit} ${fmt(card.total)}回 · 活動${card.days}日 · 最長${card.streak}日連続`,
  );
  return `${card.demo ? tr("[Demo] ", "[デモ] ") : ""}Orca Wrapped ${period(card, lang)}\n${line}\n${coverage(card, lang)} #OrcaWrapped`;
}
export function intent(card: Card, lang: Language = "en") {
  return `https://twitter.com/intent/tweet?text=${encodeURIComponent(caption(card, lang))}`;
}
export function poster(canvas: HTMLCanvasElement, card: Card, lang: Language = "en") {
  const tr = words(lang);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error("No canvas");
  const blue = "#183bfa",
    white = "#fffef6",
    lime = "#ceff38";
  ctx.fillStyle = blue;
  ctx.fillRect(0, 0, 1080, 1350);
  const text = (s: string, x: number, y: number, size: number, width: number, color = white) => {
    ctx.fillStyle = color;
    ctx.font = `900 ${size}px "Helvetica Neue",Arial,sans-serif`;
    if (ctx.measureText(s).width > width)
      ctx.font = `900 ${Math.floor((size * width) / ctx.measureText(s).width)}px "Helvetica Neue",Arial,sans-serif`;
    const bounds = ctx.measureText(s);
    ctx.fillText(s, x, y);
    return y + bounds.actualBoundingBoxDescent;
  };
  text("ORCA / WRAPPED", 56, 92, 49, 640);
  text((card.demo ? "DEMO  " : "") + period(card, lang), 720, 92, 46, 310, lime);
  ctx.fillRect(56, 126, 968, 4);
  const bottom = text(fmt(card.total), 44, 355, 258, 960);
  const unit = unitFor(card, lang);
  ctx.font = '900 48px "Helvetica Neue",Arial,sans-serif';
  text(unit, 62, bottom + 24 + ctx.measureText(unit).actualBoundingBoxAscent, 48, 940);
  ctx.save();
  ctx.translate(210, 451);
  ctx.scale(1.12, 1.12);
  ctx.fillStyle = lime;
  ctx.beginPath();
  ctx.arc(313, 260, 222, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = white;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(306, 272, 365, 137, -0.42, 0, Math.PI * 2);
  ctx.stroke();
  const svg = document.createElement("div");
  svg.innerHTML = ocean(card.total);
  for (const el of svg.querySelectorAll("path")) {
    const path = new Path2D(el.getAttribute("d") ?? "");
    const fill = el.getAttribute("fill");
    if (fill) {
      ctx.fillStyle = fill === "currentColor" ? white : fill === "var(--bg)" ? blue : fill;
      ctx.fill(path);
    } else ctx.stroke(path);
  }
  ctx.restore();
  text(tr("ACTIVE DAYS", "活動日"), 60, 1095, 38, 450, lime);
  text(tr("LONGEST STREAK", "最長連続"), 566, 1095, 38, 450, lime);
  text(`${card.days}${tr("", "日")}`, 56, 1232, 136, 438);
  text(`${card.streak}${tr(plural(card.streak, " day"), "日")}`, 562, 1232, 136, 438);
  text(coverage(card, lang), 62, 1302, 30, 630);
  text("#OrcaWrapped", 742, 1302, 35, 280);
}
