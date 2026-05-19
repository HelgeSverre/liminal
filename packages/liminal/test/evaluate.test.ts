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

  it("arithmetic runs bottom-up after falling", () => {
    const result = run(ex("arithmetic.lim"));
    expect(result.output.errors).toEqual([]);
    expect(result.output.stdout).toEqual(["42"]);
  });

  it("gravity preserves source order via bottom-up execution", () => {
    const result = run(ex("gravity.lim"));
    expect(result.output.errors).toEqual([]);
    expect(result.output.stdout).toEqual(["one", "two", "three"]);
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

  it("@[r,c] reads a settled grid char", () => {
    const result = run(ex("at-ref.lim"));
    expect(result.output.errors).toEqual([]);
    expect(result.output.stdout).toEqual(["r"]);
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
