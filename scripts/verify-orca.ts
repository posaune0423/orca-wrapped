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
  ORCA_SERVE_RUNTIME: "orcad",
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
const server = spawn(
  "orca",
  ["serve", "--bind", "127.0.0.1", "--no-pairing", "--refuse-public", "--json"],
  { env, cwd: root, stdio: "ignore", detached: true },
);
try {
  let ready = false;
  for (let i = 0; i < 30 && server.exitCode === null; i++) {
    await Bun.sleep(200);
    if (call("plugin", "list").ok) {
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
  console.log(
    "installed",
    Object.keys(current.find((p: object) => JSON.stringify(p).includes("local.wrapped"))),
  );
  load("dev", "load");
  const request = call("plugin", "dev", "request", dir, "wrapped.history");
  assert(request.ok, `${request.error?.code} ${request.error?.data?.requestCode}`);
  assert.deepEqual(request.result.result.years, []);
  console.log("Clean install and worker request passed");
} finally {
  if (server.pid && server.exitCode === null) {
    const closed = once(server, "exit");
    process.kill(-server.pid, "SIGTERM");
    await closed;
  }
  rmSync(root, { recursive: true, force: true });
}
