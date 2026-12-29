import { publicCategory } from "./labels";
import { type Card, summary } from "./share";
import type { Report, Row, Year } from "./stats";

export type Options = { calendar?: boolean; insights?: boolean; git?: boolean };
export type Recap = {
  card: Card;
  calendar?: number[];
  models?: Row[];
  monthly?: number[][];
  otherModels?: number;
  monthlyOther?: number[];
  mix?: Row[];
  span?: number;
  commits?: number;
  prs?: number;
};

// Only complete, known IDs map to public labels. Never trim arbitrary prefixes or date suffixes.
const models = new Map<string, string>();
function register(provider: string, label: string, ...ids: string[]) {
  models.set(label.toLowerCase(), label);
  for (const id of ids) {
    models.set(id, label);
    models.set(`${provider}/${id}`, label);
  }
}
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
  "GPT-5.1-Codex",
  "GPT-5.1-Codex-Max",
  "GPT-5.1-Codex-Mini",
  "GPT-5.2-Codex",
  "GPT-5.3-Codex",
  "GPT-5.3-Codex-Spark",
  "GPT-5.6-Luna",
  "GPT-6-Luna",
  "GPT-6-Sol",
  "GPT-6-Astra",
  "GPT-6.1-Sol",
  "GPT-6.1-Terra",
  "GPT-6.2-Sol",
  "GPT-6.2-Astra",
  "GPT-6.3-Astra",
])
  register("openai", label, label.toLowerCase());
for (const label of [
  "Opus 4.5",
  "Opus 4.6",
  "Opus 4.7",
  "Opus 4.8",
  "Sonnet 4.5",
  "Sonnet 4.6",
  "Haiku 4.5",
  "Fable 5",
  "Fable 5.1",
  "Fable 5.2",
  "Opus 5",
  "Opus 5.5",
  "Opus 5.6",
  "Sonnet 5",
  "Sonnet 5.5",
  "Sonnet 5.6",
  "Haiku 5.5",
]) {
  const id = label.toLowerCase().replace(" ", "-");
  register("anthropic", label, id, `claude-${id}`, `claude-${id.replace(".", "-")}`);
}
register("anthropic", "Opus 4.5", "claude-opus-4-5-20251101");
register("anthropic", "Sonnet 4.5", "claude-sonnet-4-5-20250929");
register("anthropic", "Haiku 4.5", "claude-haiku-4-5-20251001");
register("google", "Gemini 3", "gemini-3");
register("google", "Gemini 3 Pro", "gemini-3-pro", "gemini-3-pro-preview");
register("google", "Gemini 3 Flash", "gemini-3-flash", "gemini-3-flash-preview");

function safeRows(rows: Row[], label: (s: string) => string | undefined) {
  const totals = new Map<string, number>();
  for (const [raw, n] of rows) {
    const key = label(raw);
    if (key) totals.set(key, (totals.get(key) ?? 0) + n);
  }
  return Array.from(totals).sort((a, b) => b[1] - a[1]);
}
const other = "Other";
const model = (name: string) => models.get(name.toLowerCase());
type Breakdown = Pick<Recap, "models" | "monthly" | "otherModels" | "monthlyOther">;
// Exports group unknown IDs under one label. The private story passes them through.
export function modelBreakdown(y: Year, limit = 3, unknown?: (name: string) => string): Breakdown {
  const label = (name: string) => model(name) ?? unknown?.(name) ?? other;
  const annual = safeRows(y.models, label);
  const months = monthlyRows(y, unknown).map((rows) => new Map(rows));
  const combined = new Map(safeRows(y.months.flat(), label));
  // A report keeps only ten IDs per leaderboard. A full annual list can omit
  // aliases found in separate months. Use one source, never add both together.
  const canRecover =
    y.models.length === 10 &&
    annual.every(([name, n]) => (combined.get(name) ?? 0) >= n) &&
    Array.from(combined.values()).reduce((sum, n) => sum + n, 0) <= y.total;
  const totals = canRecover ? safeRows(Array.from(combined), (name) => name) : annual;
  if (!totals.length) return {};
  const result: Breakdown = {};
  const top = totals.filter(([name]) => unknown || name !== other).slice(0, limit);
  const named = new Set(top.map(([name]) => name));
  const remainder = (rows: Iterable<Row>) => {
    let sum = 0;
    for (const [name, n] of rows) if (!named.has(name)) sum += n;
    return sum;
  };
  if (top.length) result.models = top;
  const rest = remainder(totals);
  if (rest) result.otherModels = rest;
  if (totals.length === combined.size && totals.every(([name, n]) => combined.get(name) === n)) {
    if (top.length) result.monthly = top.map(([name]) => months.map((m) => m.get(name) ?? 0));
    if (rest) result.monthlyOther = months.map(remainder);
  }
  return result;
}
export const monthlyRows = (y: Year, unknown?: (name: string) => string) =>
  y.months.map((rows) => safeRows(rows, (name) => model(name) ?? unknown?.(name) ?? other));

export function recap(y: Year, report: Report, demo: boolean, options: Options = {}): Recap {
  const film: Recap = { card: summary(y, report, demo) };
  if (options.calendar) film.calendar = y.days.slice();
  if (options.insights && !film.card.history) {
    Object.assign(film, modelBreakdown(y));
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
  const list = ["total", "grid", "streak"];
  if (film.models || film.otherModels) list.push("models");
  if (film.mix) list.push("mix");
  if (film.commits !== undefined || film.prs !== undefined) list.push("git");
  return [...list, "end"];
}
