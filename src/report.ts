import { z } from "zod";
import { daysIn } from "./stats";

z.config({ jitless: true });
const count = z.number().int().min(0).max(1e9);
const ranking = z.array(z.tuple([z.string().min(1).max(100), count.positive()])).max(10);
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
  })
  .refine(
    (y) =>
      y.days.length === daysIn(y.year) &&
      [y.days, y.hours].every((a) => a.reduce((s, n) => s + n, 0) === y.total),
  );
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
