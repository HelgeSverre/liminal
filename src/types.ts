export type Piece = {
  id: number;
  sourceRow: number;
  colStart: number;
  colEnd: number;
  drift: number;
  content: string;
};

export type PieceState = Piece & {
  row: number;
  col: number;
  settled: boolean;
  windImpulse: number;
  windTicksLeft: number;
};

export type Wall = {
  row: number;
  col: number;
};

export type WindField = {
  row: number;
  colStart: number;
  colEnd: number;
  direction: -1 | 1;
  strength: number;
};

export type WindCell = {
  row: number;
  col: number;
  char: "<" | ">";
};

export type ParseError = {
  message: string;
  row: number;
  col?: number;
};

export type Program = {
  rows: number;
  cols: number;
  pieces: Piece[];
  walls: Wall[];
  winds: WindField[];
  windCells: WindCell[];
  errors: ParseError[];
};

export type Frame = {
  tick: number;
  phase: number;
  grid: string[][];
  active: PieceState[];
  winds: WindField[];
  windCells: WindCell[];
};

export type RuntimeError = {
  message: string;
  row?: number;
};

export type EvalOutput = {
  stdout: string[];
  errors: RuntimeError[];
};

export type RunResult = {
  program: Program;
  frames: Frame[];
  finalGrid: string[][];
  output: EvalOutput;
};
