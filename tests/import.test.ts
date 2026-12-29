import { expect, test } from "bun:test";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { attach, Importer, sources } from "../scripts/import";
import { schema } from "../src/report";
import { Collection, streak } from "../src/stats";

const cwd = resolve("synthetic/work");
const raw = "PRIVATE_TEXT login@example.invalid 修正してください";
function codex(id: string, text: string, originator = "orca_desktop", path = cwd) {
  return [
    { type: "session_meta", payload: { cwd: path, id, originator, thread_source: "user" } },
    { type: "turn_context", payload: { turn_id: "turn-a", model: "gpt-5" } },
    {
      type: "response_item",
      payload: {
        type: "message",
        role: "user",
        content: [{ type: "input_text", text: "# AGENTS.md instructions" }],
      },
    },
    {
      type: "response_item",
      timestamp: "2026-06-01T12:02:00Z",
      payload: { type: "message", role: "user", content: [{ type: "input_text", text }] },
    },
    { type: "event_msg", payload: { type: "user_message", message: text } },
  ];
}
test("automatic discovery, provider turns, staff and bot exclusions and authorship", async () => {
  mkdirSync(".work", { recursive: true });
  const dir = mkdtempSync(resolve(".work/synthetic-"));
  try {
    const a = join(dir, "codex-accounts/one/home/sessions/2026/06/01");
    const b = join(dir, "claude-profiles/two/home/projects/fixture");
    mkdirSync(a, { recursive: true });
    mkdirSync(b, { recursive: true });
    function save(file: string, rows: unknown[]) {
      writeFileSync(file, rows.map((row) => JSON.stringify(row)).join("\n"));
    }
    save(join(a, "a.jsonl"), codex("a", raw));
    save(join(a, "copy.jsonl"), codex("a", raw));
    save(join(a, "bot.jsonl"), codex("b", "You are a dispatched worker"));
    save(join(a, "foreign.jsonl"), codex("c", raw, "cli"));
    save(join(a, "unlinked.jsonl"), codex("d", raw, "orca_desktop", "/unlinked"));
    const user = {
      type: "user",
      cwd,
      sessionId: "cl",
      uuid: "one",
      timestamp: "2026-06-01T12:06:00Z",
      message: { role: "user", content: raw },
    };
    save(join(b, "chat.jsonl"), [
      user,
      { type: "assistant", sessionId: "cl", message: { model: "opus" } },
      { ...user, uuid: "two", timestamp: null },
      { ...user, uuid: "three", isSidechain: true },
      {
        ...user,
        uuid: "four",
        message: { role: "user", content: [{ type: "tool_result", content: raw }] },
      },
    ]);
    writeFileSync(join(b, "broken.jsonl"), "{");
    const importer = new Importer(new Map([[cwd, "reef"]]));
    const report = await importer.scan(sources(dir, dir).filter((root) => root.startsWith(dir)));
    expect(report).toMatchObject({
      undated: 1,
      skipped: 1,
      years: [
        {
          total: 2,
          year: 2026,
          models: [
            ["gpt-5", 1],
            ["opus", 1],
          ],
          categories: [["Debug", 2]],
          phrases: [["〜してください", 2]],
          longest: null,
          prs: null,
          commits: null,
        },
      ],
    });
    expect(JSON.stringify(report)).not.toMatch(/PRIVATE|@|synthetic|turn-a/);
    const pr = join(dir, "prs.json"),
      createdAt = "2026-07-02T12:00:00Z";
    save(pr, [
      [
        { id: "1", createdAt, author: { login: "me" } },
        { id: "2", createdAt, author: { login: "other" } },
      ],
    ]);
    const git = (...args: string[]) =>
      execFileSync(
        "git",
        [
          "-C",
          dir,
          "-c",
          "core.hooksPath=/dev/null",
          "-c",
          "commit.gpgSign=false",
          "-c",
          "user.name=Example",
          "-c",
          "user.email=me@example.invalid",
          ...args,
        ],
        { stdio: "ignore" },
      );
    git("init", "-q");
    git("commit", "--allow-empty", "--date", createdAt, "-m", "test");
    git(
      "commit",
      "--allow-empty",
      "--author",
      "Other <other@example.invalid>",
      "--date",
      createdAt,
      "-m",
      "other",
    );
    git("update-ref", "refs/remotes/origin/main", "HEAD");
    git("commit", "--allow-empty", "--date", createdAt, "-m", "not on a local branch");
    git("update-ref", "refs/stash", "HEAD");
    git("update-ref", "refs/remotes/origin/other", "HEAD");
    git("update-ref", "HEAD", "HEAD^");
    attach(report, { git: [dir, dir], email: "me@example.invalid", prs: [pr, pr], login: "ME" });
    expect(schema.parse(report).years[0]).toMatchObject({ commits: 1, prs: 1 });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
test("local years, leap days, out of order events and strict 30 minute cutoff", () => {
  const c = new Collection();
  for (const date of [
    new Date(2024, 1, 28),
    new Date(2024, 1, 29),
    new Date(2024, 2, 1),
    new Date(2025, 0, 1),
    ...[71, 30, 0, 40].map((m) => new Date(2024, 3, 2, 1, m)),
  ])
    c.add({ session: "one", text: "test", date });
  const [recent, older] = c.report("logs").years;
  expect(recent.longest).toBeNull();
  expect(older.longest).toBe(40);
  expect(older.days.length).toBe(366);
  expect(streak(older.days)).toBe(3);
});
test("100k inputs keep a bounded report and no raw text", () => {
  const c = new Collection();
  for (let i = 0; i < 100000; i++)
    c.add({ session: String(i % 100), date: new Date(2026, 2, 1, 12, 0, i), text: raw });
  const result = schema.parse(c.report("logs"));
  expect(result.years[0].total).toBe(100000);
  expect(JSON.stringify(result).length).toBeLessThan(4096);
});
test("moving in and out of nested roots preserves human turns without command wrappers or copied UUIDs", async () => {
  const importer = new Importer(
    new Map([
      [cwd, "root"],
      [join(cwd, "app"), "child"],
    ]),
  );
  mkdirSync(".work", { recursive: true });
  const dir = mkdtempSync(resolve(".work/moving-"));
  const user = (uuid: string, text: string, path = cwd, sessionId = "original") => ({
    type: "user",
    timestamp: "2026-03-03T01:00:00Z",
    cwd: path,
    uuid,
    sessionId,
    message: { role: "user", content: text },
  });
  try {
    const rows = [
      user("a", "修正して"),
      user("b", "対象外", `${cwd}-other`),
      { type: "assistant", sessionId: "original", message: { model: "wrong" } },
      user("c", "説明して You are a dispatched worker", join(cwd, "app", "test")),
      user("d", "レビューお願い"),
      user("a", "修正して", cwd, "copy"),
      ...[
        "[Request interrupted by user for tool use]",
        "<bash-input>ls</bash-input>",
        "<command-message>start",
        "<task-notification>done",
        "<bash-stdout>ok",
      ].map((text, i) => user(`auto${i}`, text)),
    ];
    writeFileSync(join(dir, "test.jsonl"), rows.map((r) => JSON.stringify(r)).join("\n"));
    expect((await importer.scan([dir])).years[0]).toMatchObject({
      total: 3,
      models: [],
      repos: [
        ["root", 2],
        ["child", 1],
      ],
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
test("Codex fork copies, distinct same-turn steering, injected items and slash model names", async () => {
  mkdirSync(".work", { recursive: true });
  const dir = mkdtempSync(resolve(".work/forks-"));
  const first = codex("base", raw, "orca_desktop", join(cwd, "app"));
  const child = codex("fork", raw);
  const message = (text: string) => codex("base", text)[3];
  const rows = [
    first[0],
    { type: "turn_context", payload: { turn_id: "turn-a", model: "openai/gpt-5" } },
    first[3],
    message("also test"),
    message("<user_instructions>skip"),
    message("<user_shell_command>skip"),
    message("<turn_aborted>skip"),
    first[4],
  ];
  try {
    writeFileSync(join(dir, "a.jsonl"), rows.map((r) => JSON.stringify(r)).join("\n"));
    writeFileSync(
      join(dir, "b.jsonl"),
      [
        { type: "session_meta", payload: { ...child[0].payload, forked_from_id: "base" } },
        ...rows.slice(1),
        { type: "turn_context", payload: { turn_id: "new", model: "/private/path" } },
        message("new"),
      ]
        .map((r) => JSON.stringify(r))
        .join("\n"),
    );
    const result = await new Importer(new Map([[cwd, "reef"]])).scan([dir]);
    expect(result.years[0]).toMatchObject({ total: 3, models: [["openai/gpt-5", 2]] });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
test("Codex keeps steering outside skill and notification blocks; Claude counts only typed slash arguments", async () => {
  mkdirSync(".work", { recursive: true });
  const dir = mkdtempSync(resolve(".work/wrappers-"));
  const skill = "<skill>\n<name>test</name>\n<path>/example/SKILL.md</path>\nレビュー\n</skill>";
  const notification = '<subagent_notification>\n{"status":"done"}\n</subagent_notification>';
  const steer = (text: string) => codex("session", text)[3];
  const command = (uuid: string, name: string, args: string) => ({
    type: "user",
    cwd,
    sessionId: "cl",
    uuid,
    timestamp: "2026-03-03T01:00:00Z",
    message: {
      role: "user",
      content: `<command-message>review</command-message>\n<command-name>${name}</command-name>\n<command-args>${args}</command-args>`,
    },
  });
  try {
    const rows = [
      ...codex("session", "$deploy を使って修正して"),
      steer(skill),
      steer(notification),
      steer(`${skill}\nテストして`),
      steer(`追加で調査して\n${notification}`),
    ];
    writeFileSync(join(dir, "a.jsonl"), rows.map((r) => JSON.stringify(r)).join("\n"));
    const commands = [
      command("a", "/fix", "修正してください"),
      { type: "assistant", sessionId: "cl", message: { model: "opus" } },
      command("b", "/fix", "  "),
      command("c", "init", "ignored"),
    ];
    writeFileSync(join(dir, "b.jsonl"), commands.map((r) => JSON.stringify(r)).join("\n"));
    const y = (await new Importer(new Map([[cwd, "reef"]])).scan([dir])).years[0];
    expect(y.total).toBe(4);
    expect(Object.fromEntries(y.categories)).toEqual({ Debug: 2, Test: 1, Research: 1 });
    expect(Object.fromEntries(y.models)).toEqual({ "gpt-5": 3, opus: 1 });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
