import { publicCategory } from "./language";
import { type Card, summary } from "./share";
import type { Report, Row, Year } from "./stats";

export type Options = { calendar?: boolean; insights?: boolean; git?: boolean };
export type Recap = {
  card: Card;
  calendar?: number[];
  models?: Row[];
  monthly?: number[][];
  mix?: Row[];
  span?: number;
  commits?: number;
  prs?: number;
};

// Accept whole IDs only. A provider prefix, suffix or custom deployment may identify a person.
const models = new Map<string, string>();
for (const label of [
  "GPT-5",
  "GPT-5.1",
  "GPT-5.2",
  "GPT-5.3",
  "GPT-5.4",
  "GPT-5.5",
  "GPT-6",
  "GPT-6.3",
  "GPT-5-Codex",
  "GPT-5.3-Codex",
  "Gemini 3",
  "Gemini 3 Pro",
  "Gemini 3 Flash",
  "Opus 4.5",
  "Opus 4.6",
  "Opus 4.7",
  "Sonnet 4.5",
  "Sonnet 4.6",
  "Haiku 4.5",
]) {
  const id = label.toLowerCase();
  models.set(id, label);
  models.set(id.replaceAll(" ", "-"), label);
  if (/^(opus|sonnet|haiku)/.test(id)) models.set(`claude-${id.replace(/[ .]/g, "-")}`, label);
}
function safeRows(rows: Row[], label: (s: string) => string | undefined) {
  const totals = new Map<string, number>();
  for (const [raw, n] of rows) {
    const key = label(raw);
    if (key) totals.set(key, (totals.get(key) ?? 0) + n);
  }
  return Array.from(totals).sort((a, b) => b[1] - a[1]);
}
const model = (name: string) => models.get(name.toLowerCase());

export function recap(y: Year, report: Report, demo: boolean, options: Options = {}): Recap {
  const film: Recap = { card: summary(y, report, demo) };
  if (options.calendar) film.calendar = y.days.slice();
  if (options.insights && !film.card.history) {
    const top = safeRows(y.models, model).slice(0, 3);
    if (top.length) {
      film.models = top;
      const months = y.months.map((rows) => new Map(safeRows(rows, model)));
      const monthly = top.map(([label]) => months.map((m) => m.get(label) ?? 0));
      // Reports store truncated rankings. Only animate real monthly splits when they reconcile.
      if (monthly.every((series, i) => series.reduce((a, b) => a + b, 0) === top[i][1]))
        film.monthly = monthly;
    }
    const mix = safeRows(y.categories, publicCategory).slice(0, 4);
    if (mix.length) film.mix = mix;
    if (y.longest !== null) film.span = y.longest;
  }
  if (options.git) {
    if (y.commits !== null) film.commits = y.commits;
    if (y.prs !== null) film.prs = y.prs;
  }
  return film;
}

export function chapters(film: Recap) {
  const list = ["total", "grid"];
  if (film.models) list.push("models");
  if (film.mix) list.push("mix");
  list.push("streak");
  if (film.commits !== undefined || film.prs !== undefined) list.push("git");
  return [...list, "end"];
}
