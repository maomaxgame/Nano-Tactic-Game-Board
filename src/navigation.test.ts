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
