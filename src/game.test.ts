import { attack, createGame, endTurn, moveUnit, reachableCells, runEnemyTurn } from './game.js'
import { createExampleMap } from './map.js'
import type { Cell, UnitID } from './map.js'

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

function field(rows: number, columns: number): Cell[][] {
  return Array.from({ length: rows }, () =>
    Array.from({ length: columns }, () => ({ groundTypeID: 2, buildingID: 0, unit: null })),
  )
}

test('a unit moves at most three orthogonal cells once per turn', () => {
  const map = field(1, 8)
  map[0][0].unit = { unitID: 0, teamID: 0 }
  map[0][7].unit = { unitID: 0, teamID: 1 }
  const game = createGame(map)
  const reachable = reachableCells(game, { row: 0, column: 0 })
  assert(reachable.some((cell) => cell.row === 0 && cell.column === 3), 'three steps should be reachable')
  assert(!reachable.some((cell) => cell.column === 4), 'four steps should not be reachable')
  assert(moveUnit(game, { row: 0, column: 0 }, { row: 0, column: 3 }), 'three-step move should succeed')
  assert(!moveUnit(game, { row: 0, column: 3 }, { row: 0, column: 4 }), 'second move should fail')
})

test('forest and bridges are traversable; mountains, water and occupied cells block paths', () => {
  const map = field(3, 5)
  map[1][1].unit = { unitID: 0, teamID: 0 }
  map[0][1].unit = { unitID: 0, teamID: 0 }
  map[1][4].unit = { unitID: 0, teamID: 1 }
  map[1][2].groundTypeID = 3
  map[0][2].groundTypeID = 1
  map[2][1].groundTypeID = 4
  map[2][2].groundTypeID = 1
  map[2][2].buildingID = 3
  const game = createGame(map)
  const reachable = reachableCells(game, { row: 1, column: 1 })
  const includes = (row: number, column: number) => reachable.some((cell) => cell.row === row && cell.column === column)
  assert(includes(1, 2), 'forest should be reachable')
  assert(includes(2, 2), 'bridge over water should be reachable')
  assert(!includes(0, 2), 'unbridged water must block movement')
  assert(!includes(2, 1), 'mountains must block movement')
  assert(!includes(0, 1) && !includes(1, 4), 'units must block movement')

  const detour = field(3, 5)
  detour[1][0].unit = { unitID: 0, teamID: 0 }
  detour[1][4].unit = { unitID: 0, teamID: 1 }
  detour[0][1].groundTypeID = 4
  detour[1][1].groundTypeID = 4
  assert(!moveUnit(createGame(detour), { row: 1, column: 0 }, { row: 1, column: 2 }), 'a four-step detour cannot be treated as two steps')
})

test('each unit type attacks at its maximum Manhattan range, but not beyond it', () => {
  for (const [unitID, range, damage] of [[0, 1, 4], [1, 3, 3], [2, 5, 2]] as [UnitID, number, number][]) {
    const far = field(1, 7)
    far[0][0].unit = { unitID, teamID: 0 }
    far[0][range + 1].unit = { unitID: 0, teamID: 1 }
    assert(!attack(createGame(far), { row: 0, column: 0 }, { row: 0, column: range + 1 }), `type ${unitID} attacked beyond range`)

    const atRange = field(1, 7)
    atRange[0][0].unit = { unitID, teamID: 0 }
    atRange[0][range].unit = { unitID: 0, teamID: 1 }
    const game = createGame(atRange)
    assert(attack(game, { row: 0, column: 0 }, { row: 0, column: range }), `type ${unitID} could not attack at range`)
    assert(game.map[0][range].unit?.health === 12 - damage, `type ${unitID} dealt incorrect damage`)
  }

  const diagonal = field(2, 2)
  diagonal[0][0].unit = { unitID: 0, teamID: 0 }
  diagonal[1][1].unit = { unitID: 0, teamID: 1 }
  assert(!attack(createGame(diagonal), { row: 0, column: 0 }, { row: 1, column: 1 }), 'diagonal cells are not adjacent')
})

