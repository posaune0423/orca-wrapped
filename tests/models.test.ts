import { expect, test } from "bun:test";
import { sample } from "../src/demo";
import { known, leaders } from "../src/monthly";
import { modelBreakdown, modelMonths } from "../src/recap";
import { Collection, type Year } from "../src/stats";
import { scenesFor } from "../src/story";
import { render } from "./pen";

function year(rows: [month: number, model: string | undefined, prompts: number][]): Year {
  const c = new Collection();
  for (const [month, model, n] of rows)
    for (let i = 0; i < n; i++)
      c.add({ date: new Date(2026, month, 1, 12), session: "one", model, text: "build" });
  return c.report("logs").years[0];
}
const others = (month: number, count: number, n: number) =>
  Array.from({ length: count }, (_, i): [number, string, number] => [month, `test-${i}`, n]);
// GPT-5 drops off two crowded lists. Prompts without a model hide how its last three split.
const crowded = () =>
  year([
    [0, "GPT-5", 20],
    [1, "GPT-6", 40],
    [1, "GPT-5", 1],
    [1, undefined, 1],
    ...others(1, 9, 3),
    [2, "GPT-6", 40],
    [2, "GPT-5", 2],
    [2, undefined, 1],
    ...others(2, 9, 3),
  ]);
const handoff = (y: Year) => scenesFor(y, false).find((s) => s.key === "handoff");
const steady = (from: number, to: number, model: string, n: number) =>
  Array.from({ length: to - from + 1 }, (_, i): [number, string, number] => [from + i, model, n]);

test("a model below a month's top ten gets its real count when the report proves it", () => {
  // Eleven models in March. GPT-5 has one prompt there and falls off the list.
  const y = year([
    ...steady(0, 1, "GPT-5", 40),
    [2, "GPT-5", 1],
    ...steady(2, 4, "GPT-6", 30),
    ...others(2, 9, 2),
  ]);
  expect(y.months[2].map(([name]) => name)).not.toContain("GPT-5");
  const scene = handoff(y);
  expect(scene?.title).toBe("GPT-6 took over in March and kept the lead.");
  // 90 of 109 prompts, and 1 of 109 for GPT-5.
  expect(scene?.copy).toBe(
    "It took 83% of your prompts in Mar–May, against 0% in Jan–Feb. GPT-5 fell from 100% to under 1%.",
  );
  expect(scene?.detail).toBe("One column per month. Gray is every other model");
});

test("a share the report cannot prove is left out, never called zero", () => {
  const rows = (month: number, own: number): [number, string | undefined, number][] => [
    [month, "GPT-6", 40],
    [month, "GPT-5", own],
    [month, undefined, 1],
    ...others(month, 9, 3),
  ];
  const y = year([...steady(0, 1, "GPT-5", 40), ...rows(2, 1), ...rows(3, 2), ...rows(4, 1)]);
  expect(y.months.slice(2, 5).flatMap((list) => list.map(([name]) => name))).not.toContain("GPT-5");
  const scene = handoff(y);
  expect(scene?.title).toBe("GPT-6 took over in March and kept the lead.");
  expect(scene?.copy).toBe(
    "It led your prompts for 3 months in a row, Mar–May, with at least 57%. In Jan–Feb it had 0% and GPT-5 led.",
  );
  expect(scene?.detail).toContain("and months without a count");
  // The picture names both periods. Only the first has shares the report can prove.
  const texts = scene ? render(scene.plate).texts : [];
  expect(texts).toContain("Jan–Feb");
  expect(texts).toContain("Mar–May");
  expect(texts.filter((text) => text.endsWith("%"))).toEqual(["100%"]);
});

test("no leader is named when prompts outside the top ten could change the order", () => {
  // Fifteen prompts a month belong to no listed model, more than the lead of GPT-6.
  const month = (m: number): [number, string | undefined, number][] => [
    [m, "GPT-6", 5],
    ...others(m, 9, 4),
    [m, undefined, 15],
  ];
  expect(
    handoff(year([...steady(0, 1, "GPT-5", 40), ...month(2), ...month(3), ...month(4)])),
  ).toBeUndefined();
});

