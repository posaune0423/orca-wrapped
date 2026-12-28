# Orca Wrapped

Use Bun and just. Run `bun install --frozen-lockfile`, `just check` (lint, format, types, tests, build), then `just accept` with headless Chromium. Run `just verify-orca` only with the Orca CLI and isolated Node runtime available. Never use the active desktop for tests.

- src/ contains aggregation, the sandboxed player and anonymous export.
- scripts/ contains the read-only importer, packaging and acceptance scripts.
- tests/ uses synthetic records only. Keep real histories, paths, identifiers and raw prompts out of the tree and logs.
- The worker reads history and workspace metadata only. Never send titles to the panel. Keep sharing behind an explicit click. Change the share allowlist only with leakage tests.
- Do not publish, post, tag, or enable paid runners by default.
