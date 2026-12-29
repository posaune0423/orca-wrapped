# Orca Wrapped

[日本語](docs/README.ja.md) · [Install](#install) · [Import a year](#import-a-year) · [Sharing](#sharing) · [Troubleshooting](#troubleshooting)

When did your favorite model change? What did you ask for most? **Orca Wrapped** turns local activity into a story you can explore, then renders a silent 12-second recap on your device.

An independent community plugin for [Orca Desktop](https://orca.dev/docs).

<p align="center">
  <img src="docs/demo/total.png" width="31%" alt="2,479 lights in one disc, one for each prompt in the demo year">
  <img src="docs/demo/swell.png" width="31%" alt="A wave of prompts through the year, with its crest labeled 318 prompts, Oct 10 to 23">
  <img src="docs/demo/days.png" width="31%" alt="A calendar with one row per month and a peak of 42 prompts on Oct 22">
</p>

One light stands for one prompt. The same lights regroup into the shape of your year, its calendar, your [busiest hours](docs/demo/hours.png) and the [running total of each model](docs/demo/models.png). Very large years state how many prompts one light covers. All examples use synthetic data.

| Start with | What you get |
| --- | --- |
| Open the panel | Recent local **session starts**, active days, streaks, busiest hour and projects |
| Run the optional importer | **Prompts** by year, model and month, request patterns, estimated chat spans and optional Git and PR counts |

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

With more than one year, choose one on the first screen. **Back** on the first scene or **All years** below the artwork returns to that list. Use the arrow keys, swipe or select **Next**. On the calendar, pick a day or move the slider to read its count. **Play** advances through the scenes on its own and **Pause** stops it.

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

**Comparisons.** The wave shows a running count of the last 14 days, and its crest is the highest such count. Model lines add up month by month. The change of leader compares single months. A report keeps the top ten models of each month. A model below them is not counted as zero. Wrapped works out its count from the yearly and daily totals when they leave only one answer, and otherwise marks it with a question mark. If a running total would need an unknown month, bars show the whole year instead. The median includes only dates with recorded activity. A tied peak shows the number of days that reached it. A model change needs two adjacent months with different outright leaders. Only the first such change is featured. See the [design notes and sources](docs/DESIGN.md).

Check the footer for the time zone, missing dates, skipped records and **Retrieval limit reached**. A small speck on the calendar means no record. A selected year may be incomplete.

## Sharing

<p align="center">
  <img src="docs/demo/recap.gif" width="320" alt="12-second synthetic recap in which the same lights form a wave, a calendar, model lines, a request mix and commits">
</p>

[Share screen](docs/demo/share.png) · [Static PNG](docs/demo/poster.png) · This demo enables all three optional groups. All data is synthetic.

1. Select **Share** on any story screen. Choose **MP4** (864×1080 H.264, 24 fps), **GIF** (480×600, looping at 10 fps) or **PNG** (1080×1350). If the host lacks H.264 encoding, GIF is selected. Play, pause or scrub the preview. Reduced motion starts paused.
2. The default animation, PNG and caption use the year, total, active days and longest streak, plus fixed source, demo and coverage labels. Each dot represents one active day without dates. For a film, you can opt into daily activity, recognized models with activity mix and estimated chat span, or commit and PR counts. Check the preview. The film groups known aliases before ranking up to three named models. **Other models combined** totals all remaining recorded model counts, including unknown IDs. It never competes for first place. When a monthly count cannot be established the film shows annual bars. Hours, projects and phrases stay in the story and are never exported. Missing model data stays uncounted.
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
