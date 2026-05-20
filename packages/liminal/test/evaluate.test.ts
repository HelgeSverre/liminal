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

  it("gravity: only the last statement to overwrite the floor runs", () => {
    const result = run(ex("gravity.lim"));
    expect(result.output.errors).toEqual([]);
    expect(result.output.stdout).toEqual(["three"]);
  });

  it("assemble: multi-source pieces assemble into one statement at the floor", () => {
    const result = run(ex("assemble.lim"));
    expect(result.output.errors).toEqual([]);
    expect(result.output.stdout).toEqual(["hello"]);
  });

  it("scaffold: walls hold decorative text above the floor; only the floor runs", () => {
    const result = run(ex("scaffold.lim"));
    expect(result.output.errors).toEqual([]);
    expect(result.output.stdout).toEqual(["below"]);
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

  it("email example: floor row is walls only (visual demo)", () => {
    // email.lim still has the wall row at the bottom, so under the
    // new floor-eval model it produces no output; the multi-piece
    // assembly is visible above but the floor row is just `#####`.
    const result = run(ex("email.lim"));
    expect(result.output.stdout).toEqual([]);
  });
});
