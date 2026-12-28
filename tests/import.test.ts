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
          categories: [["修正", 2]],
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
