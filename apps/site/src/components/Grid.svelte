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
            >{cell.ch === " " ? " " : cell.ch}</td>
          {/each}
        </tr>
      {/each}
    </tbody>
  </table>
</div>

<style>
  .grid-wrap {
    overflow-x: auto;
    background-color: var(--bg-alt);
    background-image:
      linear-gradient(to right, var(--grid-line) 1px, transparent 1px),
      linear-gradient(to bottom, var(--grid-line) 1px, transparent 1px);
    background-size: 1ch 19.5px;
    /* Anchor the grid to the first content cell of the table.
       Measured: padding-left (16) + gutter td (28, includes its right padding
       under border-collapse) = 44. Top padding (14). */
    background-position: 44px 14px;
    border: 1px solid var(--rule);
    padding: 14px 16px;
    font-family: var(--mono);
    font-size: 13px;
    line-height: 19.5px;
    letter-spacing: 0;
  }
  table {
    border-collapse: collapse;
    font-family: inherit;
    font-size: inherit;
    line-height: inherit;
    letter-spacing: inherit;
  }
  td {
    padding: 0;
    text-align: left;
    width: 1ch;
    min-width: 1ch;
    height: 19.5px;
    line-height: 19.5px;
    position: relative;
    font-variant-numeric: tabular-nums;
  }
  td.gutter {
    text-align: right;
    padding-right: 10px;
    color: var(--ink-3);
    font-size: 11px;
    line-height: 19.5px;
    width: 28px;
    min-width: 28px;
    font-family: var(--mono);
  }
  td.cell.space {
    color: transparent;
  }
  td.cell.wall {
    color: var(--ink-3);
    background: var(--rule-soft);
  }
  td.cell.settled {
    color: var(--ink);
  }
  td.cell.active {
    color: var(--accent);
    background: var(--accent-soft);
    font-weight: 500;
  }

  td.cell.wind-bracket {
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

  @keyframes wind-pulse {
    0%, 100% { opacity: 0.55; }
    50% { opacity: 1; }
  }

  @keyframes wind-flow {
    from { background-position: 0 0; }
    to { background-position: 8px 0; }
  }
</style>
