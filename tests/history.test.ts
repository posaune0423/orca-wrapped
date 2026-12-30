import { expect, test } from "bun:test";
import activate from "../src/worker";

test("only local session starts, no title leakage, dedup and missing dates", async () => {
  const item = {
    agent: "acme-internal-agent",
    sessionId: "secret",
    hostId: "local",
    title: "private prompt",
    workspaceId: "one",
    createdAt: new Date(2025, 0, 1).getTime(),
  };
  const data = {
    workspaces: [
      { id: "folder", kind: "folder", projectId: "other", project: "ocean", hostId: null },
      { id: "one", kind: "worktree", projectId: "project", project: "ocean", hostId: "local" },
    ],
    truncated: true,
    sessions: [
      item,
      item,
      { ...item, sessionId: "slash", title: "<command-message>init</command-message>" },
      { ...item, sessionId: "missing", createdAt: null },
      { ...item, sessionId: "other", workspaceId: null },
      { ...item, sessionId: "scheduled", title: "Automation: Test" },
      { ...item, sessionId: "bot", title: "You are a dispatched worker" },
    ],
  };
  let read: () => Promise<unknown> = async () => null;
  activate({
    host: { call: async () => data },
    panels: {
      handle: (_, fn) => {
        read = fn;
      },
    },
  });
  const result = await read();
  expect(result).toMatchObject({
    years: [{ total: 2, year: 2025, models: [], repos: [["ocean", 2]], longest: null }],
    truncated: true,
    undated: 1,
    skipped: 1,
  });
  // Agents reach the panel only as a public name or Other.
  expect(result).toMatchObject({
    years: [{ detail: { tools: { names: ["Other"] }, chats: Array(12).fill(0) } }],
  });
  expect(JSON.stringify(result)).not.toMatch(/private|secret|agent|acme/);
});
