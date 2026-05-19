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
are scaffolding — they hold their position. Everything else is a piece,
and pieces are subject to gravity.

When you run a program, the source is processed row by row from the top.
The pieces from each row fall until they hit a wall, a settled piece, or
the floor. The grid that remains is the program; it is executed top to
bottom.

```
####################
let x = 6
####################
let y = 7
####################
print x * y
####################
```

Run it. You get `42`.

### §02 — Three interesting forces

**Drift.** A piece can be tagged with horizontal velocity via
`<§drift=N §>`. Each tick it falls one row and slides *N* columns. Braces
scope the drift to a span; without them it applies to the rest of the line.

```
<§drift=+2 §>{print}  <§drift=-1 §>{"hi"}
```

**Wind.** Matched runs of `>` or `<` form a wind field between them. A
run of length *N* must close with a run of length *N*. Pieces crossing
the field gain a *±N* drift impulse for two ticks.

```
>>  blown sideways  >>
```

**Coordinate refs.** The expression `@[r, c]` evaluates to the single
character at row *r*, column *c* of the settled grid. Out-of-bounds and
walls evaluate to the empty string.

```
print @[3, 5]
```

### §03 — Try it

```sh
pnpm install
pnpm dev         # the site, with a live playground at /play
pnpm test        # the language test suite
```

Or, from anywhere with `just`:

```sh
just dev
just test
```

### §04 — Use it as a library

The language ships as TypeScript source — no build step.

```ts
import { run } from "liminal";

const result = run(`
####################
print "hello, liminal"
####################
`);

console.log(result.output.stdout);  // ["hello, liminal"]
```

The pipeline is exposed stage by stage if you want to inspect it —
`parse → simulate → tokenize → buildAst → evaluate` — and each stage is
independently importable from `liminal`.

### §05 — Examples

Short programs that demonstrate the mechanics. They live in
[`examples/`](./examples) and are loadable from the playground.

| Program          | What it shows                                                              |
|------------------|----------------------------------------------------------------------------|
| `hello`          | A one-row program. No gravity drama — pieces have nowhere to fall.         |
| `arithmetic`     | Walls hold each statement in place. The classic multi-line program.        |
| `at-ref`         | `@[r, c]` reads a character from the settled grid. The program reads itself. |
| `drift`          | A drift directive sends the piece sideways as it falls.                    |
| `wind`           | A wind field pushes a falling piece one column right before it lands.      |
| `stack`          | Pieces that land on each other stack upward.                               |

### §06 — Repository

| Path                | What lives there                                |
|---------------------|-------------------------------------------------|
| `packages/liminal/` | The language. TypeScript, ESM, no build step.   |
| `apps/site/`        | The site — Astro + Svelte, with the playground. |
| `examples/`         | Hand-written `.lim` programs.                   |

The grammar and physics are written up in full on the site under
[`/spec`](./apps/site/src/pages/spec.astro).

---

> *Edit. Cross the threshold. Watch what survives.*

Liminal Foundation · Bergen.
Mind the gravity.

MIT.
