import type { Position } from './game.js'

export function nextCell(key: string, position: Position, rows: number, columns: number): Position | null {
  const steps: Record<string, Position> = {
    ArrowUp: { row: -1, column: 0 }, ArrowDown: { row: 1, column: 0 },
    ArrowLeft: { row: 0, column: -1 }, ArrowRight: { row: 0, column: 1 },
  }
  const step = steps[key]
  if (!step) return null
  return {
    row: Math.max(0, Math.min(rows - 1, position.row + step.row)),
    column: Math.max(0, Math.min(columns - 1, position.column + step.column)),
  }
}
