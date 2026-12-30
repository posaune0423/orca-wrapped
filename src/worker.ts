import { agentMail, Collection, dispatch, projectLabels, toolName } from "./stats";

type Session = {
  sessionId: string;
  workspaceId: string | null;
  agent: string;
  title: string;
  createdAt: number | null;
  hostId: string;
};
type Workspace = {
  id: string;
  kind: string;
  project?: string | null;
  projectId?: string | null;
  hostId: string | null;
};
type Host = {
  host: {
    call(
      method: "workspace.list",
      params: object,
    ): Promise<{ workspaces: Workspace[]; truncated: boolean }>;
    call(
      method: "agent.listSessions",
      params: object,
    ): Promise<{ sessions: Session[]; truncated: boolean }>;
  };
  panels: { handle(key: string, fn: () => Promise<unknown>): void };
};
export default function activate(orca: Host) {
  orca.panels.handle("wrapped.history", async () => {
    let history = await orca.host.call("agent.listSessions", {});
    if (history.truncated && history.sessions.length < 200)
      history = await orca.host.call("agent.listSessions", { limit: 200 });
    const scope = await orca.host.call("workspace.list", {});
    const allowed = new Map(
      scope.workspaces.filter((w) => !w.hostId || w.hostId === "local").map((w) => [w.id, w]),
    );
    const names = projectLabels(
      [...allowed.values()]
        .filter((w) => w.kind === "worktree")
        .map((w) => [w.projectId ?? w.project ?? w.id, w.project ?? ""]),
    );
    const seen = new Set<string>();
    const totals = new Collection();
    totals.truncated = history.truncated || scope.truncated;
    for (const s of history.sessions) {
      const workspace = s.workspaceId && allowed.get(s.workspaceId);
      const key = JSON.stringify([s.agent, s.sessionId]);
      if (
        s.hostId !== "local" ||
        !s.sessionId ||
        seen.has(key) ||
        dispatch(s.title ?? "") ||
        agentMail(s.title ?? "")
      )
        continue;
      seen.add(key);
      if (!workspace) {
        totals.skipped++;
        continue;
      }
      totals.add({
        session: key,
        date: new Date(s.createdAt ?? NaN),
        tool: toolName(s.agent ?? ""),
        repo:
          workspace.kind === "worktree"
            ? names.get(workspace.projectId ?? workspace.project ?? workspace.id)
            : undefined,
      });
    }
    return totals.report("history");
  });
}
