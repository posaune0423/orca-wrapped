# Orca Wrapped

[日本語](docs/README.ja.md) · [Install](#install) · [Import a year](#import-a-year) · [Sharing](#sharing) · [Troubleshooting](#troubleshooting)

When did a new model take over, and by how much? Which project did you come back to? **Orca Wrapped** looks for what changed in your year, shows the strongest findings with their dates and sizes, then renders a silent 15-second recap on your device.

An independent community plugin for [Orca Desktop](https://orca.dev/docs).

<p align="center">
  <img src="docs/demo/total.png" width="31%" alt="A year printed as colored bands, one per day, with the total 2,065 left unprinted">
  <img src="docs/demo/handoff.png" width="31%" alt="GPT-6.3-Astra took over in June: 17% of prompts in January to May, 64% in June to December">
  <img src="docs/demo/week.png" width="31%" alt="7.3 times the usual week went into October 19 to 25, with 197 prompts">
</p>

Each story has up to six findings, and only those that your records support. A year may show [a project you returned to](docs/demo/project.png), a request that goes to one model, a day with two peaks, or longer prompts. Every annual count stays on [one page of numbers](docs/demo/numbers.png). All examples use synthetic data.

| Start with | What you get |
| --- | --- |
| Open the panel | Recent local **session starts**: your busiest week, weekday rhythm, changes of agent and project returns |
| Run the optional importer | **Prompts** by year: your busiest week, weekday rhythm and project returns, plus model changes, which model gets which request, prompt habits, chats, and optional Git and PR counts |

The two counts stay separate. Both depend on the records still available. Wrapped runs locally without telemetry or a hosted service.

## Install

Start **Orca Desktop 1.4.324+**, open a local workspace and enable plugins in Settings. Make sure the `orca` command is on your PATH.

**From a release** · Download `orca-wrapped.zip` and `orca-wrapped.zip.sha256` from [the latest release](https://github.com/posaune0423/orca-wrapped/releases/latest) into an empty folder. Run this in that folder. Stop if the checksum fails.

```sh
shasum -a 256 -c orca-wrapped.zip.sha256 && unzip orca-wrapped.zip
```

**From source** · For the latest changes, use Git, Bun (tested with 1.4.5), just and zip. Skip this step if you extracted the release. GitHub's source archives also need a build.

```sh
git clone https://github.com/posaune0423/orca-wrapped.git
cd orca-wrapped
bun install --frozen-lockfile
just build
cd dist
```

**For either route**, install the built `wrapped/` folder from your current directory.

```sh
orca plugin install ./wrapped
```

Orca asks for approval on first install. The trusted Node worker runs with your OS permissions. Review the plugin and its two grants, `history:read` (includes titles) and `workspace:read` (includes paths). If you trust it, run the exact command Orca prints with `--approve`. Then open the panel.

```sh
orca plugin open local.wrapped --panel wrapped
```

### Try the demo

Choose **Try demo** on the first screen. If your own story is playing, select **Home** or **All years** below the artwork first. To skip installation and history access, open `wrapped/index.html` in your browser from the built or extracted folder.

With more than one year, choose one on the first screen. **Back** on the first scene or **All years** below the artwork returns to that list. Use the arrow keys, swipe or select **Next**. On the calendar, pick a day or move the slider to read its count. **All numbers** opens every annual count and full list. **Play** advances through the scenes on its own and **Pause** stops it.

## Import a year

With Orca running, use Bun in the folder containing `import.js` (the extracted folder or `dist/`). No manual transcript export is needed.

```sh
bun import.js
```

Choose **Open .wrapped** on the first screen and select `year.wrapped`, or open it directly in Orca. The importer groups all matching years by local date. It never overwrites an existing report. To refresh, use `bun import.js --out updated.wrapped`.

### Add your commits and pull requests

Either pair of options works alone. Replace the repository, path, author email and GitHub login below. Only `gh pr list` contacts GitHub. You can supply an existing JSON export offline. Keep this author data outside your checkout.

```sh
private_dir="$(mktemp -d)"
gh pr list --repo OWNER/REPO --author @me --state all --limit 1000 \
  --json id,author,createdAt > "$private_dir/prs.json"
bun import.js --out review.wrapped \
  --git /path/to/repo --email me@example.invalid \
  --prs "$private_dir/prs.json" --login MY_LOGIN
```

- Repeat `--git` for more repositories. Commits must be reachable from local branches and match the author email. Each SHA counts once by author date. Commits reachable only from remote branches, tags or stashes are excluded.
- Repeat `--prs` for more files. Each matching PR ID counts once by creation date, regardless of merge status. This example fetches up to 1,000 PRs per repository. Counts cover only supplied records.
- Extras appear only in years with prompts. Omitted inputs are unavailable. A checked input with no matches is zero.

## What the numbers cover

**Panel.** Orca returns recent sessions for local workspaces. If a capped response has fewer than 200 entries, the worker retries once with a limit of 200. It drops unmatched workspaces and filters recognizable automated titles. Generic titles can still hide automated work. The worker reads no transcripts and sends only aggregates to the panel.

**Importer.** The local Bun helper matches retained Orca Desktop Codex and Orca-managed Claude logs to registered local worktrees and their subdirectories. Remote, removed or unrecognized workspaces can be missing. It filters known injected messages, tool output and dispatched work, and deduplicates recognized copies. Claude slash commands count only when they carry arguments. A chat span measures elapsed time between prompts in one conversation, split at gaps over 30 minutes. It cannot measure time spent working.

**Activity mix.** English and Japanese keywords assign one category per prompt. The first matching rule wins, in this order — Review, Refactor, Test, Docs, Debug, Ops, Research, Build. Other covers unmatched prompts. These are guesses about requests. A test request does not prove a test ran. Version 1 reports keep their original counts, including the legacy Design category. Run the importer again to use the new rules.

**Findings.** Each one compares two parts of the same year and names both. A finding needs enough records, a clear size and, for shares, a gap that chance would rarely produce. The [design notes](docs/DESIGN.md#when-a-finding-appears) list every limit. Changes in request types, wording, prompt length and turns per chat compare the first and second half of the months that have records. A year without a clear change shows its total, calendar and numbers.

**What a finding cannot tell you.** Lost history can look like a break, a return or a change of model. A share says who got a request, not why, or how well it went. Turns per chat count prompts, not time.

**Models.** A report keeps the top ten models of each month. A model below them is not counted as zero. Wrapped works out its count when the yearly and daily totals leave only one answer. Otherwise it leaves the share out. A new leader needs two recorded months of one outright leader followed by three of another.

**Older reports.** Reports from earlier versions still open and show the findings that their counts support, such as a model change, your busiest week and your hours. Run the importer again to add tasks by model, projects over time and prompt habits.

Check the footer for the time zone, missing dates, skipped records and **Retrieval limit reached**. A small speck on the calendar means no record. A selected year may be incomplete.

## Sharing

<p align="center">
  <img src="docs/demo/recap.gif" width="320" alt="15-second synthetic recap: the year prints day by day, then a model change, the busiest week, longer prompts and commits">
</p>

[Share screen](docs/demo/share.png) · [Static PNG](docs/demo/poster.png) · This demo enables all three optional groups. All data is synthetic.

1. Select **Share** on any story screen. Choose **MP4** (864×1080 H.264, 24 fps), **GIF** (480×600, looping at 10 fps) or **PNG** (1080×1350). If the host lacks H.264 encoding, GIF is selected. Play, pause or scrub the preview. Reduced motion starts paused.
2. The default animation, PNG and caption use the year, total, active days and longest streak, plus fixed source, demo and coverage labels. All bands have the same size and carry no dates. A film can add three groups, each with its own choice. **Dated activity** adds every day, your busiest week, weekdays and breaks. **Models and requests** adds model changes, request types, prompt length and turns per chat, with recognized public names only. For session starts this choice is **Agents**. **Commits and pull requests** adds two totals. Hours, projects, wording and unknown model names have no choice, so they never reach a file.
3. Choose **Create MP4** or **Create GIF**, then **Save**. Cancel or retry locally. PNG is ready to save when selected. **Share file** appears when your device supports sharing that file.
4. **Copy caption** copies the text. **Draft on X** sends only the caption to X when clicked. Attach the saved file yourself and review it before posting. Wrapped never uploads the file or posts for you.

Keep reports and private screenshots local. Project names, paths, time zones, custom model IDs and prompts stay out of shared media. Distinctive counts or a calendar can still identify you. Capped reports carry a partial-year notice on every frame and in the caption.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Plugin missing or pending | Check `orca plugin list`, enable plugins and review the approval command. Install the built `wrapped/` folder. Opening a panel requires a desktop workspace. |
| No report created | Check the local profile, registered worktrees and retained logs. No dated prompts means no file. Use a fresh `--out` name ending in `.wrapped`. |
| File rejected | Select a generated report up to 4,000,000 bytes. A raw log or PR export cannot open as a report. |
| Save or copy fails | Try Orca Desktop to save files. Switch to GIF if video encoding fails. If clipboard access is blocked, copy the selected caption manually. |

The Orca app icon identifies the host application. Copyright © 2026 Lovecast Inc. [Source and license](docs/DESIGN.md#orca-app-icon). This project has no endorsement from Orca or Stably AI.

[Build and verification](docs/OPERATIONS.md) · [Changelog](CHANGELOG.md) · [MIT license](LICENSE) · Includes [Zod](https://github.com/colinhacks/zod), [gifenc](https://github.com/mattdesl/gifenc) and [mp4-muxer](https://github.com/Vanilagy/mp4-muxer) under MIT, and the [Archivo](https://github.com/Omnibus-Type/Archivo) typeface under the SIL Open Font License 1.1.
