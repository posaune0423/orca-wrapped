import { type Report, weekday } from "../src/stats";
import { type Batch, logs } from "./profiles";

// Synthetic years with lopsided, tied, missing or cut-off records. Each one once led to a wrong claim.
const series = (n: number, row: (i: number) => Batch) => Array.from({ length: n }, (_, i) => row(i));
const crowd = (n: number, each: number, month = 0) =>
  series(n, (i) => ({ month, n: each, model: `example-${i}` }));

// GPT-6 has the most reviews, but too few prompts in all to be listed by name.
export const hiddenWinner = () =>
  logs([
    { n: 40, model: "gpt-5", text: "review" },
    { n: 30, model: "gpt-5" },
    ...crowd(7, 100),
    { n: 60, model: "gpt-6", text: "review" },
  ]);
// The same shape with one model fewer, so every count is listed.
export const listedWinner = () =>
  logs([
    { n: 40, model: "gpt-5", text: "review" },
    { n: 30, model: "gpt-5" },
    ...crowd(6, 100),
    { n: 60, model: "gpt-6", text: "review" },
  ]);
// Echo fills four weeks. A project too small to be listed by name was busier in each of them.
export const hiddenProject = () =>
  logs([
    ...["a", "b", "c", "d", "e"].flatMap((repo) => series(50, (i) => ({ day: 5 + i * 7, n: 2, repo }))),
    ...series(4, (i) => ({ day: 145 + i * 7, n: 12, repo: "echo" })),
    ...series(6, (i) => ({ day: 12 + i * 7, n: 2, repo: "echo" })),
    ...series(4, (i) => ({ day: 145 + i * 7, n: 13, repo: "lagoon" })),
  ]);
// GPT-6 leads the year once its second ID is added.
export const aliases = () =>
  logs([
    { n: 100, model: "gpt-5" },
    { n: 90, model: "gpt-6" },
    ...crowd(8, 25),
    { month: 1, n: 20, model: "openai/gpt-6" },
  ]);
// The same year as an importer wrote it that cut its lists before it added up the IDs.
export function cutAliases(): Report {
  const report = aliases(),
    [y] = report.years;
  const rest = Array.from({ length: 8 }, (_, i): [string, number] => [`example-${i}`, 25]);
  y.models = [["gpt-5", 100], ["gpt-6", 90], ...rest];
  y.months[0] = y.models;
  y.months[1] = [["openai/gpt-6", 20]];
  return report;
}
// 900 of 919 prompts on one day.
export const oneDay = () => logs([{ day: 1, n: 900 }, ...series(19, (i) => ({ day: i + 2, n: 1 }))]);
export const saturdays = () => logs(series(10, (i) => ({ day: 3 + i * 7, n: 9 })));
// Weekdays are as busy at 6 pm as at 8 am, and weekends at 6 pm.
export const tiedWindows = () =>
  logs([
    { day: 5, hour: 8, n: 50 },
    { day: 5, hour: 18, n: 50 },
    { day: 10, hour: 18, n: 50 },
  ]);
export const tiedHour = () =>
  logs([
    { day: 1, hour: 20, n: 50 },
    { day: 2, hour: 21, n: 50 },
  ]);
export const threePeaks = () => logs([8, 14, 20].map((hour, i) => ({ day: i + 1, hour, n: 50 })));
// Tuesdays and Thursdays hold the same number of prompts.
export const tiedDays = () =>
  logs(series(70, (i) => ({ day: i + 5, n: [1, 3].includes(weekday(2026, i + 4)) ? 10 : 3 })));
// Five recorded months with holes between them. The report lists every model.
export const holes = () =>
  logs([0, 1, 3, 7, 10].map((month, i) => ({ month, n: 26, model: i < 2 ? "gpt-5" : "gpt-6" })));
// The same holes with crowded lists, so some shares have only a lowest and a highest value.
export const crowdedHoles = () =>
  logs([
    ...[0, 1].map((month) => ({ month, n: 42, model: "gpt-5" })),
    ...[3, 7, 10].flatMap((month) => [
      { month, n: 40, model: "gpt-6" },
      { month, n: 2, model: "gpt-5" },
      { month, n: 1 },
      ...crowd(9, 3, month),
    ]),
  ]);
// GPT-6 goes from 44% to 56% in too few prompts to tell.
export const modest = () =>
  logs(
    [0, 1, 2, 3, 4].flatMap((month) => [
      { month, n: month < 2 ? 14 : 11, model: "gpt-5" },
      { month, n: month < 2 ? 11 : 14, model: "gpt-6" },
    ]),
  );
export const modestAgents = () =>
  logs(
    [0, 1, 2, 3, 4].flatMap((month) => [
      { month, n: month < 2 ? 14 : 11, tool: "Codex", text: undefined },
      { month, n: month < 2 ? 11 : 14, tool: "Claude Code", text: undefined },
    ]),
    "history",
  );
// Echo returns after months, and the records end a few days later.
const comeback = (weeks: number, day: number) =>
  logs([
    ...series(weeks, (i) => ({ day: 5 + i * 7, n: 7, repo: i < 12 ? "echo" : "tide" })),
    { day, n: 30, repo: "echo" },
    { day: day + 2, n: 7, repo: "echo" },
  ]);
export const lateReturn = () => comeback(51, 362);
export const cutReturn = () => comeback(25, 180);
export const fullReturn = () =>
  logs([
    ...series(50, (i) => ({ day: 5 + i * 7, n: 7, repo: i < 12 || i === 25 ? "echo" : "tide" })),
    { day: 181, n: 30, repo: "echo" },
  ]);
const days = (first: number, last: number, n: number) =>
  series(last - first + 1, (i) => ({ day: first + i, n }));
// Records that start just before a gap, or stop just after it, show only part of the two weeks.
export const lateStart = () => logs([...days(36, 40, 1), ...days(61, 90, 4)]);
export const earlyStop = () => logs([...days(1, 40, 1), ...days(61, 66, 8)]);
