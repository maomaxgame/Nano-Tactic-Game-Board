import * as isometric from './isometric.js'

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

type Point = { x: number, y: number }
const projectCell = (isometric as { projectCell?: (position: { row: number, column: number }, rows: number, size?: number, rotation?: number, columns?: number) => Point }).projectCell
assert(typeof projectCell === 'function', 'projectCell must project logical cells into isometric centers')
const first = projectCell({ row: 0, column: 0 }, 3)
assert(first.x === 150 && first.y === 117.5, 'first center includes rectangular-board origin and sprite headroom')
const last = projectCell({ row: 2, column: 4 }, 3)
assert(last.x === 250 && last.y === 342.5, 'last center must retain both logical axes')
const right = projectCell({ row: 0, column: 1 }, 3)
const down = projectCell({ row: 1, column: 0 }, 3)
assert(right.x - first.x === 50 && right.y - first.y === 37.5, 'next column goes diagonally down-right')
assert(down.x - first.x === -50 && down.y - first.y === 37.5, 'next row goes diagonally down-left')

const projectVector = (isometric as { projectVector?: (from: { row: number, column: number }, to: { row: number, column: number }, size?: number, rotation?: number) => Point }).projectVector
assert(typeof projectVector === 'function', 'movement and effect offsets must share the cell projection')
const diagonal = projectVector({ row: 3, column: 1 }, { row: 2, column: 2 }, 72)
assert(diagonal.x === 72 && diagonal.y === 0, 'logical diagonal movement can be screen-horizontal')
const reverse = projectVector({ row: 2, column: 2 }, { row: 3, column: 1 }, 72)
assert(reverse.x === -diagonal.x && reverse.y === -diagonal.y, 'reverse moves must cancel exactly')

const boardExtent = (isometric as { boardExtent?: (rows: number, columns: number, size?: number) => { width: number, height: number } }).boardExtent
assert(typeof boardExtent === 'function', 'board extents must include projected ground, headroom and thickness')
const bounds = boardExtent(3, 5)
assert(bounds.width === 400 && bounds.height === 412, 'rectangular extents include the full diamond and vertical artwork margins')
for (const [rows, columns] of [[3, 5], [10, 12], [30, 15], [1, 1]]) {
  const extent = boardExtent(rows, columns, 64)
  for (const row of [0, rows - 1]) for (const column of [0, columns - 1]) {
    const center = projectCell({ row, column }, rows, 64)
    assert(center.x >= 32 && center.x <= extent.width - 32, 'corner diamonds stay within horizontal board bounds')
    assert(center.y >= 24 && center.y + 24 < extent.height, 'corner diamonds and front edge stay within vertical bounds')
  }
}
console.log('✓ isometric centers, movement vectors and rectangular board extents agree')

const rotateCell = (isometric as { rotateCell?: (position: { row: number, column: number }, rows: number, columns: number, rotation?: number) => { row: number, column: number } }).rotateCell
assert(typeof rotateCell === 'function', 'quarter turns must map logical cells into view coordinates')
const corners = [[0, 0, 150, 117.5], [0, 2, 350, 192.5], [2, 4, 250, 342.5], [4, 0, 50, 267.5]]
for (let rotation = 0; rotation < 4; rotation++) {
  const rotated = rotateCell({ row: 0, column: 0 }, 3, 5, rotation)
  const [row, column, x, y] = corners[rotation]
  assert(rotated.row === row && rotated.column === column, 'rectangular corner follows clockwise quarter turns')
  const projected = projectCell({ row: 0, column: 0 }, 3, 100, rotation, 5)
  assert(projected.x === x && projected.y === y, 'rotation uses the rectangular view origin')
  const vector = projectVector({ row: 0, column: 0 }, { row: 0, column: 1 }, 100, rotation)
  const [dx, dy] = [[50, 37.5], [-50, 37.5], [-50, -37.5], [50, -37.5]][rotation]
  assert(vector.x === dx && vector.y === dy, 'movement vectors rotate with ground cells')
  for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) {
    const view = rotateCell({ row: r, column: c }, 3, 5, rotation)
    const restored = rotateCell(view, rotation % 2 ? 5 : 3, rotation % 2 ? 3 : 5, -rotation)
    assert(restored.row === r && restored.column === c, 'inverse rotation recovers every logical cell')
  }
}
assert(rotateCell({ row: 2, column: 4 }, 3, 5, 4).column === 4, 'four turns restore the original orientation')
console.log('✓ four rectangular rotations preserve cells and projected movement')
