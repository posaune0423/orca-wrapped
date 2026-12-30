import { expect, test } from "bun:test";
import { sample } from "../src/demo";
import { analyze, type Finding, type Kind, pick, rate, weekDays } from "../src/findings";
import { privateNames } from "../src/recap";
import { schema } from "../src/report";
import { asks, Collection, type Input, kinds, type Report, sum, type Year } from "../src/stats";
import { reader, tell } from "../src/tell";
import { even, legacy, sidebar, sparse, sprinter, weekender } from "./profiles";

const all = (report: Report, year = 0) =>
  analyze(schema.parse(report).years[year], {
    history: report.source === "history",
    names: privateNames,
    unknown: privateNames.model,
  });
const only = <K extends Kind>(found: Finding[], kind: K) =>
  found.find((f): f is Finding & { kind: K } => f.kind === kind);
const words = (f: Finding, one = "prompt") => {
  const told = tell(f, 2026, one, reader);
  return [told.hero, told.title, told.copy, told.note].filter(Boolean).join(" ");
};
// Records with a month, or an exact day of the year, and as many copies as needed.
type Batch = Partial<Input> & { month?: number; day?: number; hour?: number; n: number };
function logs(batches: Batch[], source: Report["source"] = "logs") {
  const c = new Collection();
  for (const { month = 0, day = 1, hour = 12, n, ...rest } of batches)
    for (let i = 0; i < n; i++)
      c.add({
        session: `${month}-${day}`,
        text: "go on",
        ...rest,
        date: new Date(2026, month, day, hour),
      });
  return c.report(source);
}

test("contrasting years lead to different findings", () => {
  const top = (report: Report) => pick(all(report)).map((f) => f.kind);
  expect(top(sample())).toEqual(["handoff", "week", "project", "clock", "length", "task"]);
  expect(top(weekender())).toEqual(["rhythm", "mix", "depth", "half"]);
  expect(top(sprinter())).toEqual(["project", "clock", "length", "week", "half"]);
  expect(top(sidebar())).toEqual(["handoff", "project", "rhythm", "half"]);
});
test("an even year and a sparse year get no findings", () => {
  expect(all(even())).toEqual([]);
  expect(all(sparse())).toEqual([]);
});
test("reports from 0.3.1 get every finding that their counts support", () => {
  const kindsOf = (report: Report) => all(report).map((f) => f.kind);
  expect(kindsOf(legacy(sample()))).toEqual(["half", "week", "rhythm", "clock", "handoff"]);
  expect(kindsOf(legacy(sidebar()))).toEqual(["half", "rhythm"]);
  // The added detail never changes a number that an old report already had.
  const now = all(sample());
  for (const old of all(legacy(sample()))) expect(now).toContainEqual(old);
});

test("a handoff counts the two periods it names", () => {
  const report = sample(),
    y = report.years[0],
    f = only(all(report), "handoff");
  if (!f?.before || !f.after) throw Error("Missing handoff");
  expect([f.start, f.until, f.month, f.end]).toEqual([0, 4, 5, 11]);
  const inMonth = y.days.map((_, day) => new Date(2026, 0, day + 1).getMonth());
  const share = (name: string, from: number, to: number) => {
    const total = sum(y.days.filter((_, day) => inMonth[day] >= from && inMonth[day] <= to));
    const list = y.months.slice(from, to + 1).flat();
    return sum(list.filter(([id]) => id === name).map(([, n]) => n)) / total;
  };
  expect(f.before.to).toBeCloseTo(share("GPT-6.3-Astra", 0, 4), 10);
  expect(f.after.to).toBeCloseTo(share("GPT-6.3-Astra", 5, 11), 10);
  expect(f.before.from).toBeCloseTo(share("Opus 5.6", 0, 4), 10);
  expect(f.after.from).toBeCloseTo(share("Opus 5.6", 5, 11), 10);
  expect(words(f)).toStartWith(
    "GPT-6.3-Astra took over in June and kept the lead. It took 64% of your prompts in Jun–Dec, against 17% in Jan–May. Opus 5.6 fell from 68% to 29%.",
  );
});
test("a short or thin change of model is not a handoff", () => {
  const run = (after: number, n: number) =>
    only(
      all(
        logs(
          Array.from({ length: 3 + after }, (_, month) => ({
            month,
            n,
            model: month < 3 ? "GPT-5" : "Opus 5",
          })),
        ),
      ),
      "handoff",
    );
  expect(run(3, 20)).toMatchObject({ from: "GPT-5", to: "Opus 5", month: 3, reign: 3 });
  expect(run(2, 20)).toBeUndefined();
  expect(run(3, 10)).toBeUndefined();
});
test("a month without a clear leader ends a run", () => {
  const months = [0, 1, 2, 3, 4, 5, 6];
  const list = months.flatMap((month) =>
    month === 3
      ? [
          { month, n: 20, model: "GPT-5" },
          { month, n: 20, model: "Opus 5" },
        ]
      : [{ month, n: 40, model: month < 3 ? "GPT-5" : "Opus 5" }],
  );
  expect(only(all(logs(list)), "handoff")).toBeUndefined();
});

