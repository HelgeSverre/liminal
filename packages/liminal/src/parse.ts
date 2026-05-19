import type { Piece, Wall, WindField, WindCell, ParseError, Program } from "./types.js";

const DIRECTIVE_RE = /<§drift=([+-]?\d+)\s*§>/g;

type DirectiveHit = {
  drift: number;
  start: number;
  end: number;
};

type CharCarrier = {
  char: string;
  col: number;
  drift: number;
};

export function parse(source: string): Program {
  const rawLines = source.replace(/\r\n/g, "\n").split("\n");
  const stripped = rawLines.map((l) => l.replace(/\s+$/u, ""));
  if (rawLines.length > 0 && rawLines[rawLines.length - 1] === "") stripped.pop();
  const lines = stripped;
  const cols = lines.reduce((m, l) => Math.max(m, l.length), 0);
  const rows = lines.length;

  const pieces: Piece[] = [];
  const walls: Wall[] = [];
  const winds: WindField[] = [];
  const windCells: WindCell[] = [];
  const errors: ParseError[] = [];

  let pieceIdSeq = 0;

  for (let row = 0; row < rows; row++) {
    const line = lines[row] ?? "";

    const directives = scanDirectives(line);

    const directiveMask = new Array(line.length).fill(false);
    for (const d of directives) {
      for (let i = d.start; i < d.end; i++) directiveMask[i] = true;
    }

    const { chars, lineWalls, lineWinds, lineWindCells, lineErrors } = scanRow(
      row,
      line,
      directives,
      directiveMask,
    );

    walls.push(...lineWalls);
    winds.push(...lineWinds);
    windCells.push(...lineWindCells);
    errors.push(...lineErrors);

    for (const piece of groupChars(row, chars, pieceIdSeq)) {
      pieceIdSeq++;
      pieces.push(piece);
    }
  }

  return { rows, cols, pieces, walls, winds, windCells, errors };
}

function scanDirectives(line: string): DirectiveHit[] {
  const hits: DirectiveHit[] = [];
  DIRECTIVE_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = DIRECTIVE_RE.exec(line))) {
    const driftStr = m[1] ?? "0";
    hits.push({
      drift: parseInt(driftStr, 10),
      start: m.index,
      end: m.index + m[0].length,
    });
  }
  return hits;
}

function scanRow(
  row: number,
  line: string,
  directives: DirectiveHit[],
  directiveMask: boolean[],
): {
  chars: CharCarrier[];
  lineWalls: Wall[];
  lineWinds: WindField[];
  lineWindCells: WindCell[];
  lineErrors: ParseError[];
} {
  const chars: CharCarrier[] = [];
  const lineWalls: Wall[] = [];
  const lineWindCells: WindCell[] = [];
  const lineErrors: ParseError[] = [];

  const driftStack: number[] = [0];
  const braceLevels: number[] = [];

  let col = 0;
  let directiveIndex = 0;

  while (col < line.length) {
    if (directiveIndex < directives.length && directives[directiveIndex]!.start === col) {
      const d = directives[directiveIndex]!;
      directiveIndex++;
      const after = skipSpaces(line, d.end);
      if (line[after] === "{") {
        driftStack.push(d.drift);
        braceLevels.push(driftStack.length - 1);
        col = after + 1;
      } else {
        driftStack[driftStack.length - 1] = d.drift;
        col = d.end;
      }
      continue;
    }

    if (directiveMask[col]) {
      col++;
      continue;
    }

    const c = line[col]!;

    if (c === "}" && braceLevels.length > 0) {
      driftStack.pop();
      braceLevels.pop();
      col++;
      continue;
    }

    if (c === "#") {
      lineWalls.push({ row, col });
      col++;
      continue;
    }

    if (c === ">" || c === "<") {
      lineWindCells.push({ row, col, char: c });
      col++;
      continue;
    }

    if (c === '"') {
      const start = col;
      const drift = driftStack[driftStack.length - 1] ?? 0;
      chars.push({ char: '"', col, drift });
      directiveMask[col] = true;
      col++;
      while (col < line.length && line[col] !== '"') {
        if (directiveMask[col]) {
          col++;
          continue;
        }
        chars.push({ char: line[col]!, col, drift });
        directiveMask[col] = true;
        col++;
      }
      if (col < line.length && line[col] === '"') {
        chars.push({ char: '"', col, drift });
        directiveMask[col] = true;
        col++;
      } else {
        lineErrors.push({
          message: `unterminated string starting at row ${row + 1}, col ${start + 1}`,
          row,
          col: start,
        });
      }
      continue;
    }

    if (c === " ") {
      col++;
      continue;
    }

    chars.push({ char: c, col, drift: driftStack[driftStack.length - 1] ?? 0 });
    col++;
  }

  const lineWinds = scanWindFields(row, line, directiveMask, lineErrors);

  return { chars, lineWalls, lineWinds, lineWindCells, lineErrors };
}

