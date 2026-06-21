# Liminal.

*A programming language where source is a grid, pieces fall under gravity,
and the program that runs is whatever lands.*

Liminal is a small, deliberate language. It is not trying to replace
anything. It is an art object that argues for treating source code as a
spatial artifact rather than a sequence of lines.

Pick it up to feel what a programming language looks like when the
compiler has a physics engine.

---

### §01 — The shape of a program

A Liminal source file is a fixed-width grid of characters. Walls (`#`)
hold their position. Wind markers (`>`, `<`) shape airflow. Everything
else is a piece, and pieces are subject to gravity.

When you run a program, the source is processed row by row from the top.
Pieces from each row fall until they hit a wall, a settled piece, or the
floor. The grid that remains is the program. The interpreter reads it
from the bottom up — what you wrote first lands lowest and runs first.
You write top-down; gravity preserves the order.

```
let x = 6
let y = 7
print x*y
```

Run it. You get `42`. No walls required.

### §02 — Four forces

**Gravity.** Pieces from row N fall when phase N begins. Row N+1 doesn't
start until N has settled. A piece that can't descend stacks upward to
the lowest free row at its column.

**Drift.** A piece can be tagged with horizontal velocity via
`<§drift=N §>`. Each tick it falls one row and slides *N* columns.
Braces scope the drift to a span; without them it applies to the rest
of the line.

```
<§drift=+2 §>{print}  <§drift=-1 §>{"hi"}
```

**Wind.** Matched runs of `>` or `<` form a bracketed field between
them. A run of length *N* must close with a run of length *N*. Pieces
that cross the field gain a `±N` drift impulse on the next tick. An
unmatched run is a compile error.

```
>>  blown sideways  >>
```

**Coordinate refs.** The expression `@[r, c]` evaluates to the single
character at row *r*, column *c* of the settled grid. Out-of-bounds and
walls evaluate to the empty string. The grid is its own lookup table.

```
print @[3, 5]
```

### §03 — Try it

```sh
bun install
bun run dev      # the site, with a live playground at /play
bun run test     # the language test suite
bun run build:cli && node bin/cli.js run examples/tower.lim   # the CLI
```

### §04 — Use it as a library

The language ships as TypeScript source — no build step.

```ts
import { run } from "liminal";

const result = run(`
let x = 6
let y = 7
print x*y
`);

console.log(result.output.stdout);  // ["42"]
```

The pipeline is exposed stage by stage if you want to inspect it —
`parse → simulate → tokenize → buildAst → evaluate` — and each stage is
independently importable from `liminal`.

### §05 — Examples

Short programs that demonstrate the mechanics. They live in
[`examples/`](./examples) and are loadable from the playground.

| Program       | What it shows                                                                               |
|---------------|---------------------------------------------------------------------------------------------|
| `hello`       | A one-row program. No falling drama — there is nowhere to fall.                             |
| `gravity`     | Three prints, no walls. Source order is preserved by bottom-up execution.                   |
| `pythagoras`  | Multi-step arithmetic. Two legs in `let` bindings, the print row computes the hypotenuse.   |
| `concat`      | String concatenation with `+`.                                                              |
| `grid-letter` | `@[r, c]` plucks individual letters out of the print row and reassembles them as a word.    |
| `drift`       | A drift directive carries a piece sideways as it falls.                                     |
| `wind`        | A wind field pushes a falling piece one column right before it lands.                       |
| `shelf`       | A wall as a positional tool — a drifting piece catches on a four-cell shelf.                |

### §06 — Repository

| Path         | What lives there                                       |
|--------------|--------------------------------------------------------|
| `src/`       | The language. TypeScript, ESM, no build step.          |
| `test/`      | The vitest suite.                                      |
| `web/`       | The site — Astro + Svelte, with the playground.        |
| `examples/`  | Hand-written `.lim` programs.                          |

The grammar and physics are written up in full on the site under
[`/spec`](./web/pages/spec.astro).

---

> *Edit. Cross the threshold. Watch what survives.*
