export type Token =
  | { kind: "num"; value: number; col: number }
  | { kind: "str"; value: string; col: number }
  | { kind: "ident"; value: string; col: number }
  | { kind: "op"; value: "+" | "-" | "*" | "/" | "="; col: number }
  | { kind: "punct"; value: "(" | ")" | "[" | "]" | "," | "@"; col: number };

export type TokenizeError = { message: string; row: number; col: number };

export type TokenizeResult = {
  tokensByRow: Token[][];
  errors: TokenizeError[];
};

export function tokenize(grid: string[][]): TokenizeResult {
  const tokensByRow: Token[][] = [];
  const errors: TokenizeError[] = [];
  for (let r = 0; r < grid.length; r++) {
    const line = (grid[r] ?? []).join("").replace(/[#<>]/g, " ");
    const { tokens, lineErrors } = tokenizeLine(line, r);
    tokensByRow.push(tokens);
    errors.push(...lineErrors);
  }
  return { tokensByRow, errors };
}

function tokenizeLine(
  line: string,
  row: number,
): { tokens: Token[]; lineErrors: TokenizeError[] } {
  const tokens: Token[] = [];
  const lineErrors: TokenizeError[] = [];
  let i = 0;
  while (i < line.length) {
    const c = line[i]!;

    if (c === " " || c === "\t") {
      i++;
      continue;
    }

    if (c === '"') {
      const start = i;
      i++;
      let value = "";
      while (i < line.length && line[i] !== '"') {
        value += line[i];
        i++;
      }
      if (line[i] !== '"') {
        lineErrors.push({ message: "unterminated string", row, col: start });
        break;
      }
      i++;
      tokens.push({ kind: "str", value, col: start });
      continue;
    }

    if (c >= "0" && c <= "9") {
      const start = i;
      while (i < line.length && line[i]! >= "0" && line[i]! <= "9") i++;
      if (line[i] === ".") {
        i++;
        while (i < line.length && line[i]! >= "0" && line[i]! <= "9") i++;
      }
      tokens.push({
        kind: "num",
        value: Number(line.slice(start, i)),
        col: start,
      });
      continue;
    }

    if (isIdentStart(c)) {
      const start = i;
      while (i < line.length && isIdentPart(line[i]!)) i++;
      tokens.push({ kind: "ident", value: line.slice(start, i), col: start });
      continue;
    }

    if (c === "+" || c === "-" || c === "*" || c === "/" || c === "=") {
      tokens.push({ kind: "op", value: c, col: i });
      i++;
      continue;
    }

    if (c === "(" || c === ")" || c === "[" || c === "]" || c === "," || c === "@") {
      tokens.push({ kind: "punct", value: c, col: i });
      i++;
      continue;
    }

    lineErrors.push({ message: `unexpected character '${c}'`, row, col: i });
    i++;
  }
  return { tokens, lineErrors };
}

function isIdentStart(c: string): boolean {
  return (c >= "a" && c <= "z") || (c >= "A" && c <= "Z") || c === "_";
}

function isIdentPart(c: string): boolean {
  return isIdentStart(c) || (c >= "0" && c <= "9");
}
