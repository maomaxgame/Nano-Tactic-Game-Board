import * as engine from './game.js'
import { chooseCell } from './interaction.js'
import type { Cell } from './map.js'
import type { Game, Position } from './game.js'

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}
let failures = 0
function test(name: string, run: () => void) {
  try { run(); console.log(`✓ ${name}`) }
  catch (error) { failures++; console.error(`✗ ${name}: ${error instanceof Error ? error.message : String(error)}`) }
}
const p = (row: number, column: number): Position => ({ row, column })
function field(rows = 7, columns = 12): Cell[][] {
  const map: Cell[][] = Array.from({ length: rows }, () => Array.from({ length: columns }, () => ({ groundTypeID: 2, buildingID: 0, unit: null })))
  map[3][0].unit = { unitID: 0, teamID: 0 }
  map[3][columns - 1].unit = { unitID: 0, teamID: 1 }
  return map
}

test('every player role rejects direct and input attacks before movement without spending anything', () => {
  for (const unitID of [0, 1, 2, 3, 4] as const) {
    const map = field()
    map[3][0].unit!.unitID = unitID
    map[3][1].unit = { unitID: 0, teamID: 1 }
    const game = engine.createGame(map, () => 0)
    const before = JSON.stringify(game)
    assert(engine.attackForecast(game, p(3, 0), p(3, 1)) !== null, 'geometry forecast stays available')
    assert(engine.attackOutcome(game, p(3, 0), p(3, 1)) === null, 'engine must reject premature attack')
    for (const explicit of [false, true]) {
      const result = chooseCell(game, p(3, 0), p(3, 1), explicit)
      assert(result.effect?.kind === 'failure' && result.selected?.column === 0, 'ordinary, Shift and keyboard attack must require movement')
    }
    assert(JSON.stringify(game) === before, 'rejected actions preserve health, flags and intents')
  }
})

test('clicking the selected cell validates staying and undo restores the movement phase', () => {
  const game = engine.createGame(field(), () => 0)
  const unit = game.map[3][0].unit!
  game.map[3][0].fireUntilRound = 3
  const health = unit.health
  const stayed = chooseCell(game, p(3, 0), p(3, 0))
  assert(stayed.effect?.kind === 'move' && stayed.selected?.column === 0, 'own-cell click validates instead of deselecting')
  assert(unit.moved && !unit.attacked && unit.health === health, 'staying consumes movement without new fire contact')
  assert(game.map[3][0].unit === unit && stayed.effect.path.length === 0, 'stationary movement preserves identity and position')
  assert(engine.canUndoMovement(game), 'stationary movement can be undone before acting')
  assert(engine.undoLastMovement(game)?.to.column === 0 && !unit.moved, 'undo restores movement phase in place')
  assert(!engine.canUndoMovement(game), 'stationary history is consumed once')
})

test('selection and rejected movement cannot unlock a shot, and validated movement survives reselection', () => {
  const map = field()
  map[3][0].unit!.unitID = 2
  map[4][0].unit = { unitID: 0, teamID: 0 }
  const game = engine.createGame(map, () => 0)
  const unit = game.map[3][0].unit!
  chooseCell(game, p(3, 0), p(0, 0))
  assert(!unit.moved && engine.attackOutcome(game, p(3, 0), p(3, 2)) === null, 'invalid movement cannot unlock firing')
  assert(chooseCell(game, p(3, 0), p(2, 0)).effect?.kind === 'move', 'normal movement stays available')
  const other = chooseCell(game, p(2, 0), p(4, 0)).selected
  const again = chooseCell(game, other, p(2, 0)).selected
  assert(again?.row === 2 && unit.moved && !unit.attacked, 'switching units preserves completed movement')
  assert(engine.attack(game, p(2, 0), p(2, 2)), 'movement permits free grenade aim')
  assert(!engine.canUndoMovement(game) && unit.attacked, 'committed action locks that movement')
})

test('a surrounded player still has stationary movement available', () => {
  const map = field()
  for (const position of [p(2, 0), p(4, 0), p(3, 1)]) map[position.row][position.column].groundTypeID = 4
  const game = engine.createGame(map, () => 0)
  assert(engine.reachableCells(game, p(3, 0)).length === 0, 'no other destination is reachable')
  assert(engine.hasAvailableActions(game), 'staying remains an available movement action')
  assert(engine.moveUnit(game, p(3, 0), p(3, 0)), 'surrounded unit can validate staying')
})

