import { createExampleMap, describeCell, isValidDimensions, resizeMap } from './map.js'

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

function test(name: string, run: () => void) {
  try {
    run()
    console.log(`✓ ${name}`)
  } catch (error) {
    console.error(`✗ ${name}`)
    throw error
  }
}

test('the example is a 20 by 15 map with every requested kind of cell', () => {
  const map = createExampleMap()
  assert(map.length === 15 && map.every((row) => row.length === 20), 'expected 15 rows of 20 cells')

  const cells = map.flat()
  for (const team of [0, 1]) {
    assert(cells.filter((cell) => cell.unit?.teamID === team).length === 3, 'expected three units per team')
  }
  for (const id of [0, 1, 2, 3, 4]) {
    assert(cells.some((cell) => cell.groundTypeID === id), `missing ground ${id}`)
  }
  for (const id of [0, 1, 2, 3]) {
    assert(cells.some((cell) => cell.buildingID === id), `missing building ${id}`)
  }
  for (const id of [0, 1, 2]) {
    assert(cells.some((cell) => cell.unit?.unitID === id), `missing unit ${id}`)
  }
  for (const id of [0, 1]) {
    assert(cells.some((cell) => cell.unit?.teamID === id), `missing team ${id}`)
  }
  assert(cells.some((cell) => cell.unit?.unitID === 0 && cell.unit.teamID === 0), 'zero is a valid unit and team')
  assert(cells.some((cell) => cell.unit === null), 'empty units must be null')
})

test('the example bridge connects both banks across every river cell', () => {
  const row = createExampleMap()[9]
  assert(row[9].groundTypeID === 2 && row[13].groundTypeID === 2, 'bridge must meet land on both banks')
  for (const column of [10, 11, 12]) {
    assert(row[column].groundTypeID === 1 && row[column].buildingID === 3, `missing bridge at column ${column + 1}`)
  }
})

test('dimensions must be positive whole numbers within the practical limit', () => {
  assert(isValidDimensions(1, 1), '1 by 1 should be valid')
  assert(isValidDimensions(20, 20), '20 by 20 should be valid')
  assert(isValidDimensions(100, 100), '100 by 100 should be valid')
  for (const value of [0, -1, 1.5, NaN, Infinity, 101]) {
    assert(!isValidDimensions(value, 20), `invalid rows accepted: ${value}`)
    assert(!isValidDimensions(20, value), `invalid columns accepted: ${value}`)
  }
})

test('cell descriptions include all visible layers, including zero-valued units', () => {
  const occupied = { groundTypeID: 1, buildingID: 3, unit: { unitID: 0, teamID: 0 } } as const
  assert(describeCell(occupied) === 'Water, bridge, player close-combat soldier', 'missing occupied cell description')
  assert(describeCell({ groundTypeID: 0, buildingID: 0, unit: null }) === 'Empty ground', 'empty cell description is incorrect')
})

test('growing preserves existing cells and creates independent empty cells', () => {
  const original = createExampleMap()
  const grown = resizeMap(original, 21, 22)
  assert(grown.length === 21 && grown.every((row) => row.length === 22), 'incorrect grown dimensions')
  assert(JSON.stringify(grown[0][0]) === JSON.stringify(original[0][0]), 'existing cell changed')
  assert(JSON.stringify(grown[20][21]) === JSON.stringify({ groundTypeID: 0, buildingID: 0, unit: null }), 'new cell is not empty')
  assert(grown[20][20] !== grown[20][21], 'new cells must not share the same object')
})

test('shrinking removes out-of-bounds cells instead of restoring them later', () => {
  const original = createExampleMap()
  original[14][19] = { groundTypeID: 2, buildingID: 2, unit: { unitID: 0, teamID: 0 } }
  const reduced = resizeMap(original, 10, 10)
  assert(reduced.length === 10 && reduced.every((row) => row.length === 10), 'incorrect reduced dimensions')
  assert(JSON.stringify(reduced[0][0]) === JSON.stringify(original[0][0]), 'overlapping cell changed')
  const expanded = resizeMap(reduced, 20, 20)
  assert(JSON.stringify(expanded[14][19]) === JSON.stringify({ groundTypeID: 0, buildingID: 0, unit: null }), 'removed cell was restored')
})
