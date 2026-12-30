import { expect, test } from "bun:test";
import { Collection } from "../src/stats";
import { schema } from "../src/report";
import { sample } from "../src/demo";
import { busiest, facts, tables, windowDays } from "../src/numbers";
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
  expect(tables(old).find((t) => t.title === "Requests")?.rows).toEqual([
    ["Debug", 2],
    ["Design", 1],
  ]);
});
test("Japanese patterns are still recognized and named in English", () => {
  const { categories, phrases } = inputs(["実装してください", "確認してほしい", "これは動く？"])
    .years[0];
  expect(Object.fromEntries(phrases)).toEqual({ "〜してください": 1, "〜してほしい": 1, "〜？": 1 });
  expect(Object.fromEntries(categories).Build).toBe(1);
  const y = inputs(["実装してください", "確認してほしい", "これは動く？"]).years[0];
  const asked = tables(y).find((t) => t.title === "Ways of asking")?.rows;
  expect(Object.fromEntries(asked ?? [])).toEqual({
    "Please do": 1,
    "I want you to": 1,
    "Just a question": 1,
  });
  const all = JSON.stringify([
    facts(y, false),
    tables(y),
    scenesFor(y, false).map((s) => [s.title, s.copy, s.detail]),
  ]);
  expect(all).not.toMatch(/[\u3040-\u30ff\u4e00-\u9fff]/);
});
test("the numbers use the median of active days and keep tied dates honest", () => {
  const c = new Collection();
  for (const [i, n] of [1, 0, 3, 8, 8].entries())
    for (let j = 0; j < n; j++) c.add({ date: new Date(2026, 0, i + 1), session: "one" });
  const y = c.report("history").years[0];
  const fact = (name: string) => facts(y, true).find((f) => f.name === name);
  expect(fact("Session starts")?.value).toBe("20");
  expect(fact("Active days")).toMatchObject({ value: "4", detail: "Median 5.5 per active day" });
  expect(fact("Busiest day")).toMatchObject({ value: "8", detail: "Reached on 2 days" });
  expect(fact("Longest streak")).toMatchObject({
    value: "3 days",
    detail: "Jan 3–5, 19 session starts",
  });
  expect(tables(y).map((t) => t.title)).toEqual(["Months", "Weekdays", "Hours"]);
  const story = scenesFor(y, true);
  expect(story.map((s) => s.key)).toEqual(["total", "days"]);
  expect(story[1].title).toBe("Your busiest day was Jan 4, with 8.");
  expect(story[1].copy).toBe(
    "It was the first of 2 equal days. Your longest streak ran 3 days, Jan 3–5.",
  );
});
test("one prompt makes a story without a trend", () => {
  const story = scenesFor(inputs(["one"]).years[0], false);
  expect(story.map((s) => s.key)).toEqual(["total", "days"]);
  expect(story[0].title).toBe("1 prompt");
});
test("tied hours name no single winner", () => {
  const y = inputs(["one"]).years[0];
  y.total = 4;
  y.hours = y.hours.map((_, h) => (h === 3 || h === 9 ? 2 : 0));
  expect(facts(y, false).find((f) => f.name === "Busiest hour")).toMatchObject({
    value: "2 tied",
    detail: "2 prompts each, local time",
  });
});
test("the busiest 14 days are the largest sum in any window, dated by that window", () => {
  const days = new Array<number>(365).fill(0);
  days[100] = 5;
  days[113] = 4;
  days[114] = 3;
  expect(busiest(days)).toEqual({ start: 100, end: 113, value: 9 });
  expect(busiest([2, 1])).toEqual({ start: 0, end: 1, value: 3 });
  for (const [first, second] of [
    [0, 13],
    [4, 8],
    [12, 14],
    [363, 364],
  ]) {
    const { start, end, value } = busiest(days.map((_, i) => Number(i === first || i === second)));
    expect([end - start + 1, value]).toEqual([windowDays, 2]);
    expect(start).toBeLessThanOrEqual(first);
    expect(end).toBeGreaterThanOrEqual(second);
  }
});
test("every yearly measure and full list of the earlier versions is still there", () => {
  const y = sample().years[0];
  expect(facts(y, false).map((f) => f.name)).toEqual([
    "Prompts",
    "Active days",
    "Busiest day",
    "Longest streak",
    "Busiest 14 days",
    "Busiest hour",
    "Longest chat",
    "Commits",
    "Pull requests",
  ]);
  const lists = Object.fromEntries(tables(y).map((t) => [t.title, t.rows]));
  expect(lists.Models).toEqual(y.models);
  expect(lists.Projects).toEqual(y.repos);
  expect(lists.Requests).toEqual(y.categories);
  expect(lists.Hours.map(([, n]) => n)).toEqual(y.hours);
  for (const title of ["Months", "Weekdays", "Hours"])
    expect(lists[title].reduce((sum, [, n]) => sum + n, 0)).toBe(y.total);
});