function skipSpaces(line: string, from: number): number {
  let i = from;
  while (i < line.length && line[i] === " ") i++;
  return i;
}

function groupChars(row: number, chars: CharCarrier[], idStart: number): Piece[] {
  if (chars.length === 0) return [];

  const pieces: Piece[] = [];
  let bufStart = chars[0]!.col;
  let bufDrift = chars[0]!.drift;
  let bufContent = chars[0]!.char;
  let prevCol = chars[0]!.col;

  const flush = (endCol: number) => {
    pieces.push({
      id: idStart + pieces.length,
      sourceRow: row,
      colStart: bufStart,
      colEnd: endCol,
      drift: bufDrift,
      content: bufContent,
    });
  };

  for (let i = 1; i < chars.length; i++) {
    const cur = chars[i]!;
    const contiguous = cur.col === prevCol + 1;
    const sameDrift = cur.drift === bufDrift;
    if (contiguous && sameDrift) {
      bufContent += cur.char;
      prevCol = cur.col;
    } else {
      flush(prevCol + 1);
      bufStart = cur.col;
      bufDrift = cur.drift;
      bufContent = cur.char;
      prevCol = cur.col;
    }
  }
  flush(prevCol + 1);
  return pieces;
}

function scanWindFields(
  row: number,
  line: string,
  directiveMask: boolean[],
  errors: ParseError[],
): WindField[] {
  const fields: WindField[] = [];
  for (const dir of ["<", ">"] as const) {
    const runs = findRuns(line, dir, directiveMask);
    const matched = matchRuns(runs);
    for (const m of matched.fields) {
      fields.push({
        row,
        colStart: m.colStart,
        colEnd: m.colEnd,
        direction: dir === ">" ? 1 : -1,
        strength: m.length,
      });
    }
    for (const unmatched of matched.unmatched) {
      errors.push({
        message: `unmatched wind segment of length ${unmatched.length} at row ${row + 1}, col ${unmatched.colStart + 1}`,
        row,
        col: unmatched.colStart,
      });
    }
  }
  return fields;
}

type Run = { colStart: number; colEnd: number; length: number };

function findRuns(line: string, char: string, mask: boolean[]): Run[] {
  const runs: Run[] = [];
  let i = 0;
  while (i < line.length) {
    if (mask[i] || line[i] !== char) {
      i++;
      continue;
    }
    const start = i;
    while (i < line.length && !mask[i] && line[i] === char) i++;
    runs.push({ colStart: start, colEnd: i - 1, length: i - start });
  }
  return runs;
}

function matchRuns(runs: Run[]): {
  fields: { colStart: number; colEnd: number; length: number }[];
  unmatched: Run[];
} {
  const stack: Run[] = [];
  const fields: { colStart: number; colEnd: number; length: number }[] = [];
  for (const run of runs) {
    const top = stack[stack.length - 1];
    if (top && top.length === run.length) {
      stack.pop();
      fields.push({
        colStart: top.colStart,
        colEnd: run.colEnd,
        length: run.length,
      });
    } else {
      stack.push(run);
    }
  }
  return { fields, unmatched: stack };
}
