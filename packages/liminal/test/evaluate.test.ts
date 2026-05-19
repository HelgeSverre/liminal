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

  it("gravity preserves source order via bottom-up execution", () => {
    const result = run(ex("gravity.lim"));
    expect(result.output.errors).toEqual([]);
    expect(result.output.stdout).toEqual(["one", "two", "three"]);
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

  it("drift carries a piece into a valid landing position", () => {
    const result = run(ex("drift.lim"));
    expect(result.output.errors).toEqual([]);
    expect(result.output.stdout).toEqual(["drift"]);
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
});
