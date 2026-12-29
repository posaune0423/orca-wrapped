# Designing a personal coding recap

Each screen answers one question. The lead number comes from the selected local year. A short sentence supplies a comparison or explains what was counted. The original breaching whale, hand-drawn paths, cobalt, lime and large type carry the story across screen sizes. The app icon in the header identifies the host. It stays separate from the illustration and the share export.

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
