# Designing a personal coding recap

Each page states one thing that changed or stood out, when, and by how much. The subject is a year of small requests to a machine. The material is flat printing ink, and in the opening every prompt gets the same amount of it.

## The opening

The year prints day by day. Each day is one band, as thick as its prompt count, in the color of its month. The total is the part left unprinted, so the number becomes readable as the year fills up. A running date and count follow the printing edge.

## One composition for each finding

| Finding | Form | What sets position and size |
| --- | --- | --- |
| Half of the year | Two stacks | The fewest days that reach half of the prompts, above all other days. The title states their real share |
| Busiest week | Seven columns | Prompts per day. A line marks the daily average of a median week |
| Gap | Empty space | Two weeks on each side of the days without a record |
| Weekdays | Letters | Letter height is the average per calendar day |
| Hours | Skyline | Prompts per local hour |
| Weekend clock | Mirrored skylines | Each side is a share of its own total |
| New leader | Split sheet | One column per month. The cut is the month of the change, and each side names its months and both shares |
| Task and model | Rows | The dark part of each row went to one model. A line marks its share of all other requests |
| Project return or focus | Streams | Width is prompts per week, on one scale for all projects |
| Request mix, prompt length, turns per chat, wording | Bands, bars, squares, letters | First half of the recorded months against the second |

