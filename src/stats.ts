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
export type Input = { date: Date; session: string; model?: string; repo?: string; text?: string };
const categories = [
  ["レビュー", /レビュー|review|査読/i],
  ["テスト", /テスト|test|検証|確認して/i],
  ["修正", /直し|修正|不具合|\bfix|バグ|エラー/i],
  ["調査", /調べ|調査|原因|なぜ|教えて|説明|investigate|explain/i],
  ["設計", /設計|方針|計画|design|\bplan/i],
  ["文書", /翻訳|要約|ドキュメント|readme|document/i],
  ["実装", /追加|実装|作っ|作成|build|implement|create/i],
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
type Counter = Map<string, number>;
function bump(map: Counter, key?: string) {
  if (key) map.set(key, (map.get(key) ?? 0) + 1);
}
function rank(map: Counter): Row[] {
  return [...map].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 10);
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
export function streak(days: number[]) {
  let best = 0,
    run = 0;
  for (const n of days) {
    run = n ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}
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
  total = 0;
  constructor(readonly year: number) {
    this.days = Array<number>(daysIn(year)).fill(0);
  }
  add({ date, session, model, repo, text }: Input) {
    this.total++;
    this.days[dayIndex(date)]++;
    this.hours[date.getHours()]++;
    bump(this.repos, repo);
    if (!text) return;
    bump(this.models, model);
    bump(this.months[date.getMonth()], model);
    bump(this.categories, categories.find(([, pattern]) => pattern.test(text))?.[0] ?? "その他");
    bump(this.phrases, phrases.find(([, pattern]) => pattern.test(text))?.[0]);
    const times = this.sessions.get(session) ?? [];
    times.push(date.getTime());
    this.sessions.set(session, times);
  }
  finish(): Year {
    let longest = 0;
    for (const times of this.sessions.values()) {
      times.sort((a, b) => a - b);
      let start = times[0];
      for (let i = 1; i < times.length; i++) {
        if (times[i] - times[i - 1] > idle * 60000) start = times[i];
        longest = Math.max(longest, times[i] - start);
      }
    }
    return {
      year: this.year,
      total: this.total,
      days: this.days,
      hours: this.hours,
      models: rank(this.models),
      months: this.months.map(rank),
      repos: rank(this.repos),
      categories: rank(this.categories),
      phrases: rank(this.phrases),
      longest: longest ? Math.ceil(longest / 60000) : null,
      commits: null,
      prs: null,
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