test("the page names both periods and all four shares beside the change", () => {
  const scene = handoff(sample().years[0]);
  for (const [width, height, film] of [
    [390, 690, false],
    [1440, 746, false],
    [1080, 1350, true],
  ] as const) {
    const { texts } = scene ? render(scene.plate, width, height, film) : { texts: [] };
    for (const text of ["Jan–May", "Jun–Dec", "68%", "64%", "Opus 5.6", "GPT-6.3-Astra"])
      expect(texts, `${width}x${height}`).toContain(text);
    // Where the ink is too thin for the smaller share, the sentence above still states it.
    for (const share of ["17%", "29%"])
      expect(
        texts.some((text) => (film ? text.includes(share) : text.endsWith(share))),
        `${width}x${height}`,
      ).toBe(true);
  }
});

test("an export draws no running total for a month it cannot prove", () => {
  const film = modelBreakdown(crowded());
  expect(film.models).toEqual([
    ["GPT-6", 80],
    ["GPT-5", 23],
  ]);
  expect(film.monthly).toBeUndefined();
});

test("exact months survive when only the yearly list is cut", () => {
  // Twelve models in the year, but never more than ten in one month.
  const y = year([[0, "GPT-5", 9], ...others(0, 9, 8), [1, "GPT-5", 7], [1, "GPT-6", 12], [1, "x", 1]]);
  const film = modelBreakdown(y);
  expect(film.models).toEqual([
    ["GPT-5", 16],
    ["GPT-6", 12],
  ]);
  expect(film.monthly?.map((m) => m.slice(0, 3))).toEqual([
    [9, 7, 0],
    [0, 12, 0],
  ]);
});

test("no proven count or leader ever contradicts the full record", () => {
  let seed = 7;
  const random = (n: number) => {
    seed = (seed * 16807) % 2147483647;
    return seed % n;
  };
  const ids = ["GPT-5", "openai/gpt-5", "GPT-6", "opus-5"].concat(
    Array.from({ length: 12 }, (_, i) => `test-${i}`),
  );
  const name = (id: string) => ({ "openai/gpt-5": "GPT-5", "opus-5": "Opus 5" })[id] ?? id;
  let led = 0,
    proven = 0,
    hidden = 0;
  for (let round = 0; round < 60; round++) {
    const rows: [number, string | undefined, number][] = [];
    const truth = new Map<string, number>();
    for (let month = 0; month < 4; month++)
      for (const id of [undefined, undefined, ...ids]) {
        const n = random(3) ? random(id === "GPT-6" ? 40 : 12) : 0;
        rows.push([month, id, n]);
        if (!id) continue;
        const key = `${name(id)} ${month}`;
        truth.set(key, (truth.get(key) ?? 0) + n);
      }
    const spans = modelMonths(year(rows), (id) => id);
    for (const [label, months] of spans.labels)
      for (const [m, span] of months.entries()) {
        const real = truth.get(`${label} ${m}`) ?? 0;
        expect(span.low).toBeLessThanOrEqual(real);
        expect(span.high).toBeGreaterThanOrEqual(real);
        if (known(span) === undefined) hidden++;
        else proven++;
      }
    for (const [m, lead] of leaders(spans).entries()) {
      if (!lead) continue;
      const counts = [...truth].filter(([key]) => key.endsWith(` ${m}`)).sort((a, b) => b[1] - a[1]);
      expect(counts[0][0]).toBe(`${lead.name} ${m}`);
      expect(counts[1][1]).toBeLessThan(counts[0][1]);
      led++;
    }
  }
  expect(led).toBeGreaterThan(30);
  expect(proven).toBeGreaterThan(1000);
  expect(hidden).toBeGreaterThan(50);
});
