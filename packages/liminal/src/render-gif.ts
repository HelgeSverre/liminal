import * as gifencNs from "gifenc";
import type { Frame } from "./types.js";
import { font } from "./bitmap-font.js";

// gifenc is CommonJS, and the three runtimes disagree on how to expose it:
// Vite/Astro and the esbuild bundle hang module.exports off the default export
// (named imports throw "Named export not found"), while vitest exposes the
// members on the namespace itself. Probe for whichever object actually carries
// the functions instead of assuming one interop shape.
const ns = gifencNs as typeof gifencNs & { default?: typeof gifencNs };
const gifenc = typeof ns.GIFEncoder === "function" ? ns : (ns.default ?? ns);
const { GIFEncoder, quantize, applyPalette } = gifenc;

export interface RenderGifOptions {
  /** Pixel size of one grid cell. Default 10. */
  scale?: number;
  /** Frame duration in milliseconds. Default 80. */
  msPerFrame?: number;
}

// Colours roughly match the playground's dark theme so the GIF reads
// the same as the on-page animation.
const C = {
  bg: [10, 10, 10, 255] as const,
  rule: [38, 38, 38, 255] as const,
  ink: [250, 250, 250, 255] as const,
  ink3: [138, 138, 138, 255] as const,
  wall: [22, 22, 22, 255] as const,
  active: [251, 146, 60, 255] as const,
  wind: [251, 146, 60, 255] as const,
};

type Cell =
  | { kind: "space" }
  | { kind: "wall" }
  | { kind: "settled"; ch: string }
  | { kind: "active"; ch: string }
  | { kind: "wind-bracket"; ch: string };

function buildFrameCells(frame: Frame, rows: number, cols: number): Cell[][] {
  const out: Cell[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => ({ kind: "space" as const })),
  );

  for (const w of frame.windCells) {
    if (w.row >= 0 && w.row < rows && w.col >= 0 && w.col < cols) {
      out[w.row]![w.col] = { kind: "wind-bracket", ch: w.char };
    }
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const ch = frame.grid[r]?.[c] ?? " ";
      if (ch === "#") out[r]![c] = { kind: "wall" };
      else if (ch !== " ") out[r]![c] = { kind: "settled", ch };
    }
  }

  for (const p of frame.active) {
    for (let i = 0; i < p.content.length; i++) {
      const r = p.row;
      const c = p.col + i;
      if (r >= 0 && r < rows && c >= 0 && c < cols) {
        out[r]![c] = { kind: "active", ch: p.content[i] ?? " " };
      }
    }
  }
  return out;
}

function drawCell(
  pixels: Uint8ClampedArray,
  width: number,
  cellX: number,
  cellY: number,
  scale: number,
  cell: Cell,
) {
  const bg =
    cell.kind === "wall"
      ? C.wall
      : C.bg;
  // Fill cell background
  for (let dy = 0; dy < scale; dy++) {
    for (let dx = 0; dx < scale; dx++) {
      const x = cellX + dx;
      const y = cellY + dy;
      const o = (y * width + x) * 4;
      pixels[o] = bg[0]!;
      pixels[o + 1] = bg[1]!;
      pixels[o + 2] = bg[2]!;
      pixels[o + 3] = bg[3]!;
    }
  }

  if (cell.kind === "space" || cell.kind === "wall") return;

  const fg =
    cell.kind === "active"
      ? C.active
      : cell.kind === "wind-bracket"
        ? C.wind
        : C.ink;
  const glyph = font[cell.ch] ?? font["?"]!;
  // Centre 3x5 glyph in the cell. Each glyph pixel becomes a scale/6 px square.
  const gw = 3;
  const gh = 5;
  const px = Math.max(1, Math.floor(scale / 6));
  const startX = cellX + Math.floor((scale - gw * px) / 2);
  const startY = cellY + Math.floor((scale - gh * px) / 2);
  for (let gy = 0; gy < gh; gy++) {
    const row = glyph[gy] ?? 0;
    for (let gx = 0; gx < gw; gx++) {
      if ((row >> (gw - 1 - gx)) & 1) {
        for (let dy = 0; dy < px; dy++) {
          for (let dx = 0; dx < px; dx++) {
            const x = startX + gx * px + dx;
            const y = startY + gy * px + dy;
            if (x < 0 || y < 0 || x >= width) continue;
            const o = (y * width + x) * 4;
            pixels[o] = fg[0]!;
            pixels[o + 1] = fg[1]!;
            pixels[o + 2] = fg[2]!;
            pixels[o + 3] = fg[3]!;
          }
        }
      }
    }
  }
}

export function renderGif(frames: Frame[], opts: RenderGifOptions = {}): Uint8Array {
  if (frames.length === 0) {
    throw new Error("renderGif: no frames");
  }
  const scale = Math.max(4, opts.scale ?? 10);
  const ms = Math.max(20, opts.msPerFrame ?? 80);

  const first = frames[0]!;
  const rows = first.grid.length;
  // Compute width from the WIDEST row, not just grid[0]. A ragged grid
  // (rows of differing length) would otherwise clip its longer rows.
  let cols = 1;
  for (const row of first.grid) {
    if (row.length > cols) cols = row.length;
  }

  const width = cols * scale;
  const height = rows * scale;

  const encoder = GIFEncoder();

  for (const frame of frames) {
    const cells = buildFrameCells(frame, rows, cols);
    const pixels = new Uint8ClampedArray(width * height * 4);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        drawCell(pixels, width, c * scale, r * scale, scale, cells[r]![c]!);
      }
    }
    const palette = quantize(pixels, 64);
    const indexed = applyPalette(pixels, palette);
    encoder.writeFrame(indexed, width, height, { palette, delay: ms });
  }

  encoder.finish();
  return encoder.bytes();
}
