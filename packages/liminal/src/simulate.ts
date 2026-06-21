import type { Frame, PieceState, Program, WindField } from "./types.js";

const WIND_DURATION = 2;

export function* simulate(program: Program): Generator<Frame> {
  const { rows, cols, pieces, walls, winds, windCells } = program;

  const grid: string[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => " "),
  );
  for (const w of walls) {
    if (w.row >= 0 && w.row < rows && w.col >= 0 && w.col < cols) {
      grid[w.row]![w.col] = "#";
    }
  }

  const piecesByRow = new Map<number, typeof pieces>();
  for (const p of pieces) {
    const list = piecesByRow.get(p.sourceRow) ?? [];
    list.push(p);
    piecesByRow.set(p.sourceRow, list);
  }

  const windsByRow = new Map<number, WindField[]>();
  for (const w of winds) {
    const list = windsByRow.get(w.row) ?? [];
    list.push(w);
    windsByRow.set(w.row, list);
  }

  let tick = 0;
  yield { tick, phase: -1, grid: cloneGrid(grid), active: [], winds, windCells };
  tick++;

  for (let phaseRow = 0; phaseRow < rows; phaseRow++) {
    const phasePieces = piecesByRow.get(phaseRow) ?? [];
    if (phasePieces.length === 0) continue;

    const states: PieceState[] = phasePieces.map((p) => ({
      ...p,
      row: p.sourceRow,
      col: p.colStart,
      settled: false,
      windImpulse: 0,
      windTicksLeft: 0,
    }));

    yield {
      tick,
      phase: phaseRow,
      grid: cloneGrid(grid),
      active: states.map(cloneState),
      winds,
      windCells,
    };
    tick++;

    let safety = rows * 4 + 8;
    while (states.some((s) => !s.settled) && safety-- > 0) {
      for (const s of states) {
        if (s.settled) continue;
        stepPiece(s, states, grid, windsByRow, rows, cols);
      }
      yield {
        tick,
        phase: phaseRow,
        grid: cloneGrid(grid),
        active: states.filter((s) => !s.settled).map(cloneState),
        winds,
        windCells,
      };
      tick++;
    }
  }
}

function stepPiece(
  s: PieceState,
  all: PieceState[],
  grid: string[][],
  windsByRow: Map<number, WindField[]>,
  rows: number,
  cols: number,
): void {
  if (s.windTicksLeft > 0) {
    s.windTicksLeft--;
    if (s.windTicksLeft === 0) s.windImpulse = 0;
  }

  const len = s.content.length;
  const effectiveDrift = s.drift + s.windImpulse;
  const targetRow = s.row + 1;
  const targetColDrift = s.col + effectiveDrift;
  const targetColStraight = s.col;

  if (canPlace(grid, all, s, targetRow, targetColDrift, len, rows, cols)) {
    s.row = targetRow;
    s.col = targetColDrift;
    applyWind(s, targetRow, windsByRow.get(targetRow));
    return;
  }

  if (
    effectiveDrift !== 0 &&
    canPlace(grid, all, s, targetRow, targetColStraight, len, rows, cols)
  ) {
    s.row = targetRow;
    s.drift = 0;
    s.windImpulse = 0;
    s.windTicksLeft = 0;
    applyWind(s, targetRow, windsByRow.get(targetRow));
    return;
  }

  placePiece(s, grid, cols, rows);
}

function placePiece(
  s: PieceState,
  grid: string[][],
  cols: number,
  rows: number,
): void {
  s.settled = true;
  const len = s.content.length;
  // Stacking semantics: the piece rests on top of whatever it landed on
  // rather than ghosting through it. It may have spawned overlapping a
  // piece that settled in an earlier phase, so walk up to the first row
  // where all of its cells are free before writing.
  let row = Math.min(s.row, rows - 1);
  while (row > 0 && !rowFree(grid, row, s.col, len, cols)) row--;
  s.row = row;
  if (row < 0 || row >= rows) return;
  for (let i = 0; i < len; i++) {
    const c = s.col + i;
    if (c < 0 || c >= cols) continue;
    grid[row]![c] = s.content[i]!;
  }
}

function rowFree(
  grid: string[][],
  row: number,
  col: number,
  len: number,
  cols: number,
): boolean {
  if (row < 0 || row >= grid.length) return false;
  for (let i = 0; i < len; i++) {
    const c = col + i;
    if (c < 0 || c >= cols) continue;
    if (grid[row]![c] !== " ") return false;
  }
  return true;
}

function canPlace(
  grid: string[][],
  all: PieceState[],
  self: PieceState,
  row: number,
  col: number,
  len: number,
  rows: number,
  cols: number,
): boolean {
  if (row < 0 || row >= rows) return false;
  if (col < 0) return false;
  if (col + len > cols) return false;
  // Any occupied cell blocks a falling piece: walls (`#`) and pieces
  // that settled in an earlier phase. This is what makes pieces stack
  // instead of ghosting through each other.
  for (let i = 0; i < len; i++) {
    const cell = grid[row]![col + i];
    if (cell !== " ") return false;
  }
  // Active pieces in the same phase still avoid each other while in
  // flight (otherwise two pieces in the same tick would draw on top
  // of each other mid-fall).
  for (const o of all) {
    if (o.id === self.id) continue;
    if (o.settled) continue;
    if (o.row !== row) continue;
    const oLen = o.content.length;
    const oStart = o.col;
    const oEnd = o.col + oLen;
    const sStart = col;
    const sEnd = col + len;
    if (sStart < oEnd && oStart < sEnd) return false;
  }
  return true;
}

function applyWind(s: PieceState, _row: number, fields: WindField[] | undefined): void {
  if (!fields) return;
  const len = s.content.length;
  for (const f of fields) {
    if (s.col <= f.colEnd && s.col + len > f.colStart) {
      s.windImpulse = f.direction * f.strength;
      s.windTicksLeft = WIND_DURATION;
      return;
    }
  }
}

function cloneGrid(g: string[][]): string[][] {
  return g.map((row) => row.slice());
}

function cloneState(s: PieceState): PieceState {
  return { ...s };
}
