import { nextCell } from './navigation.js'

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

const center = { row: 1, column: 1 }
for (const [key, row, column] of [
  ['ArrowUp', 0, 1], ['ArrowDown', 2, 1], ['ArrowLeft', 1, 0], ['ArrowRight', 1, 2],
] as const) {
  const next = nextCell(key, center, 3, 3)
  assert(next?.row === row && next.column === column, `${key} should move focus one cell`)
}

const edge = nextCell('ArrowUp', { row: 0, column: 2 }, 3, 3)
assert(edge?.row === 0 && edge.column === 2, 'focus should stay on the board at its edge')
assert(nextCell('Enter', center, 3, 3) === null, 'non-arrow keys should retain their normal behavior')
console.log('✓ arrow keys move board focus without leaving its boundaries')

const rotatedNext = nextCell as (key: string, position: { row: number, column: number }, rows: number, columns: number, rotation?: number) => { row: number, column: number } | null
for (const [rotation, row, column] of [[0, 1, 3], [1, 0, 2], [2, 1, 1], [3, 2, 2]]) {
  const next = rotatedNext('ArrowRight', { row: 1, column: 2 }, 3, 5, rotation)
  assert(next?.row === row && next.column === column, 'keyboard right follows view columns after rotation')
}
assert(rotatedNext('ArrowRight', { row: 0, column: 2 }, 3, 5, 1)?.row === 0, 'rotated keyboard steps clamp at logical edges')
