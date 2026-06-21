import { buildAst, type Expr, type Statement } from "./ast.js";
import { tokenize } from "./tokenize.js";
import type { EvalOutput, RuntimeError } from "./types.js";

type Value = number | string;

export function evaluate(grid: string[][]): EvalOutput {
  const stdout: string[] = [];
  const errors: RuntimeError[] = [];

  // The settled grid is the program: every non-empty row is one
  // statement. Because earlier source rows fall lower, reading the grid
  // bottom-up replays the program in source order, against one shared
  // environment, so a `let` low on the grid is visible to a `print`
  // above it. Walls and empty space tokenize to nothing and are skipped.
  const { tokensByRow, errors: lexErrors } = tokenize(grid);
  const { statements, errors: parseErrors } = buildAst(tokensByRow);

  // A settled row is a statement only if it begins with `let` or `print`.
  // Any other non-empty row is inert data the grid holds for `@[r,c]` to
  // read — so its parse "errors" are not errors. A row that *does* start
  // with a keyword but is malformed (e.g. a `print` whose operand drifted
  // away) is a real error.
  const isStatementRow = (r: number): boolean => {
    const first = (tokensByRow[r] ?? [])[0];
    return first?.kind === "ident" && (first.value === "let" || first.value === "print");
  };

  for (const e of lexErrors) if (isStatementRow(e.row)) errors.push({ message: e.message, row: e.row });
  for (const e of parseErrors) if (isStatementRow(e.row)) errors.push({ message: e.message, row: e.row });

  const env = new Map<string, Value>();
  for (let r = grid.length - 1; r >= 0; r--) {
    const stmt = statements[r];
    if (!stmt || stmt.kind === "empty") continue;
    try {
      runStmt(stmt, env, grid, stdout);
    } catch (e) {
      errors.push(e as RuntimeError);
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
    case "row": {
      const r = toNum(evalExpr(expr.rowExpr, env, grid, row), row);
      const line = grid[r];
      if (!line) return "";
      // Consistent with @[r,c]: walls are geometry, not content, so they
      // read as spaces. Trailing whitespace is trimmed.
      return line.join("").replace(/#/g, " ").replace(/\s+$/, "");
    }
    case "call": {
      const v = evalExpr(expr.arg, env, grid, row);
      if (expr.name === "num") {
        const n = Number(v);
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
