import { describe, expect, it } from "vitest";
import { parse } from "../src/parse.js";

describe("parse", () => {
  it("extracts pieces from a simple line", () => {
    const p = parse("hello world");
    expect(p.pieces.map((x) => x.content)).toEqual(["hello", "world"]);
    expect(p.pieces[0]!.drift).toBe(0);
  });

  it("identifies walls", () => {
    const p = parse("####");
    expect(p.walls).toHaveLength(4);
    expect(p.pieces).toHaveLength(0);
  });

  it("walls split pieces on the same row", () => {
    const p = parse("ab#cd");
    expect(p.pieces.map((x) => x.content)).toEqual(["ab", "cd"]);
    expect(p.walls).toHaveLength(1);
  });

  it("applies unbraced drift to rest of line", () => {
    const p = parse("ab <§drift=+2 §>cd ef");
    expect(p.pieces.find((x) => x.content === "ab")?.drift).toBe(0);
    expect(p.pieces.find((x) => x.content === "cd")?.drift).toBe(2);
    expect(p.pieces.find((x) => x.content === "ef")?.drift).toBe(2);
  });

  it("braced drift reverts to previous after closing brace", () => {
    const p = parse("a <§drift=+2 §>{b c} d");
    expect(p.pieces.find((x) => x.content === "a")?.drift).toBe(0);
    expect(p.pieces.find((x) => x.content === "b")?.drift).toBe(2);
    expect(p.pieces.find((x) => x.content === "c")?.drift).toBe(2);
    expect(p.pieces.find((x) => x.content === "d")?.drift).toBe(0);
  });

  it("supports negative drift", () => {
    const p = parse("<§drift=-3 §>hi");
    expect(p.pieces[0]!.drift).toBe(-3);
  });

  it("matches wind runs by length and produces fields", () => {
    const p = parse("  >>  abc  >>  ");
    expect(p.errors).toEqual([]);
    expect(p.winds).toHaveLength(1);
    const w = p.winds[0]!;
    expect(w.strength).toBe(2);
    expect(w.direction).toBe(1);
    expect(w.colStart).toBe(2);
    expect(w.colEnd).toBe(12);
  });

  it("emits compile error for unmatched wind run", () => {
    const p = parse(">> abc >>>");
    expect(p.errors.length).toBeGreaterThan(0);
    expect(p.errors[0]!.message).toMatch(/unmatched/);
  });

  it("matches nested wind runs", () => {
    const p = parse(">> > foo > >>");
    expect(p.errors).toEqual([]);
    expect(p.winds).toHaveLength(2);
    expect(p.winds.map((w) => w.strength).sort()).toEqual([1, 2]);
  });

  it("ignores wind chars inside directives", () => {
    const p = parse("<§drift=-2 §>hi");
    expect(p.winds).toEqual([]);
    expect(p.errors).toEqual([]);
  });

  it("nested braces revert drift correctly", () => {
    const p = parse("a <§drift=+2 §>{b <§drift=+3 §>{c} d} e");
    expect(p.pieces.find((x) => x.content === "a")?.drift).toBe(0);
    expect(p.pieces.find((x) => x.content === "b")?.drift).toBe(2);
    expect(p.pieces.find((x) => x.content === "c")?.drift).toBe(3);
    expect(p.pieces.find((x) => x.content === "d")?.drift).toBe(2);
    expect(p.pieces.find((x) => x.content === "e")?.drift).toBe(0);
  });

  it("multiple unbraced directives override sequentially", () => {
    const p = parse("a <§drift=+1 §>b <§drift=+5 §>c");
    expect(p.pieces.find((x) => x.content === "a")?.drift).toBe(0);
    expect(p.pieces.find((x) => x.content === "b")?.drift).toBe(1);
    expect(p.pieces.find((x) => x.content === "c")?.drift).toBe(5);
  });

  it("emits unterminated-string error and still produces partial piece", () => {
    const p = parse('print "oops');
    expect(p.errors.length).toBeGreaterThan(0);
    expect(p.errors[0]!.message).toMatch(/unterminated string/);
  });

  it("string with spaces is one contiguous piece", () => {
    const p = parse('"hi there"');
    expect(p.pieces.length).toBe(1);
    expect(p.pieces[0]!.content).toBe('"hi there"');
  });

  it("string treats # and > as plain string content (no walls/winds inside)", () => {
    const p = parse('"a#b>c"');
    expect(p.walls).toHaveLength(0);
    expect(p.windCells).toHaveLength(0);
    expect(p.pieces[0]!.content).toBe('"a#b>c"');
  });

  it("preserves an empty row in the grid height", () => {
    const p = parse("a\n\nb");
    expect(p.rows).toBe(3);
    expect(p.pieces.map((x) => x.sourceRow).sort()).toEqual([0, 2]);
  });

  it("strips a single trailing newline but keeps interior blank rows", () => {
    const p = parse("a\n\n");
    expect(p.rows).toBe(2);
  });
});
