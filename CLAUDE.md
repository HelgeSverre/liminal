# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repo layout

Single package, **Bun**, Node/ESM. Not a monorepo:

- `src/` — the language implementation (TypeScript library; consumers import `./src/index.ts` directly via the `exports` map, no build step). The one exception is the `liminal` CLI: `scripts/build-cli.mjs` bundles `src/cli.ts` to `bin/cli.js` with esbuild, and that bundle is the published `bin`. The library itself ships raw TS.
- `test/` — vitest suite (`vitest.config.ts` includes `test/**/*.test.ts`).
- `web/` — the Astro + Svelte site (set as Astro's `srcDir`). It imports the library under its own package name `liminal`, aliased to `src/index.ts` in `astro.config.mjs` (which also sets `fs.allow` so Vite can read source without a build).
- `examples/*.lim` — sample Liminal programs used by the site, the CLI, and as test fixtures.
- `astro.config.mjs`, `tsconfig.json` (Astro/`web`), `tsconfig.lib.json` (library/`src`+`test`), `tsconfig.base.json` (shared strict options) at the root.

Build outputs: the site → `dist/` (Astro default, Vercel output), the CLI → `bin/` (both gitignored). TypeScript is strict (`tsconfig.base.json`: `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`).

## Commands

All via Bun, from the repo root:

- `bun install` — install dependencies.
- `bun run test` — run the vitest suite once (`bun run test:watch` to watch).
- `bun run typecheck` — `tsc -p tsconfig.lib.json --noEmit` (library) then `astro check` (site).
- `bun run dev` — Astro dev server for the site.
- `bun run build` — build the site to `dist/` (Astro).
- `bun run build:cli` — bundle `src/cli.ts` → `bin/cli.js` (esbuild).
- `bun run test:e2e` — Playwright end-to-end tests against the site.

CLI (`liminal` binary, after `bun run build:cli`):

- `node bin/cli.js run <file.lim>` — run a program, print stdout (errors to stderr, non-zero exit).
- `node bin/cli.js render <file.lim> [-o out.gif] [--scale N] [--ms N]` — render the simulation as an animated GIF.

Single test / filters:

- `bun run test test/parse.test.ts` — run a single test file (forwards to `vitest run`).
- `bun x vitest run -t "name"` — filter by test name.

> Note for the editor: `src/` and `test/` belong to `tsconfig.lib.json`, while the root `tsconfig.json` is Astro's (it covers `web/`). Some IDEs default `src/` files to the root tsconfig and show spurious "Cannot find name 'Map'" errors — the authoritative check is `bun run typecheck`.

## Architecture: the Liminal pipeline

Liminal is a small 2D esolang where source code is a grid: characters are "pieces" that fall under gravity, **stack** on walls (`#`), the floor, and each other, get pushed by wind fields (`>>>`, `<<<`), and `<§drift=N§>` directives shift them sideways. After the physics settles, the resulting grid is read **bottom-up** as a line-oriented script: every settled row beginning with `let`/`print` is a statement, run floor→top against one shared environment (so source order is preserved — earlier rows fall lowest), and any other non-empty row is inert data that `@[row,col]` can read. See `docs/ROADMAP.md` for the design rationale (the stacking + multi-row model replaced an earlier "falling-sand" pass-through that couldn't represent multi-statement programs).

The public surface is `src/index.ts`. The pipeline runs in this order — each stage's output is the next stage's input, and each is independently usable:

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
- The library has no build step; tests and the site import `src/*.ts` directly. Keep `index.ts` as the single export surface. (Only the CLI is bundled, via `scripts/build-cli.mjs` to `bin/` — don't make the library depend on the build output.)
- Internal imports use `.js` extensions on `.ts` files; module resolution is `Bundler` (`tsconfig.base.json`). Match the `.js`-extension convention when adding modules.
- `renderGif` imports `gifenc` (CommonJS) via a namespace-import + runtime probe so it resolves under Vite/Astro, vitest, and the esbuild bundle alike — don't "simplify" it back to a named or plain-default import.

## Tests

Vitest tests live in `test/` (`parse.test.ts`, `simulate.test.ts`, `evaluate.test.ts`, `ast.test.ts`, `render-gif.test.ts`). Add new tests at the stage where the behavior is introduced rather than only end-to-end through `run()`. End-to-end UI behavior is covered by Playwright (`bun run test:e2e`).