test('availability requires a reachable destination or a legal action from the current tile', () => {
  const map = field()
  const from = p(3, 0)
  for (const { row, column } of [p(2, 0), p(4, 0), p(3, 1)]) map[row][column].groundTypeID = 4
  const game = engine.createGame(map, () => 0)
  assert(!engine.canUnitStillAct(game, from), 'a trapped Cutter cannot do anything by staying')
  game.map[2][0].groundTypeID = 2
  assert(engine.canUnitStillAct(game, from), 'a legal step alone is enough')
  game.map[2][0].groundTypeID = 4
  game.map[3][1].unit = game.map[3][11].unit
  game.map[3][11].unit = null
  assert(engine.canUnitStillAct(game, from), 'a trapped Cutter can stay and attack its neighbor')
  assert(engine.moveUnit(game, from, from) && engine.canUnitStillAct(game, from), 'adjacent attack stays available after movement')
  assert(engine.attack(game, from, p(3, 1)), 'commit the legal attack')
  assert(!engine.canUnitStillAct(game, from), 'spent unit is unavailable')
})

test('a Medic with no movement left can act only if it has a legal target', () => {
  const map = field()
  map[3][0].unit!.unitID = 4
  const game = engine.createGame(map, () => 0)
  const from = p(3, 0)
  const medic = game.map[3][0].unit!
  assert(engine.moveUnit(game, from, from), 'validate movement before healing')
  assert(!engine.canUnitStillAct(game, from), 'full health with no other target leaves no action')
  medic.health--
  assert(engine.canUnitStillAct(game, from), 'an injured Medic can heal itself')
  assert(engine.endTurn(game) && !engine.canUnitStillAct(game, from), 'voluntary end turn clears availability')
})

// Catches per-camp stat drift and the previous fixed three-cell movement budget.
test('both camps construct full health and move exactly their own role budget', () => {
  for (const teamID of [0, 1] as const) for (const [unitID, health, movement] of [[0, 5, 5], [1, 7, 3], [2, 6, 2], [3, 10, 4], [4, 4, 3]] as const) {
    const map = field()
    map[3][0].unit = { unitID, teamID }
    map[3][11].unit = { unitID: 0, teamID: teamID === 0 ? 1 : 0 }
    const game = engine.createGame(map, () => 0)
    game.turn = teamID
    assert(game.map[3][0].unit?.health === health, `${teamID}/${unitID}: full health`)
    assert(engine.movementPath(game, p(3, 0), p(3, movement)).length === movement, `${teamID}/${unitID}: exact movement`)
    assert(!engine.moveUnit(game, p(3, 0), p(3, movement + 1)), `${teamID}/${unitID}: no excess movement`)
    assert(engine.moveUnit(game, p(3, 0), p(3, movement)), `${teamID}/${unitID}: legal move`)
  }
})

test('empty grenade aim damages adjacent units and ignites forest without stealing movement clicks', () => {
  const map = field()
  map[3][0].unit!.unitID = 2
  map[3][2].groundTypeID = 3
  map[3][3].unit = { unitID: 0, teamID: 1 }
  const game = engine.createGame(map, () => 0)
  if (game.turn === 0) assert(engine.moveUnit(game, p(3, 0), p(3, 0)), 'validate stationary movement before combat')
  const before = JSON.stringify(game)
  const preview = engine.attackForecast(game, p(3, 0), p(3, 2))
  assert(preview?.effects.some(effect => effect.position.column === 3 && effect.damage === 1), 'empty center has adjacent blast damage')
  assert(JSON.stringify(game) === before, 'forecast stays immutable')
  const moving = engine.createGame(map, () => 0)
  assert(chooseCell(moving, p(3, 0), p(2, 0)).effect?.kind === 'move', 'ordinary empty click moves')
  assert(chooseCell(game, p(3, 0), p(3, 2), true).effect?.kind === 'attack', 'explicit empty aim attacks')
  assert(game.map[3][2].fireUntilRound === 3 && game.map[3][3].unit?.health === 4, 'empty forest ignites and neighbor loses one')
  const distant = engine.createGame(map, () => 0)
  assert(engine.attackForecast(distant, p(3, 0), p(3, 6)) === null, 'grenade retains finite range')
})

