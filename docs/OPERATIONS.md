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

`just check` runs Biome lint and format verification, TypeScript, Bun tests and packaging. `just accept` runs offline headless Chromium on synthetic records at 390×844 and 1440×900. It also walks every scene at 320×568, 390×667, 480×600, 560×750, 600×750, 600×800, 640×750, 700×800, 768×780, 768×1024, 820×1180, 1024×600 and 1024×768, and in short windows at 320×480, 390×520, 600×520, 768×520 and 1440×560. Inspect `evidence/home-*.png`, `years-*.png`, one image per scene from `total-*.png` to `share-*.png`, and the 1080×1350 `poster-*.png`. The script reads back every label drawn on the artwork and fails if one is clipped, cut short, overlaps another, is too small or is in Japanese. It measures the gap between the drawn pixels and each edge, and fails under 16 px, or under 32 px at the sides from 768 px wide. It walks contrasting synthetic years at five window sizes: weekend evenings, late sprints, session starts, an even year, a sparse one and a report in the 0.3.1 format. It counts the marks that were drawn, so a chart cannot disappear unnoticed. It scrolls the page of numbers to its last row. Pass `story`, `states`, `sizes`, `contrasts` or `pause` to `bun scripts/accept.ts` to run one part. With motion on, it pauses a finished scene, a reveal and an inspected day and compares the frames. It checks that no control covers the artwork, compares downloaded bytes with the rendered canvas and the first film frame with the last, varies private fields, covers one-session, very large, crowded and every-day years, and intercepts clipboard and compose actions. It also simulates the desktop frame bridge, including the save payload and editor document. The media test downloads a looping GIF and an H.264 MP4 when available. It exercises cancel, retry and Web Share with a stub and compares two GIFs with different private fields byte for byte. No OS dialog or X submission is part of the test.

For a local decode check after acceptance, run the following with FFmpeg and ffprobe. Expect a single silent video stream, 15 seconds, 150 GIF frames or 360 H.264 frames. Inspect the opening, the model change, the busiest week and the end card in the downloaded samples.

```sh
for file in evidence/recap.gif evidence/recap.mp4; do
  ffprobe -v error -count_frames -show_streams -show_format "$file"
  ffmpeg -v error -xerror -i "$file" -f null -
done
```

H.264 encoding uses WebCodecs. The bundled MIT-licensed mp4-muxer 5.2.2 is pinned for its small in-memory writer. Upstream has deprecated it in favor of Mediabunny. GIF export uses gifenc without WebCodecs.

`just verify-orca` unzips into a disposable profile below `.work/`, uses a separate HOME and ORCA_USER_DATA_PATH, uses the default windowless host on packaged macOS and requests orcad elsewhere, binds loopback without pairing and checks the grants before approving that build there. On macOS 1.4.326 the isolated Node host reports that plugin service is unavailable. The packaged Electron serve host provides it and can run Orca’s own update check. The tests never target your desktop profile. The installed folder must register a worker. Orca only allows scripted requests for development folders, so the test loads the same extracted files in development mode. A synthetic Codex session must appear only after workspace registration. The helper must independently find its model. The script stops its process group and removes that profile. A windowless server cannot verify the native save dialog or external browser handoff.

## Data boundaries

Session coverage is a recent host sample across providers before workspace filtering. No source or dispatch flag is available in the session API. A generated human-looking title cannot identify a worker. Unknown workspace counts include null or removed links. A project ID distinguishes identical labels in the worker when available.

The helper strips complete line-delimited Codex `<skill>` and `<subagent_notification>` blocks before classification. Surrounding user text remains. Claude command messages with an explicit slash name and nonempty `<command-args>` contribute the arguments alone. The wrapper cannot prove whether a person or a program supplied the arguments. No-argument command messages, shell wrappers, task notifications and interruptions do not count as prompts. The separate session-start count retains command-titled sessions, as the host only reports a title.

The helper resolves the nearest registered ancestor by path segments, without following symlinks. Claude UUIDs are deduplicated across session files. Codex uses user response items only, ignoring mirrored event messages. A turn identifier (or parent/session ID if absent), timestamp and in-memory text hash identify exact copies. An identical input in the same turn and timestamp collapses. Rewritten timestamps or multiple generations of forks without turn IDs may defeat deduplication. For copies, the first matching record supplies attribution. Model IDs may have one provider prefix. No hash or identifier is exported to the panel. Git counts commits reachable from local branches only, excluding remote-only, stash-only and tag-only commits. Amended commits reachable by different local branches are distinct by SHA.

The history worker calls `agent.listSessions` and `workspace.list`. It filters workspace and host IDs and deduplicates provider/session pairs. It never opens a transcript. The panel has no persistent store. The independent Bun helper streams existing JSONL from CODEX_HOME (default ~/.codex) and Orca-managed codex-accounts/*/home and claude-profiles/*/home directories below ORCA_USER_DATA_PATH (macOS default ~/Library/Application Support/orca). It never writes into the provider directories. Layout changes can reduce coverage. A registered workspace and recognized provider provenance are required. There is no fallback to scraping Orca's internal databases.

Keep private reports out of version control. Delete them manually when no longer needed. Scope, classification, deduplication and authorship are described in [the guide](../README.md). The importer rejects conflicting output names and fails closed on invalid optional exports. On an empty report, check the active local profile, provider retention and worktree registration. On a failed save use desktop isolated frames. Keep exported files under 4 MB for import through the panel.

## Manual CI and release

Both Linux workflows require manual dispatch, run on standard Ubuntu runners, default the cost confirmation to false and time out after eight minutes. Before any dispatch, verify available free minutes and no paid overage. Pushes, pull requests and tags do not start jobs. The local build works without Actions.

1. Run the checks above on the reviewed commit. Confirm that `package.json`, `orca-plugin.json`, the changelog and the English notes in `docs/releases/vX.Y.Z.md` agree. A release requires separate approval. Keep private reports out of the extracted folder.
2. For a release draft in either a public or private repository, use the original repository owner's account. The approved tag must already exist and resolve to the reviewed `main` commit. Protect release tags against changes. Dispatch **Draft from tag** on **main**, supply the tag name and explicitly confirm the free runner budget. A re-run also requires the owner. No unreviewed tag is checked out to run the build.
3. The job checks the tag and version before setup, runs the local checks and browser acceptance, verifies the ZIP and checksum, then compares the live tag with the fetched tag. It creates only a draft with English notes and both files. It cannot publish automatically. A concurrent dispatch waits for the running draft. Never overwrite or move an existing release tag.
4. Before any separately authorized publication, download both assets to an empty directory and run `shasum -a 256 -c orca-wrapped.zip.sha256 && unzip orca-wrapped.zip`. Inspect `zipinfo -v orca-wrapped.zip` for Unix UID/GID extra fields. The build uses `zip -X` and an explicit list of documentation assets. Check `README.md`, `docs/README.ja.md` and their examples offline. Test the extracted `wrapped/` in a disposable profile, including an import from synthetic records.
5. When the notes link to demo files, attach `evidence/recap.mp4` as `orca-wrapped-demo.mp4` and `evidence/recap.gif` as `orca-wrapped-demo.gif` before publishing. Take both from the acceptance run of the build that is released. The workflow does not attach them.

To roll back, disable the plugin and reinstall a verified previous bundle through Orca's normal approval flow. Keep reports separately. Uninstalling removes plugin data.
