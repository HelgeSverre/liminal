# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repo layout

pnpm workspace (pnpm@9.7.0, Node, ESM only):

- `packages/liminal/` — the language implementation (TypeScript library; consumers import `./src/index.ts` directly via the `exports` map, no build step). The one exception is the `liminal` CLI: `scripts/build-cli.mjs` bundles `src/cli.ts` to `dist/cli.js` with esbuild, and that bundle is the published `bin`. The library itself still ships raw TS.
- `apps/site/` — Astro + Svelte site that imports `liminal` as a workspace dep (`workspace:*`). The Vite config in `astro.config.mjs` adds `fs.allow: [".."]` so the site can read source from the package without a build.
- `examples/*.lim` — sample Liminal programs used by docs/site, the CLI, and as fixtures.

There is no top-level lint config. TypeScript is strict (`tsconfig.base.json`: `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`).

## Commands

From repo root:

- `pnpm install` — install workspace.
- `pnpm test` — run the `liminal` package's vitest suite once.
- `pnpm typecheck` — `tsc --noEmit` across all packages (and `astro check` for the site).
- `pnpm dev` — Astro dev server for the site.
- `pnpm build` — recursive build (the site builds; the library ships TS but its `build` step bundles the CLI to `dist/cli.js`).

CLI (`liminal` binary):

- `pnpm -F liminal build` — bundle `src/cli.ts` → `dist/cli.js` (esbuild).
- `just install` — build and symlink the CLI into `~/.local/bin` (override `BIN_DIR=`). `just uninstall` removes it.
- `liminal run <file.lim>` — run a program, print stdout (errors to stderr, non-zero exit).
- `liminal render <file.lim> [-o out.gif] [--scale N] [--ms N]` — render the simulation as an animated GIF.

Single test / package-scoped:

- `pnpm -F liminal test` / `pnpm -F liminal test:watch` — vitest in the package. Vitest config includes only `test/**/*.test.ts`.
- `pnpm -F liminal exec vitest run test/parse.test.ts` — run a single test file.
- `pnpm -F liminal exec vitest run -t "name"` — filter by test name.
- `pnpm -F site dev` / `pnpm -F site build` / `pnpm -F site typecheck`.

A `justfile` at the root wraps the common ones (`just test`, `just dev`, `just typecheck`, `just build`).

## Architecture: the Liminal pipeline

Liminal is a small 2D esolang where source code is a grid: characters are "pieces" that fall under gravity, **stack** on walls (`#`), the floor, and each other, get pushed by wind fields (`>>>`, `<<<`), and `<§drift=N§>` directives shift them sideways. After the physics settles, the resulting grid is read **bottom-up** as a line-oriented script: every settled row beginning with `let`/`print` is a statement, run floor→top against one shared environment (so source order is preserved — earlier rows fall lowest), and any other non-empty row is inert data that `@[row,col]` can read. See `docs/ROADMAP.md` for the design rationale (the stacking + multi-row model replaced an earlier "falling-sand" pass-through that couldn't represent multi-statement programs).

The public surface is `packages/liminal/src/index.ts`. The pipeline runs in this order — each stage's output is the next stage's input, and each is independently usable:

1. `parse(source)` → `Program` (`src/parse.ts`)
   Scans `<§drift=N§>` directives (with optional `{...}` scoped form), `#` walls, `>`/`<` wind runs (matched by equal-length pairs like brackets, unmatched runs become `ParseError`s), and groups remaining characters into `Piece`s carrying their current drift.
2. `simulate(program)` → `Generator<Frame>` (`src/simulate.ts`)
   Phase-by-row physics: yields a frame per tick. `run()` collects all frames; the site's `Playground` consumes the generator to animate.
3. `tokenize(grid)` → tokens per row (`src/tokenize.ts`) — operates on the *final* grid (treats `#` as space).
4. `buildAst(tokensByRow)` → statements (`src/ast.ts`) — one statement per row (`let` / `print` / `empty`).
5. `evaluate(grid)` → `EvalOutput` (`src/evaluate.ts`) — wraps tokenize + buildAst + a tree-walking interpreter. Executes every non-empty row **bottom-up** against one persistent env (a row is a statement only if its first token is `let`/`print`; other non-empty rows are inert data, not errors). `@[r,c]` reads characters directly from the post-simulation grid.
6. `run(source)` (`src/run.ts`) is the convenience composition: `parse → simulate → evaluate`.

Two more composition helpers sit alongside `run`:

- `settle(program)` (`src/settle.ts`) — drains the `simulate` generator and returns only the final grid. Use this when you want the settled grid but not every frame (e.g. tokenize/evaluate inputs).
- `renderGif(frames, opts)` (`src/render-gif.ts`) — turns simulation frames into an animated GIF (via the `gifenc` dep; `gifenc.d.ts` is a local shim). It draws glyphs with the 5×7 `src/bitmap-font.ts`. This is the only part of the pipeline that produces binary output.

`src/index.ts` is the single export surface for all of the above; `src/cli.ts` is the binary entry (bundled separately, not re-exported).

Key invariants when changing things here:

- `tokenize` and `evaluate` consume `grid: string[][]` — the *post-simulation* grid, not the source. New language features that read source positions must go through the simulation grid.
- `Piece.sourceRow` is the original row; `PieceState.row` / `.col` are the live position during simulation. Don't confuse them.
- Errors are returned in result objects (`ParseError`, `RuntimeError`, `TokenizeError`, `ParseStmtError`), not thrown. Preserve this — the site renders them inline.
- The library has no build step; tests and the site import `src/*.ts` directly. Keep `index.ts` as the single export surface. (Only the CLI is bundled, via `scripts/build-cli.mjs` — don't make the library depend on `dist/`.)
- Internal imports use `.js` extensions on `.ts` files (NodeNext ESM resolution) — match this when adding modules.

## Tests

Vitest tests live in `packages/liminal/test/` (`parse.test.ts`, `simulate.test.ts`, `evaluate.test.ts`) — one per pipeline stage. Add new tests at the stage where the behavior is introduced rather than only end-to-end through `run()`.
