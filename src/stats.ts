import { modelName } from "./models";

export type Row = [string, number];
export type Year = {
  year: number;
  total: number;
  days: number[];
  hours: number[];
  models: Row[];
  months: Row[][];
  repos: Row[];
  categories: Row[];
  phrases: Row[];
  longest: number | null;
  commits: number | null;
  prs: number | null;
  detail?: Detail;
};
// Counts that answer "when", "with what" and "how". Rows follow the fixed lists below, so the only
// text here is project and model names, which the lists above already hold. Old reports have none.
export type Detail = {
  // Weekday by hour, Monday first.
  grid: number[][];
  // Weeks start on Monday. The first and last week of a year can be short.
  projects: { names: string[]; weeks: number[][]; rest: number[] };
  // Session starts by month and agent, from a fixed list of public names.
  tools: { names: string[]; months: number[][] };
  // Prompts with a known model, by model and request.
  tasks: { models: string[]; counts: number[][]; rest: number[] };
  // Twelve months each.
  kinds: number[][];
  asks: number[][];
  lengths: number[][];
  chats: number[];
  longest: { day: number; prompts: number } | null;
};
export type Report = {
  version: 1;
  source: "history" | "logs";
  zone: string;
  truncated: boolean;
  undated: number;
  skipped: number;
  years: Year[];
};
export type Input = {
  date: Date;
  session: string;
  model?: string;
  repo?: string;
  text?: string;
  tool?: string;
};
const categories = [
  ["Review", /レビュー|査読|\breview(?:s|ing|ed)?\b/i],
  ["Refactor", /リファクタ|整理して|\brefactor(?:s|ed|ing)?\b/i],
  ["Test", /テスト|検証|確認して|\b(?:tests?|testing|tested|specs?|verify|validate)\b/i],
  [
    "Docs",
    /翻訳|要約|ドキュメント|文書|仕様書|\b(?:readme|docs?|documentation|document|translate|summarize)\b/i,
  ],
  [
    "Debug",
    /直し|直して|修正|不具合|バグ|エラー|\b(?:fix(?:es|ed|ing)?|debug(?:ging)?|bug|error|troubleshoot)\b/i,
  ],
  [
    "Ops",
    /運用|デプロイ|リリース|監視|インフラ|\b(?:ops|deploy(?:ment|ing|ed)?|release|ci|cd|infra|monitoring|rollback)\b/i,
  ],
  [
    "Research",
    /調べ|調査|原因|なぜ|教えて|説明|設計|方針|計画|\b(?:research|investigate|explain|design|plan|compare|why)\b/i,
  ],
  ["Build", /追加|実装|作っ|作成|\b(?:add|build|implement|create|develop|make)\b/i],
] as const;
const phrases = [
  ["〜してほしい", /してほしい|して欲しい/],
  ["〜してください", /してください|して下さい/],
  ["〜お願い", /お願い/],
  ["〜して", /して[。！!\s]*$/],
  ["〜できる？", /できる[？?]?/],
  ["〜ですか？", /ですか|ますか/],
  ["Can you …", /\bcan you\b/i],
  ["Please …", /\bplease\b/i],
  ["〜？", /[?？]\s*$/],
] as const;
export const kinds: string[] = [...categories.map(([name]) => name), "Other"];
export const asks: string[] = phrases.map(([name]) => name);
// Upper bounds in characters. The last group has none.
export const lengths = [20, 60, 200, 600];
const tools = new Map([
  ["claude", "Claude Code"],
  ["codex", "Codex"],
  ["gemini", "Gemini CLI"],
  ["cursor", "Cursor"],
  ["opencode", "OpenCode"],
  ["copilot", "Copilot"],
  ["grok", "Grok"],
]);
export const toolNames = [...tools.values(), "Other"];
export const toolName = (id: string) =>
  tools.get(id.toLowerCase().replace(/[-_ ](?:code|cli|agent)$/, "")) ?? "Other";
