import type { Position } from './game.js'
import { rotateCell } from './isometric.js'

export function nextCell(key: string, position: Position, rows: number, columns: number, rotation = 0): Position | null {
  const steps: Record<string, Position> = {
    ArrowUp: { row: -1, column: 0 }, ArrowDown: { row: 1, column: 0 },
    ArrowLeft: { row: 0, column: -1 }, ArrowRight: { row: 0, column: 1 },
  }
  const step = steps[key]
  if (!step) return null
  const view = rotateCell(position, rows, columns, rotation)
  const viewRows = rotation % 2 ? columns : rows, viewColumns = rotation % 2 ? rows : columns
  return rotateCell({
    row: Math.max(0, Math.min(viewRows - 1, view.row + step.row)),
    column: Math.max(0, Math.min(viewColumns - 1, view.column + step.column)),
  }, viewRows, viewColumns, -rotation)
}
