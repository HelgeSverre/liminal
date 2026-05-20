# Changelog

All notable changes to Liminal are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the
project loosely follows [Semantic Versioning](https://semver.org).

## [Unreleased]

### Added
- `liminal` CLI binary with `run` and `render` subcommands. Bundled to
  a single ESM file via esbuild with a `#!/usr/bin/env node` shebang.
  `--help` and `--version` work.
- `just install` / `just uninstall` recipes that symlink the CLI into
  `$BIN_DIR` (default `~/.local/bin`, user-writable on macOS and Linux
  without sudo). Override via `BIN_DIR=…`. Install warns if the
  target directory isn't on `$PATH`.
- Animated GIF rendering. `liminal render program.lim -o out.gif
  [--scale N] [--ms N]` from the CLI, and a "gif" download button in
  the playground. Both call the same `renderGif()` from the library,
  which uses `gifenc` (pure JS, isomorphic) plus a 3×5 inline bitmap
  font covering printable ASCII.
- `assemble.lim`, `overwrite.lim`, `scaffold.lim` — three new examples
  built around the falling-sand model.
- `renderGif` and `RenderGifOptions` exported from `liminal`.

### Changed
- **BREAKING — falling sand instead of Tetris.** Settled pieces no
  longer block other pieces. A falling piece passes straight through
  whatever's already there and stops only on walls or the grid floor.
  On settle it overwrites the cells it occupies (last writer wins per
  column). Removes the "walk up to find a free row" behavior entirely.
- **BREAKING — bottom-row evaluation.** Only the literal bottom row of
  the settled grid is the program. Everything above is scaffolding
  visible to the eye but invisible to the interpreter. The previous
  bottom-up-row-by-row execution is gone.
- **BREAKING — strings split on internal spaces.** Atomic strings are
  reverted. `"hello world"` parses as two pieces (`"hello`, `world"`)
  that fall and settle independently, and the floor row has to read
  as a valid expression on its own.
- All 33 example fixtures audited and rewritten for the new model.
  Multi-statement examples collapse to single-line programs; `@[r,c]`
  examples use a scaffolding row caught by a wall plus a single
  `print` that lands at the floor.
- Spec page §02 / §03 / §05 rewritten to describe the new semantics.

### Fixed
- `just install` no longer fails with `Permission denied`: default
  install path is `~/.local/bin` instead of `/usr/local/bin`.

## [0.0.1] – 2026-05-19

Initial implementation.

### Added
- Liminal language reference implementation (`packages/liminal`):
  parser, simulator, tokenizer, AST builder, evaluator, run wrapper.
  All in TypeScript ESM source — no build step required to consume.
- Four grammar primitives: `let NAME = EXPR`, `print EXPR`, arithmetic
  expressions (with precedence and parens), string literals, `@[r, c]`
  coordinate references, `num(x)` coercion.
- Four spatial forces: gravity, drift directives (`<§drift=N §>` and
  braced scope form), wind fields (bracketed runs of `>` or `<`), and
  walls (`#`).
- Astro + Svelte site (`apps/site`) with four pages:
  - `/` essay with embedded animated `MiniDemo` components.
  - `/playground` (formerly `/play`) with editor, animated grid panel,
    playback controls (reset / step / play / pause / settle), example
    dropdown, prev/next chevrons, URL `?example=` deep-linking,
    speed slider, output panel, auto-resizing textarea, cell-aligned
    background grid in both the editor and the rendered grid.
  - `/specification` with the normative language spec.
  - `/examples` with a gallery of every shipped `.lim` program plus an
    "open in playground" deep link per card.
- Wind animations in the rendered grid: pulsing brackets and a
  directional flowing-stripe field span.
- 33 example `.lim` fixtures, each tested as part of the suite.
- Test suite covering parse / tokenize / ast / simulate / evaluate
  with fixture-driven assertions and physics edge cases (78 tests).
- Light + dark theme support with `prefers-color-scheme` auto-detect
  and a manual toggle persisted in `localStorage`. Color palette uses
  a single orange accent (`#ea580c` / `#fb923c`).
- Focus styling (`:focus-visible` rings, `:focus-within`),
  `prefers-reduced-motion` guard, `aria-current`, accessible tooltips
  via `title=` attributes.
- `NavLink` Astro component for automatic active-state detection from
  `Astro.url.pathname`.
- justfile wrapping `pnpm` scripts: `deps`, `test`, `test-watch`,
  `test-one`, `typecheck`, `dev`, `build`.
- MIT license, README, CLAUDE.md, monorepo bootstrap (pnpm
  workspaces).

[Unreleased]: https://github.com/HelgeSverre/liminal/compare/v0.0.1...HEAD
[0.0.1]: https://github.com/HelgeSverre/liminal/releases/tag/v0.0.1
