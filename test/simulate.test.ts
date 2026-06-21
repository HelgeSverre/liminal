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

  it("a later piece stacks on top of an earlier one in the same column", () => {
    // Stacking: aaa settles just above the wall; bbb cannot pass through
    // it, so it comes to rest one row higher. Source order ends up
    // reversed top-to-bottom (earliest fell lowest).
    const p = parse("aaa\nbbb\n###");
    const g = settle(p);
    expect(gridToLines(g)).toEqual(["bbb", "aaa", "###"]);
  });

  it("a settled piece blocks another piece, which rests on top of it", () => {
    const p = parse("aaa\nbbb\n###");
    const g = settle(p);
    // aaa stays where it landed; bbb is on top, not overwriting it.
    expect(g[1]!.slice(0, 3).join("")).toBe("aaa");
    expect(g[0]!.slice(0, 3).join("")).toBe("bbb");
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

  it("a drifting piece blocked by a settled piece drops straight instead of overwriting", () => {
    // 'a' falls to (2, 5). 'x' source at (1, 13) drift -8 would land its
    // diagonal step on (2, 5) — but 'a' is there, so x drops straight to
    // (2, 13). Stacking: settled pieces are obstacles, not ghosts.
    const p = parse("     a\n<§drift=-8 §>x\n\n###############");
    const g = settle(p);
    expect(g[2]![5]).toBe("a");
    expect(g[2]![13]).toBe("x");
  });

  it("a vertical column of letters stacks instead of collapsing", () => {
    // The tower case: seven pieces in one column pile up rather than
    // smearing into a single cell.
    const p = parse("L\ni\nm\ni\nn\na\nl\n#");
    const g = settle(p);
    expect([g[6]![0], g[5]![0], g[4]![0], g[3]![0], g[2]![0], g[1]![0], g[0]![0]].join("")).toBe(
      "Liminal",
    );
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

  it("a lateral block permanently cancels drift; the piece never resumes drifting", () => {
    // 'x' sources at col 13 with drift +1. A wall sits at its first
    // diagonal target (row 1, col 14), so the diagonal is blocked and the
    // piece drops straight — which cancels its drift. Below the wall both
    // the column and the rightward diagonal are wide open, so if drift
    // *resumed* the piece would keep stepping right and land near col 16.
    // It must instead fall straight and settle directly above the floor,
    // still at col 13.
    const src =
      "<§drift=+1 §>x      \n" +
      "              #     \n" +
      "                    \n" +
      "                    \n" +
      "####################";
    const g = settle(parse(src));
    // Lands directly above the floor (row 3), still in its original column.
    expect(g[3]![13]).toBe("x");
    // And nowhere to the right — drift did not resume.
    expect(g[3]!.slice(14).join("").trim()).toBe("");
  });
});
