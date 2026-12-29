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

test("B1: rank current and dated Orca IDs before displaying three labels", () => {
  const report = sample(),
    y = report.years[0];
  y.models = [
    ["claude-fable-5-2", 1200],
    ["claude-opus-5-6", 700],
    ["claude-sonnet-4-5-20250929", 500],
    ["claude-opus-4-5-20251101", 300],
    ["gpt-5.4", 120],
    ["gpt-5.3-codex", 60],
    ["claude-opus-4-6", 11],
  ];
  y.months = y.months.map(() => []);
  const film = recap(y, report, false, { insights: true });
  expect(film.models).toEqual([
    ["Fable 5.2", 1200],
    ["Opus 5.6", 700],
    ["Sonnet 4.5", 500],
  ]);
  expect(film.otherModels).toBe(491);
});

test("combine aliases across months and keep even a larger private aggregate outside the race", () => {
  const report = sample(),
    y = report.years[0];
  y.months = y.months.map(() => []);
  y.months[0] = [
    ["private/gpt-5.2-codex", 65],
    ["gpt-5.2-codex", 30],
    ["claude-opus-4-5-20251101", 22],
  ];
  y.months[1] = [
    ["claude-opus-4-5-20251102", 90],
    ["anthropic/claude-opus-4.5", 19],
    ["openai/gpt-5.2-codex", 2],
  ];
  y.models = y.months.flat();
  const film = recap(y, report, false, { insights: true });
  expect(film.models).toEqual([
    ["Opus 4.5", 41],
    ["GPT-5.2-Codex", 32],
  ]);
  expect(film.monthly?.map((series) => series.slice(0, 2))).toEqual([
    [22, 19],
    [30, 2],
  ]);
  expect(film.otherModels).toBe(155);
  expect(film.monthlyOther?.slice(0, 2)).toEqual([65, 90]);
  expect(JSON.stringify(film)).not.toMatch(/private|2025110|anthropic|openai/);
});

test("an unknown-only report shows an aggregate without a named winner", () => {
  const report = sample(),
    y = report.years[0];
  y.models = [
    ["gpt-6.3-astra-private", 60],
    ["vendor/claude-opus-5-6", 42],
  ];
  y.months = y.months.map(() => []);
  const film = recap(y, report, false, { insights: true });
  expect(film.models).toBeUndefined();
  expect(film.otherModels).toBe(102);
  expect(chapters(film)).toContain("models");
});

test("monthly aliases below a full report's annual cutoff still count toward the ranking", () => {
  const report = sample(),
    y = report.years[0];
  y.models = [
    ["gpt-6.3-astra", 15],
    ...Array.from({ length: 9 }, (_, i): [string, number] => [`hidden-${i}`, 10]),
  ];
  y.months = y.months.map(() => []);
  y.months[0] = y.models;
  y.months[1] = [["gpt-5.2-codex", 9]];
  y.months[2] = [["openai/gpt-5.2-codex", 9]];
  const film = recap(y, report, false, { insights: true });
  expect(film.models).toEqual([
    ["GPT-5.2-Codex", 18],
    ["GPT-6.3-Astra", 15],
  ]);
  expect(film.otherModels).toBe(90);
});
