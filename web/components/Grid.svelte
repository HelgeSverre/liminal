<script lang="ts">
  import type { Frame, PieceState, WindField, WindCell } from "liminal";

  let {
    frame = null as Frame | null,
    rows,
    cols,
  }: {
    frame?: Frame | null;
    rows: number;
    cols: number;
  } = $props();

  const grid = $derived(frame?.grid ?? []);
  const active = $derived(frame?.active ?? []);
  const winds = $derived(frame?.winds ?? []);
  const windCells = $derived(frame?.windCells ?? []);

  type Cell = {
    ch: string;
    kind: "space" | "wall" | "settled" | "active" | "wind-bracket" | "wind-span";
    direction?: -1 | 1;
  };

  function buildOverlay(
    grid: string[][],
    active: PieceState[],
    winds: WindField[],
    windCells: WindCell[],
    rows: number,
    cols: number,
  ): Cell[][] {
    const out: Cell[][] = Array.from({ length: rows }, () =>
      Array.from({ length: cols }, () => ({ ch: " ", kind: "space" as const })),
    );

    for (const f of winds) {
      const interiorStart = f.colStart + f.strength;
      const interiorEnd = f.colEnd - f.strength;
      if (f.row < 0 || f.row >= rows) continue;
      for (let c = interiorStart; c <= interiorEnd; c++) {
        if (c < 0 || c >= cols) continue;
        if (out[f.row]![c]!.kind === "space") {
          out[f.row]![c] = { ch: " ", kind: "wind-span", direction: f.direction };
        }
      }
    }

    for (const w of windCells) {
      if (w.row >= 0 && w.row < rows && w.col >= 0 && w.col < cols) {
        out[w.row]![w.col] = {
          ch: w.char,
          kind: "wind-bracket",
          direction: w.char === ">" ? 1 : -1,
        };
      }
    }

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const ch = grid[r]?.[c] ?? " ";
        if (ch === "#") out[r]![c] = { ch: "#", kind: "wall" };
        else if (ch !== " ") out[r]![c] = { ch, kind: "settled" };
      }
    }

    for (const p of active) {
      for (let i = 0; i < p.content.length; i++) {
        const r = p.row;
        const c = p.col + i;
        if (r >= 0 && r < rows && c >= 0 && c < cols) {
          out[r]![c] = { ch: p.content[i] ?? " ", kind: "active" };
        }
      }
    }
    return out;
  }

  const cells = $derived(buildOverlay(grid, active, winds, windCells, rows, cols));
</script>

<div class="grid-wrap">
  <table>
    <tbody>
      {#each cells as row, r (r)}
        <tr>
          <td class="gutter">{r + 1}</td>
          {#each row as cell, c (c)}
            <td
              class={`cell ${cell.kind}`}
              data-direction={cell.direction ?? 0}
              ><span class="glyph">{cell.ch === " " ? " " : cell.ch}</span></td>
          {/each}
        </tr>
      {/each}
    </tbody>
  </table>
</div>

<style>
  /* Single source of truth for cell geometry. Every cell is exactly
     --cell-w by --cell-h, so columns and rows align with zero sub-pixel
     drift at any grid size. --cell-w is wide enough to fully contain a
     monospace glyph plus a hair of breathing room, keeping the grid
     visually even without squeezing wide characters. */
  .grid-wrap {
    --cell-w: 11px;
    --cell-h: 19.5px;
    --gutter-w: 34px;
    overflow-x: auto;
    background-color: var(--bg-alt);
    background-image:
      linear-gradient(to right, var(--grid-line) 1px, transparent 1px),
      linear-gradient(to bottom, var(--grid-line) 1px, transparent 1px);
    background-size: var(--cell-w) var(--cell-h);
    /* Anchor the backdrop grid to the first content cell. With the global
       box-sizing:border-box + table-layout:fixed, the gutter's border-box
       width (--gutter-w) already includes its right padding, so the first
       content cell starts at wrap-padding-left (16) + --gutter-w. */
    background-position: calc(16px + var(--gutter-w)) 14px;
    border: 1px solid var(--rule);
    border-radius: 2px;
    padding: 14px 16px;
    font-family: var(--mono);
    font-size: 13px;
    line-height: var(--cell-h);
    letter-spacing: 0;
  }
  table {
    border-collapse: collapse;
    table-layout: fixed;
    font-family: inherit;
    font-size: inherit;
    line-height: inherit;
    letter-spacing: inherit;
  }
  td {
    padding: 0;
    width: var(--cell-w);
    min-width: var(--cell-w);
    max-width: var(--cell-w);
    height: var(--cell-h);
    line-height: var(--cell-h);
    text-align: center;
    position: relative;
    font-variant-numeric: tabular-nums;
  }
  /* The glyph is its own centered box so the grid backdrop, cell
     backgrounds, and the character all share one geometry and the
     character sits dead-center in its cell. */
  .glyph {
    display: block;
    width: 100%;
    height: var(--cell-h);
    line-height: var(--cell-h);
    text-align: center;
    transition: color var(--t-fast);
    will-change: transform;
  }
  td.gutter {
    text-align: right;
    padding-right: 10px;
    color: var(--ink-3);
    font-size: 11px;
    line-height: var(--cell-h);
    width: var(--gutter-w);
    min-width: var(--gutter-w);
    max-width: var(--gutter-w);
    font-family: var(--mono);
    user-select: none;
  }
  td.cell.space .glyph {
    color: transparent;
  }
  /* Walls read as inset structure: dim glyph, recessed fill, hairline edges. */
  td.cell.wall {
    background: var(--rule-soft);
    box-shadow: inset 0 0 0 1px var(--grid-line);
  }
  td.cell.wall .glyph {
    color: var(--ink-3);
    opacity: 0.75;
  }
  td.cell.settled .glyph {
    color: var(--ink);
  }
  /* In-flight pieces: highlighted fill + ring, and a short eased fall so
     each frame advance reads as motion rather than a snap. Only the glyph
     transforms, so cell geometry never shifts. */
  td.cell.active {
    background: var(--accent-soft);
    box-shadow: inset 0 0 0 1px var(--accent-mid);
  }
  td.cell.active .glyph {
    color: var(--accent);
    font-weight: 500;
    animation: piece-fall 160ms cubic-bezier(0.25, 0.7, 0.35, 1) both;
  }

  td.cell.wind-bracket .glyph {
    color: var(--accent);
    font-weight: 600;
    animation: wind-pulse 1.2s ease-in-out infinite;
  }

  td.cell.wind-span {
    background-size: 8px 8px;
    background-repeat: repeat;
    background-image: linear-gradient(
      90deg,
      transparent 0%,
      transparent 35%,
      var(--accent-soft) 45%,
      var(--accent-mid) 50%,
      var(--accent-soft) 55%,
      transparent 65%,
      transparent 100%
    );
    animation: wind-flow 1.4s linear infinite;
  }

  td.cell.wind-span[data-direction="-1"] {
    animation-direction: reverse;
  }

  @keyframes piece-fall {
    from {
      transform: translateY(-30%);
      opacity: 0.4;
    }
    to {
      transform: translateY(0);
      opacity: 1;
    }
  }

  @keyframes wind-pulse {
    0%, 100% { opacity: 0.55; }
    50% { opacity: 1; }
  }

  @keyframes wind-flow {
    from { background-position: 0 0; }
    to { background-position: 8px 0; }
  }

  @media (prefers-reduced-motion: reduce) {
    td.cell.active .glyph,
    td.cell.wind-bracket .glyph,
    td.cell.wind-span {
      animation: none;
    }
  }
</style>
