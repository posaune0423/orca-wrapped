import { expect, test } from "bun:test";
import { Collection } from "../src/stats";
import { schema } from "../src/report";
import { scenesFor } from "../src/story";

function inputs(texts: string[]) {
  const collection = new Collection();
  for (const text of texts) collection.add({ date: new Date(2026, 0, 1), session: "demo", text });
  return collection.report("logs");
}
test("English words and Japanese requests classify once without substring guesses", () => {
  const report = inputs([
    "latest",
    "preview",
    "fixture",
    "Build a page",
    "機能を追加",
    "debug this",
    "バグを修正",
    "refactor this",
    "リファクタリング",
    "run tests",
    "テストして",
    "review code",
    "レビューお願い",
    "update docs",
    "文書化して",
    "research options",
    "調査する",
    "deploy the server",
    "デプロイして",
  ]);
  expect(Object.fromEntries(report.years[0].categories)).toEqual({
    Other: 3,
    Build: 2,
    Debug: 2,
    Refactor: 2,
    Test: 2,
    Review: 2,
    Docs: 2,
    Research: 2,
    Ops: 2,
  });
});
test("older reports show translated categories without reclassifying old counts", () => {
  const report = inputs(["a", "b", "c"]);
  report.years[0].categories = [
    ["修正", 2],
    ["設計", 1],
  ];
  const old = schema.parse(report).years[0];
  const mix = scenesFor(old, false).find((s) => s.key === "mix");
  expect(mix?.title).toBe("Debug was your top request.");
  expect(mix?.detail).toBe("Debug 2, Design 1");
});
test("Japanese patterns are still recognized and named in English", () => {
  const { categories, phrases } = inputs(["実装してください", "確認してほしい", "これは動く？"])
    .years[0];
  expect(Object.fromEntries(phrases)).toEqual({ "〜してください": 1, "〜してほしい": 1, "〜？": 1 });
  expect(Object.fromEntries(categories).Build).toBe(1);
  const scenes = scenesFor(
    inputs(["実装してください", "確認してほしい", "これは動く？"]).years[0],
    false,
  );
  const detail = scenes.find((s) => s.key === "phrase")?.detail;
  for (const name of ["Please do 1", "I want you to 1", "Just a question 1"])
    expect(detail).toContain(name);
  const words = scenes.flatMap((s) => [s.title, s.copy, s.detail]).join(" ");
  expect(words).not.toMatch(/[\u3040-\u30ff\u4e00-\u9fff]/);
});
test("peak days use the median of active days and keep tied dates honest", () => {
  const c = new Collection();
  for (const [i, n] of [1, 0, 3, 8, 8].entries())
    for (let j = 0; j < n; j++) c.add({ date: new Date(2026, 0, i + 1), session: "one" });
  const story = scenesFor(c.report("history").years[0], true);
  const scene = (key: string) => story.find((s) => s.key === key);
  expect(scene("total")?.title).toBe("20 session starts");
  expect(scene("days")?.title).toBe("8 session starts on each of 2 days, your peak");
  expect(scene("days")?.copy).toBe("Your median was 5.5 per active day.");
  expect(scene("streak")?.title).toBe("3 days in a row, Jan 3–5");
  expect(scene("streak")?.copy).toBe("19 session starts during your longest streak.");
  expect(scene("models")).toBeUndefined();
});
test("a single active day has no trend or streak to show", () => {
  const story = scenesFor(inputs(["one"]).years[0], false);
  expect(story.map((s) => s.key)).not.toContain("swell");
  expect(story.map((s) => s.key)).not.toContain("streak");
  expect(story[0].title).toBe("1 prompt");
  expect(story.find((s) => s.key === "days")?.copy).toBe("All recorded activity was on this day.");
});
test("tied hours name no single winner", () => {
  const y = inputs(["one"]).years[0];
  y.total = 4;
  y.hours = y.hours.map((_, h) => (h === 3 || h === 9 ? 2 : 0));
  const hours = scenesFor(y, false).find((s) => s.key === "hours");
  expect(hours?.title).toBe("2 hours tied for your busiest.");
  expect(hours?.copy).toBe("2 of your 4 prompts fell in each of them, local time.");
});
