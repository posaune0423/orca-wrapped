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
  const mix = scenesFor(old, false).find((s) => s.art.includes("Debug"));
  expect(mix?.art).toContain("Design");
  expect(mix?.value).toBe(2);
});
test("peak days use the median of active days and keep tied dates honest", () => {
  const c = new Collection();
  for (const [i, n] of [1, 0, 3, 8, 8].entries())
    for (let j = 0; j < n; j++) c.add({ date: new Date(2026, 0, i + 1), session: "one" });
  const story = scenesFor(c.report("history").years[0], true);
  expect(story[0].copy).toContain("5.5");
  expect(story[0].copy).toContain("8");
  expect(story[0].copy).toContain("2 days");
  expect(story[1].value).toBe(3);
  expect(story[1].copy).toContain("Jan 3");
  expect(story[1].copy).toContain("Jan 5");
});
