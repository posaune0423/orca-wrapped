import { execFileSync } from "node:child_process";
import { createReadStream, existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, isAbsolute, join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { parseArgs } from "node:util";
import { z } from "zod";
import { words } from "../src/language";
import { schema } from "../src/report";
import { Collection, dispatch, type Input, injected, projectLabels, type Report } from "../src/stats";

type Scope = Map<string, string>;
const local = z.object({
  result: z.object({
    worktrees: z.array(z.object({ repoId: z.string(), hostId: z.string(), path: z.string() })),
    truncated: z.boolean(),
  }),
});
const repos = z.object({
  result: z.object({ repos: z.array(z.object({ id: z.string(), path: z.string() })) }),
});
function cli(command: string, args: string[]) {
  return execFileSync(command, args, {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    stdio: ["ignore", "pipe", "pipe"],
  });
}
export function workspaces() {
  const args = ["--environment", "local", "--json"];
  const { worktrees, truncated } = local.parse(
    JSON.parse(cli("orca", ["worktree", "list", "--limit", "10000", ...args])),
  ).result;
  const projects = repos.parse(JSON.parse(cli("orca", ["repo", "list", ...args]))).result.repos;
  const names = projectLabels(projects.map((r) => [r.id, basename(r.path)]));
  const scope: Scope = new Map();
  for (const w of worktrees)
    if (w.hostId === "local" && names.has(w.repoId))
      scope.set(resolve(w.path), names.get(w.repoId)?.slice(0, 100) ?? "");
  return { scope, truncated };
}

function directories(path: string) {
  return existsSync(path)
    ? readdirSync(path, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => join(path, d.name))
    : [];
}
export function sources(
  home = homedir(),
  profile = process.env.ORCA_USER_DATA_PATH || join(home, "Library/Application Support/orca"),
) {
  const codex = [
    process.env.CODEX_HOME || join(home, ".codex"),
    ...directories(join(profile, "codex-accounts")).map((d) => join(d, "home")),
  ];
  const claude = directories(join(profile, "claude-profiles")).map((d) => join(d, "home"));
  return [
    ...new Set(
      codex
        .flatMap((d) => ["sessions", "archived_sessions"].map((part) => join(d, part)))
        .concat(claude.map((d) => join(d, "projects"))),
    ),
  ];
}
function* logs(root: string, depth = 0): Generator<string> {
  if (depth > 4 || !existsSync(root)) return;
  for (const file of readdirSync(root, { withFileTypes: true })) {
    const path = join(root, file.name);
    if (file.isDirectory() && file.name !== "subagents") yield* logs(path, depth + 1);
    if (file.isFile() && file.name.endsWith(".jsonl") && !file.name.startsWith("agent-")) yield path;
  }
}
function content(value: unknown) {
  if (typeof value === "string") return value.trim();
  return Array.isArray(value)
    ? value
        .filter((x) => ["input_text", "text"].includes(x?.type) && typeof x.text === "string")
        .map((x) => x.text)
        .join("\n")
        .trim()
    : "";
}
function codexPrompt(value: unknown) {
  return content(value)
    .replace(/^[ \t]*<(skill|subagent_notification)(?:\s[^>]*)?>[\s\S]*?<\/\1>[ \t]*(?=\r?$)/gim, "")
    .trim();
}
function claudePrompt(value: unknown) {
  const text = content(value);
  if (!/^<command-(message|name)>/i.test(text)) return text;
  if (!/<command-name>\s*\/[^\s<>]+\s*<\/command-name>/i.test(text)) return "";
  return /<command-args>([\s\S]*?)<\/command-args>/i.exec(text)?.[1].trim() ?? "";
}
function modelName(value: unknown) {
  return typeof value === "string" &&
    value.length <= 100 &&
    /^(?:[a-z0-9][\w.-]*\/)?[a-z0-9][\w .:-]*$/i.test(value)
    ? value
    : undefined;
}
function timestamp(value: unknown) {
  return new Date(
    typeof value === "string" && /^\d{4}-\d\d-\d\dT.*(?:Z|[+-]\d\d:\d\d)$/.test(value) ? value : NaN,
  );
}
function nearest(scope: Scope, cwd: unknown) {
  if (typeof cwd !== "string" || !isAbsolute(cwd)) return;
  let path = resolve(cwd);
  while (!scope.has(path)) {
    const parent = dirname(path);
    if (parent === path) return;
    path = parent;
  }
  return scope.get(path);
}
export class Importer extends Collection {
  seen = new Set<string>();
  constructor(readonly scope: Scope) {
    super();
  }
  async file(path: string) {
    let session = "",
      repo: string | undefined,
      model: string | undefined,
      turn = "";
    let pending: Input | undefined;
    let family = "";
    const started = new Set<string>();
    const bots = new Set<string>();
    const lines = createInterface({ input: createReadStream(path), crlfDelay: Infinity });
    for await (const line of lines) {
      if (!line.trim()) continue;
      try {
        const r = JSON.parse(line),
          p = r.payload;
        if (r.type === "session_meta") {
          if (
            p.originator !== "orca_desktop" ||
            typeof p.id !== "string" ||
            p.source?.subagent ||
            (p.thread_source && p.thread_source !== "user")
          )
            return;
          repo = nearest(this.scope, p.cwd);
          family = p.forked_from_id || p.id;
          session = `codex:${p.id}`;
          continue;
        }
        if (r.type === "turn_context") {
          if (p.cwd !== undefined) repo = nearest(this.scope, p.cwd);
          model = modelName(p.model);
          turn = typeof p.turn_id === "string" ? p.turn_id : "";
          continue;
        }
        let text = "",
          id = "";
        if (
          r.type === "response_item" &&
          p.type === "message" &&
          p.role === "user" &&
          session.startsWith("codex:")
        ) {
          text = codexPrompt(p.content);
          id = JSON.stringify(["codex", turn || family, r.timestamp, Bun.hash(text).toString()]);
        } else if (
          r.type === "user" &&
          r.message?.role === "user" &&
          !r.isMeta &&
          !r.isSidechain &&
          typeof r.sessionId === "string" &&
          typeof r.cwd === "string"
        ) {
          if (r.isCompactSummary || r.agentId) continue;
          repo = nearest(this.scope, r.cwd);
          session = `claude:${r.sessionId}`;
          text = claudePrompt(r.message.content);
          if (pending && text && !injected(text)) {
            this.add(pending);
            pending = undefined;
          }
          id = r.uuid
            ? JSON.stringify(["claude", r.uuid])
            : JSON.stringify([session, r.timestamp, Bun.hash(text).toString()]);
        } else if (
          r.type === "assistant" &&
          pending &&
          `claude:${r.sessionId}` === pending.session &&
          !r.isSidechain
        ) {
          pending.model = modelName(r.message?.model);
          this.add(pending);
          pending = undefined;
          continue;
        } else continue;
        if (!text || injected(text)) continue;
        if (!started.has(session) && dispatch(text)) bots.add(session);
        started.add(session);
        if (bots.has(session) || !repo || this.seen.has(id)) continue;
        this.seen.add(id);
        const input = { session, date: timestamp(r.timestamp), model, repo, text };
        if (session.startsWith("claude:")) {
          if (pending) this.add(pending);
          pending = input;
        } else this.add(input);
      } catch {
        this.skipped++;
      }
    }
    if (pending) this.add(pending);
  }
  async scan(roots: string[]) {
    for (const root of roots) {
      try {
        for (const path of logs(root)) {
          try {
            await this.file(path);
          } catch {
            this.skipped++;
          }
        }
      } catch {
        this.skipped++;
      }
    }
    return this.report("logs");
  }
}
const prSchema = z.array(
  z.object({ id: z.string().min(1), createdAt: z.string(), author: z.object({ login: z.string() }) }),
);
type Extra = { git?: string[]; email?: string; prs?: string[]; login?: string };
export function attach(report: Report, options: Extra) {
  const commits = new Map<string, number>(),
    pulls = new Map<string, number>();
  if ((options.git?.length && !options.email) || (options.prs?.length && !options.login))
    throw Error("Missing author");
  for (const path of options.git ?? []) {
    const log = cli("git", [
      "--no-pager",
      "-C",
      path,
      "log",
      "--branches",
      "--no-show-signature",
      "--format=%H%x09%ae%x09%aI",
    ]);
    for (const line of log.trim().split("\n")) {
      const [sha, email, date] = line.split("\t");
      if (sha && email?.toLowerCase() === options.email?.toLowerCase())
        commits.set(sha, timestamp(date).getFullYear());
    }
  }
  for (const path of options.prs ?? []) {
    for (const pr of prSchema.parse(JSON.parse(readFileSync(path, "utf8")))) {
      if (pr.author.login.toLowerCase() !== options.login?.toLowerCase()) continue;
      const date = timestamp(pr.createdAt);
      if (!Number.isFinite(date.getTime())) throw Error("Bad PR date");
      pulls.set(pr.id, date.getFullYear());
    }
  }
  for (const year of report.years) {
    if (options.git?.length) year.commits = [...commits.values()].filter((n) => n === year.year).length;
    if (options.prs?.length) year.prs = [...pulls.values()].filter((n) => n === year.year).length;
  }
}
if (import.meta.main) {
  let tr = words("en");
  let issue = "Check --lang en or --lang ja and use --out year.wrapped for the output file.";
  try {
    const { values } = parseArgs({
      args: Bun.argv.slice(2),
      options: {
        lang: { type: "string", default: "en" },
        out: { type: "string", default: "year.wrapped" },
        git: { type: "string", multiple: true },
        email: { type: "string" },
        prs: { type: "string", multiple: true },
        login: { type: "string" },
      },
    });
    if (values.lang !== "ja" && values.lang !== "en") throw Error();
    tr = words(values.lang);
    issue = tr(issue, "出力名は--out year.wrappedの形式で指定してください。");
    if (!values.out.endsWith(".wrapped")) throw Error();
    issue = tr(
      "Start Orca Desktop and check the orca CLI and local worktrees.",
      "Orca Desktopを起動し、orcaコマンドとローカルの作業場所を確認してください。",
    );
    const { scope, truncated } = workspaces();
    const importer = new Importer(scope);
    importer.truncated = truncated;
    issue = tr(
      "Check read access to your history folders.",
      "履歴フォルダの読み取り権限を確認してください。",
    );
    const report = await importer.scan(sources());
    issue = tr(
      "Check the inputs. Pair --git with --email and --prs with --login.",
      "Gitは--gitと--email、PRは--prsと--loginを組み合わせ、入力元を確認してください。",
    );
    attach(report, values);
    if (!report.years.length) {
      console.log(
        tr(
          `No matching history. Undated: ${report.undated}. Unreadable: ${report.skipped}. Check worktrees and history retention. No file created.`,
          `対象の履歴がありません。日時不明${report.undated}件、読み取り不可${report.skipped}件。Orcaの登録先と履歴の保存設定を確認してください。ファイルは作成していません。`,
        ),
      );
      process.exit(0);
    }
    issue = tr(
      "Cannot write the report. Check permissions and choose a new name with --out.",
      "保存場所と権限を確認し、--outで新しい名前を指定してください。",
    );
    writeFileSync(values.out, JSON.stringify(schema.parse(report)), { flag: "wx", mode: 0o600 });
    console.log(
      tr("Report saved. Open the .wrapped file in Orca.", "集計完了。Orcaで.wrappedを開いてください。"),
    );
  } catch (error) {
    console.error(
      error instanceof Error && "code" in error && error.code === "EEXIST"
        ? tr(
            "File already exists. Choose another name with --out another.wrapped.",
            "ファイルは既にあります。--out another.wrappedのように別名で保存してください。",
          )
        : issue,
    );
    process.exitCode = 1;
  }
}
