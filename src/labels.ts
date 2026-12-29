export const fmt = (n: number) => n.toLocaleString("en-US");
export const plural = (n: number, one: string, many = `${one}s`) => (n === 1 ? one : many);
export const count = (n: number, one: string, number = true) =>
  `${number ? `${fmt(n)} ` : ""}${plural(n, one)}`;
export const months = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
export const monthName = (index: number) =>
  new Date(2026, index, 1).toLocaleString("en-US", { month: "long" });
export function dayName(year: number, index: number) {
  const d = new Date(year, 0, index + 1);
  return `${months[d.getMonth()]} ${d.getDate()}`;
}
export function rangeName(year: number, start: number, end: number) {
  const a = dayName(year, start),
    b = dayName(year, end);
  if (start === end) return a;
  return a.slice(0, 3) === b.slice(0, 3) ? `${a}–${b.slice(4)}` : `${a} – ${b}`;
}

// Reports made before v0.1.1 stored categories in Japanese.
const categories = new Map([
  ["実装", "Build"],
  ["修正", "Debug"],
  ["テスト", "Test"],
  ["文書", "Docs"],
  ["運用", "Ops"],
  ["レビュー", "Review"],
  ["調査", "Research"],
  ["リファクタリング", "Refactor"],
  ["設計", "Design"],
  ["その他", "Other"],
]);
const known = new Set(categories.values());
export const category = (name: string) => categories.get(name) ?? name;
export function publicCategory(name: string) {
  const key = category(name);
  return known.has(key) ? key : undefined;
}
// Reports keep the matched pattern as recognized. The story names it in English.
const phrases = new Map([
  ["〜してほしい", "I want you to"],
  ["〜してください", "Please do"],
  ["〜お願い", "I'd appreciate"],
  ["〜して", "Do this"],
  ["〜できる？", "Is it possible"],
  ["〜ですか？", "Is it"],
  ["〜？", "Just a question"],
]);
export const phraseLabel = (name: string) => phrases.get(name) ?? name.replace(/ …$/, "");
