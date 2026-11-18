import * as maps from './map.js'
import { createGame, reachableCells, deploymentCells, deployUnit, canStartBattle } from './game.js'
import type { Cell } from './map.js'

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

const api = maps as unknown as {
  createScenario?: (rows?: number, columns?: number, previous?: Cell[][] | null, random?: () => number) => Cell[][]
}
assert(typeof api.createScenario === 'function', 'createScenario must generate playable randomized deployments')
const createScenario = api.createScenario

function seeded(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

function checkScenario(map: Cell[][], rows: number, columns: number) {
  assert(map.length === rows && map.every((row) => row.length === columns), 'scenario dimensions must match the requested size')
  const friendly: { row: number, column: number }[] = []
  const enemy: { row: number, column: number }[] = []
  const buildings: { row: number, column: number }[] = []
  for (let row = 0; row < rows; row++) for (let column = 0; column < columns; column++) {
    const cell = map[row][column]
    assert(cell.groundTypeID >= 0 && cell.groundTypeID <= 4 && cell.buildingID >= 0 && cell.buildingID <= 3, 'use supported terrain and buildings')
    if (cell.buildingID === 1 || cell.buildingID === 2) {
      buildings.push({ row, column })
      assert(cell.groundTypeID === 2 && cell.unit === null, 'protected buildings need usable ground without a starting unit')
    }
    if (!cell.unit) continue
    assert(cell.unit.unitID >= 0 && cell.unit.unitID <= 4, 'enemy types must be supported')
    assert(cell.groundTypeID !== 4 && (cell.groundTypeID !== 1 || cell.buildingID === 3), 'units must start on traversable terrain')
    if (cell.unit.teamID === 0) friendly.push({ row, column })
    else enemy.push({ row, column })
    assert(cell.unit.teamID === 0 ? column < Math.ceil(columns / 4) : column >= Math.ceil(columns / 4), 'teams must respect the left deployment boundary')
  }
  assert(friendly.map(({ row, column }) => map[row][column].unit!.unitID).sort((a, b) => a - b).join(',') === '0,1,2,3,4', 'add Medic while preserving the four existing friendly types')
  const survival = map.flat().some((cell) => cell.buildingID === 2)
  assert(enemy.length >= (survival ? 2 : 4) && enemy.length <= (survival ? 5 : 7), 'initial army must match mission type')
  assert(buildings.length === 3, 'retain three protected objectives')
  assert(buildings.every((building) => friendly.some((unit) => Math.abs(unit.row - building.row) + Math.abs(unit.column - building.column) <= 3)), 'every protected building must start within three orthogonal steps of the friendly squad')

  for (const terrain of [1, 3, 4]) {
    const cells = map.flatMap((row, r) => row.flatMap((cell, c) => cell.groundTypeID === terrain ? [{ row: r, column: c }] : []))
    const remaining = new Set(cells.map(({ row, column }) => row * columns + column))
    const sizes: number[] = []
    while (remaining.size) {
      const queue = [remaining.values().next().value!]
      remaining.delete(queue[0])
      for (let index = 0; index < queue.length; index++) {
        const row = Math.floor(queue[index] / columns), column = queue[index] % columns
        for (const [r, c] of [[row - 1, column], [row + 1, column], [row, column - 1], [row, column + 1]]) {
          if (r < 0 || r >= rows || c < 0 || c >= columns || !remaining.delete(r * columns + c)) continue
          queue.push(r * columns + c)
        }
      }
      sizes.push(queue.length)
    }
    assert(sizes.length > 0 && sizes.length <= (terrain === 1 ? 1 : terrain === 3 ? 3 : 2), 'terrain must form a river, forest patches and mountain ranges rather than scattered noise')
    assert(sizes.every((size) => size >= 2), 'forests and mountains must not leave isolated single-tile features')
    if (terrain === 1) {
      assert(cells.some(({ row }) => row === 0) && cells.some(({ row }) => row === rows - 1), 'the connected river must flow continuously from one map edge to the other')
      const crossings = new Set(cells.filter(({ row, column }) => map[row][column].buildingID === 3).map(({ row }) => row))
      assert(crossings.size >= 2 && [...crossings].every((row) => map[row].filter((cell) => cell.groundTypeID === 1).every((cell) => cell.buildingID === 3)), 'bridges must fully span the river at two distinct crossings')
    }
  }

  const seen = new Set<string>()
  const queue = [friendly[0]]
  const key = (row: number, column: number) => `${row},${column}`
  seen.add(key(queue[0].row, queue[0].column))
  for (let index = 0; index < queue.length; index++) {
    const { row, column } = queue[index]
    for (const [r, c] of [[row - 1, column], [row + 1, column], [row, column - 1], [row, column + 1]]) {
      const cell = map[r]?.[c]
      if (!cell || seen.has(key(r, c)) || cell.groundTypeID === 4 || cell.groundTypeID === 1 && cell.buildingID !== 3 || cell.buildingID === 1 || cell.buildingID === 2) continue
      seen.add(key(r, c))
      queue.push({ row: r, column: c })
    }
  }
  assert([...friendly, ...enemy].every(({ row, column }) => seen.has(key(row, column))), 'all units need routes into the same combat area')
  assert(buildings.every(({ row, column }) => [[row - 1, column], [row + 1, column], [row, column - 1], [row, column + 1]].some(([r, c]) => seen.has(key(r, c)))), 'protected objectives need accessible approaches')
  const game = createGame(map)
  assert(game.winner === null && friendly.some((position) => reachableCells(game, position).length > 0), 'every scenario needs a legal opening move')
  const deployment = createGame(map, () => 0, true)
  const choices = deploymentCells(deployment)
  assert(choices.length >= friendly.length, 'varied terrain must leave room for the complete army')
  assert(choices.every(({ row, column }) => seen.has(key(row, column)) || map[row][column].buildingID === 1 || map[row][column].buildingID === 2), 'every offered deployment cell must connect to the same combat area or its accessible objective')
  for (const position of choices.slice(0, friendly.length)) assert(deployUnit(deployment, null, position), 'the complete army must fit on distinct valid cells')
  assert(canStartBattle(deployment), 'generated deployment must be confirmable')
}

const fixed = JSON.stringify(maps.createExampleMap())
const minimum = createScenario(10, 12, null, () => 0)
const maximum = createScenario(10, 12, null, () => .999999)
assert(minimum.flat().filter((cell) => cell.unit?.teamID === 1).length === 2, 'random lower limit must allow exactly two enemies')
assert(maximum.flat().filter((cell) => cell.unit?.teamID === 1).length === 7, 'elimination upper limit must allow exactly seven enemies')
assert(minimum.flat().filter((cell) => cell.unit?.teamID === 1).every((cell) => cell.unit!.unitID === 0), 'enemy selection must allow repeated close-combat types')
assert(maximum.flat().filter((cell) => cell.unit?.teamID === 1).every((cell) => cell.unit!.unitID === 4), 'enemy selection must include repeated Medics')
checkScenario(minimum, 10, 12)
checkScenario(maximum, 10, 12)
const pushers = createScenario(10, 12, null, () => .7)
assert(pushers.flat().filter((cell) => cell.unit?.teamID === 1).every((cell) => cell.unit!.unitID === 3), 'enemy selection must still include repeated Pushers')
checkScenario(pushers, 10, 12)
checkScenario(createScenario(10, 12, null, seeded(93729)), 10, 12)
checkScenario(createScenario(10, 12, null, seeded(9)), 10, 12)

const layouts = new Set<string>(), terrains = new Set<string>(), objectives = new Set<string>(), deployments = new Set<string>(), types = new Set<number>(), counts = new Set<number>()
const deploymentTerrains = new Set<number>()
for (let seed = 1; seed <= 40; seed++) {
  const map = createScenario(10, 12, null, seeded(seed))
  checkScenario(map, 10, 12)
  layouts.add(JSON.stringify(map))
  terrains.add(JSON.stringify(map.map((row) => row.map((cell) => cell.groundTypeID))))
  objectives.add(JSON.stringify(map.map((row) => row.map((cell) => cell.buildingID))))
  deployments.add(JSON.stringify(map.map((row) => row.map((cell) => cell.unit))))
  for (const row of map) for (const cell of row.slice(0, Math.ceil(map[0].length / 4))) deploymentTerrains.add(cell.groundTypeID)
  const enemies = map.flat().filter((cell) => cell.unit?.teamID === 1)
  enemies.forEach((cell) => types.add(cell.unit!.unitID))
  counts.add(enemies.length)
}
assert(layouts.size === 40 && terrains.size > 1 && objectives.size > 1 && deployments.size > 1, 'randomness must vary terrain, objectives and tactical deployments')
assert([1, 3, 4].every(terrain => deploymentTerrains.has(terrain)), 'rivers, forests and mountains must all be possible inside player deployment')
for (const expected of [2, 3, 4, 5]) {
  let first = true
  const random = seeded(expected)
  const map = createScenario(10, 12, null, () => {
    if (!first) return random()
    first = false
    return (expected - 2) / 4
  })
  const count = map.flat().filter((cell) => cell.unit?.teamID === 1).length
  assert(count === expected, `controlled randomness must generate ${expected} enemies`)
  counts.add(count)
}
assert(types.size === 5 && [2, 3, 4, 5].every((count) => counts.has(count)), 'generation must exercise every existing enemy type and survival count')
for (const survival of [true, false]) for (const baseCount of [2, 3, 4, 5]) {
  const rolls = [(baseCount - 2) / 4, survival ? 0 : .9]
  const random = seeded(baseCount)
  const map = createScenario(10, 12, null, () => rolls.shift() ?? random())
  assert(map.flat().some((cell) => cell.buildingID === 2) === survival, 'fortress must identify mission type')
  assert(map.flat().filter((cell) => cell.unit?.teamID === 1).length === baseCount + (survival ? 0 : 2), 'both mission types need their complete initial army')
  checkScenario(map, 10, 12)
}
for (const [rows, columns] of [[11, 13], [20, 24], [100, 100]]) checkScenario(createScenario(rows, columns, null, seeded(rows)), rows, columns)
for (let seed = 41; seed <= 200; seed++) checkScenario(createScenario(10, 12, null, seeded(seed * 7919)), 10, 12)

// These rolls grow two mountain patches toward each other along column 6.
for (const objective of ['escort', 'destroy-building'] as const) {
  const rolls = [0, 0, .999, 9 / 52, .5, 1 / 6, .5, 9 / 14, 13 / 18, .999, .82, .5, 1 / 6, .5, 9 / 14, 13 / 18]
  const map = maps.createScenario(10, 12, null, () => rolls.shift() ?? 0, 'open')
  const game = createGame(map, () => 0, true, objective)
  assert(deploymentCells(game).length >= 5, `${objective}: converging mountains must leave legal deployment`)
  assert(objective === 'escort' ? (game.mission.escortRoute?.length ?? 0) > 1 : Boolean(game.mission.targetBuilding),
    `${objective}: converging mountains must leave a reachable objective across the map`)
}

const original = createScenario(10, 12, null, seeded(7))
const saved = JSON.stringify(original)
const next = createScenario(10, 12, original, seeded(7))
assert(JSON.stringify(next) !== saved && JSON.stringify(original) === saved, 'identical random streams must still yield a new layout without mutating the previous map')
assert(JSON.stringify(next.map((row) => row.map((cell) => cell.unit))) !== JSON.stringify(original.map((row) => row.map((cell) => cell.unit))), 'duplicate prevention must change a tactical deployment')
checkScenario(next, 10, 12)
assert(JSON.stringify(maps.createExampleMap()) === fixed, 'randomized scenarios must not alter the authored test fixture')
for (const [rows, columns] of [[9, 12], [10, 11], [101, 100], [10.5, 12], [NaN, 12]]) {
  let rejected = false
  try { createScenario(rows, columns) } catch (error) { rejected = error instanceof RangeError }
  assert(rejected, 'invalid dimensions must be rejected at generator entry')
}
console.log('✓ coherent rivers, crossings, forests and mountains keep nearby objectives, legal armies, routes, variety and immutable fixtures')
