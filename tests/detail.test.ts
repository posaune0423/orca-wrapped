import { expect, test } from "bun:test";
import { sample } from "../src/demo";
import { schema } from "../src/report";
import {
  asks,
  Collection,
  kinds,
  sum,
  toolName,
  toolNames,
  weekday,
  weekOf,
  weeksIn,
} from "../src/stats";
import { legacy } from "./profiles";

const at = (month: number, day: number, hour = 12, minute = 0) =>
  new Date(2026, month, day, hour, minute);
test("detail counts match records counted by hand", () => {
  const c = new Collection();
  const add = (date: Date, session: string, text: string, model?: string, repo?: string) =>
    c.add({ date, session, text, model, repo });
  add(at(0, 1, 9), "a", "Please review it", "m1", "reef");
  add(at(0, 1, 9, 10), "a", "fix it", "m1", "reef");
  add(at(0, 5, 22), "b", "review it", "m2", "tide");
  add(at(11, 31, 0), "c", "x".repeat(601), undefined, "tide");
  const y = c.report("logs").years[0],
    d = y.detail;
  if (!d) throw Error("Missing detail");
  // January 1, 2026 is a Thursday.
  expect(d.grid[3][9]).toBe(2);
  expect(d.grid[0][22]).toBe(1);
  expect(d.grid[3][0]).toBe(1);
  expect(d.projects.names).toEqual(["reef", "tide"]);
  expect([d.projects.weeks[0][0], d.projects.weeks[1][1], d.projects.weeks[1][52]]).toEqual([2, 1, 1]);
  const review = kinds.indexOf("Review");
  expect([d.kinds[0][review], d.kinds[11][review]]).toEqual([2, 0]);
  expect(d.asks[0][asks.indexOf("Please …")]).toBe(1);
  expect(d.lengths[0]).toEqual([3, 0, 0, 0, 0]);
  expect(d.lengths[11]).toEqual([0, 0, 0, 0, 1]);
  expect([d.chats[0], d.chats[11]]).toEqual([2, 1]);
  expect(d.tasks.models).toEqual(["m1", "m2"]);
  // The last prompt has no known model, so it is in no task count.
  expect(sum(d.tasks.counts.flat())).toBe(3);
  expect(d.longest).toEqual({ day: 0, prompts: 2 });
});
test("long lists fold into a rest without a name and lose no prompt", () => {
  const c = new Collection();
  for (let i = 0; i < 12; i++)
    for (let n = 0; n <= i; n++)
      c.add({ date: at(2, 1 + i), session: "a", text: "fix it", model: `m${i}`, repo: `r${i}` });
  const y = c.report("logs").years[0],
    d = y.detail;
  if (!d) throw Error("Missing detail");
  expect([d.projects.names.length, d.tasks.models.length]).toEqual([6, 8]);
  expect(sum(d.projects.weeks.flat()) + sum(d.projects.rest)).toBe(y.total);
  expect(sum(d.tasks.counts.flat()) + sum(d.tasks.rest)).toBe(y.total);
  expect(() => schema.parse(c.report("logs"))).not.toThrow();
});
test("weeks start on Monday in every kind of year", () => {
  for (const year of [2024, 2025, 2026, 2028, 2029]) {
    const days = new Date(year, 1, 29).getMonth() === 1 ? 366 : 365;
    for (let day = 0; day < days; day++) {
      expect(weekday(year, day)).toBe((new Date(year, 0, day + 1).getDay() + 6) % 7);
      if (day) expect(weekOf(year, day) - weekOf(year, day - 1)).toBe(weekday(year, day) ? 0 : 1);
    }
    expect(weekOf(year, days - 1)).toBe(weeksIn(year) - 1);
    expect(weeksIn(year)).toBeLessThanOrEqual(54);
  }
});
test("agents become fixed public names or Other", () => {
  expect(
    ["claude", "claude-code", "Codex", "codex-cli", "gemini", "acme-private", ""].map(toolName),
  ).toEqual(["Claude Code", "Claude Code", "Codex", "Codex", "Gemini CLI", "Other", "Other"]);
  const report = sample(),
    d = report.years[0].detail;
  if (!d) throw Error("Missing detail");
  d.tools = { names: ["acme-private"], months: [Array(12).fill(1)] };
  expect(schema.safeParse(report).success).toBe(false);
  expect(toolNames).toContain("Other");
});
test("old reports open, and a detail that does not fit its year is refused", () => {
  expect(schema.safeParse(legacy(sample())).success).toBe(true);
  type Detail = NonNullable<ReturnType<typeof sample>["years"][number]["detail"]>;
  const changes: ((d: Detail) => void)[] = [
    (d) => d.grid[0][0]++,
    (d) => d.projects.names.pop(),
    (d) => d.projects.rest.pop(),
    (d) => {
      d.projects.rest[0] += 1e6;
    },
    (d) => {
      d.tasks.rest[0] += 1e6;
    },
    (d) => d.kinds[0][0]++,
    (d) => {
      d.asks[0][0] += 1e6;
    },
    (d) => {
      d.chats[0] += 1e6;
    },
    (d) => {
      d.longest = { day: 365, prompts: 2 };
    },
  ];
  for (const [i, change] of changes.entries()) {
    const report = sample(),
      { detail } = report.years[0];
    if (!detail) throw Error("Missing detail");
    change(detail);
    expect(schema.safeParse(report).success, `change ${i}`).toBe(false);
  }
});
test("a report holds no prompt text", () => {
  const c = new Collection();
  c.add({
    date: at(3, 3),
    session: "SECRET-session",
    text: "please fix SECRET-text",
    model: "m",
    repo: "r",
  });
  expect(JSON.stringify(c.report("logs"))).not.toContain("SECRET");
});