test("the busiest week is compared with the median of full active weeks", () => {
  const { days } = sample().years[0],
    f = only(all(sample()), "week");
  if (!f) throw Error("Missing week");
  const weeks = Array.from({ length: 53 }, (_, w) => weekDays(2026, w));
  const full = weeks
    .filter((w) => w.end - w.start === 6)
    .map((w) => sum(days.slice(w.start, w.end + 1)))
    .filter(Boolean)
    .sort((a, b) => a - b);
  expect(f.weeks).toBe(full.length);
  expect(f.median).toBe((full[Math.floor((full.length - 1) / 2)] + full[full.length >> 1]) / 2);
  expect(f.count).toBe(sum(days.slice(f.start, f.end + 1)));
  expect(new Date(2026, 0, f.start + 1).getDay()).toBe(1);
  expect(words(f)).toContain("7.3× your usual week went into Oct 19–25. 197 prompts in 7 days.");
});
test("half of a year is the smallest set of days that reaches half", () => {
  const { days, total } = sample().years[0],
    f = only(all(sample()), "half");
  if (!f) throw Error("Missing half");
  const order = days.toSorted((a, b) => b - a);
  expect(sum(order.slice(0, f.top)) * 2).toBeGreaterThanOrEqual(total);
  expect(sum(order.slice(0, f.top - 1)) * 2).toBeLessThan(total);
});
test("a gap states both sides and that history may be lost", () => {
  const day = (first: number, last: number, n: number) =>
    Array.from({ length: last - first + 1 }, (_, i) => ({ day: first + i, n }));
  const f = only(all(logs([...day(1, 40, 1), ...day(61, 90, 4)])), "gap");
  expect(f).toMatchObject({ start: 40, end: 59, before: 14, after: 56 });
  expect(f && words(f)).toContain("20 days with no record. Then 56 prompts in two weeks.");
  expect(f && words(f)).toContain("can also mean lost history");
});
test("weekday averages count every calendar day between the first and last record", () => {
  const { days } = weekender().years[0],
    f = only(all(weekender()), "rhythm");
  const last = days.findLastIndex(Boolean);
  const mean = (weekend: boolean) => {
    const list = days
      .slice(0, last + 1)
      .filter((_, d) => (new Date(2026, 0, d + 1).getDay() % 6 === 0) === weekend);
    return sum(list) / list.length;
  };
  expect(f?.weekday).toBeCloseTo(mean(false), 2);
  expect(f?.weekend).toBeCloseTo(mean(true), 2);
});
test("no weekend records is said plainly instead of as a ratio", () => {
  const f = only(all(sidebar()), "rhythm");
  expect(f && words(f, "session start")).toStartWith(
    "You left weekends empty. All 250 session starts fell on weekdays.",
  );
});

test("a request goes to a model only when it stands apart from the rest", () => {
  const work = (reviews: number, others: number) =>
    only(
      all(
        logs([
          { n: reviews, text: "review it", model: "Opus 5" },
          { n: 60 - reviews, text: "review it", model: "GPT-5" },
          { n: others, text: "fix it", model: "Opus 5" },
          { n: 200 - others, text: "fix it", model: "GPT-5" },
        ]),
      ),
      "task",
    );
  expect(work(45, 60)).toMatchObject({
    model: "Opus 5",
    task: "Review",
    inside: { n: 45, of: 60 },
    outside: { n: 60, of: 200 },
  });
  // Close shares, and a clear gap in too few requests.
  expect(work(24, 70)?.task).not.toBe("Review");
  expect(
    only(
      all(
        logs([
          { n: 12, text: "review it", model: "Opus 5" },
          { n: 60, text: "fix it", model: "Opus 5" },
          { n: 200, text: "fix it", model: "GPT-5" },
        ]),
      ),
      "task",
    )?.task,
  ).not.toBe("Review");
});
test("task shares come from joint counts, never from two separate lists", () => {
  const report = sample(),
    y = report.years[0],
    f = only(all(report), "task");
  if (!f || !y.detail) throw Error("Missing task");
  const row = y.detail.tasks.counts[y.detail.tasks.models.indexOf("Opus 5.6")],
    review = kinds.indexOf("Review");
  expect(f.inside).toEqual({ n: row[review], of: sum(y.detail.tasks.counts.map((r) => r[review])) });
  expect(f.inside.of + f.outside.of).toBe(sum(y.models.map(([, n]) => n)));
  expect(sum(f.rows.map((r) => r.total))).toBe(f.inside.of + f.outside.of);
  expect(only(all(legacy(report)), "task")).toBeUndefined();
});

