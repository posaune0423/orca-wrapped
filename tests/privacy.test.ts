import { expect, test } from "bun:test";
import { sample } from "../src/demo";
import { caption, intent, summary } from "../src/share";
import { plateFor, timeline } from "../src/film";
import { recap } from "../src/recap";
import { Collection, type Report } from "../src/stats";
import { render } from "./pen";
import { sidebar, sprinter, weekender } from "./profiles";

test("no free text may cross from private report to share fields", () => {
  const report = sample();
  const y = report.years[0];
  report.zone = "private timezone";
  for (const field of ["models", "categories", "repos", "phrases"] as const)
    y[field] = [["private@example.invalid /work/name token-123", 900]];
  for (const truncated of [false, true]) {
    report.truncated = truncated;
    const card = summary(y, report, false);
    expect(Object.keys(card).sort()).toEqual([
      "days",
      "demo",
      "history",
      "streak",
      "total",
      "truncated",
      "year",
    ]);
    const url = new URL(intent(card));
    expect([...url.searchParams]).toEqual([["text", caption(card)]]);
    expect(decodeURIComponent(url.href)).not.toMatch(/private|name|token|@|work/);
    expect(caption(card).includes("Retrieval limit reached")).toBe(truncated);
  }
});

// Puts a private value in every free-text field a report can hold.
function mark(report: Report, value: string) {
  report.zone = value;
  for (const y of report.years) {
    y.repos = y.phrases = y.categories = [[value, 40]];
    y.models = [[value, 900], ...y.models.slice(0, 2)];
    y.months = y.months.map((rows) => [[value, 1], ...rows]);
    if (!y.detail) continue;
    y.detail.projects.names = y.detail.projects.names.map((_, i) => `${value} ${i}`);
    if (y.detail.tasks.models.length) y.detail.tasks.models[0] = value;
  }
  return report;
}
const every = { calendar: true, insights: true, git: true };
test("no choice lets a private name, project, hour or wording into a file", () => {
  for (const make of [sample, weekender, sprinter, sidebar]) {
    const films = ["PRIVATE", "SECRET-name"].map((value) => {
      const report = mark(make(), value),
        film = recap(report.years[0], report, false, every);
      expect(JSON.stringify(film)).not.toMatch(/PRIVATE|SECRET/);
      for (const { kind } of film.findings)
        expect(["project", "ask", "clock", "weekend"]).not.toContain(kind);
      for (const { name } of timeline(film)) {
        const { texts } = render(plateFor(name, film), 1080, 1350, true);
        expect(texts.join(" ")).not.toMatch(/PRIVATE|SECRET|reef|lagoon|tide|echo|Please|\d [ap]m/);
      }
      return JSON.stringify(film);
    });
    expect(films[0]).toBe(films[1]);
  }
});
test("the anonymous film is the same for any two years with equal totals", () => {
  // The same active days and streak on other dates, with other sizes per day.
  const [a, b] = [0, 150].map((shift) => {
    const c = new Collection();
    for (const [i, n] of [5, 1, 1, 0, 9, 4].entries())
      for (let j = 0; j < (shift ? 10 - n : n); j++)
        if (n) c.add({ date: new Date(2026, 0, 1 + shift + i), session: "a" });
    const report = c.report("logs");
    return { report, y: report.years[0] };
  });
  b.y.total = a.y.total;
  const [first, second] = [a, b].map(({ report, y }) => {
    const film = recap(y, report, false);
    const drawn = timeline(film).map(({ name }) => render(plateFor(name, film), 1080, 1350, true).boxes);
    return JSON.stringify([film, drawn]);
  });
  expect(a.y.days).not.toEqual(b.y.days);
  expect(first).toBe(second);
});
test("bands without the date choice are all equal and carry no month", () => {
  const report = sample(),
    film = recap(report.years[0], report, false, { insights: true, git: true });
  for (const name of ["total", "end"]) {
    const { boxes, texts } = render(plateFor(name, film), 1080, 1350, true);
    expect(boxes.length).toBe(256);
    expect(Math.max(...boxes.map((b) => b.h)) - Math.min(...boxes.map((b) => b.h))).toBeLessThan(1e-6);
    expect(texts.join(" ")).not.toMatch(/Jan|Feb|Oct|Dec/);
    expect(texts.join(" ")).toContain("One equal band per active day, in no order");
  }
});
test("dated findings need the date choice, and names need the other one", () => {
  const report = sample(),
    y = report.years[0];
  const of = (options: object) => recap(y, report, false, options).findings.map((f) => f.kind);
  expect(of({})).toEqual([]);
  expect(of({ git: true })).toEqual([]);
  expect(of({ calendar: true })).toEqual(["week", "rhythm", "half"]);
  expect(of({ insights: true })).toEqual(["handoff", "length", "task", "mix"]);
});
