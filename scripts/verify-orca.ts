import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { resolve } from "node:path";

mkdirSync(".work", { recursive: true });
const root = mkdtempSync(resolve(".work/rt-"));
const env = {
  HOME: root,
  PATH: process.env.PATH,
  ORCA_USER_DATA_PATH: `${root}/data`,
  // Packaged macOS 1.4.326 exposes plugin service only on its windowless Electron host.
  ...(process.platform === "darwin" ? {} : { ORCA_SERVE_RUNTIME: "orcad" }),
  CODEX_HOME: `${root}/.codex`,
  CLAUDE_CONFIG_DIR: `${root}/.claude`,
  XDG_CONFIG_HOME: `${root}/config`,
};
const dir = `${root}/wrapped`;
function call(...args: string[]) {
  const p = spawnSync("orca", [...args, "--json"], { env, cwd: root, encoding: "utf8", timeout: 10000 });
  const text = p.stdout.trim() || p.stderr.trim();
  if (!text.startsWith("{")) throw Error(`CLI failed: ${args[0]} ${p.status}`);
  return JSON.parse(text);
}
assert.equal(spawnSync("unzip", ["-q", "dist/orca-wrapped.zip", "-d", root]).status, 0);
const workspace = `${root}/reef`;
mkdirSync(workspace);
assert.equal(spawnSync("git", ["init", "-q", workspace], { env }).status, 0);
const timestamp = "2026-07-01T12:00:00.000Z",
  id = "12345678-1234-4123-8123-abc123456789";
const folder = `${env.CODEX_HOME}/sessions/2026/07/01`;
mkdirSync(folder, { recursive: true });
const content = [{ type: "input_text", text: "Synthetic test: 実装して" }];
const rows = [
  {
    type: "session_meta",
    payload: {
      id,
      timestamp,
      cwd: workspace,
      originator: "orca_desktop",
      source: "vscode",
      thread_source: "user",
      cli_version: "0.100.0",
    },
  },
  { type: "turn_context", payload: { cwd: workspace, turn_id: "a", model: "demo-model" } },
  { type: "response_item", payload: { type: "message", role: "user", content } },
  { type: "event_msg", payload: { type: "user_message", message: content[0].text } },
  {
    type: "response_item",
    payload: { type: "message", role: "assistant", content: [{ type: "output_text", text: "done" }] },
  },
];
await Bun.write(
  `${folder}/rollout-2026-07-01T12-00-00-${id}.jsonl`,
  `${rows.map((row) => JSON.stringify({ timestamp, ...row })).join("\n")}\n`,
);
const server = spawn(
  "orca",
  ["serve", "--bind", "127.0.0.1", "--no-pairing", "--refuse-public", "--json"],
  { env, cwd: root, stdio: "ignore", detached: true },
);
try {
  let ready = false;
  const deadline = Date.now() + 60000;
  while (Date.now() < deadline && server.exitCode === null) {
    await Bun.sleep(200);
    const probe = call("plugin", "list");
    if (
      probe.error?.code === "runtime_error" &&
      probe.error.message?.includes("Plugin service is not available")
    )
      throw Error("This isolated Orca host lacks plugin service.");
    if (probe.ok) {
      ready = true;
      break;
    }
  }
  assert(ready, "isolated runtime unavailable");
  const check = call("plugin", "check", dir);
  assert(check.ok);
  assert.deepEqual(check.result.plugin.grants.capabilities.map((x: { kind: string }) => x.kind).sort(), [
    "history:read",
    "workspace:read",
  ]);
  const inventory = call("plugin", "list");
  const initial = inventory.result.plugins.length;
  assert(!JSON.stringify(inventory.result).includes("local.wrapped"));
  assert(call("plugin", "system", "on").ok);
  function load(...args: string[]) {
    const first = call("plugin", ...args, dir);
    if (first.ok) return first;
    assert.equal(first.error.code, "approval_required");
    const fp = first.error.data.approvalFingerprint;
    assert(typeof fp === "string" && fp.startsWith("ap1-"));
    const approved = call("plugin", ...args, dir, "--approve", fp);
    assert(approved.ok, approved.error?.code);
    return approved;
  }
  load("install");
  const current = call("plugin", "list").result.plugins;
  assert.equal(current.length, initial + 1);
  const item = current.find((p: { pluginKey: string }) => p.pluginKey === "local.wrapped");
  assert(item?.hasWorker && !item.isDev && !item.needsReconsent);
  console.log("Installed from archive", item.status);

  load("dev", "load");
  const request = call("plugin", "dev", "request", dir, "wrapped.history");
  assert(request.ok, `${request.error?.code} ${request.error?.data?.requestCode}`);
  assert.deepEqual(request.result.result.years, []);
  const emptyRun = spawnSync(process.execPath, ["import.js"], { env, cwd: root, encoding: "utf8" });
  assert.equal(emptyRun.status, 0);
  assert.match(emptyRun.stdout, /No matching history/);
  assert(!(await Bun.file(`${root}/year.wrapped`).exists()));
  const project = call("repo", "add", "--path", workspace);
  assert(project.ok, project.error?.code);
  const helper = spawnSync(process.execPath, ["import.js"], { env, cwd: root, encoding: "utf8" });
  assert.equal(helper.status, 0, "helper failed");
  assert.match(helper.stdout, /Report saved/);
  const existing = spawnSync(process.execPath, ["import.js", "--lang", "ja"], {
    env,
    cwd: root,
    encoding: "utf8",
  });
  assert.equal(existing.status, 1);
  assert.match(existing.stderr, /already exists/);
  const aggregate = await Bun.file(`${root}/year.wrapped`).json();
  assert.equal(aggregate.years[0]?.total, 1);
  assert.deepEqual(aggregate.years[0].models, [["demo-model", 1]]);
  const second = call("plugin", "dev", "request", dir, "wrapped.history");
  assert(second.ok, second.error?.code);
  assert.equal(second.result.result.years[0]?.total, 1);
  assert.equal(second.result.result.years[0]?.year, 2026);
  assert.deepEqual(second.result.result.years[0]?.models, []);
  assert(!JSON.stringify([aggregate, second.result.result]).includes("Synthetic test"));
  console.log("1 scoped start, 1 local prompt and model, no prompt text");
  console.log("Clean install, worker request and packaged CLI passed");
} finally {
  if (server.pid && server.exitCode === null) {
    const closed = once(server, "exit");
    process.kill(-server.pid, "SIGTERM");
    await closed;
  }
  rmSync(root, { recursive: true, force: true });
}
