import { createGame } from './game.js'
import { createExampleMap } from './map.js'
import { type Difficulty, type ObjectiveID } from './objectives.js'
import { getMissionRewards, missionEarnings, squadBonus } from './economy.js'

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

function finished(objective: ObjectiveID = 'defend-building-timed', difficulty: Difficulty = 1) {
  const game = createGame(createExampleMap(), () => 0)
  for (const row of game.map) for (const cell of row) {
    cell.buildingID = 0
    cell.buildingHealth = null
  }
  game.mission = { kind: 'elimination', objective, difficulty, turnLimit: null, nextWaveTurn: null, spawns: [] }
  Object.assign(game.map[4][2], { buildingID: 1, buildingHealth: 1 })
  Object.assign(game.map[8][9], { buildingID: 2, buildingHealth: 4 })
  Object.assign(game.map[8][10], { buildingID: 1, buildingHealth: 0 })
  Object.assign(game.map[2][5], { buildingID: 3, buildingHealth: null })
  if (objective.startsWith('defend-building') || objective === 'destroy-building') {
    game.mission.targetBuilding = { row: 4, column: 10 }
    Object.assign(game.map[4][10], { buildingID: 2, buildingHealth: 10 })
  }
  game.winner = 0
  return game
}

// Literal payouts for two surviving neutral buildings, from the supplied balancing document.
const cases: [ObjectiveID, number[], number[], number[]][] = [
  ['defend-building-timed', [25, 35, 45], [20, 25, 35], [53, 70, 94]],
  ['defend-building-unlimited', [20, 30, 40], [20, 25, 35], [48, 65, 89]],
  ['defend-civilians-timed', [25, 35, 45], [20, 25, 35], [53, 70, 94]],
  ['defend-civilians-unlimited', [20, 30, 40], [20, 25, 35], [48, 65, 89]],
  ['mini-boss', [30, 40, 50], [25, 30, 40], [63, 80, 104]],
  ['destroy-building', [20, 30, 40], [20, 25, 35], [48, 65, 89]],
  ['escort', [25, 35, 45], [20, 25, 35], [53, 70, 94]],
]
for (const [objective, primary, secondary, totals] of cases) for (const difficulty of [1, 2, 3] as const) {
  const game = finished(objective, difficulty)
  const before = JSON.stringify(game)
  const rewards = getMissionRewards(objective, difficulty)
  const earned = missionEarnings(game)
  const label = `${objective}, difficulty ${difficulty}`
  assert(earned.total === totals[difficulty - 1], `${label}: correct cumulative payout`)
  assert(earned.primary === primary[difficulty - 1] && earned.secondary === secondary[difficulty - 1], `${label}: correct reward components`)
  assert(earned.savedBuildings === 2 && earned.buildings === [8, 10, 14][difficulty - 1], `${label}: count damaged/live neutral buildings, exclude dead/bridge/target`)
  assert(rewards.primary === earned.primary && rewards.secondary === earned.secondary && rewards.building === [4, 5, 7][difficulty - 1], `${label}: preview agrees with earned amounts`)
  assert(JSON.stringify(game) === before, `${label}: reward calculation preserves game state`)
}

const game = finished()
game.secondaryObjective.failed = true
assert(missionEarnings(game).total === 33, 'failed secondary keeps primary and both building bonuses')
game.map[4][2].buildingHealth = 0
game.map[8][9].buildingHealth = null
assert(missionEarnings(game).total === 25, 'no eligible surviving buildings leaves primary only')
for (const winner of [null, 1] as const) {
  game.winner = winner
  assert(missionEarnings(game).total === 0 && missionEarnings(game).savedBuildings === 0, 'ongoing or losing mission earns nothing')
}
game.winner = 0
delete game.mission.objective
assert(missionEarnings(game).total === 0, 'legacy unnamed combat fixtures never fabricate an economic reward')
console.log('✓ 21 reward combinations, secondary failure, eligible buildings, zero payouts and immutable calculation')

for (const [index, amounts] of [[20, 0, 0, 0], [40, 25, 0, 0], [70, 40, 0, 0]].entries()) {
  const difficulty = (index + 1) as Difficulty
  for (const [count, expected] of amounts.entries()) {
    const victory = finished('defend-building-timed', difficulty)
    const base = missionEarnings(victory).total
    const result = missionEarnings(victory, count + 1)
    assert(squadBonus(difficulty, count + 1) === expected && result.squad === expected && result.total === base + expected, 'all twelve squad bonus cases stack with unchanged base rewards')
    for (const winner of [1, null] as const) {
      victory.winner = winner
      assert(missionEarnings(victory, count + 1).total === 0, 'small squad never pays for loss or interruption')
    }
  }
}
for (const difficulty of [1, 2, 3] as const) for (const count of [-1, 0, 1.5, 5, NaN, Infinity, -Infinity]) {
  assert(squadBonus(difficulty, count) === 0, 'invalid squad sizes have no bonus')
}

for (const difficulty of [1, 2, 3] as const) {
  const finalVictory = finished('boss', difficulty)
  assert(Object.values(getMissionRewards('boss', difficulty)).every(value => value === 0), 'final combat preview invents no rewards')
  for (const count of [1, 2, 3, 4]) {
    assert(Object.values(missionEarnings(finalVictory, count)).every(value => value === 0), 'final combat adds no primary, secondary, building or small-squad payout')
  }
  const miniBossVictory = finished('mini-boss', difficulty)
  assert(missionEarnings(miniBossVictory, 1).total === [83, 120, 174][difficulty - 1], 'mini-boss victories remain eligible for the increased solo bonus')
}
