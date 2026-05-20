import { buildAst, type Expr, type Statement } from "./ast.js";
import { tokenize } from "./tokenize.js";
import type { EvalOutput, RuntimeError } from "./types.js";

type Value = number | string;

export function evaluate(grid: string[][]): EvalOutput {
  const stdout: string[] = [];
  const errors: RuntimeError[] = [];

  // Only the bottom row of the settled grid is the program.
  // Everything above is scaffolding the eye sees but the interpreter
  // doesn't. Tokenize and parse just that row.
  const lastRow = grid.length - 1;
  if (lastRow < 0) return { stdout, errors };

  const slice: string[][] = [];
  for (let i = 0; i <= lastRow; i++) slice.push([]);
  slice[lastRow] = grid[lastRow] ?? [];

  const { tokensByRow, errors: lexErrors } = tokenize(slice);
  const { statements, errors: parseErrors } = buildAst(tokensByRow);

  for (const e of lexErrors) errors.push({ message: e.message, row: e.row });
  for (const e of parseErrors) errors.push({ message: e.message, row: e.row });

  const env = new Map<string, Value>();
  const stmt = statements[lastRow];
  if (stmt && stmt.kind !== "empty") {
    try {
      runStmt(stmt, env, grid, stdout);
    } catch (e) {
      const err = e as RuntimeError;
      errors.push(err);
    }
  }

  return { stdout, errors };
}

function runStmt(
  stmt: Statement,
  env: Map<string, Value>,
  grid: string[][],
  stdout: string[],
): void {
  if (stmt.kind === "empty") return;
  if (stmt.kind === "let") {
    env.set(stmt.name, evalExpr(stmt.expr, env, grid, stmt.row));
    return;
  }
  if (stmt.kind === "print") {
    stdout.push(toStr(evalExpr(stmt.expr, env, grid, stmt.row)));
    return;
  }
}

function evalExpr(
  expr: Expr,
  env: Map<string, Value>,
  grid: string[][],
  row: number,
): Value {
  switch (expr.kind) {
    case "num":
      return expr.value;
    case "str":
      return expr.value;
    case "ident": {
      if (!env.has(expr.name)) {
        throw { message: `undefined variable '${expr.name}'`, row } satisfies RuntimeError;
      }
      return env.get(expr.name)!;
    }
    case "at": {
      const r = toNum(evalExpr(expr.rowExpr, env, grid, row), row);
      const c = toNum(evalExpr(expr.colExpr, env, grid, row), row);
      const line = grid[r];
      if (!line) return "";
      const ch = line[c];
      if (ch === undefined || ch === "#") return "";
      return ch;
    }
    case "call": {
      const v = evalExpr(expr.arg, env, grid, row);
      if (expr.name === "num") {
        const n = Number(typeof v === "number" ? v : v);
        if (Number.isNaN(n)) {
          throw { message: `num() got non-numeric value`, row } satisfies RuntimeError;
        }
        return n;
      }
      throw { message: `unknown function '${expr.name}'`, row } satisfies RuntimeError;
    }
    case "neg": {
      const v = evalExpr(expr.arg, env, grid, row);
      return -toNum(v, row);
    }
    case "binop": {
      const l = evalExpr(expr.lhs, env, grid, row);
      const r = evalExpr(expr.rhs, env, grid, row);
      if (expr.op === "+") {
        if (typeof l === "number" && typeof r === "number") return l + r;
        return toStr(l) + toStr(r);
      }
      if (expr.op === "-") return toNum(l, row) - toNum(r, row);
      if (expr.op === "*") return toNum(l, row) * toNum(r, row);
      if (expr.op === "/") {
        const rn = toNum(r, row);
        if (rn === 0) throw { message: "division by zero", row } satisfies RuntimeError;
        return toNum(l, row) / rn;
      }
      throw { message: `unknown operator`, row } satisfies RuntimeError;
    }
  }
}

function toStr(v: Value): string {
  return typeof v === "string" ? v : String(v);
}

function toNum(v: Value, row: number): number {
  if (typeof v === "number") return v;
  const n = Number(v);
  if (Number.isNaN(n)) {
    throw { message: `expected number, got '${v}'`, row } satisfies RuntimeError;
  }
  return n;
}
