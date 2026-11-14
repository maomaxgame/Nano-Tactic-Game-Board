import type { Position } from './game.js'

export const SPRITE_HEADROOM = .8
export const BOARD_DEPTH = .32

export function rotateCell(position: Position, rows: number, columns: number, rotation = 0): Position {
  switch ((rotation % 4 + 4) % 4) {
    case 1: return { row: position.column, column: rows - 1 - position.row }
    case 2: return { row: rows - 1 - position.row, column: columns - 1 - position.column }
    case 3: return { row: columns - 1 - position.column, column: position.row }
    default: return { ...position }
  }
}

export function projectCell(position: Position, rows: number, size = 100, rotation = 0, columns = rows) {
  position = rotateCell(position, rows, columns, rotation)
  if (rotation % 2) rows = columns
  return {
    x: (position.column - position.row + rows) * size / 2,
    y: (position.column + position.row + 1) * size * .375 + size * SPRITE_HEADROOM,
  }
}

export function projectVector(from: Position, to: Position, size = 100, rotation = 0) {
  // A 1x1 origin removes the translation component when rotating a vector.
  const delta = rotateCell({ row: to.row - from.row, column: to.column - from.column }, 1, 1, rotation)
  return {
    x: (delta.column - delta.row) * size / 2,
    y: (delta.column + delta.row) * size * .375,
  }
}

export function boardExtent(rows: number, columns: number, size = 100) {
  return {
    width: (rows + columns) * size / 2,
    height: ((rows + columns) * .375 + SPRITE_HEADROOM + BOARD_DEPTH) * size,
  }
}