test('attacks ignore intervening terrain and reject friendly or out-of-turn actions', () => {
  const map = field(1, 4)
  map[0][0].unit = { unitID: 1, teamID: 0 }
  map[0][1].groundTypeID = 4
  map[0][2].unit = { unitID: 0, teamID: 1 }
  map[0][3].unit = { unitID: 0, teamID: 0 }
  const game = createGame(map)
  assert(!attack(game, { row: 0, column: 2 }, { row: 0, column: 0 }), 'enemy cannot attack during player turn')
  assert(!attack(game, { row: 0, column: 0 }, { row: 0, column: 3 }), 'friendly fire must fail')
  assert(attack(game, { row: 0, column: 0 }, { row: 0, column: 2 }), 'mountain should not block an attack')
})

test('units can move and attack in either order, but cannot attack twice', () => {
  const map = field(1, 5)
  map[0][0].unit = { unitID: 1, teamID: 0 }
  map[0][3].unit = { unitID: 0, teamID: 1 }
  const game = createGame(map)
  assert(attack(game, { row: 0, column: 0 }, { row: 0, column: 3 }), 'first attack failed')
  assert(!attack(game, { row: 0, column: 0 }, { row: 0, column: 3 }), 'second attack must fail')
  assert(moveUnit(game, { row: 0, column: 0 }, { row: 0, column: 1 }), 'unit should still move after attacking')

  const game2 = createGame(map)
  assert(moveUnit(game2, { row: 0, column: 0 }, { row: 0, column: 1 }), 'move failed')
  assert(attack(game2, { row: 0, column: 1 }, { row: 0, column: 3 }), 'unit should still attack after moving')
})

test('invalid actions leave the unit free to make a legal move and attack', () => {
  const map = field(2, 5)
  map[0][0].unit = { unitID: 1, teamID: 0 }
  map[0][4].unit = { unitID: 0, teamID: 1 }
  map[1][0].groundTypeID = 4
  const game = createGame(map)
  assert(!moveUnit(game, { row: 0, column: 4 }, { row: 1, column: 4 }), 'enemy cannot move during player turn')
  assert(!moveUnit(game, { row: 0, column: 0 }, { row: 1, column: 0 }), 'mountain move should fail')
  assert(!attack(game, { row: 0, column: 0 }, { row: 0, column: 4 }), 'out-of-range attack should fail')
  assert(moveUnit(game, { row: 0, column: 0 }, { row: 0, column: 1 }), 'invalid move consumed movement')
  assert(attack(game, { row: 0, column: 1 }, { row: 0, column: 4 }), 'invalid attack consumed attack')
})

test('defeating the last enemy ends the match and prevents further actions', () => {
  const map = field(1, 3)
  map[0][0].unit = { unitID: 0, teamID: 0 }
  map[0][1].unit = { unitID: 0, teamID: 1 }
  const game = createGame(map)
  game.map[0][1].unit!.health = 4
  assert(attack(game, { row: 0, column: 0 }, { row: 0, column: 1 }), 'lethal attack failed')
  assert(game.map[0][1].unit === null && game.winner === 0, 'player victory should remove the last enemy')
  assert(!moveUnit(game, { row: 0, column: 0 }, { row: 0, column: 1 }), 'movement after victory must fail')
})

test('both teams can cross the example bridge from either bank', () => {
  const playerMap = createExampleMap()
  for (const cell of playerMap.flat()) cell.unit = null
  playerMap[9][9].unit = { unitID: 0, teamID: 0 }
  playerMap[19][0].unit = { unitID: 0, teamID: 1 }
  const playerGame = createGame(playerMap)
  assert(moveUnit(playerGame, { row: 9, column: 9 }, { row: 9, column: 12 }), 'player cannot enter and cross the bridge')
  assert(endTurn(playerGame), 'player could not end turn')
  runEnemyTurn(playerGame)
  assert(moveUnit(playerGame, { row: 9, column: 12 }, { row: 9, column: 13 }), 'player cannot leave bridge on opposite bank')

  const enemyMap = createExampleMap()
  for (const cell of enemyMap.flat()) cell.unit = null
  enemyMap[0][19].unit = { unitID: 0, teamID: 0 }
  enemyMap[9][13].unit = { unitID: 0, teamID: 1 }
  const enemyGame = createGame(enemyMap)
  assert(endTurn(enemyGame), 'player could not end turn')
  assert(moveUnit(enemyGame, { row: 9, column: 13 }, { row: 9, column: 10 }), 'enemy cannot enter and cross the bridge')
  runEnemyTurn(enemyGame)
  assert(endTurn(enemyGame), 'next enemy turn did not start')
  assert(moveUnit(enemyGame, { row: 9, column: 10 }, { row: 9, column: 9 }), 'enemy cannot leave bridge on opposite bank')
})

