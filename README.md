# Orca Wrapped

[日本語](docs/README.ja.md) · [Install](#install) · [Import a year](#import-a-year) · [Sharing](#sharing) · [Troubleshooting](#troubleshooting)

When did your favorite model change? What did you ask for most? **Orca Wrapped** turns local activity into a story you can explore, then gives you a card with just the numbers.

An independent community plugin for [Orca Desktop](https://orca.dev/docs). English by default, with Japanese available in the header.

<p align="center">
  <img src="docs/demo/start.png" width="31%" alt="Demo year with 2,891 prompts and a breaching orca">
  <img src="docs/demo/streak.png" width="31%" alt="Nine-day streak and calendar of daily prompt counts">
  <img src="docs/demo/months.png" width="31%" alt="The monthly model leader switches from Opus 4.6 to GPT-5.4 in June">
</p>

In the demo, the busiest days reached 22 prompts against a median of 12. The streak lasted nine days. In June, GPT-5.4 took the lead from Opus 4.6. [See the activity mix](docs/demo/mix.png) or [open the exported card](docs/demo/poster.png). All examples use synthetic data.

| Start with | What you get |
| --- | --- |
| Open the panel | Recent local **session starts**, active days, streaks, busiest hour and projects |
| Run the optional importer | **Prompts** by year, model and month, request patterns, estimated chat spans and optional Git and PR counts |

The two counts stay separate. Both depend on the records still available. Wrapped runs locally without telemetry or a hosted service.

## Install

Start **Orca Desktop 1.4.324+**, open a local workspace and enable plugins in Settings. Make sure the `orca` command is on your PATH.

**From a release** · Download `orca-wrapped.zip` and `orca-wrapped.zip.sha256` from [Releases](https://github.com/posaune0423/orca-wrapped/releases/latest) into an empty folder. Run this in that folder. Stop if the checksum fails.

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

Choose **WRAPPED → Try demo**. On the empty screen, choose **Try demo** directly. To skip installation and history access, open `wrapped/index.html` in your browser from the built or extracted folder.

Switch years at the top. Use the arrow keys, swipe or select **Next**. Pick a calendar cell to inspect a day. **▶** starts autoplay, **Ⅱ** pauses it and **Replay** starts over. The language menu changes the current scene and its share preview. Each new panel starts in English.

These instructions describe **v0.1.1**. If the latest release is still v0.1.0, use the source build for English. The earlier release has a Japanese interface and only shows retrieval limits in the panel.

## Import a year

With Orca running, use Bun in the folder containing `import.js` (the extracted folder or `dist/`). No manual transcript export is needed. For Japanese CLI messages, add `--lang ja`.

```sh
bun import.js
```

Choose **WRAPPED → Open .wrapped** and select `year.wrapped`, or open it directly in Orca. The importer groups all matching years by local date. Pick a year in the panel. It never overwrites an existing report. To refresh, use `bun import.js --out updated.wrapped`.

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

**Comparisons.** The median includes only dates with recorded activity. A tied peak shows the number of days that reached it. A model change needs two adjacent months with different outright leaders. Only the first such change is featured. See the [design notes and sources](docs/DESIGN.md).

Check the footer for the time zone, missing dates, skipped records and **Retrieval limit reached**. Blank days have no record. A selected year may be incomplete.

## Sharing

![Demo share screen with the PNG preview, copy button and X draft action](docs/demo/share.png)

[View the exported 1080×1350 PNG](docs/demo/poster.png) · The demo shows 2,891 prompts across 241 active days, with a nine-day streak.

- **Save PNG** saves the preview. **Copy text** copies the caption. **Draft on X** sends the caption to X only when clicked. Attach the image yourself. Wrapped never posts for you.
- Shared content uses the year, count, active days, longest streak and fixed labels. Capped reports show **Partial 2026** (for example) and **Retrieval limit reached** on both image and text.
- **Keep `.wrapped` files and private screenshots local.** Reports include project labels. Wrapped does not upload history or store raw prompt text in the report. Names, paths, model rankings and prompts stay off the card. Distinctive numbers may still identify you.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Plugin missing or pending | Check `orca plugin list`, enable plugins and review the approval command. Install the built `wrapped/` folder. Opening a panel requires a desktop workspace. |
| No report created | Check the local profile, registered worktrees and retained logs. No dated prompts means no file. Use a fresh `--out` name ending in `.wrapped`. |
| File rejected | Select a generated report up to 4,000,000 bytes. A raw log or PR export cannot open as a report. |
| Save or copy fails | Try Orca Desktop for PNG export. If clipboard access is blocked, copy the selected caption manually. |

The Orca app icon identifies the host application. Copyright © 2026 Lovecast Inc. [Source and license](docs/DESIGN.md#orca-app-icon). This project has no endorsement from Orca or Stably AI.

[Build and verification](docs/OPERATIONS.md) · [Changelog](CHANGELOG.md) · [MIT license](LICENSE) · Includes [Zod](https://github.com/colinhacks/zod) under MIT.
