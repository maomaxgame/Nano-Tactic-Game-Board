import * as world from './world-map.js'
import { SECONDARY_OBJECTIVES, deploymentCells, deployUnit, canStartBattle, type Game, type Position } from './game.js'
import { EXAMPLE_MAP_SIZE } from './map.js'
import { OBJECTIVES } from './objectives.js'

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

type Region = { id: string, name: string, x: number, y: number }
const api = world as { WORLD_REGIONS?: readonly Region[], createWorldMissions?: (random?: () => number, completedCombats?: number) => { region: Region, game: Game }[], missionDifficulty?: (completedCombats: number, roll: number) => 1 | 2 | 3 }
assert(typeof api.createWorldMissions === 'function', 'world map prepares mission offers before selection')
assert(api.WORLD_REGIONS && api.WORLD_REGIONS.length === 6, 'world keeps its six fixed named capital regions')
const createWorldMissions = api.createWorldMissions
assert(typeof api.missionDifficulty === 'function', 'campaign difficulty uses explicit weighted boundaries')
for (const count of [0, 2]) for (const [roll, expected] of [[0, 1], [.749999, 1], [.75, 2], [.999999, 2]]) {
  assert(api.missionDifficulty(count, roll) === expected, 'first three combats use 75% easy, 25% medium and never hard')
}
for (const count of [3, 7]) for (const [roll, expected] of [[0, 1], [.199999, 1], [.2, 2], [.699999, 2], [.7, 3], [.999999, 3]]) {
  assert(api.missionDifficulty(count, roll) === expected, 'combats four through eight use 20% easy, 50% medium and 30% hard')
}
for (const count of [8, 50]) for (const [roll, expected] of [[0, 2], [.249999, 2], [.25, 3], [.999999, 3]]) {
  assert(api.missionDifficulty(count, roll) === expected, 'combat nine onward uses 25% medium, 75% hard and never easy')
}
const regions = JSON.stringify(api.WORLD_REGIONS)
const objectives = new Set<string>(), difficulties = new Set<number>(), secondary = new Set<string>()