test('ending the player turn lets the enemy attack, then refreshes player actions', () => {
  const map = field(1, 4)
  map[0][0].unit = { unitID: 1, teamID: 0 }
  map[0][2].unit = { unitID: 1, teamID: 1 }
  const game = createGame(map)
  assert(attack(game, { row: 0, column: 0 }, { row: 0, column: 2 }), 'player attack failed')
  assert(endTurn(game) && game.turn === 1, 'enemy turn did not start')
  assert(!endTurn(game), 'player cannot end the enemy turn')
  runEnemyTurn(game)
  assert(Number(game.turn) === 0, 'enemy turn did not end')
  assert(game.map[0][0].unit?.health === 7, 'enemy did not attack in range')
  assert(game.map[0][2].unit?.health === 7, 'enemy moved instead of attacking in range')
  assert(attack(game, { row: 0, column: 0 }, { row: 0, column: 2 }), 'player attack did not refresh')
})

test('enemy moves up to three cells and attacks after moving into range', () => {
  const map = field(1, 5)
  map[0][0].unit = { unitID: 0, teamID: 1 }
  map[0][4].unit = { unitID: 0, teamID: 0 }
  const game = createGame(map)
  assert(endTurn(game), 'enemy turn did not start')
  runEnemyTurn(game)
  assert(game.map[0][3].unit?.teamID === 1, 'enemy did not move three cells')
  assert(game.map[0][4].unit?.health === 8, 'enemy did not attack after moving')
  assert(game.turn === 0, 'enemy turn did not finish')
})

test('enemy routes around impassable terrain and waits when no path exists', () => {
  const map = field(3, 5)
  map[1][0].unit = { unitID: 0, teamID: 1 }
  map[1][4].unit = { unitID: 0, teamID: 0 }
  map[1][1].groundTypeID = 4
  const game = createGame(map)
  assert(endTurn(game), 'enemy turn did not start')
  runEnemyTurn(game)
  assert(game.map[1][1].unit === null, 'enemy entered a mountain')
  assert(game.map[0][2].unit?.teamID === 1 || game.map[2][2].unit?.teamID === 1, 'enemy did not take the detour')
  assert(endTurn(game), 'second enemy turn did not start')
  runEnemyTurn(game)
  assert(game.map[1][4].unit?.health === 8, 'enemy did not finish its detour and attack')

  const blocked = field(1, 3)
  blocked[0][0].unit = { unitID: 0, teamID: 1 }
  blocked[0][1].groundTypeID = 1
  blocked[0][2].unit = { unitID: 0, teamID: 0 }
  const blockedGame = createGame(blocked)
  assert(endTurn(blockedGame), 'enemy turn did not start')
  runEnemyTurn(blockedGame)
  assert(blockedGame.turn === 0 && blockedGame.map[0][0].unit?.teamID === 1, 'blocked enemy should wait and end turn')
})

test('match setup and enemy attacks produce explicit results', () => {
  const empty = createGame(field(1, 1))
  assert(empty.winner === 'draw' && !endTurn(empty), 'empty setup should end without a winner')
  const map = field(1, 2)
  map[0][0].unit = { unitID: 0, teamID: 0 }
  map[0][1].unit = { unitID: 0, teamID: 1 }
  const game = createGame(map)
  game.map[0][0].unit!.health = 4
  assert(endTurn(game), 'enemy turn did not start')
  runEnemyTurn(game)
  assert(game.winner === 1 && game.map[0][0].unit === null, 'last player death should produce enemy victory')
})
