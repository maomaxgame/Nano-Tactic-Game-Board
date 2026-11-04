import * as panning from './panning.js'

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

type Offset = { left: number, top: number }
const startPan = (panning as { startPan?: (x: number, y: number, left: number, top: number) => (x: number, y: number) => Offset | null }).startPan
assert(typeof startPan === 'function', 'startPan must track a mouse gesture')

const pan = startPan(100, 100, 200, 150)
assert(pan(103, 103) === null, 'small pointer jitter must remain a click')
const offset = pan(97, 96)
assert(offset?.left === 203 && offset.top === 154, 'dragging left and up must scroll the map right and down')
const returned = pan(100, 100)
assert(returned?.left === 200 && returned.top === 150, 'an out-and-back drag must remain a drag')
assert(startPan(100, 100, 200, 150)(102, 102) === null, 'the next gesture must start as a click')
console.log('✓ mouse panning distinguishes clicks from persistent drags and computes scroll offsets')

const fitTileSize = (panning as { fitTileSize?: (width: number, height: number, rows: number, columns: number) => number }).fitTileSize
assert(typeof fitTileSize === 'function', 'fitTileSize must fit rectangular boards and margins')
for (const columns of [20, 30]) {
  const size = fitTileSize(1366, 650, 15, columns)
  assert(size * (columns + 4) <= 1366, 'board and horizontal breathing room must fit')
  assert(size * 19 <= 650, 'board and vertical breathing room must fit')
  assert((size + 1) * (columns + 4) > 1366 || (size + 1) * 19 > 650, 'tiles must use available space without reserving coordinate headers')
}
assert(fitTileSize(320, 200, 15, 20) === 28, 'small viewports must scroll instead of making unreadable tiles')
assert(fitTileSize(10000, 10000, 15, 20) === 72, 'large viewports must cap tile size')
console.log('✓ rectangular boards fit with two-tile margins and readable tile limits')
