# Build and operate

## Reproduce

Use Bun 1.4.5, just, zip/unzip, Git and Chromium. The desktop verification also requires Orca 1.4.324 and the local CLI. Run in an isolated checkout. Do not point tests at a signed-in desktop.

```sh
bun install --frozen-lockfile
bun run playwright install chromium --only-shell
just check
just accept
just verify-orca
```

`just check` runs Biome lint and format verification, TypeScript, Bun tests and packaging. `just accept` runs offline headless Chromium on synthetic records at 390×844 and 1440×900. Inspect `evidence/story-*.png`, `evidence/2-*.png` through `11-*.png` and the 1080×1350 `poster-*.png`. The acceptance script compares downloaded bytes with the rendered canvas, varies private fields, checks measured type spacing, and intercepts clipboard and compose actions. It also simulates the desktop frame bridge, including the save payload and editor document. No OS dialog or X submission is part of the test.

`just verify-orca` unzips into a disposable profile below `.work/`, uses a separate HOME and ORCA_USER_DATA_PATH, requests the orcad backend, binds loopback without pairing and checks the grants before approving that build there. The installed folder must register a worker. Orca only allows scripted requests for development folders, so the test loads the same extracted files in development mode. A synthetic Codex session must appear only after workspace registration. The helper must independently find its model. The script stops its process group and removes that profile. A windowless server cannot verify the native save dialog or external browser handoff.

## Data boundaries

Session coverage is a recent host sample across providers before workspace filtering. No source or dispatch flag is available in the session API. A generated human-looking title cannot identify a worker. Unknown workspace counts include null or removed links. A project ID distinguishes identical labels in the worker when available.

The helper strips complete line-delimited Codex `<skill>` and `<subagent_notification>` blocks before classification. Surrounding user text remains. Claude command messages with an explicit slash name and nonempty `<command-args>` contribute the arguments alone. The wrapper cannot prove whether a person or a program supplied the arguments. No-argument command messages, shell wrappers, task notifications and interruptions do not count as prompts. The separate session-start count retains command-titled sessions, as the host only reports a title.

The helper resolves the nearest registered ancestor by path segments, without following symlinks. Claude UUIDs are deduplicated across session files. Codex uses user response items only, ignoring mirrored event messages. A turn identifier (or parent/session ID if absent), timestamp and in-memory text hash identify exact copies. An identical input in the same turn and timestamp collapses. Rewritten timestamps or multiple generations of forks without turn IDs may defeat deduplication. For copies, the first matching record supplies attribution. Model IDs may have one provider prefix. No hash or identifier is exported to the panel. Git counts commits reachable from local branches only, excluding remote-only, stash-only and tag-only commits. Amended commits reachable by different local branches are distinct by SHA.

The history worker calls `agent.listSessions` and `workspace.list`. It filters workspace and host IDs and deduplicates provider/session pairs. It never opens a transcript. The panel has no persistent store. The independent Bun helper streams existing JSONL from CODEX_HOME (default ~/.codex) and Orca-managed codex-accounts/*/home and claude-profiles/*/home directories below ORCA_USER_DATA_PATH (macOS default ~/Library/Application Support/orca). It never writes into the provider directories. Layout changes can reduce coverage. A registered workspace and recognized provider provenance are required. There is no fallback to scraping Orca's internal databases.

Keep private reports out of version control. Delete them manually when no longer needed. Scope, classification, deduplication and authorship are described in [日本語ガイド](README.ja.md). The importer rejects conflicting output names and fails closed on invalid optional exports. On an empty report, check the active local profile, provider retention and worktree registration. On a failed save use desktop isolated frames. Keep exported files under 4 MB for import through the panel.

## Manual CI and release

Linux workflows are manual. Verify free Actions quota and a zero overage spending limit before starting either. Both jobs are limited to eight minutes and superseded runs cancel. A local commit status represents local verification only. There is no push-triggered billable job. The draft workflow only runs in a private repository. It attaches the ZIP alone. Before distributing a build, generate the matching checksum with `(cd dist && shasum -a 256 orca-wrapped.zip > orca-wrapped.zip.sha256)` and include both files.

For a pre-tag private draft, keep the release unpublished and point it to the full verified commit. Attach the tested ZIP and its SHA-256 file. Download both into an empty directory, run `shasum -a 256 -c orca-wrapped.zip.sha256`, then `unzip orca-wrapped.zip`. Verify that the manifest version matches the intended tag. In a disposable local profile, follow the README, run `bun import.js` on synthetic history and verify the report. Run `orca plugin uninstall local.wrapped` only in that profile, confirm removal, then reinstall from the same `./wrapped` and confirm the report still opens. Uninstall removes plugin data. Keep the private report outside the installed folder. See [CHANGELOG](../CHANGELOG.md).

Only with separate release approval, choose a signed-off commit, match its manifest version to an existing vX.Y.Z tag and dispatch Draft from tag against that tag. It builds a draft in the private repository and does not publish. The ZIP contains the installable wrapped folder, the optional import.js and notices. Never install the source root. To roll back, disable the plugin, inspect a previously verified extracted version and reinstall through Orca's normal approval flow. Keep reports separately.
