import { analyze, type Finding, type Kind, pick } from "./findings";
import { publicCategory } from "./labels";
import { known, monthlySpans } from "./monthly";
import { type Card, summary } from "./share";
import type { Report, Row, Year } from "./stats";

export type Options = { calendar?: boolean; insights?: boolean; git?: boolean };
export type Recap = {
  card: Card;
  calendar?: number[];
  findings: Finding[];
  models?: Row[];
  otherModels?: number;
  mix?: Row[];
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
// The private story keeps unknown IDs as they are.
export const privateNames = { model: (id: string) => model(id) ?? id };
type Breakdown = Pick<Recap, "models" | "otherModels"> & { monthly?: number[][] };
// Exports group unknown IDs under one label. The private story passes them through.
export const modelMonths = (y: Year, unknown?: (name: string) => string) =>
  monthlySpans(
    y,
    (id) => model(id) ?? unknown?.(id) ?? other,
    (label) => label === other || model(label) !== undefined,
  );
export function modelBreakdown(y: Year, limit = 3, unknown?: (name: string) => string): Breakdown {
  const annual = safeRows(y.models, (name) => model(name) ?? unknown?.(name) ?? other);
  const months = modelMonths(y, unknown).labels;
  const combined = new Map(
    Array.from(months, ([name, spans]): Row => [name, spans.reduce((sum, s) => sum + s.low, 0)]),
  );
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
  if (top.length) result.models = top;
  const rest = totals.reduce((sum, [, n]) => sum + n, 0) - top.reduce((sum, [, n]) => sum + n, 0);
  if (rest) result.otherModels = rest;
  // Running totals need every month of every line, and must end at the count for the year.
  const monthly = top.map(([name]) => (months.get(name) ?? []).map(known));
  const complete = monthly.every(
    (line, i) => line.reduce<number>((sum, n) => sum + (n ?? Number.NaN), 0) === top[i][1],
  );
  if (top.length && complete) result.monthly = monthly.map((line) => line.map((n) => n ?? 0));
  return result;
}

// What each choice may add. Hours, projects and wording have no choice, so they
// never reach a frame.
const dated: Kind[] = ["half", "week", "gap", "rhythm"];
const named: Kind[] = ["handoff", "task", "mix", "length", "depth"];
export function recap(y: Year, report: Report, demo: boolean, options: Options = {}): Recap {
  const film: Recap = { card: summary(y, report, demo), findings: [] };
  const { history } = film.card;
  if (options.calendar) film.calendar = y.days.slice();
  if (options.git) {
    if (y.commits !== null) film.commits = y.commits;
    if (y.prs !== null) film.prs = y.prs;
  }
  const allowed = [...(options.calendar ? dated : []), ...(options.insights ? named : [])],
    git = film.commits !== undefined || film.prs !== undefined;
  // Unknown IDs share one label here, and that label can neither lead nor win a request.
  const all = analyze(y, { history, names: { model: (id) => model(id) ?? other, unnamed: other } });
  film.findings = pick(
    all.filter((f) => allowed.includes(f.kind)),
    git ? 3 : 4,
  );
  if (options.insights && !history) {
    const has = (...kinds: Kind[]) => film.findings.some((f) => kinds.includes(f.kind));
    // Counts stand in where the year has no change worth showing.
    if (!has("handoff", "task")) {
      const { models, otherModels } = modelBreakdown(y);
      if (models) film.models = models;
      if (otherModels) film.otherModels = otherModels;
    }
    const mix = safeRows(y.categories, publicCategory).slice(0, 4);
    if (mix.length && !has("mix", "task")) film.mix = mix;
  }
  return film;
}

// A fixed length leaves room for the opening, four pages and the closing card.
export function chapters(film: Recap) {
  const git = film.commits !== undefined || film.prs !== undefined,
    room = git ? 3 : 4;
  const ranks = [...(film.models || film.otherModels ? ["models"] : []), ...(film.mix ? ["mix"] : [])];
  // Rankings fill empty places. They keep one when dated findings would hide the choice of models.
  const kept = film.findings.some((f) => named.includes(f.kind)) ? 0 : ranks.length,
    found = film.findings.map((_, i) => `finding-${i}`).slice(0, Math.max(1, room - kept));
  const list = [...found, ...ranks];
  if (list.length < 2) list.unshift(...(film.calendar ? ["calendar"] : ["days", "streak"]));
  return ["total", ...list.slice(0, room), ...(git ? ["git"] : []), "end"];
}
