import { describe, expect, it } from "vitest";
import { renderGif } from "../src/render-gif.js";
import type { Frame } from "../src/types.js";

// The Logical Screen Descriptor stores canvas width as a little-endian
// 16-bit int at bytes 6-7 (and height at 8-9).
function gifWidth(bytes: Uint8Array): number {
  return bytes[6]! | (bytes[7]! << 8);
}
function gifHeight(bytes: Uint8Array): number {
  return bytes[8]! | (bytes[9]! << 8);
}

function frame(grid: string[][]): Frame {
  return { tick: 0, phase: -1, grid, active: [], winds: [], windCells: [] };
}

describe("renderGif", () => {
  it("sizes the canvas to the WIDEST row, not just grid[0]", () => {
    const scale = 8;
    // Ragged grid: row 0 is 2 wide, row 1 is 5 wide. The canvas must be
    // wide enough for row 1, otherwise its rightmost cells get clipped.
    const grid = [
      ["a", "b"],
      ["c", "d", "e", "f", "g"],
    ];
    const bytes = renderGif([frame(grid)], { scale });
    expect(gifWidth(bytes)).toBe(5 * scale);
    expect(gifHeight(bytes)).toBe(2 * scale);
  });
});
