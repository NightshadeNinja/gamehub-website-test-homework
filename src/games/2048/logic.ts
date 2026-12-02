export type Board = number[][]; // 4x4, 0 = empty
export type Direction = 'left' | 'right' | 'up' | 'down';

export const SIZE = 4;

/** Create a fresh board with two random starting tiles. */
export function newBoard(random: () => number = Math.random): Board {
  let board = emptyBoard();
  board = addRandomTile(board, random);
  board = addRandomTile(board, random);
  return board;
}

export function emptyBoard(): Board {
  return Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
}

export function cloneBoard(board: Board): Board {
  return board.map(row => [...row]);
}

/** Return a NEW board with one random tile added (2 with 90%, 4 with 10%). */
export function addRandomTile(board: Board, random: () => number = Math.random): Board {
  const empty: [number, number][] = [];
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      if (board[y][x] === 0) empty.push([x, y]);
    }
  }
  if (empty.length === 0) return cloneBoard(board);

  const next = cloneBoard(board);
  const [x, y] = empty[Math.floor(random() * empty.length)];
  next[y][x] = random() < 0.9 ? 2 : 4;
  return next;
}

function compress(row: number[]): number[] {
  return row.filter(v => v !== 0);
}

function merge(row: number[]): { row: number[]; score: number } {
  const merged: number[] = [];
  let score = 0;
  let i = 0;
  while (i < row.length) {
    if (i + 1 < row.length && row[i] === row[i + 1]) {
      const combined = row[i] * 2;
      merged.push(combined);
      score += combined;
      i += 2;
    } else {
      merged.push(row[i]);
      i += 1;
    }
  }
  return { row: merged, score };
}

/**
 * Generic line-based move.
 * `read(lineIndex, pos)` reads one cell of a logical line from the source board.
 * `write(board, lineIndex, pos, value)` writes one cell into the result board.
 * This makes left/right/up/down share one implementation. Pure — input is never mutated.
 */
function transform(
  board: Board,
  read: (lineIndex: number, pos: number) => number,
  write: (target: Board, lineIndex: number, pos: number, value: number) => void
): { board: Board; score: number; moved: boolean } {
  const result = cloneBoard(board);
  let totalScore = 0;
  let moved = false;

  for (let line = 0; line < SIZE; line++) {
    const source: number[] = [];
    for (let pos = 0; pos < SIZE; pos++) source.push(read(line, pos));

    const { row: merged, score } = merge(compress(source));
    totalScore += score;

    const final = [...merged, ...Array(SIZE - merged.length).fill(0)];

    for (let pos = 0; pos < SIZE; pos++) {
      if (final[pos] !== source[pos]) moved = true;
      write(result, line, pos, final[pos]);
    }
  }

  return { board: result, score: totalScore, moved };
}

export function moveLeft(board: Board) {
  return transform(
    board,
    (line, pos) => board[line][pos],
    (target, line, pos, v) => { target[line][pos] = v; }
  );
}

export function moveRight(board: Board) {
  return transform(
    board,
    (line, pos) => board[line][SIZE - 1 - pos],
    (target, line, pos, v) => { target[line][SIZE - 1 - pos] = v; }
  );
}

export function moveUp(board: Board) {
  return transform(
    board,
    (line, pos) => board[pos][line],
    (target, line, pos, v) => { target[pos][line] = v; }
  );
}

export function moveDown(board: Board) {
  return transform(
    board,
    (line, pos) => board[SIZE - 1 - pos][line],
    (target, line, pos, v) => { target[SIZE - 1 - pos][line] = v; }
  );
}

/** Move the board in a direction. Returns a NEW board plus gained score. */
export function move(board: Board, dir: Direction): { board: Board; score: number; moved: boolean } {
  switch (dir) {
    case 'left': return moveLeft(board);
    case 'right': return moveRight(board);
    case 'up': return moveUp(board);
    case 'down': return moveDown(board);
  }
}

/** True if any move would change the board. */
export function canMove(board: Board): boolean {
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      if (board[y][x] === 0) return true;
      if (x + 1 < SIZE && board[y][x] === board[y][x + 1]) return true;
      if (y + 1 < SIZE && board[y][x] === board[y + 1][x]) return true;
    }
  }
  return false;
}

export function hasWon(board: Board, target = 2048): boolean {
  return board.some(row => row.some(v => v >= target));
}

export function getMaxTile(board: Board): number {
  return board.reduce((max, row) => row.reduce((m, v) => (v > m ? v : m), max), 0);
}

export function isGameOver(board: Board): boolean {
  return !canMove(board);
}