test('Rifle follows a cardinal direction to edge and stops at the first unit, building or mountain', () => {
  for (const blocker of ['ally', 'enemy', 'building', 'mountain', 'forest', 'empty']) {
    const map = field()
    map[3][0].unit!.unitID = 1
    if (blocker === 'ally' || blocker === 'enemy') map[3][7].unit = { unitID: 0, teamID: blocker === 'ally' ? 0 : 1 }
    if (blocker === 'building') map[3][7].buildingID = 1
    if (blocker === 'mountain') map[3][7].groundTypeID = 4
    if (blocker === 'forest') map[3][7].groundTypeID = 3
    const game = engine.createGame(map, () => 0)
    assert(engine.attackForecast(game, p(3, 0), p(2, 1)) === null, 'diagonal aim is illegal')
    if (game.turn === 0) assert(engine.moveUnit(game, p(3, 0), p(3, 0)), 'validate stationary movement before combat')
    const forecast = engine.attackForecast(game, p(3, 0), p(3, 1))
    assert(forecast?.impact?.column === (['forest', 'empty'].includes(blocker) ? 11 : 7), `${blocker}: ray continues past aimed empty cell`)
    assert(JSON.stringify(engine.attackOutcome(game, p(3, 0), p(3, 1))) === JSON.stringify(forecast), 'forecast and shot agree')
    assert(game.map[3][11].unit?.health === (['forest', 'empty'].includes(blocker) ? 2 : 5), 'first obstacle stops damage')
    if (blocker === 'building') assert(game.map[3][7].buildingHealth === 1, 'building takes first hit')
  }
  const map = field()
  map[3][0].unit!.unitID = 1
  map[3][7].unit = { unitID: 0, teamID: 1 }
  const lethal = engine.createGame(map, () => 0)
  lethal.map[3][7].unit!.health = 1
  assert(engine.moveUnit(lethal, p(3, 0), p(3, 0)), 'validate lethal shot movement')
  engine.attack(lethal, p(3, 0), p(3, 11))
  assert(lethal.map[3][7].unit === null && lethal.map[3][11].unit?.health === 5, 'lethal hit never penetrates')
})

test('collision protects the pushing camps blocker and damages same-camp victims symmetrically', () => {
  for (const teamID of [0, 1] as const) for (const sameCamp of [false, true]) {
    const map = field()
    map[3][0].unit = null
    map[3][1].unit = { unitID: 3, teamID }
    map[3][2].unit = { unitID: 0, teamID: teamID === 0 ? 1 : 0 }
    map[3][3].unit = { unitID: 0, teamID: sameCamp ? (teamID === 0 ? 1 : 0) : teamID }
    const game = engine.createGame(map, () => 0)
    game.turn = teamID
    if (game.turn === 0) assert(engine.moveUnit(game, p(3, 1), p(3, 1)), 'validate stationary movement before combat')
    const before = JSON.stringify(game)
    const forecast = engine.attackForecast(game, p(3, 1), p(3, 2))
    assert(JSON.stringify(game) === before, 'collision forecast is immutable')
    assert(JSON.stringify(engine.attackOutcome(game, p(3, 1), p(3, 2))) === JSON.stringify(forecast), 'collision forecast equals action')
    assert(game.map[3][2].unit?.health === (sameCamp ? 4 : 3), 'pushed enemy loses two HP against the attacker ally, otherwise one')
    assert(game.map[3][3].unit?.health === (sameCamp ? 4 : 5), 'blocker immunity follows pushing camp')
  }
})

test('ranged explicit ally and building aim stays separate from ordinary ally selection', () => {
  for (const unitID of [1, 2] as const) for (const targetKind of ['ally', 'building'] as const) {
    const map = field()
    map[3][0].unit!.unitID = unitID
    if (targetKind === 'ally') map[3][2].unit = { unitID: 0, teamID: 0 }
    else map[3][2].buildingID = 1
    const game = engine.createGame(map, () => 0)
    if (game.turn === 0) assert(engine.moveUnit(game, p(3, 0), p(3, 0)), 'validate stationary movement before combat')
    const before = JSON.stringify(game)
    if (targetKind === 'ally') {
      const selection = chooseCell(game, p(3, 0), p(3, 2))
      assert(selection.effect === null && selection.selected?.column === 2 && JSON.stringify(game) === before, 'normal ally click selects without firing')
    }
    assert(chooseCell(game, p(3, 0), p(3, 2), true).effect?.kind === 'attack', 'explicit allied or building aim fires')
    if (targetKind === 'ally') assert(game.map[3][2].unit?.health === (unitID === 1 ? 2 : 3), 'explicit allied hit uses actual role damage')
    else assert(game.map[3][2].buildingHealth === (unitID === 1 ? 1 : 2), 'building aim uses actual role damage')
  }
})

