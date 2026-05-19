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

  it("piece stacks on top of an earlier-phase piece", () => {
    const p = parse("aaa\nbbb\n###");
    const g = settle(p);
    expect(gridToLines(g)).toEqual(["bbb", "aaa", "###"]);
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
});