type Counter = Map<string, number>;
function bump(map: Counter, key?: string) {
  if (key) map.set(key, (map.get(key) ?? 0) + 1);
}
function rank(map: Counter): Row[] {
  return [...map].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 10);
}
// Adds up the entries whose keys mean the same.
function joined<T>(map: Map<string, T>, key: (id: string) => string, add: (a: T, b: T) => T) {
  const all = new Map<string, T>();
  for (const [id, value] of map) {
    const name = key(id),
      other = all.get(name);
    all.set(name, other === undefined ? value : add(other, value));
  }
  return all;
}
function line(map: Map<string, number[]>, key: string, length: number) {
  let row = map.get(key);
  if (!row) {
    row = zeros(length);
    map.set(key, row);
  }
  return row;
}
export const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
// The largest rows by name, and everything else in one row without a name.
function top(map: Map<string, number[]>, limit: number, length: number) {
  const all = [...map].sort((a, b) => sum(b[1]) - sum(a[1]) || a[0].localeCompare(b[0]));
  const rest = zeros(length);
  for (const [, row] of all.slice(limit)) for (const [i, n] of row.entries()) rest[i] += n;
  const kept = all.slice(0, limit);
  return { names: kept.map(([name]) => name), rows: kept.map(([, row]) => row), rest };
}
export function daysIn(year: number) {
  return (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 86400000;
}
export function dayIndex(date: Date) {
  return (
    (Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) -
      Date.UTC(date.getFullYear(), 0, 1)) /
    86400000
  );
}
const zeros = (n: number) => Array<number>(n).fill(0);
const table = (rows: number, columns: number) => Array.from({ length: rows }, () => zeros(columns));
// Monday is 0.
export const weekday = (year: number, day: number) =>
  (new Date(Date.UTC(year, 0, day + 1)).getUTCDay() + 6) % 7;