type DeploymentAPI = {
  createGame: (map: Cell[][], random: () => number, deployment: boolean) => Game & { phase: string }
  deploymentCells?: (game: Game) => Position[]
  deployUnit?: (game: Game, from: Position, to: Position) => boolean
  startBattle?: (game: Game) => boolean
}
const deployment = engine as unknown as DeploymentAPI
function setup(map = field()) {
  const game = deployment.createGame(map, () => 0, true)
  const players = map.flatMap((cells, row) => cells.flatMap((cell, column) => cell.unit?.teamID === 0 ? [{ row, column, unitID: cell.unit.unitID }] : []))
    .sort((a, b) => a.unitID - b.unitID)
  for (const position of players) assert(engine.deployUnit(game, null, position), 'deploy authored fixture before testing repositioning and opening')
  return game
}

test('deployment is reusable validated placement without combat actions, damage or undo history', () => {
  const map = field()
  map[0][0].groundTypeID = 4
  map[0][1].groundTypeID = 1
  map[1][1].unit = { unitID: 1, teamID: 0 }
  map[3][1].unit = { unitID: 0, teamID: 1 }
  map[2][1].groundTypeID = 1
  map[2][1].buildingID = 3
  const game = setup(map)
  assert(game.phase === 'deployment', 'explicit setup starts deployment')
  assert(deployment.deploymentCells && deployment.deployUnit, 'placement API exists')
  const cells = deployment.deploymentCells(game)
  assert(cells.some(cell => cell.row === 2 && cell.column === 1), 'bridge is traversable')
  assert(cells.every(cell => cell.column < 3 && game.map[cell.row][cell.column].unit?.teamID !== 1 && game.map[cell.row][cell.column].groundTypeID !== 4), 'zone is left ceil(width/4), allied or empty and traversable')
  const unit = game.map[3][0].unit!
  for (const invalid of [p(0, 0), p(0, 1), p(0, 3), p(-1, 0), p(99, 0)]) assert(!deployment.deployUnit(game, p(3, 0), invalid), 'reject invalid deployment destination')
  assert(!deployment.deployUnit(game, p(3, 11), p(1, 0)), 'enemy cannot be deployed')
  assert(!engine.moveUnit(game, p(3, 0), p(4, 0)) && !engine.attack(game, p(3, 0), p(3, 1)) && !engine.endTurn(game), 'combat is locked')
  assert(!engine.canUndoMovement(game) && engine.undoLastMovement(game) === null, 'undo is locked')
  game.map[2][0].fireUntilRound = 3
  assert(deployment.deployUnit(game, p(3, 0), p(2, 0)) && deployment.deployUnit(game, p(2, 0), p(4, 2)), 'free reposition works repeatedly')
  assert(game.map[4][2].unit === unit && unit.health === 5 && !unit.moved && !unit.attacked && unit.burnUntilRound === undefined && !game.movementHistory.length, 'deployment preserves identity, health and actions')
  const ally = game.map[1][1].unit
  assert(deployment.deployUnit(game, p(4, 2), p(1, 1)) && game.map[1][1].unit === unit && game.map[4][2].unit === ally, 'occupied allied destinations exchange both units')
})

