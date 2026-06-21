import { readFileSync, writeFileSync } from "node:fs";
import { resolve, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { run } from "./run.js";
import { parse } from "./parse.js";
import { simulate } from "./simulate.js";
import { renderGif } from "./render-gif.js";

const HELP = `liminal — a 2D programming language where source is a grid

usage:
  liminal run <file.lim>                       Run a program and print stdout.
  liminal render <file.lim> [options]          Render the simulation as an animated GIF.

render options:
  -o, --output <path>     Output path (default: <name>.gif next to source).
  --scale <n>             Pixel multiplier per cell (default: 10).
  --ms <n>                Frame duration in ms (default: 80).

  liminal --help                               Show this help.
  liminal --version                            Print version.
`;

function readVersion(): string {
  try {
    const pkgUrl = new URL("../package.json", import.meta.url);
    const pkg = JSON.parse(readFileSync(fileURLToPath(pkgUrl), "utf-8"));
    return pkg.version ?? "0.0.0";
  } catch {
    return "0.0.0";
  }
}

function fail(msg: string, code = 2): never {
  process.stderr.write(`liminal: ${msg}\n`);
  process.exit(code);
}

function readArg(args: string[], names: string[]): string | undefined {
  for (const name of names) {
    const i = args.indexOf(name);
    if (i >= 0 && i + 1 < args.length) return args[i + 1];
  }
  return undefined;
}

function readFlag(args: string[], names: string[]): boolean {
  return names.some((n) => args.includes(n));
}

function cmdRun(args: string[]) {
  const path = args.find((a) => !a.startsWith("-"));
  if (!path) fail("`run` needs a path. usage: liminal run <file.lim>");
  let src: string;
  try {
    src = readFileSync(resolve(process.cwd(), path!), "utf-8");
  } catch (e) {
    fail(`could not read ${path}: ${(e as Error).message}`, 1);
  }
  const result = run(src!);
  for (const line of result.output.stdout) process.stdout.write(line + "\n");
  if (result.output.errors.length > 0) {
    for (const err of result.output.errors) {
      const where = err.row != null ? `row ${err.row + 1}: ` : "";
      process.stderr.write(`${where}${err.message}\n`);
    }
    process.exit(1);
  }
}

function cmdRender(args: string[]) {
  const positional = args.filter((a) => !a.startsWith("-"));
  const path = positional[0];
  if (!path) fail("`render` needs a path. usage: liminal render <file.lim>");
  const outPath = readArg(args, ["-o", "--output"])
    ?? resolve(process.cwd(), basename(path!).replace(/\.lim$/, "") + ".gif");
  const scale = Number(readArg(args, ["--scale"]) ?? "10");
  const ms = Number(readArg(args, ["--ms"]) ?? "80");

  let src: string;
  try {
    src = readFileSync(resolve(process.cwd(), path!), "utf-8");
  } catch (e) {
    fail(`could not read ${path}: ${(e as Error).message}`, 1);
  }
  const program = parse(src!);
  const frames = [...simulate(program)];
  const bytes = renderGif(frames, { scale, msPerFrame: ms });
  writeFileSync(outPath, bytes);
  process.stderr.write(`liminal: wrote ${outPath} (${frames.length} frames, ${bytes.length} bytes)\n`);
}

function main() {
  const argv = process.argv.slice(2);
  if (argv.length === 0 || readFlag(argv, ["-h", "--help"])) {
    process.stdout.write(HELP);
    process.exit(0);
  }
  if (readFlag(argv, ["-v", "--version"])) {
    process.stdout.write(readVersion() + "\n");
    process.exit(0);
  }
  const sub = argv[0];
  const rest = argv.slice(1);
  if (sub === "run") return cmdRun(rest);
  if (sub === "render") return cmdRender(rest);
  fail(`unknown subcommand '${sub}'. try 'liminal --help'.`);
}

main();
