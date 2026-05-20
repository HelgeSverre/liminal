import { describe, expect, it } from "vitest";
import { parse } from "../src/parse.js";
import { settle } from "../src/settle.js";
import { simulate } from "../src/simulate.js";

function gridToLines(grid: string[][]): string[] {
  return grid.map((r) => r.join("").replace(/\s+$/, ""));
}

describe("simulate", () => {
  it("pieces fall to the floor in an empty grid", () => {
    const p = parse("abc\n   \n   ");
    const g = settle(p);
    expect(gridToLines(g)).toEqual(["", "", "abc"]);
  });

  it("walls block falling pieces", () => {
    const p = parse("abc\n###");
    const g = settle(p);
    expect(gridToLines(g)).toEqual(["abc", "###"]);
  });

  it("later piece overwrites an earlier one at the floor", () => {
    // Falling-sand: pieces don't block each other; both fall to the
    // last row above the walls, and the later phase overwrites.
    const p = parse("aaa\nbbb\n###");
    const g = settle(p);
    expect(gridToLines(g)).toEqual(["", "bbb", "###"]);
  });

  it("settled piece does not block another piece passing through", () => {
    // A piece from phase 0 settles above the wall. A piece from phase 1
    // in the same columns falls straight through it and overwrites at
    // the same row.
    const p = parse("aaa\nbbb\n###");
    const g = settle(p);
    // bbb overwrote aaa at row 1; aaa is gone
    expect(g[1]!.slice(0, 3).join("")).toBe("bbb");
  });

  it("drift moves a piece horizontally as it falls", () => {
    const p = parse("<§drift=+1 §>x\n\n###############");
    const g = settle(p);
    expect(g[1]![14]).toBe("x");
  });

  it("lateral collision stops drift but allows continued fall", () => {
    const p = parse("<§drift=+3 §>x\n                #\n#################");
    const g = settle(p);
    expect(g[1]![13]).toBe("x");
  });

  it("wind impulse pushes a piece sideways", () => {
    const p = parse("x    \n>   >\n     \n#####");
    const g = settle(p);
    expect(g[2]![1]).toBe("x");
  });

  it("simulate yields at least one frame", () => {
    const p = parse("hi");
    const frames = [...simulate(p)];
    expect(frames.length).toBeGreaterThan(0);
  });

  it("piece without floor settles at its source row", () => {
    const p = parse("hi");
    const g = settle(p);
    expect(g[0]!.slice(0, 2).join("")).toBe("hi");
  });

  it("drifting piece passes through a settled piece (falling sand)", () => {
    // 'a' falls to (2, 5). 'x' source at (1, 13) with drift -8 lands
    // at (2, 5) too — and overwrites 'a' (last writer wins).
    const p = parse("     a\n<§drift=-8 §>x\n\n###############");
    const g = settle(p);
    expect(g[2]![5]).toBe("x");
  });

  it("two pieces in the same source row land beside each other", () => {
    const p = parse("ab   cd\n#######");
    const g = settle(p);
    expect(g[0]!.slice(0, 7).join("")).toBe("ab   cd");
  });

  it("piece settles flush against the right edge", () => {
    const p = parse("abc\n###");
    const g = settle(p);
    expect(g[0]!.slice(0, 3).join("")).toBe("abc");
    expect(g[1]!.slice(0, 3).join("")).toBe("###");
  });

  it("email example settles into a single readable row", () => {
    const src = [
      "print",
      '        "helge"',
      "                +",
      '                  "@"',
      "                       +",
      '                          "example.com"',
      "#############################################",
    ].join("\n");
    const p = parse(src);
    const g = settle(p);
    const row5 = (g[5] ?? []).join("");
    expect(row5).toMatch(/print\s+"helge"\s+\+\s+"@"\s+\+\s+"example\.com"/);
  });

  it("scattered pieces on different rows all land on the row above the floor", () => {
    const p = parse("a\n  b\n    c\n######");
    const g = settle(p);
    expect(g[2]!.slice(0, 5).join("")).toBe("a b c");
  });
});
