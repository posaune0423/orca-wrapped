export type Language = "en" | "ja";
export const words = (language: Language) => (english: string, japanese: string) =>
  language === "ja" ? japanese : english;
export const plural = (n: number, one: string, many = `${one}s`) => (n === 1 ? one : many);
const labels = new Map([
  ["Build", "実装"],
  ["Debug", "修正"],
  ["Test", "テスト"],
  ["Docs", "文書"],
  ["Ops", "運用"],
  ["Review", "レビュー"],
  ["Research", "調査"],
  ["Refactor", "リファクタリング"],
  ["Design", "設計"],
  ["Other", "その他"],
]);
const legacy = new Map([...labels].map(([en, ja]) => [ja, en]));
export function category(name: string, language: Language) {
  return language === "ja" ? (labels.get(name) ?? name) : (legacy.get(name) ?? name);
}
export function publicCategory(name: string) {
  const key = category(name, "en");
  return labels.has(key) ? key : undefined;
}