export const weekOf = (year: number, day: number) => Math.floor((day + weekday(year, 0)) / 7);
export const weeksIn = (year: number) => weekOf(year, daysIn(year) - 1) + 1;
export function longestRun(days: number[]) {
  let best = 0,
    end = 0,
    run = 0;
  for (const [index, n] of days.entries()) {
    run = n ? run + 1 : 0;
    if (run > best) {
      best = run;
      end = index;
    }
  }
  return { length: best, start: end - best + 1, end };
}
export const streak = (days: number[]) => longestRun(days).length;
export const idle = 30;
export class Bucket {
  days: number[];
  hours = Array<number>(24).fill(0);
  models: Counter = new Map();
  months = Array.from({ length: 12 }, () => new Map<string, number>());
  repos: Counter = new Map();
  categories: Counter = new Map();
  phrases: Counter = new Map();
  sessions = new Map<string, number[]>();
  grid = table(7, 24);
  weeks = new Map<string, number[]>();
  tools = new Map<string, number[]>();
  tasks = new Map<string, number[]>();
  kinds = table(12, kinds.length);
  asks = table(12, asks.length);
  lengths = table(12, lengths.length + 1);
  chats = Array.from({ length: 12 }, () => new Set<string>());
  total = 0;
  constructor(readonly year: number) {
    this.days = Array<number>(daysIn(year)).fill(0);
  }
  add({ date, session, model, repo, text, tool }: Input) {
    const day = dayIndex(date),
      month = date.getMonth();
    this.total++;
    this.days[day]++;
    this.hours[date.getHours()]++;
    this.grid[weekday(this.year, day)][date.getHours()]++;
    bump(this.repos, repo);
    if (repo) line(this.weeks, repo, weeksIn(this.year))[weekOf(this.year, day)]++;
    if (tool) line(this.tools, tool, 12)[month]++;
    if (!text) return;
    bump(this.models, model);
    bump(this.months[month], model);
    const match = categories.findIndex(([, pattern]) => pattern.test(text)),
      kind = match < 0 ? kinds.length - 1 : match,
      ask = phrases.findIndex(([, pattern]) => pattern.test(text)),
      size = lengths.findIndex((most) => text.length <= most);
    bump(this.categories, kinds[kind]);
    bump(this.phrases, asks[ask]);
    this.kinds[month][kind]++;
    if (ask >= 0) this.asks[month][ask]++;
    this.lengths[month][size < 0 ? lengths.length : size]++;
    this.chats[month].add(session);
    if (model) line(this.tasks, model, kinds.length)[kind]++;
    const times = this.sessions.get(session) ?? [];
    times.push(date.getTime());
    this.sessions.set(session, times);
  }
  // A model can be logged under several IDs. All of them count under the one used most this year,
  // so no list is cut before the counts of a model are added up.
  private sameModel() {
    const ids = new Map<string, string>();
    for (const [id] of [...this.models].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))) {
      const name = modelName(id);
      if (name && !ids.has(name)) ids.set(name, id);
    }
    return (id: string) => ids.get(modelName(id) ?? "") ?? id;
  }
  private detail(longest: Detail["longest"], tasks: ReturnType<typeof top>): Detail {
    const projects = top(this.weeks, 6, weeksIn(this.year)),
      tools = top(this.tools, toolNames.length, 12);
    return {
      grid: this.grid,
      projects: { names: projects.names, weeks: projects.rows, rest: projects.rest },
      tools: { names: tools.names, months: tools.rows },
      tasks: { models: tasks.names, counts: tasks.rows, rest: tasks.rest },
      kinds: this.kinds,
      asks: this.asks,
      lengths: this.lengths,
      chats: this.chats.map((c) => c.size),
      longest,
    };
  }
  finish(): Year {
    let longest = 0,
      best: Detail["longest"] = null;
    for (const times of this.sessions.values()) {
      times.sort((a, b) => a - b);
      let first = 0;
      for (let i = 1; i < times.length; i++) {
        if (times[i] - times[i - 1] > idle * 60000) first = i;
        if (times[i] - times[first] <= longest) continue;
        longest = times[i] - times[first];
        best = { day: dayIndex(new Date(times[first])), prompts: i - first + 1 };
      }
    }
    const id = this.sameModel(),
      add = (a: number, b: number) => a + b;
    const tasks = joined(this.tasks, id, (a, b) => a.map((n, i) => n + b[i]));
    return {
      year: this.year,
      total: this.total,
      days: this.days,
      hours: this.hours,
      models: rank(joined(this.models, id, add)),
      months: this.months.map((month) => rank(joined(month, id, add))),
      repos: rank(this.repos),
      categories: rank(this.categories),
      phrases: rank(this.phrases),
      longest: longest ? Math.ceil(longest / 60000) : null,
      commits: null,
      prs: null,
      detail: this.detail(best, top(tasks, 8, kinds.length)),
    };
  }
}
export class Collection {
  buckets = new Map<number, Bucket>();
  undated = 0;
  skipped = 0;
  truncated = false;
  add(input: Input) {
    const year = input.date.getFullYear();
    if (!(year >= 2000 && year <= 2100)) {
      this.undated++;
      return;
    }
    const bucket = this.buckets.get(year) ?? new Bucket(year);
    this.buckets.set(year, bucket);
    bucket.add(input);
  }
  report(source: Report["source"]): Report {
    return {
      version: 1,
      source,
      zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      truncated: this.truncated,
      undated: this.undated,
      skipped: this.skipped,
      years: [...this.buckets.values()].sort((a, b) => b.year - a.year).map((b) => b.finish()),
    };
  }
}
export function dispatch(text: string) {
  return /^(?:You are working inside Orca(?:, a multi-agent IDE)?\.\s*)?You are a dispatched worker(?:[.\s]|$)|^(?:Automation:|<automation|\[scheduled|\[automated|\[automation|You are running (?:an? )?(?:scheduled|automation))/i.test(
    text.trimStart(),
  );
}
export function agentMail(text: string) {
  return /^(?:\[Agent mail|──── From:)/i.test(text.trimStart());
}
export function injected(text: string) {
  return (
    agentMail(text) ||
    /^(?:# AGENTS\.md instructions|\[Request interrupted by user(?: for tool use)?\]|<(?:environment_context|system-reminder|local-command-[\w-]+|command-(?:name|message|args)|task-notification|bash-(?:input|stdout|stderr)|user_instructions|user_shell_command|turn_aborted)(?:\s|>))/i.test(
      text.trimStart(),
    )
  );
}
export function projectLabels(entries: Iterable<[string, string]>) {
  const labels = new Map<string, string>(),
    used = new Set<string>();
  for (const [id, label] of entries) {
    if (labels.has(id) || !label) continue;
    const base = label.slice(0, 88);
    let name = base,
      index = 1;
    while (used.has(name)) name = `${base} (${++index})`;
    used.add(name);
    labels.set(id, name);
  }
  return labels;
}
