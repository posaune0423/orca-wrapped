# Designing a personal coding recap

Each screen answers one question. The subject is a year of small requests to a machine, so the material is one light per prompt. Up to 3,600 lights are drawn. Larger years use a round number of prompts per light and say so.

## One set of lights

The lights that form the opening disc travel into every later scene. No scene invents marks: a light that has no value in a scene goes dark until it is needed again.

| Scene | Form | What sets position and size |
| --- | --- | --- |
| Total | Disc | One light per prompt. Color follows the distance from the center and carries no data |
| High tide | Contours | The crest is the count for the 14 days ending on each date, within the year. The peak is always a full 14 days. Lower contours repeat it at even steps. The peak is labeled with its count and dates |
| Peak and streak | Calendar | A row per month and a column per day. Brightness runs from 1 to the peak. No record is a speck, never a dark tile |
| Hours | Clock face | Bar length is proportional to the count in that local hour, with labeled rings |
| Longest chat | Ruler | A mark per minute and a row per hour. Longer chats state a larger unit |
| Models | Lines | Running totals, so each line ends at the year count printed beside it |
| New leader | Paired columns | Counts in single months for the two models |
| Requests, phrases, projects, Git | Rows, dots and discs | Equal marks. Disc area is proportional to the count |

Every scale starts at zero. Axis labels say **so far** for running totals and **in a month** for single months. Model colors stay the same between scenes, passed checks for common color vision deficiencies, and always come with a name. Type is [Archivo](https://github.com/Omnibus-Type/Archivo), embedded from `@fontsource-variable/archivo` 5.3.1 under the SIL Open Font License 1.1. The notice ships as `wrapped/ARCHIVO-LICENSE`.

The year is set as type on the artwork and is never a control. Navigation sits above and below the composition, so the player and the exports show the same clean frame. Charts, axes, labels and controls share one side margin: 6.3% of the width, at least 20 px and at most 48 px, then a thirtieth of the width on windows wider than 1,440 px. Moving lights stay inside it. In short portrait windows the type shrinks before the charts do. The interface, exports and captions are in English. Japanese prompts are still recognized, and Japanese category names in older reports appear in English.

## Motion

A scene change lasts 1.5 seconds in the player and just under a second in the film. Lights move first, axes and data follow from left to right or from the first day to the last, and the peak or end labels arrive last. The calendar stays in place between the peak and the streak while the streak lights up. The rest of each scene holds still for reading. **Pause** holds the frame it was pressed on, and **Play** continues from there with the reading time that was left. With reduced motion, every scene appears complete and the share preview opens paused.

## Film and privacy

The player and local encoders draw the same plates. The film starts and ends on the anonymous card, and its first and last frames match, so the loop has no cut. Without opt-ins, active days are dots in no order. Enabling daily activity adds the dated wave and calendar. The model scene compares up to three recognized models. Only complete IDs from a fixed table can supply a public name. The same aliases are grouped in annual and monthly counts. The report keeps ten raw IDs per list. If a full annual list misses aliases from smaller months, the combined monthly list can replace it when it covers every annual group and fits the prompt total. The two lists never add together. A monthly list also keeps ten IDs, so a missing ID is not a zero. Its count has limits: the last listed row, the prompts of that month without a listed model, and the ID's own count for the year. A count is used only when those limits leave one value. A leader is named only when no unlisted model could have passed it. Unknown or inconsistent monthly counts fall back to annual bars. A separate total combines unknown IDs and remaining models outside the three named rows. It can exceed every named count and never ranks as a model. Missing attribution and records outside both lists cannot be recovered. Up to four recognized request categories appear. Hours, projects and phrases are never exported. The caption and PNG stay aggregate-only.

The 4:5 MP4 fits [X’s web video limits](https://help.x.com/en/using-x/x-videos). The GIF loops indefinitely and is capped at 5,000,000 bytes for [mobile sharing on X](https://help.x.com/en/using-x/posting-gifs-and-pictures). The desktop frame offers a save dialog and external links on user activation. Encoding finishes before the save click. Web Share file support depends on the host. No upload API is used.

## What we took from other recaps

- [Spotify Wrapped methodology](https://newsroom.spotify.com/2025-12-03/how-your-wrapped-is-made/) describes the Top 5 Artist Sprint and its monthly callouts. Here the first change between consecutive, untied monthly model leaders gets a scene with both counts. A tie or a gap prevents that comparison.
- [Apple Music Replay](https://support.apple.com/en-ie/109356) pairs annual highlights with monthly detail and lets listeners choose what to share. Our calendar lets you inspect each day, while the last scene previews the much smaller set of shareable numbers.
- [GitHub Unwrapped](https://github.com/remotion-dev/github-unwrapped) gives [pull requests their own count](https://github.com/remotion-dev/github-unwrapped/blob/c37e3436ad481856ca8022923c607f22088a0882/remotion/IGStory/PullRequests.tsx). We keep authored commits and opened PRs separate from prompt activity. Without an author-matched source, the corresponding count is unavailable.

## Reading the numbers

Only days with at least one recorded event enter the median. Even samples use the average of the middle two values. All peak days count when tied. The first longest streak supplies its date range and event count. The hour chart uses local time and labels tied hours. A chat span measures elapsed time and cannot establish focus or productivity.

Activity mix counts requests. English words match at word boundaries, and Japanese keywords match within a sentence. One match per prompt prevents double counting. [The guide](../README.md#what-the-numbers-cover) lists precedence. Existing reports retain their saved counts because there is no raw input to reclassify.

## Orca app icon

The unmodified [Orca desktop app icon](https://github.com/stablyai/orca/blob/313feb7920cd3d082ba1eba321cd9351902e7b36/resources/build/icon.png) comes from [Orca's official repository](https://github.com/stablyai/orca), Git blob `d4bbb5268eebfd20bab1533f2044c3a740fd79b8`. Copyright © 2026 Lovecast Inc. [Upstream MIT notice](https://github.com/stablyai/orca/blob/313feb7920cd3d082ba1eba321cd9351902e7b36/LICENSE) · [Orca terms](https://orca.dev/terms).

The source tree stores the notice in `assets/ORCA-LICENSE`. The build embeds the icon in the panel for offline use and includes the notice in `wrapped/ORCA-LICENSE`. This is an independent community project. Use of the icon identifies the compatible app and implies no affiliation with or endorsement by Orca or Stably AI. No third-party recap assets are bundled.
