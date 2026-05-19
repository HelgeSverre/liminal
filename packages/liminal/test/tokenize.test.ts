import { describe, expect, it } from "vitest";
import { tokenize } from "../src/tokenize.js";

function gridOf(line: string): string[][] {
  return [line.split("")];
}

describe("tokenize", () => {
  it("tokenizes a bare identifier", () => {
    const { tokensByRow, errors } = tokenize(gridOf("foo"));
    expect(errors).toEqual([]);
    expect(tokensByRow[0]).toEqual([{ kind: "ident", value: "foo", col: 0 }]);
  });

  it("tokenizes an integer", () => {
    const { tokensByRow } = tokenize(gridOf("42"));
    expect(tokensByRow[0]).toEqual([{ kind: "num", value: 42, col: 0 }]);
  });

  it("tokenizes a decimal number", () => {
    const { tokensByRow } = tokenize(gridOf("3.14"));
    expect(tokensByRow[0]).toEqual([{ kind: "num", value: 3.14, col: 0 }]);
  });

  it("tokenizes a string containing spaces", () => {
    const { tokensByRow, errors } = tokenize(gridOf('"hi there"'));
    expect(errors).toEqual([]);
    expect(tokensByRow[0]).toEqual([{ kind: "str", value: "hi there", col: 0 }]);
  });

  it("tokenizes all operators", () => {
    const { tokensByRow } = tokenize(gridOf("+ - * / ="));
    expect(tokensByRow[0]!.map((t) => t.value)).toEqual(["+", "-", "*", "/", "="]);
    expect(tokensByRow[0]!.every((t) => t.kind === "op")).toBe(true);
  });

  it("tokenizes punctuation including @", () => {
    const { tokensByRow } = tokenize(gridOf("@[1, 2]"));
    expect(tokensByRow[0]!.map((t) => t.kind)).toEqual([
      "punct",
      "punct",
      "num",
      "punct",
      "num",
      "punct",
    ]);
  });

  it("tokenizes parens", () => {
    const { tokensByRow } = tokenize(gridOf("(a)"));
    expect(tokensByRow[0]!.map((t) => t.value)).toEqual(["(", "a", ")"]);
  });

  it("emits unterminated string error and stops the row", () => {
    const { tokensByRow, errors } = tokenize(gridOf('"oops'));
    expect(errors.length).toBe(1);
    expect(errors[0]!.message).toMatch(/unterminated/);
    expect(tokensByRow[0]).toEqual([]);
  });

  it("emits unexpected character error and keeps going", () => {
    const { tokensByRow, errors } = tokenize(gridOf("a ? b"));
    expect(errors.length).toBe(1);
    expect(errors[0]!.message).toMatch(/unexpected/);
    expect(tokensByRow[0]!.map((t) => t.value)).toEqual(["a", "b"]);
  });

  it("strips walls and wind chars before tokenizing", () => {
    const { tokensByRow, errors } = tokenize(gridOf("a#+#>b"));
    expect(errors).toEqual([]);
    expect(tokensByRow[0]!.map((t) => t.value)).toEqual(["a", "+", "b"]);
  });

  it("tokenizes a full let statement", () => {
    const { tokensByRow, errors } = tokenize(gridOf("let x = 5"));
    expect(errors).toEqual([]);
    expect(tokensByRow[0]!.map((t) => t.kind)).toEqual([
      "ident",
      "ident",
      "op",
      "num",
    ]);
  });

  it("treats empty rows as empty token lists", () => {
    const { tokensByRow } = tokenize([[], []]);
    expect(tokensByRow).toEqual([[], []]);
  });
});
