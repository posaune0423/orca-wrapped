import { z } from "zod";
import { asks, daysIn, kinds, lengths, sum, toolNames, weeksIn } from "./stats";

z.config({ jitless: true });
const count = z.number().int().min(0).max(1e9);
const ranking = z.array(z.tuple([z.string().min(1).max(100), count.positive()])).max(10);
const name = z.string().min(1).max(100);
const grid = (rows: number, columns: number) => z.array(z.array(count).length(columns)).length(rows);
// Added in 0.4.0. Older versions ignore it, and reports without it still open.
const detail = z.object({
  grid: grid(7, 24),
  projects: z.object({
    names: z.array(name).max(6),
    weeks: z.array(z.array(count).max(54)).max(6),
    rest: z.array(count).max(54),
  }),
  tools: z.object({
    names: z.array(z.enum(toolNames)).max(toolNames.length),
    months: z.array(z.array(count).length(12)).max(toolNames.length),
  }),
  tasks: z.object({
    models: z.array(name).max(8),
    counts: z.array(z.array(count).length(kinds.length)).max(8),
    rest: z.array(count).length(kinds.length),
  }),
  kinds: grid(12, kinds.length),
  asks: grid(12, asks.length),
  lengths: grid(12, lengths.length + 1),
  chats: z.array(count).length(12),
  longest: z.object({ day: z.number().int().min(0).max(365), prompts: count.positive() }).nullable(),
});
type Shape = { year: number; total: number; detail?: z.infer<typeof detail> };
// Every breakdown has to fit the year it belongs to, or its shares would be wrong.
function fits({ year, total, detail: d }: Shape) {
  if (!d) return true;
  const all = (rows: number[][]) => sum(rows.map(sum));
  const { projects, tools, tasks } = d;
  return (
    all(d.grid) === total &&
    projects.names.length === projects.weeks.length &&
    [...projects.weeks, projects.rest].every((row) => row.length === weeksIn(year)) &&
    all([...projects.weeks, projects.rest]) <= total &&
    tools.names.length === tools.months.length &&
    all(tools.months) <= total &&
    tasks.models.length === tasks.counts.length &&
    all([...tasks.counts, tasks.rest]) <= total &&
    all(d.lengths) <= total &&
    d.lengths.every(
      (row, m) => sum(d.kinds[m]) === sum(row) && sum(d.asks[m]) <= sum(row) && d.chats[m] <= sum(row),
    ) &&
    (!d.longest || d.longest.day < daysIn(year))
  );
}
const year = z
  .object({
    year: z.number().int().min(2000).max(2100),
    total: count.positive(),
    days: z.array(count).max(366),
    hours: z.array(count).length(24),
    models: ranking,
    months: z.array(ranking).length(12),
    repos: ranking,
    categories: ranking,
    phrases: ranking,
    longest: count.positive().nullable(),
    commits: count.nullable(),
    prs: count.nullable(),
    detail: detail.optional(),
  })
  .refine(
    (y) =>
      y.days.length === daysIn(y.year) &&
      [y.days, y.hours].every((a) => a.reduce((s, n) => s + n, 0) === y.total),
  )
  .refine(fits);
export const schema = z
  .object({
    version: z.literal(1),
    source: z.enum(["history", "logs"]),
    zone: z.string().max(80),
    skipped: count,
    undated: count,
    truncated: z.boolean(),
    years: z.array(year).max(101),
  })
  .refine((r) => new Set(r.years.map((y) => y.year)).size === r.years.length);