test('startBattle repositions enemies and announces actions before player turn one without advancing clocks', () => {
  const map = field()
  map[3][11].unit = null
  map[3][5].unit = { unitID: 1, teamID: 1 }
  map[0][11].buildingID = 2
  const game = setup(map)
  assert(deployment.deployUnit && deployment.startBattle, 'start API exists')
  assert(deployment.deployUnit(game, p(3, 0), p(2, 0)), 'change deployment row')
  assert(game.enemyIntents[0].offset === null, 'deployment forecasts must update before confirmation')
  const wave = JSON.stringify(game.mission)
  game.map[3][5].unit!.moved = true
  game.map[3][5].unit!.attacked = true
  game.map[1][0].fireUntilRound = 2
  game.map[2][0].unit!.burnUntilRound = 1
  assert(deployment.startBattle(game) && game.phase === 'opening' && game.turn === 1, 'confirmation starts enemy opening')
  assert(!deployment.startBattle(game), 'confirmation runs once')
  assert(!game.map[3][5].unit!.moved && !game.map[3][5].unit!.attacked, 'confirmation refreshes enemy actions')
  const before = JSON.stringify(game)
  engine.enemyAttackPreviews(game)
  assert(JSON.stringify(game) === before, 'opening previews stay immutable')
  assert(game.enemyIntents[0].offset === null, 'opening replans after deployment removes old rifle alignment')
  const actions = Array.from(engine.enemyTurnActions(game, () => 0))
  assert(actions.some(action => action.kind === 'move'), 'enemy repositions in opening')
  assert(actions.every(action => action.kind === 'move'), 'opening resolves movement only')
  assert(String(game.phase) === 'battle' && Number(game.turn) === 0 && game.playerTurn === 1 && game.completedRounds === 0, 'first playable turn remains one')
  assert(JSON.stringify(game.mission) === wave && game.map[1][0].fireUntilRound === 2 && game.map[2][0].unit!.health === 5 && game.map[2][0].unit!.burnUntilRound === 1, 'opening preserves wave clocks, forest expiry and burn ticks')
  assert(!game.map[2][0].unit!.moved && !game.map[2][0].unit!.attacked, 'player actions ready after opening')
})

test('every enemy role waits for the player before attacking or pushing even a one-health ally', () => {
  for (const unitID of [0, 1, 2, 3, 4] as const) {
    const map = field()
    map[3][11].unit = null
    map[3][1].unit = { unitID, teamID: 1 }
    const game = setup(map), player = game.map[3][0].unit!
    player.health = 1
    assert(engine.startBattle(game), 'confirm deployment')
    const actions = Array.from(engine.enemyTurnActions(game, () => 0))
    assert(actions.every(action => action.kind === 'move'), `role ${unitID}: no opening attack or push`)
    assert(game.map[3][0].unit === player && player.health === 1 && game.winner === null, `role ${unitID}: ally stays alive in chosen cell`)
    assert(game.phase === 'battle' && game.turn === 0 && !player.moved && !player.attacked, `role ${unitID}: player gets a full first turn`)
    assert(game.enemyIntents.some(intent => intent.offset !== null && !intent.resolved), `role ${unitID}: next action is announced`)
  }
})

test('opening preserves buildings and forest then the first normal enemy turn executes its forecast', () => {
  const map = field()
  map[3][11].unit = null
  map[3][5].unit = { unitID: 2, teamID: 1 }
  map[3][2].buildingID = 2
  map[3][1].groundTypeID = 3
  map[3][2].groundTypeID = 3
  const game = setup(map), player = game.map[3][0].unit!
  const terrain = () => JSON.stringify(game.map.map(row => row.map(cell => [cell.groundTypeID, cell.buildingHealth, cell.fireUntilRound])))
  const before = terrain(), mission = JSON.stringify(game.mission)
  assert(engine.startBattle(game), 'confirm grenade fixture')
  const opening = Array.from(engine.enemyTurnActions(game, () => 0))
  assert(opening.every(action => action.kind === 'move') && terrain() === before && player.health === 5, 'opening cannot damage structures, ignite forest or hurt player')
  assert(JSON.stringify(game.mission) === mission && !game.completedRounds && game.playerTurn === 1, 'opening preserves mission clocks')
  const state = JSON.stringify(game)
  const forecast = engine.enemyAttackPreviews(game).find(preview => preview.status === 'attack')
  assert(forecast?.outcome && JSON.stringify(game) === state, 'first player sees a read-only next-action forecast')
  assert(engine.endTurn(game), 'player can finish responding to forecast')
  const action = engine.enemyTurnActions(game, () => 0).next().value
  assert(action?.kind === 'attack' && JSON.stringify(action.outcome) === JSON.stringify(forecast.outcome), 'next enemy turn executes the advertised action')
})

