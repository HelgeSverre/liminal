import { it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { run } from "../src/run.js";

const ROOT = resolve(__dirname, "../../..");
const NAME = process.env.LIM_INSPECT;

if (NAME) {
  it(`inspects ${NAME}`, () => {
    const src = readFileSync(resolve(ROOT, "examples", NAME), "utf-8");
    const result = run(src);
    let out = "\n=== FINAL GRID ===\n";
    for (let r = 0; r < result.finalGrid.length; r++) {
      const line = result.finalGrid[r].join("");
      out += String(r).padStart(2, " ") + "|" + line + "|\n";
    }
    out += "=== STDOUT ===\n" + JSON.stringify(result.output.stdout) + "\n";
    out += "=== ERRORS ===\n" + JSON.stringify(result.output.errors) + "\n";
    console.log(out);
  });
} else {
  it("noop", () => {});
}
