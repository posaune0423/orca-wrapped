import { type Language, words, plural } from "./language";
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
export type Card = ReturnType<typeof summary>;
export const period = (card: Card, lang: Language) =>
  card.truncated ? words(lang)(`Partial ${card.year}`, `${card.year}年の一部`) : String(card.year);
export const coverage = (card: Card, lang: Language) =>
  card.truncated
    ? words(lang)("Retrieval limit reached", "取得上限あり · 記録のある範囲で集計")
    : words(lang)("Based on available records", "記録のある範囲で集計");
export function unitFor(card: Card, lang: Language) {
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
