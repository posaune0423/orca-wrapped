# Changelog

## 0.4.0 (unreleased)

- Replace the fixed list of charts with findings. Wrapped looks for up to 13 kinds of change or contrast, such as a lasting change of model, a request that goes to one model, a return to a project or a week far above the usual one. It shows up to six, strongest first, each with dates, sizes and what was compared. A year without a clear change shows none.
- Redesign every page. The year prints day by day in flat ink and leaves its total unprinted. Each finding has its own composition and color, and pages change by moving the days or by opening the mark that carried the last finding.
- Keep every annual measure and full list on one page, **All numbers**.
- Count more in the importer and the panel: weekday by hour, project weeks, agents by month, requests by model, and monthly request types, wording, prompt length and chats. Reports stay at version 1 and hold no prompt text. Older reports still open and get the findings that their counts support.
- Extend the film from 12 to 15 seconds. The default stays anonymous, with equal bands and no dates. **Dated activity** and **Models and requests** now add findings. The longest chat span is no longer exported.
- Add up the IDs of one model before a list is cut to ten names, in new reports and on the page of numbers.
- Keep the flat inks exact in every GIF frame. Blended edges use the nearest palette color.

## 0.3.1 (2026-12-29)

- Give every chart the same side margin as the text, from 20 px in a narrow panel to 48 px or more on a desktop. The 14-day wave no longer touches the edges in the panel, the editor or exports, and a peak on the first or last day of the year is fully visible.
- Keep the label of a peak late in the year clear of the caption beside the 14-day wave.
- Keep captions clear of the bottom edge in short windows, and keep moving lights out of the margins.
- Line up the controls and the share screen with the artwork.

## 0.3.0 (2026-12-29)

- Replace the decorative wave with one light per prompt. The same lights form a disc, a 14-day wave with a labeled peak, a dated calendar, a clock of local hours, running model totals and more. Large years state how many prompts one light covers.
- Give each insight its own composition with units, scales that start at zero and direct labels. Tell apart a quiet day from a day without a record, and running totals from single months. A model outside a month's top ten is worked out from the other totals or marked unknown, never shown as zero.
- Choose a year before playback when there is more than one. The year is now type on the artwork, and every control sits outside it.
- Use English throughout the panel, exports, captions, demo and importer. The language menu is gone and a saved Japanese setting has no effect. Japanese prompts are still recognized, version 1 reports still open, and `--lang` is accepted and ignored.
- Loop the 12-second film without a cut, hold each scene still for reading, and show complete scenes with reduced motion. Privacy defaults and the three opt-ins are unchanged.

## 0.2.0 (2026-12-29)

- Preview, scrub and save a silent 12-second MP4 or looping GIF locally. Keep the PNG option, copy a caption, open an X draft or use file sharing on supported devices.
- Start with aggregate counts. Opt into daily tiles, recognized model rankings, activity mix, estimated chat span, authored commits and opened PRs. Keep arbitrary labels and prompt text private.
- Group current Claude and Codex IDs before ranking and show unrecognized IDs only in a separate combined count. Separate panel and editor entry paths so Orca can load session starts. Keep finished exports available during keyboard preview.
- Bring the same dark ink, cyan waves and seafoam highlights to the English and Japanese player, share studio and exported files. Respect reduced motion and retain coverage warnings.

## 0.1.1 (2026-12-29)

- Start in English across the story, demo, exports, importer, package and plugin description. Switch to Japanese in the panel at any time.
- Compare peak days with the active-day median, see the dates and count behind your longest streak, and follow changes in monthly model leaders.
- Break down prompts into eight coding activities plus Other. Avoid substring matches in “latest”, “preview” and “fixture”. Existing reports keep their counts.
- Center the year and language arrows, label capped years on shares and use the Orca app icon with its upstream notice.
- Bundle both guides and synthetic examples. Build a SHA-256 sidecar and omit Unix owner fields from the ZIP.

## 0.1.0 (2026-12-28)

First release for Orca Desktop 1.4.324 and later.

- Review local session starts by year, hour, day, streak and repository. The host provides recent history and may include automated work with generic titles.
- Import supported Orca-linked Codex and Claude histories locally to see prompt counts, request categories, patterns, model rankings and monthly changes. A gap of more than 30 minutes separates estimated focus intervals.
- Exclude injected Codex skill text, subagent notifications, mirrored events and command wrappers. Keep steering and explicit Claude slash-command arguments. Preserve distinct project labels across worktrees.
- Add authored commits reachable from local Git branches and PRs from optional local GitHub exports. Deduplicate by commit SHA and PR ID.
- Step through the Japanese story with keyboard, swipe or autoplay. Preview an anonymous PNG, download it, copy a summary or explicitly open an X draft. No automatic posts or analytics.

See [the guide](README.md) for coverage and privacy limits and [Operations](docs/OPERATIONS.md) for verification and rollback.
