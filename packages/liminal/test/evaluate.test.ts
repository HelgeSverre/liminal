import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { run } from "../src/run.js";

const ROOT = resolve(__dirname, "../../..");
const ex = (name: string) => readFileSync(resolve(ROOT, "examples", name), "utf-8");

describe("evaluate", () => {
  it("hello prints a string", () => {
    const result = run(ex("hello.lim"));
    expect(result.output.errors).toEqual([]);
    expect(result.output.stdout).toEqual(["hello, liminal"]);
  });

  it("runs every settled row bottom-up, sharing one environment", () => {
    const result = run("let x = 6\nlet y = 7\nprint x*y");
    expect(result.output.errors).toEqual([]);
    expect(result.output.stdout).toEqual(["42"]);
  });

  it("preserves source order in output (what you wrote first runs first)", () => {
    const result = run('print "one"\nprint "two"\nprint "three"');
    expect(result.output.errors).toEqual([]);
    expect(result.output.stdout).toEqual(["one", "two", "three"]);
  });

  it("a let binding is readable by a later print", () => {
    const result = run('let greeting = "hello"\nprint greeting + ", world"');
    expect(result.output.errors).toEqual([]);
    expect(result.output.stdout).toEqual(["hello, world"]);
  });

  it("assemble: scattered multi-source pieces assemble into one statement at the floor", () => {
    const result = run(ex("assemble.lim"));
    expect(result.output.errors).toEqual([]);
    expect(result.output.stdout).toEqual(["assembled from chaos"]);
  });

  it("pythagoras chains arithmetic across statements", () => {
    const result = run(ex("pythagoras.lim"));
    expect(result.output.errors).toEqual([]);
    expect(result.output.stdout).toEqual(["25"]);
  });

  it("concat builds a string from bound variables", () => {
    const result = run(ex("concat.lim"));
    expect(result.output.errors).toEqual([]);
    expect(result.output.stdout).toEqual(["hello, world"]);
  });

  it("grid-letter assembles a word from @[r,c] lookups", () => {
    const result = run(ex("grid-letter.lim"));
    expect(result.output.errors).toEqual([]);
    expect(result.output.stdout).toEqual(["hi"]);
  });

  it("drift is a visual mechanic; not every drift program parses as one statement", () => {
    // drift.lim drifts pieces apart and the floor row no longer reads
    // as a valid statement. The mechanic IS the demo.
    const result = run(ex("drift.lim"));
    expect(result.output.errors.length).toBeGreaterThan(0);
  });

  it("wind blows a piece sideways before it lands", () => {
    const result = run(ex("wind.lim"));
    expect(result.output.errors).toEqual([]);
    expect(result.output.stdout).toEqual(["blown"]);
  });

  it("undefined variable errors", () => {
    const result = run("print missing");
    expect(result.output.errors.length).toBeGreaterThan(0);
  });

  it("num() coerces a string to a number", () => {
    const result = run('print num("42") + 1');
    expect(result.output.stdout).toEqual(["43"]);
  });

  it("strings concatenate with +", () => {
    const result = run('print "a" + "b"');
    expect(result.output.stdout).toEqual(["ab"]);
  });

  it("subtracts", () => {
    const result = run("print 10 - 3");
    expect(result.output.stdout).toEqual(["7"]);
  });

  it("multiplies", () => {
    const result = run("print 4 * 6");
    expect(result.output.stdout).toEqual(["24"]);
  });

  it("divides", () => {
    const result = run("print 12 / 4");
    expect(result.output.stdout).toEqual(["3"]);
  });

  it("respects precedence: + binds looser than *", () => {
    const result = run("print 1 + 2 * 3");
    expect(result.output.stdout).toEqual(["7"]);
  });

  it("parens override precedence", () => {
    const result = run("print (1 + 2) * 3");
    expect(result.output.stdout).toEqual(["9"]);
  });

  it("unary negation evaluates", () => {
    const result = run("print -5 + 8");
    expect(result.output.stdout).toEqual(["3"]);
  });

  it("division by zero is a runtime error", () => {
    const result = run("print 1 / 0");
    expect(result.output.errors.length).toBeGreaterThan(0);
    expect(result.output.errors[0]!.message).toMatch(/division by zero/);
  });

  it("@[r,c] out of bounds returns empty string", () => {
    const result = run('print "x" + @[99, 99]');
    expect(result.output.errors).toEqual([]);
    expect(result.output.stdout).toEqual(["x"]);
  });

  it("@[r,c] on a wall cell returns empty string", () => {
    const result = run('##############################\nprint "(" + @[0, 0] + ")"');
    expect(result.output.errors).toEqual([]);
    expect(result.output.stdout).toEqual(["()"]);
  });

  it("num() on non-numeric throws", () => {
    const result = run('print num("nope")');
    expect(result.output.errors.length).toBeGreaterThan(0);
    expect(result.output.errors[0]!.message).toMatch(/non-numeric/);
  });

  it("number + string concatenates by coercion", () => {
    const result = run('print 1 + "a"');
    expect(result.output.stdout).toEqual(["1a"]);
  });

  // @row reads a whole settled row. The data lives on row 0, a wall floor
  // on row 1 holds it there, and the `print` statement falls past the
  // blank rows to settle on the bottom row (the grid-letter pattern).
  it("@row(n) reads a whole settled row as a string", () => {
    const result = run("hi\n####\nprint @row(0)\n\n\n\n\n");
    expect(result.output.errors).toEqual([]);
    expect(result.output.stdout).toEqual(["hi"]);
  });

  it("@row(n) out of bounds returns an empty string", () => {
    const result = run('print "[" + @row(99) + "]"');
    expect(result.output.errors).toEqual([]);
    expect(result.output.stdout).toEqual(["[]"]);
  });

  it("@row(n) maps walls to spaces and right-trims", () => {
    // The data row '#a#b#' becomes ' a b ' (walls -> space), then the
    // trailing wall is trimmed: ' a b'. A wall floor holds it on row 0.
    const result = run('#a#b#\n#####\nprint "[" + @row(0) + "]"\n\n\n\n\n');
    expect(result.output.errors).toEqual([]);
    expect(result.output.stdout).toEqual(["[ a b]"]);
  });

  it("@row(n) accepts a computed (non-literal) row index", () => {
    const result = run("xy\n####\nprint @row(2 - 2)\n\n\n\n\n");
    expect(result.output.errors).toEqual([]);
    expect(result.output.stdout).toEqual(["xy"]);
  });

});
