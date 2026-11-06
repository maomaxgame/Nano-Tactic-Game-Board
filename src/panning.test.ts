import * as panning from './panning.js'
import { boardExtent } from './isometric.js'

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
  const extent = boardExtent(15, columns, size)
  const larger = boardExtent(15, columns, size + 1)
  assert(extent.width + size * 4 <= 1366, 'projected board and horizontal breathing room must fit')
  assert(extent.height + size * 4 <= 650, 'projected board and vertical breathing room must fit')
  assert(larger.width + (size + 1) * 4 > 1366 || larger.height + (size + 1) * 4 > 650, 'projected tiles must use available space without reserving coordinate headers')
}
assert(fitTileSize(320, 200, 15, 20) === 28, 'small viewports must scroll instead of making unreadable tiles')
assert(fitTileSize(10000, 10000, 15, 20) === 72, 'large viewports must cap tile size')
console.log('✓ rectangular boards fit with two-tile margins and readable tile limits')

const wheelZoom = (panning as { wheelZoom?: (current: number, delta: number, mode: number, pageHeight: number) => number }).wheelZoom
assert(typeof wheelZoom === 'function', 'wheel zoom must normalize input and clamp map scale')
const near = (actual: number, expected: number) => Math.abs(actual - expected) < 1e-9
assert(wheelZoom(1, 80, 0, 600) < 1 && wheelZoom(1, 80, 0, 600) > .8, 'one wheel step must gently zoom out')
assert(near(wheelZoom(1, 3, 1, 600), wheelZoom(1, 48, 0, 600)), 'line deltas must use readable pixel steps')
assert(near(wheelZoom(1, .08, 2, 600), wheelZoom(1, 48, 0, 600)), 'page deltas must account for viewport height')
assert(near(wheelZoom(wheelZoom(1, 40, 0, 600), -40, 0, 600), 1), 'opposite wheel deltas must restore the original scale')
for (const [delta, expected] of [[10000, .5], [-10000, 2]]) {
  let zoom = 1
  for (let index = 0; index < 30; index++) zoom = wheelZoom(zoom, delta, 0, 600)
  assert(zoom === expected && wheelZoom(zoom, delta, 0, 600) === expected, 'repeated wheel input must stop at 50% and 200%')
}
assert(wheelZoom(1, 0, 0, 600) === 1, 'horizontal-only scrolling must not alter map zoom')
console.log('✓ wheel zoom stays gentle, handles delta modes and stops at both scale limits')

type Bounds = { left: number, top: number, width: number, height: number }
const zoomScrollOffset = (panning as { zoomScrollOffset?: (before: Bounds, after: Bounds, x: number, y: number) => Offset }).zoomScrollOffset
assert(typeof zoomScrollOffset === 'function', 'zoom must keep the map point beneath the pointer stable')
const before = { left: 100, top: 50, width: 400, height: 200 }
const enlarged = zoomScrollOffset(before, { left: 80, top: 20, width: 800, height: 400 }, 300, 150)
assert(enlarged.left === 180 && enlarged.top === 70, 'anchoring must include both scale and the board centering shift')
const shifted = zoomScrollOffset(before, { ...before, left: 120, top: 20 }, 300, 150)
assert(shifted.left === 20 && shifted.top === -30, 'layout shifts must preserve pointer anchoring even without scale changes')
const shrunk = zoomScrollOffset(before, { ...before, width: 200, height: 100 }, 300, 150)
assert(shrunk.left === -100 && shrunk.top === -50, 'zooming out must scroll toward the same board point')
console.log('✓ zoom anchoring preserves exact board coordinates across scale and layout changes')
