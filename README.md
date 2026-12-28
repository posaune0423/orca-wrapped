# Orca Wrapped

A Japanese-first year in review for Orca Desktop. See when you started sessions, how long a streak you kept and which projects drew you back. An optional local importer adds prompt counts, model changes, request patterns and authored work. No telemetry, accounts or hosted service.

[日本語ガイド](docs/README.ja.md) · [Operations](docs/OPERATIONS.md) · [What we count](docs/PRD.md) · [Changelog](CHANGELOG.md)

<img src="docs/demo/start.png" alt="Synthetic prompt count with a breaching orca" width="220"> <img src="docs/demo/months.png" alt="Monthly model leaders in a synthetic year" width="220">

## Try the private build

1. Use Orca Desktop 1.4.324 or later. From this checkout, run `bun install --frozen-lockfile && just build` with Bun 1.4.5, just and zip. If you have the ZIP, extract it instead. The folder to install is **wrapped/** inside the extraction, not the source checkout.
2. From the build directory (`cd dist`) or extracted directory, run `orca plugin install ./wrapped`. Check the trust request before repeating Orca's exact approval command. Enable plugins in Settings if necessary.
3. Run `orca plugin open local.wrapped --panel wrapped`. The first page reads session starts for local workspaces. For a synthetic story, select `◒ WRAPPED` then `デモ`. The empty state also offers `デモ`. Navigate with the arrow keys, swipes or `次へ`. ▶ starts autoplay, Ⅱ pauses it.
4. For richer statistics run `bun import.js` in the extracted directory. Pick `.wrappedを開く` from Home, or open the generated `year.wrapped` in Orca. No manual transcript export is required. See [scope and optional Git inputs](docs/README.ja.md).

The Node worker runs with your user permissions. Its two Orca grants are `history:read` (includes titles) and `workspace:read` (includes paths). The worker sends only aggregates to the frame. The **private** report includes local repository labels. Do not publish that file or screenshots of private scenes. The final PNG and text use only year, count, activity days, streak and generic labels. X opens a draft only after a click. A distinctive combination of numbers can still identify someone.

No release or registry installation required. MIT. The bundled local parser includes Zod under MIT.