test('invalid placements cannot confirm and a terminal attack waits until after the first player turn', () => {
  assert(deployment.startBattle, 'start API exists')
  const invalid = setup()
  const unit = invalid.map[3][0].unit
  invalid.map[3][0].unit = null
  invalid.map[3][4].unit = unit
  assert(!deployment.startBattle(invalid) && invalid.phase === 'deployment', 'reject player outside deployment zone')
  const game = setup()
  game.map[3][11].unit!.unitID = 1
  game.map[3][0].unit!.health = 1
  assert(deployment.startBattle(game), 'valid placement confirms')
  const opening = Array.from(engine.enemyTurnActions(game))
  assert(opening.every(action => action.kind === 'move') && game.winner === null && game.map[3][0].unit?.health === 1, 'lethal attack is only announced during opening')
  assert(engine.endTurn(game), 'player gets control before lethal attack')
  const actions = Array.from(engine.enemyTurnActions(game))
  assert(actions.length === 1 && actions[0].kind === 'attack' && game.winner === 1 && game.completedRounds === 0 && game.playerTurn === 1, 'terminal normal attack still stops immediately without survival progress')
})

test('a Pusher can plant its shield after confirming it will stay in place', () => {
  const map = field()
  const position = p(3, 0)
  map[3][0].unit = { unitID: 3, teamID: 0 }
  const game = engine.createGame(map, () => 0)
  const actor = game.map[3][0].unit!
  const selection = chooseCell(game, null, position)
  assert(selection.selected && !actor.moved && !actor.shieldActive, 'selection leaves both phases available')
  const stay = chooseCell(game, selection.selected, position)
  assert(stay.effect?.kind === 'move' && !stay.effect.path.length && !actor.attacked, 'confirming the current tile spends movement only')
  assert(engine.canUnitStillAct(game, position) && engine.hasAvailableActions(game), 'shield is available even without a push target')
  const shield = chooseCell(game, stay.selected, position)
  assert(shield.effect?.kind === 'shield' && actor.attacked && actor.shieldActive, 'the next click plants the shield and spends the action')
  assert(game.map[3][0].unit === actor && engine.shieldCharges(actor) === 2, 'planting in place preserves the tile and spends one use')
})

test('a moving Pusher can plant three shields, one action per plant', () => {
  const map = field()
  map[3][0].unit = { unitID: 3, teamID: 0 }
  map[0][0].unit = { unitID: 3, teamID: 0 }
  for (const [row, column] of [[2, 11], [3, 10], [4, 11]]) map[row][column].groundTypeID = 4
  const game = engine.createGame(map, () => 0)
  let from = p(3, 0)
  const actor = game.map[3][0].unit!
  chooseCell(game, from, from)
  assert(engine.undoLastMovement(game), 'undo the stationary movement')
  for (let turn = 0; turn < 3; turn++) {
    const to = p(3, 1 - from.column)
    assert(engine.moveUnit(game, from, to) && engine.canUnitStillAct(game, to), 'shield is available even without a push target')
    assert(chooseCell(game, to, to).effect?.kind === 'shield' && actor.attacked, 'planting spends the action')
    assert(!engine.canUndoMovement(game), 'planting commits the movement')
    assert(engine.endTurn(game), 'finish the player turn')
    engine.runEnemyTurn(game, () => 0)
    assert(!actor.shieldActive, 'the shield ends at the beginning of the next player turn')
    from = to
  }
  const to = p(3, 1 - from.column)
  assert(engine.moveUnit(game, from, to) && !engine.canUnitStillAct(game, to), 'a fourth plant is unavailable')
  const exhausted = chooseCell(game, to, to)
  assert(exhausted.effect?.kind === 'failure' && exhausted.selected?.column === to.column && !actor.attacked, 'an exhausted attempt gives feedback without spending the action')
  const neighbor = p(4, to.column)
  game.map[neighbor.row][neighbor.column].unit = { unitID: 0, teamID: 1, health: 5, moved: false, attacked: false }
  assert(chooseCell(game, to, neighbor).effect?.kind === 'attack', 'the unused action can still push a neighbor')
  assert(engine.moveUnit(game, p(0, 0), p(0, 1)) && engine.canUnitStillAct(game, p(0, 1)), 'the second Pusher retains its own uses')
  const next = engine.createGame(map, () => 0)
  assert(engine.moveUnit(next, p(3, 0), p(3, 1)) && engine.canUnitStillAct(next, p(3, 1)), 'the next battle restores shield availability')
})

