import { describe, expect, it } from "vitest";
import { buildAst } from "../src/ast.js";
import { tokenize } from "../src/tokenize.js";

function ast(line: string) {
  const { tokensByRow } = tokenize([line.split("")]);
  return buildAst(tokensByRow);
}

describe("buildAst", () => {
  it("parses a let statement", () => {
    const { statements, errors } = ast("let x = 5");
    expect(errors).toEqual([]);
    expect(statements[0]).toMatchObject({
      kind: "let",
      name: "x",
      expr: { kind: "num", value: 5 },
    });
  });

  it("parses a print statement", () => {
    const { statements, errors } = ast('print "hi"');
    expect(errors).toEqual([]);
    expect(statements[0]).toMatchObject({
      kind: "print",
      expr: { kind: "str", value: "hi" },
    });
  });

  it("respects multiplication precedence over addition", () => {
    const { statements } = ast("print 1 + 2 * 3");
    const stmt = statements[0] as { expr: { kind: string; op: string; rhs: { op: string } } };
    expect(stmt.expr.kind).toBe("binop");
    expect(stmt.expr.op).toBe("+");
    expect(stmt.expr.rhs.op).toBe("*");
  });

  it("parens override precedence", () => {
    const { statements } = ast("print (1 + 2) * 3");
    const stmt = statements[0] as { expr: { kind: string; op: string; lhs: { op: string } } };
    expect(stmt.expr.kind).toBe("binop");
    expect(stmt.expr.op).toBe("*");
    expect(stmt.expr.lhs.op).toBe("+");
  });

  it("parses unary negation", () => {
    const { statements, errors } = ast("print -5");
    expect(errors).toEqual([]);
    const stmt = statements[0] as { expr: { kind: string; arg: { kind: string; value: number } } };
    expect(stmt.expr.kind).toBe("neg");
    expect(stmt.expr.arg).toEqual({ kind: "num", value: 5 });
  });

  it("parses double negation", () => {
    const { statements } = ast("print --5");
    const stmt = statements[0] as { expr: { kind: string; arg: { kind: string } } };
    expect(stmt.expr.kind).toBe("neg");
    expect(stmt.expr.arg.kind).toBe("neg");
  });

  it("parses @[r, c]", () => {
    const { statements, errors } = ast("print @[0, 2]");
    expect(errors).toEqual([]);
    const stmt = statements[0] as { expr: { kind: string; rowExpr: { value: number }; colExpr: { value: number } } };
    expect(stmt.expr.kind).toBe("at");
    expect(stmt.expr.rowExpr.value).toBe(0);
    expect(stmt.expr.colExpr.value).toBe(2);
  });

  it("parses @row(EXPR)", () => {
    const { statements, errors } = ast("print @row(2)");
    expect(errors).toEqual([]);
    const stmt = statements[0] as { expr: { kind: string; rowExpr: { kind: string; value: number } } };
    expect(stmt.expr.kind).toBe("row");
    expect(stmt.expr.rowExpr).toEqual({ kind: "num", value: 2 });
  });

  it("parses function call", () => {
    const { statements, errors } = ast('print num("42")');
    expect(errors).toEqual([]);
    const stmt = statements[0] as { expr: { kind: string; name: string; arg: { value: string } } };
    expect(stmt.expr.kind).toBe("call");
    expect(stmt.expr.name).toBe("num");
    expect(stmt.expr.arg.value).toBe("42");
  });

  it("errors when let is missing =", () => {
    const { errors } = ast("let x 5");
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0]!.message).toMatch(/=/);
  });

  it("errors on trailing token after expression", () => {
    const { errors } = ast("print 1 2");
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0]!.message).toMatch(/unexpected/);
  });

  it("errors when row begins with something other than let or print", () => {
    const { errors } = ast("foo = 5");
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0]!.message).toMatch(/let.*print/);
  });

  it("produces an empty statement for an empty row", () => {
    const { statements, errors } = buildAst([[]]);
    expect(errors).toEqual([]);
    expect(statements[0]).toEqual({ kind: "empty", row: 0 });
  });
});
