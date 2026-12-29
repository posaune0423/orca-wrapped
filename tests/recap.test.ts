import { expect, test } from "bun:test";
import { sample } from "../src/demo";
import { recap, chapters } from "../src/recap";
import { summary } from "../src/share";

test("the default film uses only the anonymous poster fields, even in a rich year", () => {
  const report = sample(),
    y = report.years[0];
  const film = recap(y, report, true);
  expect(film).toEqual({ card: summary(y, report, true) });
  expect(chapters(film)).toEqual(["total", "grid", "streak", "end"]);
});

test("extras require a separate choice and use exact fixed labels even for hostile reports", () => {
  const report = sample(),
    y = report.years[0];
  const secret = "GPT-5.4 /private/SECRET";
  y.models = [
    [secret, 90],
    ["gpt-5.4", 14],
    ["GPT-5.4", 9],
    ["__proto__", 1],
  ];
  y.months[0] = [[secret, 9]];
  y.categories = [
    ["Build SECRET", 32],
    ["修正", 6],
    ["constructor", 10],
  ];
  y.phrases = y.repos = [[secret, 8]];
  report.zone = secret;
  y.commits = 0;
  y.prs = null;
  const film = recap(y, report, false, { insights: true, git: true });
  expect(film.models).toEqual([["GPT-5.4", 23]]);
  expect(film.mix).toEqual([["Debug", 6]]);
  expect(film.commits).toBe(0);
  expect(film.prs).toBeUndefined();
  expect(film.calendar).toBeUndefined();
  expect(JSON.stringify(film)).not.toMatch(/SECRET|private|constructor|__proto__/);
  const dates = recap(y, report, false, { calendar: true });
  expect(dates.calendar).toEqual(y.days);
  expect(dates.models).toBeUndefined();
  expect(dates.commits).toBeUndefined();
  expect(dates.span).toBeUndefined();
});

test("missing metrics do not create empty scenes or convert absent counts to zero", () => {
  const report = sample(),
    y = report.years[0];
  y.models = y.categories = [];
  y.commits = y.prs = y.longest = null;
  report.truncated = true;
  const film = recap(y, report, false, { insights: true, git: true });
  expect(film.card.truncated).toBe(true);
  expect(chapters(film)).toEqual(["total", "grid", "streak", "end"]);
  expect(chapters(recap(sample().years[0], report, true, { insights: true, git: true }))).toEqual([
    "total",
    "grid",
    "models",
    "mix",
    "streak",
    "git",
    "end",
  ]);
});

test("only show a monthly race when the top series cover their annual counts", () => {
  const report = sample(),
    y = report.years[0];
  const film = recap(y, report, true, { insights: true });
  expect(film.monthly?.map((months) => months.reduce((a, b) => a + b, 0))).toEqual(
    y.models.map(([, count]) => count),
  );
  y.months[0] = [];
  const incomplete = recap(y, report, true, { insights: true });
  expect(incomplete.monthly).toBeUndefined();
  expect(incomplete.models).toEqual(film.models);
});