test("a return needs an absence while other projects went on", () => {
  const f = only(all(sample()), "project");
  if (!f) throw Error("Missing project");
  const echo = sample().years[0].detail?.projects;
  const row = echo?.weeks[echo.names.indexOf("echo")] ?? [];
  expect(f).toMatchObject({ mode: "return", name: "echo" });
  expect(sum(row.slice(f.start, f.end + 1))).toBe(0);
  expect(row[f.start - 1]).toBeGreaterThan(0);
  expect(row[f.end + 1]).toBeGreaterThan(0);
  expect(f.count).toBe(sum(row.slice(f.end + 1, f.end + 9)));
  // With nothing else recorded, the same pause says nothing about the project.
  const alone = [0, 5].flatMap((month) => [1, 8].map((day) => ({ month, day, n: 30, repo: "a" })));
  expect(only(all(logs([...alone, { month: 0, n: 5, repo: "b" }])), "project")?.mode).not.toBe("return");
});
test("a focus holds most of a project in few weeks", () => {
  const f = only(all(sprinter()), "project");
  expect(f).toMatchObject({ mode: "focus", name: "lagoon" });
  if (!f) throw Error("Missing focus");
  expect(f.count / f.total).toBeGreaterThanOrEqual(0.6);
  expect(f.end - f.start).toBeLessThan(8);
});

test("changes compare the first and second half of the recorded months", () => {
  const y = sample().years[0],
    detail = y.detail;
  if (!detail) throw Error("Missing detail");
  const found = all(sample());
  const half = (rows: number[][], from: number, columns: number[]) =>
    sum(rows.slice(from, from + 6).map((row) => sum(columns.map((c) => row[c]))));
  const prompts = [0, 6].map((from) => sum(detail.lengths.slice(from, from + 6).map(sum)));
  const long = only(found, "length"),
    please = only(found, "ask"),
    mix = only(found, "mix");
  expect([long?.early.n, long?.late.n]).toEqual([0, 6].map((m) => half(detail.lengths, m, [3, 4])));
  expect([please?.early.n, please?.late.n]).toEqual(
    [0, 6].map((m) => half(detail.asks, m, [asks.indexOf("Please …")])),
  );
  expect([mix?.early.n, mix?.late.n]).toEqual(
    [0, 6].map((m) => half(detail.kinds, m, [kinds.indexOf("Review")])),
  );
  for (const f of [long, please, mix]) expect([f?.early.of, f?.late.of]).toEqual(prompts);
});
test("prompts per chat are called turns, because they measure no time", () => {
  const f = only(all(weekender()), "depth");
  if (!f) throw Error("Missing depth");
  expect(rate(f.late)).toBeGreaterThan(rate(f.early) * 1.6);
  expect(words(f)).toStartWith(
    "You used more turns per chat. 3.5 prompts per chat in Jun–Oct, up from 1.9",
  );
  expect(words(f)).not.toMatch(/longer|time|hour|minute/);
});
test("wording only fills an empty place, after every other finding", () => {
  const found = all(sample());
  expect(only(found, "ask")).toBeDefined();
  expect(pick(found).map((f) => f.kind)).not.toContain("ask");
  // The same finding shows when a year has little else, and then comes last.
  const few = found.filter((f) => ["ask", "clock", "task"].includes(f.kind));
  expect(pick(few).map((f) => f.kind)).toEqual(["clock", "task", "ask"]);
});

test("a small change stays unnamed", () => {
  // Reviews grow by five points, which is under the limit of eight.
  const months = Array.from({ length: 8 }, (_, month) => month);
  const list = months.flatMap((month) => [
    { month, n: month < 4 ? 15 : 20, text: "review it" },
    { month, n: month < 4 ? 85 : 80, text: "fix it" },
  ]);
  expect(only(all(logs(list)), "mix")).toBeUndefined();
});
test("findings of one family never crowd out the others, and no list is longer than asked", () => {
  for (const report of [sample(), weekender(), sprinter(), sidebar()])
    for (const limit of [1, 3, 6]) {
      const list = pick(all(report), limit);
      expect(list.length).toBeLessThanOrEqual(limit);
      expect(list.filter((f) => ["half", "week", "gap"].includes(f.kind)).length).toBeLessThan(3);
      expect(new Set(list).size).toBe(list.length);
    }
});
test("every sentence of every profile names a size and stays free of blanks", () => {
  for (const report of [sample(), weekender(), sprinter(), sidebar(), legacy(sample())])
    for (const [i, y] of report.years.entries())
      for (const f of all(report, i)) {
        const text = words(f, report.source === "history" ? "session start" : "prompt");
        expect(text).toMatch(/\d/);
        expect(text).not.toMatch(/undefined|NaN|Infinity|null|[\u3040-\u30ff\u4e00-\u9fff]/);
        expect(text).not.toMatch(/because|thanks to|expert|genius|night owl|early bird/i);
        expect(y.total).toBeGreaterThan(0);
      }
});
test("strength stays between nothing and one for every finding", () => {
  for (const report of [sample(), weekender(), sprinter(), sidebar()])
    for (const { strength } of all(report)) {
      expect(strength).toBeGreaterThan(0);
      expect(strength).toBeLessThanOrEqual(1);
    }
});
const partial = (y: Year) => ({ ...y, detail: undefined, months: y.months.map(() => []), models: [] });
test("a report without models or detail still opens on its days and hours", () => {
  const report = sample();
  report.years = [partial(report.years[0])];
  report.truncated = true;
  expect(all(report).map((f) => f.kind)).toEqual(["half", "week", "rhythm", "clock"]);
});
