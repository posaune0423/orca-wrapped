import { count, fmt, plural } from "./labels";
import { type Report, streak, type Year } from "./stats";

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
export const period = (card: Pick<Card, "truncated" | "year">) =>
  card.truncated ? `Partial ${card.year}` : String(card.year);
export const coverage = (card: Pick<Card, "truncated">) =>
  card.truncated ? "Retrieval limit reached" : "Based on available records";
export const unitName = (history: boolean) => (history ? "session start" : "prompt");
export function caption(card: Card) {
  const line = `${count(card.total, unitName(card.history))} · ${fmt(card.days)} active ${plural(card.days, "day")} · ${fmt(card.streak)}-day streak`;
  return `${card.demo ? "[Demo] " : ""}Orca Wrapped ${period(card)}\n${line}\n${coverage(card)} #OrcaWrapped`;
}
export const intent = (card: Card) =>
  `https://x.com/intent/tweet?text=${encodeURIComponent(caption(card))}`;