function seeded(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

const positionKey = ({ row, column }: Position) => `${row},${column}`
const neighbors = ({ row, column }: Position): Position[] => [
  { row: row - 1, column }, { row: row + 1, column },
  { row, column: column - 1 }, { row, column: column + 1 },
]
const openMaps = new Set<string>()
let openEscorts = 0
function checkOpenTerrain(game: Game, seed: number) {
  const context = `Aster seed ${seed}, ${game.mission.objective}`
  const cells = game.map.flat()
  assert(cells.every(cell => cell.groundTypeID !== 1 && cell.buildingID !== 3), `${context}: open terrain has no river or bridge lanes`)
  openMaps.add(game.map.map(row => row.map(cell => cell.groundTypeID).join('')).join('/'))

  const starts = deploymentCells(game)
  assert(starts.length >= game.pendingDeployment.length, `${context}: complete squad fits the deployment zone`)
  const queue = [starts[0]]
  const reached = new Set([positionKey(starts[0])])
  for (let i = 0; i < queue.length; i++) for (const next of neighbors(queue[i])) {
    const cell = game.map[next.row]?.[next.column]
    const key = positionKey(next)
    if (!cell || cell.destroyed || cell.groundTypeID === 4 || reached.has(key)) continue
    reached.add(key)
    queue.push(next)
  }
  assert(starts.every(position => reached.has(positionKey(position))), `${context}: all deployment cells share connected ground`)
  if (game.mission.targetBuilding) {
    assert(neighbors(game.mission.targetBuilding).some(position => reached.has(positionKey(position))), `${context}: ground reaches the objective building’s edge`)
  }
  for (const [row, line] of game.map.entries()) for (const [column, cell] of line.entries()) {
    if (cell.unit && !cell.unit.guard && cell.unit.unitID >= 5) {
      assert(neighbors({ row, column }).some(position => reached.has(positionKey(position))), `${context}: objective unit can be approached`)
    }
  }
  if (game.mission.objective === 'escort') {
    openEscorts++
    const route = game.mission.escortRoute!
    const first = route[0], last = route.at(-1)!
    assert(route.length > 1 && game.map[first.row][first.column].unit?.unitID === 6
      && positionKey(last) === positionKey(game.mission.extraction!), `${context}: route joins the escort and its extraction`)
    assert(route.every((pos, i) => {
      const cell = game.map[pos.row][pos.column]
      return reached.has(positionKey(pos)) && cell.buildingID === 0
        && (i === 0 || neighbors(route[i - 1]).some(next => positionKey(next) === positionKey(pos)))
    }), `${context}: escort route uses contiguous reachable ground without crossing a building`)
  }
}

const choiceTiers = [[0, 3], [2, 3], [3, 3], [4, 3], [5, 4], [7, 4], [8, 4], [9, 4], [10, 5], [14, 5], [15, 5], [16, 6], [19, 6]] as const
for (let seed = 1; seed <= 70; seed++) {
  const [completedCombats, expectedChoices] = choiceTiers[(seed - 1) % choiceTiers.length]
  const offers = createWorldMissions(seeded(seed), completedCombats)
  assert(offers.length === expectedChoices, `exactly ${expectedChoices} offers after ${completedCombats} completed missions`)
  assert(new Set(offers.map(offer => offer.region.id)).size === expectedChoices, 'all missions occupy distinct capitals')
  assert(new Set(offers.map(offer => offer.game.mission.objective)).size === expectedChoices, 'no duplicate objective configurations')
  assert(JSON.stringify(offers) === JSON.stringify(createWorldMissions(seeded(seed), completedCombats)), 'injected randomness reproduces complete prepared missions')
  for (const { region, game } of offers) {
    assert(api.WORLD_REGIONS.some(item => item.id === region.id), 'use a known fixed region')
    assert(region.x > 0 && region.x < 100 && region.y > 0 && region.y < 100, 'capital positions fit the image')
    assert(OBJECTIVES.some(item => item.id === game.mission.objective), 'reuse supported objective')
    assert([1, 2, 3].includes(game.mission.difficulty!), 'reuse supported difficulty')
    assert(completedCombats !== 0 || game.mission.difficulty !== 3, 'campaign generation excludes hard missions during first three combats')
    assert(completedCombats !== 8 || game.mission.difficulty !== 1, 'campaign generation excludes easy missions after eight combats')
    assert(SECONDARY_OBJECTIVES.some(item => item.id === game.secondaryObjective.id), 'secondary goal is selected before launch')
    assert(game.phase === 'deployment' && game.winner === null, 'offer starts as playable deployment')
    assert(game.map.length === EXAMPLE_MAP_SIZE.rows && game.map.every(row => row.length === EXAMPLE_MAP_SIZE.columns), 'reuse tactical dimensions')
    if (region.id === 'aster') checkOpenTerrain(game, seed)
    else assert(game.map.filter(row => row.some(cell => cell.buildingID === 3)).length === 2, `${region.id} keeps the two original bridge rows`)
    objectives.add(game.mission.objective!)
    difficulties.add(game.mission.difficulty!)
    secondary.add(game.secondaryObjective.id)
    const clone = structuredClone(game)
    assert(clone !== game && clone.map !== game.map, 'launch copy does not share mutable offer state')
    assert(clone.enemyIntents.every(intent => clone.map.some(row => row.some(cell => cell.unit === intent.attacker))), 'cloning retains enemy-intent identity')
    while (clone.pendingDeployment.length) {
      const position = deploymentCells(clone).find(at => !clone.map[at.row][at.column].unit)
      assert(position && deployUnit(clone, null, position), 'complete army has valid deployment positions')
    }
    assert(canStartBattle(clone), 'prepared mission can enter battle')
    assert(game.pendingDeployment.length === 5, 'testing launch never changes the advertised offer')
    if (game.mission.objective === 'escort') {
      const route = game.mission.escortRoute!
      assert(route.length > 1 && route.every(at => game.map[at.row][at.column].groundTypeID !== 4), 'escort has a traversable precomputed route')
    }
  }
}
assert(openMaps.size >= 10 && openEscorts >= 2, 'regional coverage includes diverse maps and multiple open escort routes')
assert(objectives.size === OBJECTIVES.filter(objective => objective.id !== 'boss').length && difficulties.size === 3 && secondary.size === SECONDARY_OBJECTIVES.length, 'all existing objectives, levels and secondary goals remain available to random offers')
for (const [count, expected] of choiceTiers) for (const roll of [0, .999999]) {
  const offers = createWorldMissions(() => roll, count)
  assert(offers.length === expected && new Set(offers.map(offer => offer.region.id)).size === expected, 'constant randomness terminates with distinct offers at every tier')
}
assert(JSON.stringify(api.WORLD_REGIONS) === regions, 'generating offers preserves world geography')
console.log('✓ three to six stable, distinct world offers follow exact progress tiers and clone into playable deployments')

for (let seed = 1; seed <= 40; seed++) {
  for (const count of [0, 12, 19]) assert(createWorldMissions(seeded(seed), count).every(offer => offer.game.mission.objective !== 'boss'), 'normal random mission pool never includes BOSS')
  for (const count of [20, 21, 50]) {
    const offers = createWorldMissions(seeded(seed), count)
    assert(offers.length === 1 && offers[0].game.mission.objective === 'boss', 'twentieth completed combat replaces every offer with exactly one BOSS')
    assert(offers[0].game.mission.difficulty === 1, 'final combat has one fixed difficulty')
  }
}
for (const [index, region] of api.WORLD_REGIONS.entries()) {
  let first = true
  const [boss] = createWorldMissions(() => {
    if (!first) return .5
    first = false
    return (index + .5) / api.WORLD_REGIONS!.length
  }, 20)
  assert(boss.region.id === region.id && boss.game.map.filter(row => row.some(cell => cell.buildingID === 3)).length === 2,
    `final BOSS arena retains its river crossings in ${region.name}`)
}
console.log('✓ BOSS excluded before twenty fights and offered exclusively afterward')
