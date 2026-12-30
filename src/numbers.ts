import { monthTotals } from "./findings";
import { category, count, dayName, fmt, monthName, phraseLabel, rangeName } from "./labels";
import { drawn, known, leaders } from "./monthly";
import { modelBreakdown, modelMonths, privateNames } from "./recap";
import { unitName } from "./share";
import { idle, longestRun, type Row, sum, weekday, type Year } from "./stats";
import { hourName } from "./tell";

// Every count in the report as text: the yearly measures first, then each full list.
export type Fact = { name: string; value: string; detail?: string };
export type Table = { title: string; note?: string; rows: Row[] };
export const windowDays = 14;
export function busiest(days: number[]) {
  let inside = 0;
  const values = days.map((n, i) => {
    inside += n - (days[i - windowDays] ?? 0);
    return inside;
  });
  // Counts only grow until the first full window, so skipping the partial ones loses no peak.
  const value = Math.max(...values),
    end = values.indexOf(value, Math.min(windowDays, days.length) - 1);
  return { start: Math.max(0, end - windowDays + 1), end, value };
}

export function facts(y: Year, history: boolean): Fact[] {
  const { year, days, hours } = y,
    one = unitName(history);
  const active = days.filter(Boolean).sort((a, b) => a - b),
    n = active.length,
    high = active[n - 1],
    peaks = active.filter((v) => v === high).length,
    median = (active[Math.floor((n - 1) / 2)] + active[Math.floor(n / 2)]) / 2;
  const run = longestRun(days),
    during = sum(days.slice(run.start, run.end + 1)),
    wave = busiest(days),
    top = Math.max(...hours),
    tied = hours.filter((v) => v === top).length;
  const list: Fact[] = [
    { name: `${one[0].toUpperCase()}${count(y.total, one, false).slice(1)}`, value: fmt(y.total) },
    { name: "Active days", value: fmt(n), detail: `Median ${fmt(median)} per active day` },
    {
      name: "Busiest day",
      value: fmt(high),
      detail: peaks > 1 ? `Reached on ${peaks} days` : dayName(year, days.indexOf(high)),
    },
    {
      name: "Longest streak",
      value: count(run.length, "day"),
      detail: `${rangeName(year, run.start, run.end)}, ${count(during, one)}`,
    },
    {
      name: `Busiest ${windowDays} days`,
      value: fmt(wave.value),
      detail: rangeName(year, wave.start, wave.end),
    },
    {
      name: "Busiest hour",
      value: tied > 1 ? `${tied} tied` : hourName(hours.indexOf(top)),
      detail: `${count(top, one)}${tied > 1 ? " each" : ""}, local time`,
    },
  ];
  if (y.longest !== null) {
    const at = y.detail?.longest;
    list.push({
      name: "Longest chat",
      value: `${fmt(y.longest)} min`,
      detail: `${at ? `${dayName(year, at.day)}, ${count(at.prompts, "prompt")}. ` : ""}First prompt to last, no gap over ${idle} minutes`,
    });
  }
  if (y.commits !== null)
    list.push({ name: "Commits", value: fmt(y.commits), detail: "Your author email, local branches" });
  if (y.prs !== null)
    list.push({ name: "Pull requests", value: fmt(y.prs), detail: "Your GitHub login" });
  return list;
}

function merged(rows: Row[], name: (key: string) => string): Row[] {
  const totals = new Map<string, number>();
  for (const [key, n] of rows) totals.set(name(key), (totals.get(name(key)) ?? 0) + n);
  return [...totals].sort((a, b) => b[1] - a[1]);
}
const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export function tables(y: Year): Table[] {
  const spans = modelMonths(y, privateNames.model);
  const lead = leaders(spans).flatMap((row, m): Row[] => {
    const span = row && spans.labels.get(row.name)?.[m],
      n = drawn(span);
    if (!row || !n) return [];
    return [[`${monthName(m)}: ${row.name}${known(span) === undefined ? ", at least" : ""}`, n]];
  });
  const week = Array<number>(7).fill(0);
  for (const [day, n] of y.days.entries()) week[weekday(y.year, day)] += n;
  const tools = y.detail?.tools,
    { models = [], monthly } = modelBreakdown(y, 10, privateNames.model),
    // A full list can hide another ID of a model, unless the months prove its count.
    least = y.models.length === 10 && !monthly;
  const list: Table[] = [
    {
      title: "Models",
      rows: models,
      note: `${least ? "At least this many prompts" : "Prompts"} with a known model, up to ten names`,
    },
    { title: "Leading model by month", rows: lead, note: "Months with a certain leader" },
    {
      title: "Agents",
      rows: tools ? tools.names.map((name, i): Row => [name, sum(tools.months[i])]) : [],
    },
    {
      title: "Requests",
      rows: merged(y.categories, category),
      note: "One label per prompt, from keywords",
    },
    {
      title: "Ways of asking",
      rows: merged(y.phrases, phraseLabel),
      note: "Fixed patterns. Japanese ones are shown in English",
    },
    { title: "Projects", rows: y.repos, note: "Up to ten names" },
    { title: "Months", rows: monthTotals(y).map((n, m): Row => [monthName(m), n]) },
    { title: "Weekdays", rows: week.map((n, d): Row => [days[d], n]) },
    { title: "Hours", rows: y.hours.map((n, h): Row => [hourName(h), n]), note: "Local time" },
  ];
  return list.filter((table) => table.rows.length);
}
