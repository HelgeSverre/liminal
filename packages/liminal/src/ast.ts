import type { Token } from "./tokenize.js";

export type Expr =
  | { kind: "num"; value: number }
  | { kind: "str"; value: string }
  | { kind: "ident"; name: string }
  | { kind: "at"; rowExpr: Expr; colExpr: Expr }
  | { kind: "row"; rowExpr: Expr }
  | { kind: "call"; name: string; arg: Expr }
  | { kind: "binop"; op: "+" | "-" | "*" | "/"; lhs: Expr; rhs: Expr }
  | { kind: "neg"; arg: Expr };

export type Statement =
  | { kind: "let"; row: number; name: string; expr: Expr }
  | { kind: "print"; row: number; expr: Expr }
  | { kind: "empty"; row: number };

export type ParseStmtError = { message: string; row: number; col?: number };

export type AstResult = {
  statements: Statement[];
  errors: ParseStmtError[];
};

export function buildAst(tokensByRow: Token[][]): AstResult {
  const statements: Statement[] = [];
  const errors: ParseStmtError[] = [];
  for (let r = 0; r < tokensByRow.length; r++) {
    const tokens = tokensByRow[r] ?? [];
    if (tokens.length === 0) {
      statements.push({ kind: "empty", row: r });
      continue;
    }
    try {
      const stmt = parseStatement(tokens, r);
      statements.push(stmt);
    } catch (e) {
      const err = e as ParseStmtError;
      errors.push(err);
      statements.push({ kind: "empty", row: r });
    }
  }
  return { statements, errors };
}

class Cursor {
  i = 0;
  constructor(public tokens: Token[], public row: number) {}
  peek(): Token | undefined {
    return this.tokens[this.i];
  }
  next(): Token | undefined {
    return this.tokens[this.i++];
  }
  expect(kind: Token["kind"], value?: string): Token {
    const t = this.next();
    if (!t || t.kind !== kind || (value !== undefined && (t as { value: unknown }).value !== value)) {
      throw {
        message: `expected ${value ?? kind}`,
        row: this.row,
        col: t?.col,
      } satisfies ParseStmtError;
    }
    return t;
  }
  done(): boolean {
    return this.i >= this.tokens.length;
  }
}

function parseStatement(tokens: Token[], row: number): Statement {
  const c = new Cursor(tokens, row);
  const first = c.peek();
  if (first?.kind === "ident" && first.value === "let") {
    c.next();
    const nameTok = c.expect("ident");
    c.expect("op", "=");
    const expr = parseExpr(c);
    requireEnd(c);
    return { kind: "let", row, name: nameTok.value as string, expr };
  }
  if (first?.kind === "ident" && first.value === "print") {
    c.next();
    const expr = parseExpr(c);
    requireEnd(c);
    return { kind: "print", row, expr };
  }
  throw {
    message: `expected 'let' or 'print', got '${tokenLabel(first)}'`,
    row,
    col: first?.col,
  } satisfies ParseStmtError;
}

function requireEnd(c: Cursor): void {
  if (!c.done()) {
    const t = c.peek();
    throw {
      message: `unexpected token '${tokenLabel(t)}'`,
      row: c.row,
      col: t?.col,
    } satisfies ParseStmtError;
  }
}

function parseExpr(c: Cursor): Expr {
  let lhs = parseTerm(c);
  while (true) {
    const t = c.peek();
    if (t?.kind === "op" && (t.value === "+" || t.value === "-")) {
      c.next();
      const rhs = parseTerm(c);
      lhs = { kind: "binop", op: t.value, lhs, rhs };
    } else break;
  }
  return lhs;
}

function parseTerm(c: Cursor): Expr {
  let lhs = parseFactor(c);
  while (true) {
    const t = c.peek();
    if (t?.kind === "op" && (t.value === "*" || t.value === "/")) {
      c.next();
      const rhs = parseFactor(c);
      lhs = { kind: "binop", op: t.value, lhs, rhs };
    } else break;
  }
  return lhs;
}

function parseFactor(c: Cursor): Expr {
  const t = c.peek();
  if (t?.kind === "op" && t.value === "-") {
    c.next();
    return { kind: "neg", arg: parseFactor(c) };
  }
  return parseAtom(c);
}

function parseAtom(c: Cursor): Expr {
  const t = c.next();
  if (!t) {
    throw {
      message: "expected expression",
      row: c.row,
      col: undefined,
    } satisfies ParseStmtError;
  }
  if (t.kind === "num") return { kind: "num", value: t.value };
  if (t.kind === "str") return { kind: "str", value: t.value };
  if (t.kind === "punct" && t.value === "(") {
    const inner = parseExpr(c);
    c.expect("punct", ")");
    return inner;
  }
  if (t.kind === "punct" && t.value === "@") {
    const next = c.peek();
    if (next?.kind === "ident" && next.value === "row") {
      c.next();
      c.expect("punct", "(");
      const rowExpr = parseExpr(c);
      c.expect("punct", ")");
      return { kind: "row", rowExpr };
    }
    c.expect("punct", "[");
    const rowExpr = parseExpr(c);
    c.expect("punct", ",");
    const colExpr = parseExpr(c);
    c.expect("punct", "]");
    return { kind: "at", rowExpr, colExpr };
  }
  if (t.kind === "ident") {
    const next = c.peek();
    if (next?.kind === "punct" && next.value === "(") {
      c.next();
      const arg = parseExpr(c);
      c.expect("punct", ")");
      return { kind: "call", name: t.value, arg };
    }
    return { kind: "ident", name: t.value };
  }
  throw {
    message: `unexpected token '${tokenLabel(t)}'`,
    row: c.row,
    col: t.col,
  } satisfies ParseStmtError;
}

function tokenLabel(t: Token | undefined): string {
  if (!t) return "end-of-line";
  if (t.kind === "num") return String(t.value);
  if (t.kind === "str") return `"${t.value}"`;
  return String(t.value);
}
