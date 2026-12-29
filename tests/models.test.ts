import { expect, test } from "bun:test";
import { sample } from "../src/demo";
import { known, leaders } from "../src/monthly";
import { modelMonths, recap } from "../src/recap";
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
const sceneOf = (y: Year, key: string) => scenesFor(y, false).find((s) => s.key === key);

test("a model below a month's top ten gets its real count when the report proves it", () => {
  // Eleven models in February. GPT-5 has one prompt there and falls off the list.
  const y = year([[0, "GPT-5", 20], [1, "GPT-5", 1], [1, "GPT-6", 14], ...others(1, 9, 2)]);
  expect(y.months[1].map(([name]) => name)).not.toContain("GPT-5");
  const shift = sceneOf(y, "shift");
  expect(shift?.title).toBe("GPT-6 took the lead in February.");
  expect(shift?.copy).toBe("14 prompts that month, against 1 for GPT-5.");
});

test("a count the report cannot prove is called unknown, never zero", () => {
  const y = crowded();
  expect(y.months[1].concat(y.months[2]).map(([name]) => name)).not.toContain("GPT-5");
  const shift = sceneOf(y, "shift");
  expect(shift?.title).toBe("GPT-6 took the lead in February.");
  expect(shift?.copy).toBe(
    "At least 40 prompts that month. The count for GPT-5 is unknown because it fell outside the top 10.",
  );
  const marks = shift ? render(shift.plate, y.total).marks.map((m) => m.text) : [];
  expect(marks).toContain("? Not in that month's top 10. Bars count listed names.");
  // February and March, each with its own mark instead of a bar.
  expect(marks.filter((text) => text === "?").length).toBe(2);
  // Running totals would need the missing months, so the scene shows the year instead.
  const models = sceneOf(y, "models");
  expect(models?.copy).not.toContain("month by month");
  expect(models?.detail).toContain("GPT-5 23");
});

test("no leader is named when prompts outside the top ten could change the order", () => {
  // Fifteen February prompts belong to no listed model, more than the lead of GPT-6.
  const y = year([[0, "GPT-5", 20], [1, "GPT-6", 5], ...others(1, 9, 4), [1, undefined, 15]]);
  expect(sceneOf(y, "shift")).toBeUndefined();
});

test("a short month proves a real zero", () => {
  const shift = sceneOf(
    year([
      [0, "GPT-5", 5],
      [1, "GPT-6", 6],
    ]),
    "shift",
  );
  expect(shift?.copy).toBe("6 prompts that month, against 0 for GPT-5.");
});

test("two leaders outside the yearly top four keep separate colors", () => {
  const y = year([
    [0, "GPT-5", 5],
    [1, "GPT-6", 6],
    [2, "test-0", 20],
    [2, "test-1", 19],
    [2, "test-2", 18],
    [2, "test-3", 17],
  ]);
  const shift = sceneOf(y, "shift");
  expect(shift?.title).toBe("GPT-6 took the lead in February.");
  const lights = shift ? render(shift.plate, y.total).lights : [];
  expect(new Set(lights.filter((l) => l.alpha).map((l) => l.color)).size).toBe(2);
});

test("cumulative lines add up to the year in the player and the export", () => {
  const report = sample(),
    y = report.years[0];
  const film = recap(y, report, true, { insights: true });
  for (const [i, [name, total]] of (film.models ?? []).entries()) {
    const months = y.months.map((rows) => rows.find((row) => row[0] === name)?.[1] ?? 0);
    expect(film.monthly?.[i]).toEqual(months);
    expect(months.reduce((a, b) => a + b, 0)).toBe(total);
    expect(sceneOf(y, "models")?.detail).toContain(`${name} ${total.toLocaleString("en-US")}`);
  }
  const june = Object.fromEntries(y.months[5]);
  expect(sceneOf(y, "shift")?.copy).toBe(
    `${june["GPT-5.4"]} prompts that month, against ${june["Opus 4.6"]} for Opus 4.6.`,
  );
});

test("an export draws no running total for a month it cannot prove", () => {
  const film = recap(crowded(), sample(), false, { insights: true });
  expect(film.models).toEqual([
    ["GPT-6", 80],
    ["GPT-5", 23],
  ]);
  expect(film.monthly).toBeUndefined();
});

test("exact months survive when only the yearly list is cut", () => {
  // Twelve models in the year, but never more than ten in one month.
  const y = year([[0, "GPT-5", 9], ...others(0, 9, 8), [1, "GPT-5", 7], [1, "GPT-6", 12], [1, "x", 1]]);
  const film = recap(y, sample(), false, { insights: true });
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
