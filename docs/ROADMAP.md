# Liminal Roadmap

> A tiny esolang playground where code obeys gravity. The grid is the source; the
> fall is the compile; whatever lands is the program. Small on purpose — but the
> language should *actually run*, not just animate.

## North star

The **playground is the product**, not the language. The first 30 seconds should
feel like watching a program have a small physics accident and somehow still run.
Liminal stays small and self-aware ("small on purpose and useless on purpose")
while being *honest*: every claim on the site is true of the runtime.

## Locked decisions

- **Physics: stacking.** Pieces pile up. A falling piece rests *on top* of one that
  already landed (and on walls and the floor). This replaces the short-lived
  "falling-sand" pass-through, which collapsed vertical words to one cell and
  smeared multi-line programs into one corrupt row. (Real falling-sand games pile
  up too — stacking is the *more* faithful reading of the metaphor.)
- **Execution: multi-row, bottom-up.** Every non-empty settled row is a statement.
  Because earlier source rows settle *lower*, reading the grid floor→top replays
  what you wrote in source order, sharing one environment. `let` finally binds
  something a later `print` can read.
- **Runtime stays small.** `let`, `print`, `+ - * /`, strings, `num()`, `@[r,c]`.
  **No** conditionals, loops, or comparisons — they would turn Liminal into a
  generic scripting language that happens to fall, and kill the "the physics *is*
  the program" identity.
- **"Serious" = clean separation + a working statement model**, not more syntax.
  The runtime already lives in its own package (`packages/liminal`); the site
  imports it, nothing is duplicated inline. Keep it that way.

## Phase 1 — Runtime core (keystone) ✅ in progress

Everything downstream depends on this; do it first, under TDD.

- `simulate.ts`: stacking. `canPlace` blocks on any occupied cell (wall **or**
  settled piece), so a piece naturally rests one row above what it lands on.
  Rename the internal `settle()` helper to `placePiece` to stop colliding with the
  exported `settle()`.
- `evaluate.ts`: tokenize the **full** grid; execute every non-empty row
  **bottom-up** against one persistent env; accumulate stdout in that order. Drop
  the single-bottom-row slice. Fix the dead `num()` ternary.
- Tests: rewrite `simulate.test.ts` (stacking, not pass-through) and
  `evaluate.test.ts` (multi-row `let`/`print`, source-order output).

## Phase 2 — Examples curation

Re-run all examples against the new runtime, then tag and prune.

- **Promote (physics makes the output):** `collide`, `redact`, `funnel`, `bounce`.
- **Now fixable (were broken):** `tower` → spells `Liminal`; `pythagoras`,
  `concat`, `average`, `bmi`, … rewritten to use real `let` bindings across rows
  so they demonstrate the language instead of one-liners.
- **Fix wall-floor casualties:** `caesar`, `email`, `rain`, `scoped` (put the
  executable statements where they settle into readable rows).
- **Demote / cut filler:** trivial single-line arithmetic where the simulation has
  zero effect. Keep 1–2 as an honest "the bottom of the grid is a normal little
  expression language" baseline.
- **Render-only:** `stairs`, `shelf` produce no output but animate well — label as
  GIF showcases, not `run` examples.
- Add a `tag` to each example (`showcase` / `language` / `physics`) the gallery can
  group by.

## Phase 3 — Site copy + spec (truth pass)

- **Homepage:** lead §01 with the concrete, now-*true* mechanic. The "settled
  neighbour" and "bottom up" lines become correct under stacking — keep them, make
  them sharp. Tighten the drift definition to match the spec. Cut throat-clearing
  filler ("It will not ship your backend", "the only law the language enforces
  without comment"); keep "small on purpose and useless on purpose."
- **Spec:** rewrite the settling section for stacking; rewrite execution for
  multi-row bottom-up; specify the under-documented edges (drift sign, wind
  duration, edge/active-piece collisions, `@[r,c]` reads the raw settled grid).
- **examples / play pages:** fix every blurb to match real output; derive the
  example count instead of hardcoding "Thirty-three".

## Phase 4 — Playground polish (the product) ✅ done

- First-load shows `collide` (visibly rearranges and still runs).
- Per-tick **frame scrubber** with play/pause.
- **Share-a-program URL** — source is base64'd into `#p=…`; opening the link
  fresh restores it (verified in-browser). Followup: add a `hashchange` listener
  so pasting a share link while already on `/play` updates without a reload.
- **Export GIF** button (uses `renderGif`).
- Verified live via browser smoke test: settle → `merged: code`, scrubber 8/8,
  share + gif run with no console errors.

## Phase 5 — Deepen the spatial mechanic ✅ done (probe + puzzle + examples)

- **`@row(n)` probe** — reads a whole settled row (walls→space, right-trimmed;
  out-of-bounds → `""`). Parser + evaluator + spec + tests. (`@above` / relative
  reads deferred — ambiguous semantics; revisit with a concrete use case.)
- **Puzzle mode** at `/puzzle` — 4 challenges, edit-the-grid + Drop + PASS/FAIL
  against expected output, with the settled grid shown. Verified end-to-end in
  the browser (FAIL → edit → PASS).
- **"Impossible until Drop" examples** — `awaken`, `descend`, `assemble` (scatter
  that only becomes a valid program after settling), promoted to the gallery top.

## Cleanups ✅ done

- `render-gif`: canvas width now sized to the widest row (ragged-grid safe), with
  a GIF-header-decoding test. (Also switched `gifenc` to named imports so it
  resolves under both vitest and the esbuild CLI bundle.)
- Locked the "lateral block permanently cancels drift" contract with a test.
- Documented `num("")` → 0 coercion in the spec.

## Infra & quality (done)

- **Bun, single package** — flattened from the pnpm monorepo: library in `src/`+`test/`,
  Astro site in `web/` (srcDir), one manifest, `bun run *` for everything. CLI → `bin/`,
  site → `dist/`. Deploys from repo root on Vercel.
- **Dependencies bumped** — Astro 6.4.8, Svelte 5.56, vitest 4.1.9, @types/node 26,
  lucide 1.21; Playwright added.
- **gifenc cross-runtime import** — namespace + runtime probe so it resolves under
  Vite/Astro, vitest, and the esbuild bundle (was breaking the dev server).
- **Quality sweep** — crisp uniform grid cells + smooth piece-fall; rAF playback
  (no stuck-playing state) + hardened robustness; tightened prose; homepage demos
  rebuilt to 8–11 rows so gravity/drift visibly plays out.
- **Playwright e2e** — 9 tests (home, playground settle/scrubber, puzzle solve,
  examples), green via `bun run test:e2e`.
- `hashchange` listener for same-page share-link paste — done.

## Backlog (next)

- Visually confirm grid squareness/fall-animation across themes & small screens.
- Minor a11y: give the playground range/secondary form fields an `id`/`name`.
- Promote the homepage "scatter" demo to an `examples/*.lim` so it's reusable/tested.
- Toggles for piece IDs / settle-order overlay in the playground (deferred).

## Cleanups (fold into the phases above)

- `render-gif`: derive `cols` from the max row width, not `grid[0]` (public API).
- Document and test "a lateral block permanently cancels a piece's drift".
- `@[r,c]` empty-string-coerces-to-0 edge: spec it or error on it.
