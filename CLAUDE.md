# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repo layout

pnpm workspace (pnpm@9.7.0, Node, ESM only):

- `packages/liminal/` — the language implementation (TypeScript library, no build step; consumers import `./src/index.ts` directly via the `exports` map).
- `apps/site/` — Astro + Svelte site that imports `liminal` as a workspace dep (`workspace:*`). The Vite config in `astro.config.mjs` adds `fs.allow: [".."]` so the site can read source from the package without a build.
- `examples/*.lim` — sample Liminal programs used by docs/site.

There is no top-level lint config. TypeScript is strict (`tsconfig.base.json`: `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`).

## Commands

From repo root:

- `pnpm install` — install workspace.
- `pnpm test` — run the `liminal` package's vitest suite once.
- `pnpm typecheck` — `tsc --noEmit` across all packages (and `astro check` for the site).
- `pnpm dev` — Astro dev server for the site.
- `pnpm build` — recursive build (currently only the site builds; the library ships TS directly).

Single test / package-scoped:

- `pnpm -F liminal test` / `pnpm -F liminal test:watch` — vitest in the package. Vitest config includes only `test/**/*.test.ts`.
- `pnpm -F liminal exec vitest run test/parse.test.ts` — run a single test file.
- `pnpm -F liminal exec vitest run -t "name"` — filter by test name.
- `pnpm -F site dev` / `pnpm -F site build` / `pnpm -F site typecheck`.

A `justfile` at the root wraps the common ones (`just test`, `just dev`, `just typecheck`, `just build`).

## Architecture: the Liminal pipeline

Liminal is a small 2D esolang where source code is a grid: characters are "pieces" that fall through walls (`#`) and get pushed by wind fields (`>>>`, `<<<`), and `<§drift=N§>` directives shift them sideways. After the physics simulation settles, the resulting grid is read as a conventional line-oriented script (`let`, `print`, arithmetic, `@[row,col]` cell refs).

The public surface is `packages/liminal/src/index.ts`. The pipeline runs in this order — each stage's output is the next stage's input, and each is independently usable:

1. `parse(source)` → `Program` (`src/parse.ts`)
   Scans `<§drift=N§>` directives (with optional `{...}` scoped form), `#` walls, `>`/`<` wind runs (matched by equal-length pairs like brackets, unmatched runs become `ParseError`s), and groups remaining characters into `Piece`s carrying their current drift.
2. `simulate(program)` → `Generator<Frame>` (`src/simulate.ts`)
   Phase-by-row physics: yields a frame per tick. `run()` collects all frames; the site's `Playground` consumes the generator to animate.
3. `tokenize(grid)` → tokens per row (`src/tokenize.ts`) — operates on the *final* grid (treats `#` as space).
4. `buildAst(tokensByRow)` → statements (`src/ast.ts`) — one statement per row (`let` / `print` / `empty`).
5. `evaluate(grid)` → `EvalOutput` (`src/evaluate.ts`) — wraps tokenize + buildAst + a tree-walking interpreter. `@[r,c]` reads characters directly from the post-simulation grid.
6. `run(source)` (`src/run.ts`) is the convenience composition: `parse → simulate → evaluate`.

Key invariants when changing things here:

- `tokenize` and `evaluate` consume `grid: string[][]` — the *post-simulation* grid, not the source. New language features that read source positions must go through the simulation grid.
- `Piece.sourceRow` is the original row; `PieceState.row` / `.col` are the live position during simulation. Don't confuse them.
- Errors are returned in result objects (`ParseError`, `RuntimeError`, `TokenizeError`, `ParseStmtError`), not thrown. Preserve this — the site renders them inline.
- The library has no build step; tests and the site import `src/*.ts` directly. Keep `index.ts` as the single export surface.

## Tests

Vitest tests live in `packages/liminal/test/` (`parse.test.ts`, `simulate.test.ts`, `evaluate.test.ts`) — one per pipeline stage. Add new tests at the stage where the behavior is introduced rather than only end-to-end through `run()`.
