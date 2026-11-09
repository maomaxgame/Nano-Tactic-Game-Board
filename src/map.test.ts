import { createGame, endTurn, runEnemyTurn } from './game.js'
import { createExampleMap, describeCell, isValidDimensions, resizeMap, type Cell } from './map.js'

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

test('the mission is a 12 by 10 map with legal armies and one fortress', () => {
  const map = createExampleMap()
  assert(map.length === 10 && map.every((row) => row.length === 12), 'expected 10 rows of 12 cells')

  const cells = map.flat()
  for (const team of [0, 1]) {
    assert(cells.filter((cell) => cell.unit?.teamID === team).length === (team === 0 ? 5 : 3), 'player gains a Medic without removing the original armies')
    for (const unitID of [0, 1, 2]) assert(cells.filter((cell) => cell.unit?.teamID === team && cell.unit.unitID === unitID).length === 1, 'each team needs one of each unit')
  }
  const pusher = cells.find((cell) => Number(cell.unit?.unitID) === 3)
  assert(pusher?.unit?.teamID === 0 && pusher.groundTypeID === 2 && pusher.buildingID === 0, 'friendly Pusher starts on free land')
  assert(describeCell(pusher).includes('Pusher'), 'Pusher retains its accessible name')
  const medic = map[8][1]
  assert(medic.unit?.unitID === 4 && medic.unit.teamID === 0 && medic.groundTypeID === 3 && medic.buildingID === 0, 'friendly Medic starts in traversable forest without replacing an existing role')
  assert(describeCell(medic).includes('Medic'), 'Medic needs an accessible name')
  assert(cells.filter((cell) => cell.buildingID === 2).length === 1, 'mission needs one fortress')
  assert(cells.filter((cell) => cell.buildingID === 1 || cell.buildingID === 2).every((cell) => cell.groundTypeID === 2), 'authored objectives must be on grass')
  for (const cell of cells.filter((cell) => cell.unit !== null)) {
    assert(cell.groundTypeID !== 4 && (cell.groundTypeID !== 1 || cell.buildingID === 3), 'starting unit is on impassable terrain')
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

test('two separate bridges connect both river banks', () => {
  const map = createExampleMap()
  assert(map.flat().filter((cell) => cell.buildingID === 3).length === 4, 'expected two two-cell crossings')
  for (const rowIndex of [2, 7]) {
    const row = map[rowIndex]
    assert(row[4].groundTypeID === 2 && row[7].groundTypeID === 2, 'bridge must meet land on both banks')
    for (const column of [5, 6]) assert(row[column].groundTypeID === 1 && row[column].buildingID === 3, 'bridge must span all river cells')
  }
})

test('mission dimensions preserve the authored layout and maximum limit', () => {
  assert(isValidDimensions(10, 12), 'authored dimensions must be valid')
  assert(isValidDimensions(20, 20), '20 by 20 should be valid')
  assert(isValidDimensions(100, 100), '100 by 100 should be valid')
  assert(!isValidDimensions(9, 12) && !isValidDimensions(10, 11), 'must not crop either authored dimension')
  for (const value of [0, -1, 1.5, NaN, Infinity, 101]) {
    assert(!isValidDimensions(value, 20), `invalid rows accepted: ${value}`)
    assert(!isValidDimensions(20, value), `invalid columns accepted: ${value}`)
  }
})

test('cell descriptions include all visible layers, including zero-valued units', () => {
  const occupied = { groundTypeID: 1, buildingID: 3, unit: { unitID: 0, teamID: 0 } } as const
  assert(describeCell(occupied) === 'Water, bridge, player Cutter', 'missing occupied cell description')
  for (const [id, name] of ['Cutter', 'Rifle', 'Grenade', 'Pusher', 'Medic'].entries()) {
    assert(describeCell({ ...occupied, unit: { unitID: id as 0 | 1 | 2 | 3 | 4, teamID: 0 } }).includes(`player ${name}`), 'every saved unit ID must retain its renamed accessible role')
  }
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

test('expanded margins can shrink back without cropping the authored mission', () => {
  const original = createExampleMap()
  const grown = resizeMap(original, 12, 14)
  const reduced = resizeMap(grown, 10, 12)
  assert(JSON.stringify(reduced) === JSON.stringify(original), 'shrinking margins must preserve the full authored mission')
  const expanded = resizeMap(reduced, 20, 20)
  assert(expanded[11][13].groundTypeID === 0 && expanded[11][13].unit === null, 'expanded margins should remain empty')
})

test('invalid resizing rejects without changing the current setup', () => {
  const map = createExampleMap()
  const before = JSON.stringify(map)
  for (const [rows, columns] of [[9, 12], [10, 11], [10.5, 12], [10, NaN], [Infinity, 12], [101, 12], [10, 101]]) {
    let rejected = false
    try { resizeMap(map, rows, columns) } catch (error) { rejected = error instanceof RangeError }
    assert(rejected && JSON.stringify(map) === before, 'invalid size must throw before modifying the setup')
  }
})

test('each crossing independently provides a terrain route to the fortress', () => {
  function canReach(map: Cell[][], from: [number, number], to: [number, number]): boolean {
    const queue = [from]
    const seen = new Set<string>()
    for (let index = 0; index < queue.length; index++) {
      const [row, column] = queue[index]
      if (row === to[0] && column === to[1]) return true
      for (const [r, c] of [[row - 1, column], [row + 1, column], [row, column - 1], [row, column + 1]]) {
        const cell = map[r]?.[c]
        const key = `${r},${c}`
        if (!cell || seen.has(key) || cell.groundTypeID === 4 || (cell.groundTypeID === 1 && cell.buildingID !== 3)) continue
        seen.add(key)
        queue.push([r, c])
      }
    }
    return false
  }
  for (const blocked of [2, 7]) {
    const map = createExampleMap()
    for (const column of [5, 6]) map[blocked][column].buildingID = 0
    assert(canReach(map, [3, 2], [4, 10]) && canReach(map, [6, 3], [4, 10]), 'other crossing must provide a route from either player approach')
  }
})

test('the opening places a threat near the squad and a pushable enemy beside water', () => {
  const map = createExampleMap()
  assert(map[3][3].unit?.teamID === 1 && map[3][3].unit?.unitID === 0, 'opening melee threat must be reachable by player')
  assert(map[5][4].unit?.teamID === 1 && map[5][4].unit?.unitID === 1 && map[5][5].groundTypeID === 1 && map[5][5].buildingID === 0, 'opening must offer tactical water displacement')
})

test('the authored defense requires intervention instead of winning by skipping every turn', () => {
  const game = createGame(createExampleMap(), () => 0)
  for (let round = 0; round < game.mission.turnLimit! && game.winner === null; round++) {
    endTurn(game)
    runEnemyTurn(game, () => 0)
  }
  assert(game.winner === 1, 'ignoring all announced threats must lose the authored mission before survival victory')
})
