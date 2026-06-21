import { parse } from "./parse.js";
import { simulate } from "./simulate.js";
import { evaluate } from "./evaluate.js";
import type { Frame, RunResult } from "./types.js";

export function run(source: string): RunResult {
  const program = parse(source);
  const frames: Frame[] = [];
  for (const f of simulate(program)) frames.push(f);
  const finalGrid = frames[frames.length - 1]?.grid ?? [];
  const output = evaluate(finalGrid);
  return { program, frames, finalGrid, output };
}
