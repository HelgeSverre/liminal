import { simulate } from "./simulate.js";
import type { Program } from "./types.js";

export function settle(program: Program): string[][] {
  let last: string[][] = [];
  for (const frame of simulate(program)) {
    last = frame.grid;
  }
  return last;
}