test('a planted shield preserves the directional collision rules', () => {
  for (const [attacker, shieldIsTarget, shieldTeam, expectedLoss] of [
    [0, true, 0, 0], [0, false, 0, 5], [3, false, 0, 2], [3, false, 1, 2],
  ] as const) {
    const map = field()
    map[3][11].unit = null
    map[3][0].unit = null
    const pushFrom = p(3, 3), pushed = p(3, 4), blocked = p(3, 5)
    const anchor = shieldIsTarget ? pushed : blocked
    const attackTeam = expectedLoss === 2 ? shieldTeam : shieldTeam === 0 ? 1 : 0
    const pushedTeam = attackTeam === 0 ? 1 : 0
    map[3][3].unit = { unitID: attacker, teamID: attackTeam }
    if (shieldIsTarget) map[3][5].unit = { unitID: 0, teamID: shieldTeam }
    else map[3][4].unit = { unitID: 0, teamID: pushedTeam }
    map[2][anchor.column].unit = { unitID: 3, teamID: shieldTeam }
    const game = engine.createGame(map, () => 0)
    game.turn = shieldTeam
    assert(engine.moveUnit(game, p(2, anchor.column), anchor), 'the Pusher can move into position')
    assert(engine.plantShield(game, anchor), 'the Pusher can plant after the move')
    const tank = game.map[anchor.row][anchor.column].unit!
    const targetUnit = game.map[pushed.row][pushed.column].unit!
    if (!shieldIsTarget) targetUnit.health = 8
    const tankHealth = tank.health, targetHealth = targetUnit.health
    game.turn = attackTeam
    if (attackTeam === 0) assert(engine.moveUnit(game, pushFrom, pushFrom), 'player confirms the movement phase before pushing')
    const forecast = engine.attackForecast(game, pushFrom, pushed)
    assert(forecast?.push?.blocked && tank.health === tankHealth, 'forecast preserves the board and blocks the push')
    assert(forecast.damage === expectedLoss, 'forecast predicts the exact loss of the pushed unit')
    const resolved = engine.attackOutcome(game, pushFrom, pushed)
    assert(JSON.stringify(resolved) === JSON.stringify(forecast), 'preview matches committed attack')
    assert(game.map[anchor.row][anchor.column].unit === tank && tank.health === tankHealth, 'the Pusher stays anchored and takes zero damage')
    assert(game.map[pushed.row][pushed.column].unit === targetUnit && targetUnit.health === targetHealth - forecast.damage, 'only the non-protected pushed unit can take damage')
    if (shieldIsTarget) assert(game.map[blocked.row][blocked.column].unit?.health === 5, 'a canceled push leaves the nearby allied unit unharmed')
  }
})

test('Medic healing and lethal poison still resolve on an anchored Pusher', () => {
  const map = field()
  map[3][0].unit = { unitID: 3, teamID: 0 }
  map[4][1].unit = { unitID: 4, teamID: 0 }
  map[3][2].unit = { unitID: 4, teamID: 1 }
  const game = engine.createGame(map, () => 0)
  const anchor = p(3, 1)
  const tank = game.map[3][0].unit!
  tank.health = 3
  assert(engine.moveUnit(game, p(3, 0), anchor) && engine.plantShield(game, anchor), 'the Pusher can enter tank mode')
  assert(engine.moveUnit(game, p(4, 1), p(4, 1)), 'Medic stays and acts')
  assert(engine.attackOutcome(game, p(4, 1), anchor)?.effects[0]?.healing === 2, 'healing can target the active shield')
  assert(engine.endTurn(game), 'shield stays active for the enemy turn')
  assert(engine.attackOutcome(game, p(3, 2), anchor)?.effects[0]?.cause === 'poison-apply', 'opposing Medic can apply poison')
  tank.poisonDamage = tank.health
  delete tank.lastPoisonRound
  const tick = engine.enemyTurnActions(game, () => 0).next().value
  assert(tick?.kind === 'poison' && tick.defeated && !game.map[3][1].unit, 'the regular poison tick can defeat the protected unit')
})

if (failures) throw new Error(`${failures} tactical flow checks failed`)