Each page has its own ground color and at most three inks. Scales start at zero. Color never carries a name alone. Type is [Archivo](https://github.com/Omnibus-Type/Archivo), embedded from `@fontsource-variable/archivo` 5.3.1 under the SIL Open Font License 1.1. The notice ships as `wrapped/ARCHIVO-LICENSE`.

The year is set as type on the artwork and is never a control. Navigation sits above and below the composition, so the player and the exports show the same clean frame. Artwork and controls share one side margin: 6.3% of the width, at least 20 px and at most 48 px, then a thirtieth of the width on windows wider than 1,440 px. In short windows the type shrinks before the charts do. The interface, exports and captions are in English. Japanese prompts are still recognized, and Japanese category names in older reports appear in English.

## When a finding appears

Every rule asks for enough records and a clear size. Shares must also differ by three standard errors. These limits keep small samples out. They do not prove a cause.

| Finding | Limits |
| --- | --- |
| Half of the year | 20 active days and 60 prompts. The busiest days that hold half are at most 30% of active days |
| Busiest week | 8 full weeks with records, 30 prompts that week, 2.2 times the median |
| Gap | 9 days without a record, unusual for this year, and at least 1.25 times as many prompts in the two weeks after as in the two before. Both must lie inside the records |
| Weekdays | 42 days and 80 prompts. Weekends at 1.25 times weekdays, weekdays at 2.5 times weekends, or one day alone at 1.5 times the rest |
| Hours | 100 prompts. Two peaks at least five hours apart with a clear low between them and no third one as high, or 55% after 6 pm |
| Weekend clock | 40 weekend and 80 weekday prompts. The busiest three hours move by at least three hours |
| New leader | Two recorded months of one outright leader, then three of another. 50 prompts on each side, or 20 session starts for agents. A rise of 10 points and three standard errors, even with the lowest and highest counts that the report allows |
| Task and model | 25 requests of one kind, 15 of them to one model, and 15 points above its share of other requests. More than any other model, and more than all unlisted models together |
| Project return | Five weeks away while other projects went on, with enough prompts before and after |
| Project focus | 60% of a project in at most 30% of the recorded weeks. It leads at least half of them, also against all unlisted projects together |
| Request mix, wording | 80 prompts in each half and a move of 8 points. Wording must also change by half |
| Prompt length | 80 prompts in each half. The share over 200 characters moves by 10 points and by half |
| Turns per chat | 12 chats in each half and 1.6 times as many prompts per chat |

Tied hours or days that point in different directions show no shift or favorite. Overlapping windows can tie and still support the same shift. Months without a record are named, never counted as months in a row. A return says where the records end when fewer than eight weeks follow it. When a report proves only a lowest or highest share, the page says “at least” or “at most”.

Findings are ranked by the size of the change. A story shows six at most, and one kind of record cannot fill it. Wording says the least about the work, so it only fills an empty place. A page of numbers holds every annual measure and list, with or without findings.

## Motion

The opening takes about four seconds and other pages under two. When two pages are made of the same days, the days themselves move into their new places. Otherwise the mark that carried the last finding opens into the next page. **Pause** holds the frame it was pressed on, and **Play** continues from there with the reading time that was left. Playback ends at the numbers, which are for reading. With reduced motion, every page appears complete and the share preview opens paused.

## Film and privacy

The player and local encoders draw the same pages. The film lasts 15 seconds: the opening, up to four pages and the anonymous card. Its first and last frames match, so the loop has no cut. Without opt-ins, active days are equal bands in no order, so two reports for one year with the same three totals give the same film. Hours, projects, wording and unknown names have no choice and never reach a frame.

Only complete IDs from a fixed table can supply a public model name, and agents come from a fixed list. Every other ID counts as **Other**, which can neither lead nor win a request. The same aliases are grouped in annual and monthly counts. New reports add up the IDs of one public model, under the ID used most that year, before they keep ten rows per list. Reports from before 0.4.0 kept ten raw IDs. If a full annual list misses aliases from smaller months, the combined monthly list can replace it when it covers every annual group and fits the prompt total. The two lists never add together. A monthly list also keeps ten IDs, so a missing ID is not a zero. Its count has limits: the last listed row, the prompts of that month without a listed model, and the ID's own count for the year. A count is used only when those limits leave one value. A leader is named only when no unlisted model could have passed it. When a film has no change of model to show, it can show up to three recognized models and four request categories instead. The caption and PNG stay aggregate-only.

## Report format

Version 0.4.0 adds an optional `detail` block to each year: weekday by hour, project weeks, agents by month, requests by model, and monthly request types, wording, prompt length and chat counts. It holds counts plus project, agent and model names, and no prompt text. The report version stays 1. Older plugins ignore the block, and reports without it still open. A block that does not fit its year is refused.

The 4:5 MP4 fits [X’s web video limits](https://help.x.com/en/using-x/x-videos). The GIF loops indefinitely and is capped at 5,000,000 bytes for [mobile sharing on X](https://help.x.com/en/using-x/posting-gifs-and-pictures). The desktop frame offers a save dialog and external links on user activation. Encoding finishes before the save click. Web Share file support depends on the host. No upload API is used.

## What we took from other recaps

- [Spotify Wrapped methodology](https://newsroom.spotify.com/2025-12-03/how-your-wrapped-is-made/) describes the Top 5 Artist Sprint and its monthly callouts. Here a new monthly leader gets a page only when it lasts, with the shares before and after.
- [Apple Music Replay](https://support.apple.com/en-ie/109356) pairs annual highlights with monthly detail and lets listeners choose what to share. Our calendar lets you inspect each day, while the last scene previews the much smaller set of shareable numbers.
- [GitHub Unwrapped](https://github.com/remotion-dev/github-unwrapped) gives [pull requests their own count](https://github.com/remotion-dev/github-unwrapped/blob/c37e3436ad481856ca8022923c607f22088a0882/remotion/IGStory/PullRequests.tsx). We keep authored commits and opened PRs separate from prompt activity. Without an author-matched source, the corresponding count is unavailable.

## Reading the numbers

Only days with at least one recorded event enter the median. Even samples use the average of the middle two values. All peak days count when tied. The first longest streak supplies its date range and event count. Hours use local time, and tied hours are named as tied. A chat span measures elapsed time and cannot establish focus or productivity. It appears on the page of numbers and is no longer exported.

Activity mix counts requests. English words match at word boundaries, and Japanese keywords match within a sentence. One match per prompt prevents double counting. [The guide](../README.md#what-the-numbers-cover) lists precedence. Existing reports retain their saved counts because there is no raw input to reclassify.

## Orca app icon

The unmodified [Orca desktop app icon](https://github.com/stablyai/orca/blob/313feb7920cd3d082ba1eba321cd9351902e7b36/resources/build/icon.png) comes from [Orca's official repository](https://github.com/stablyai/orca), Git blob `d4bbb5268eebfd20bab1533f2044c3a740fd79b8`. Copyright © 2026 Lovecast Inc. [Upstream MIT notice](https://github.com/stablyai/orca/blob/313feb7920cd3d082ba1eba321cd9351902e7b36/LICENSE) · [Orca terms](https://orca.dev/terms).

The source tree stores the notice in `assets/ORCA-LICENSE`. The build embeds the icon in the panel for offline use and includes the notice in `wrapped/ORCA-LICENSE`. This is an independent community project. Use of the icon identifies the compatible app and implies no affiliation with or endorsement by Orca or Stably AI. No third-party recap assets are bundled.
