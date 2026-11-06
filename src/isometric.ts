import type { Position } from './game.js'

export const SPRITE_HEADROOM = .8
export const BOARD_DEPTH = .32

export function projectCell(position: Position, rows: number, size = 100) {
  return {
    x: (position.column - position.row + rows) * size / 2,
    y: (position.column + position.row + 1) * size * .375 + size * SPRITE_HEADROOM,
  }
}

export function projectVector(from: Position, to: Position, size = 100) {
  return {
    x: (to.column - from.column - to.row + from.row) * size / 2,
    y: (to.column - from.column + to.row - from.row) * size * .375,
  }
}

export function boardExtent(rows: number, columns: number, size = 100) {
  return {
    width: (rows + columns) * size / 2,
    height: ((rows + columns) * .375 + SPRITE_HEADROOM + BOARD_DEPTH) * size,
  }
}
