import * as engine from './game.js'
import { attackForecast, attackOutcome, createGame as createBalancedGame, endTurn, enemyAttackPreviews, enemyTurnActions, moveUnit, undoLastMovement, type Game, type GameCell, type GameUnit, type Position, type StrikeEffect, type EnemyAction } from './game.js'
import type { Cell } from './map.js'

// These combat scenarios use authored health to isolate their original damage assertions.
function createGame(...args: Parameters<typeof createBalancedGame>): ReturnType<typeof createBalancedGame> {
  const game = createBalancedGame(...args)
  for (const row of game.map) for (const cell of row) {
    if (cell.unit) cell.unit.health = [12, 10, 8, 12, 4][cell.unit.unitID]
  }
  return game
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}
let failures = 0
function test(name: string, run: () => void) {
  try { run(); console.log(`✓ ${name}`) }
  catch (error) { failures++; console.error(`✗ ${name}: ${error instanceof Error ? error.message : String(error)}`) }
}
const p = (row: number, column: number): Position => ({ row, column })
type FireCell = GameCell & { fireUntilRound?: number }
type BurnUnit = GameUnit & { burnUntilRound?: number, lastBurnRound?: number }
function field(): Cell[][] {
  const map: Cell[][] = Array.from({ length: 5 }, () => Array.from({ length: 9 }, () => ({ groundTypeID: 2, buildingID: 0, unit: null })))
  map[0][8].buildingID = 1
  map[2][1].unit = { unitID: 2, teamID: 0 }
  map[2][4].unit = { unitID: 3, teamID: 1 }
  return map
}
function round(game: Game): EnemyAction[] {
  game.enemyIntents = []
  assert(endTurn(game), 'the player round must end')
  return Array.from(enemyTurnActions(game, () => 0))
}
const cell = (game: Game, row: number, column: number) => game.map[row][column] as FireCell
const unit = (game: Game, row: number, column: number) => game.map[row][column].unit as BurnUnit
function moveOutcome(game: Game, from: Position, to: Position) {
  const move = (engine as typeof engine & { moveOutcome?: (game: Game, from: Position, to: Position) => (Extract<EnemyAction, { kind: 'move' }> & { effects?: StrikeEffect[] }) | null }).moveOutcome
  assert(move, 'movement must expose contact damage for playback')
  return move(game, from, to)
}

test('grenades ignite only forests in their exact cross after blast damage, and forecasts stay immutable', () => {
  const map = field()
  for (const [r, c] of [[2, 4], [1, 4], [2, 5], [1, 5]]) map[r][c].groundTypeID = 3
  map[3][4].groundTypeID = 1
  const game = createGame(map, () => 0)
  assert(moveUnit(game, p(2, 1), p(2, 1)), 'validate movement before fire combat')
  const before = JSON.stringify(game)
  const predicted = attackForecast(game, p(2, 1), p(2, 4))!
  assert(JSON.stringify(game) === before, 'forecast must not ignite terrain or burn live units')
  const outcome = attackOutcome(game, p(2, 1), p(2, 4))!
  assert(JSON.stringify(outcome) === JSON.stringify(predicted), 'forecast must match all real damage effects')
  assert(outcome.effects.map(e => `${e.cause}:${e.damage}`).join(',') === 'hit:2,fire:1', 'apply grenade damage before the immediate fire tick')
  assert(unit(game, 2, 4).health === 9 && unit(game, 2, 4).burnUntilRound === 2, 'contact must cost 1 HP and schedule exactly one next-round tick')
  assert([[2, 4], [1, 4], [2, 5]].every(([r, c]) => cell(game, r, c).fireUntilRound === 3), 'empty and occupied forest blast cells ignite until round N+2')
  assert(!cell(game, 1, 5).fireUntilRound && !cell(game, 3, 4).fireUntilRound, 'no diagonal ignition, spread or ignition of water')
  assert(map[2][4].groundTypeID === 3 && !('fireUntilRound' in map[2][4]), 'setup map must stay clean for restart')
})

test('fire survives N+1, becomes grass at N+2, and burn ends after two HP ticks', () => {
  const map = field(); map[2][4].groundTypeID = 3
  const game = createGame(map, () => 0)
  assert(moveUnit(game, p(2, 1), p(2, 1)), 'validate movement before fire combat')
  attackOutcome(game, p(2, 1), p(2, 4))
  const actions = round(game)
  assert(game.playerTurn === 2 && cell(game, 2, 4).groundTypeID === 3 && cell(game, 2, 4).fireUntilRound === 3, 'forest must remain burning for full N+1')
  assert(unit(game, 2, 4).health === 8 && !unit(game, 2, 4).burnUntilRound, 'next round must deal only the second 1 HP and end the burn')
  assert(actions.some(a => a.kind !== 'move' && a.outcome.effects.some(e => String(e.cause) === 'fire' && e.damage === 1)), 'round damage must be exposed for presentation')
  round(game)
  assert(cell(game, 2, 4).groundTypeID === 2 && !cell(game, 2, 4).fireUntilRound, 'N+2 must use actual grass terrain and clear fire')
  assert(unit(game, 2, 4).health === 8, 'standing on fire must not create a third tick from the same exposure')
})

test('both factions ignite forests and ordered enemy previews never mutate burn state', () => {
  const map = field(); map[2][1].unit!.teamID = 1; map[2][4].unit!.teamID = 0; map[2][4].groundTypeID = 3
  const game = createGame(map, () => 0)
  const before = JSON.stringify(game)
  enemyAttackPreviews(game)
  assert(JSON.stringify(game) === before, 'AI previews and scoring must not mutate state')
  game.turn = 1
  const result = attackOutcome(game, p(2, 1), p(2, 4))!
  assert(result.effects.some(e => String(e.cause) === 'fire') && unit(game, 2, 4).health === 9, 'enemy grenade must ignite and hurt friendly occupants too')
})

test('path contact burns immediately, undo never heals, and damage persists after leaving and grass conversion', () => {
  const map = field(); map[1][1].unit = { unitID: 1, teamID: 0 }
  const game = createGame(map, () => 0)
  cell(game, 1, 2).groundTypeID = 3; cell(game, 1, 2).fireUntilRound = 3
  const outcome = moveOutcome(game, p(1, 1), p(1, 4))!
  assert(outcome.effects?.length === 1 && outcome.effects[0].damage === 1, 'crossing fire must expose its immediate tick even when destination is safe')
  assert(unit(game, 1, 4).health === 9 && unit(game, 1, 4).burnUntilRound === 2, 'moving unit must retain independent burn')
  assert(undoLastMovement(game) && unit(game, 1, 1).health === 9 && unit(game, 1, 1).burnUntilRound === 2, 'undo restores position but cannot undo fire damage')
  cell(game, 1, 2).groundTypeID = 2; delete cell(game, 1, 2).fireUntilRound
  round(game)
  assert(unit(game, 1, 1).health === 8 && !unit(game, 1, 1).burnUntilRound, 'second tick persists away from the fire after terrain conversion')
})

test('lethal path contact stops movement on the fire cell and preserves death feedback and objectives', () => {
  const map = field(); map[1][1].unit = { unitID: 1, teamID: 0 }
  const game = createGame(map, () => 0)
  game.secondaryObjective.id = 'no-unit-loss'
  unit(game, 1, 1).health = 1
  cell(game, 1, 2).groundTypeID = 3; cell(game, 1, 2).fireUntilRound = 3
  const result = moveOutcome(game, p(1, 1), p(1, 4))!
  assert(result.to.row === 1 && result.to.column === 2 && result.path.length === 1, 'dead unit must stop at first fire contact')
  assert(!game.map[1][1].unit && !game.map[1][2].unit && !game.map[1][4].unit, 'death must not leave a ghost on origin, fire or destination')
  assert(result.effects?.[0].unit?.health === 1 && result.effects[0].defeated, 'immutable pre-damage sprite must remain available for playback')
  assert(game.secondaryObjective.failed, 'fire must use existing unit loss rules')
})

test('pushing into fire uses shared damage and active burns never stack or refresh', () => {
  const map = field(); map[2][1].unit!.unitID = 0; map[2][4].unit = null; map[2][2].unit = { unitID: 3, teamID: 1 }
  const game = createGame(map, () => 0)
  assert(moveUnit(game, p(2, 1), p(2, 1)), 'validate movement before fire combat')
  cell(game, 2, 3).groundTypeID = 3; cell(game, 2, 3).fireUntilRound = 3
  const result = attackOutcome(game, p(2, 1), p(2, 2))!
  assert(result.effects.map(e => String(e.cause)).join(',') === 'hit,fire' && unit(game, 2, 3).health === 7, 'push landing must deal 1 fire HP after direct damage')
  game.turn = 1
  assert(moveUnit(game, p(2, 3), p(1, 3)), 'burning enemy can still move')
  cell(game, 1, 3).groundTypeID = 3; cell(game, 1, 3).fireUntilRound = 3
  unit(game, 1, 3).moved = false
  assert(moveUnit(game, p(1, 3), p(2, 3)), 'active burn can recontact fire')
  assert(unit(game, 2, 3).health === 7 && unit(game, 2, 3).burnUntilRound === 2, 'active effect cannot gain extra ticks or extend duration')
})

test('reinforcements contacting a burning cell receive the same immediate burn', () => {
  const game = createGame(field(), () => 0)
  game.mission = { kind: 'survival', turnLimit: 10, nextWaveTurn: 2, spawns: [{ position: p(4, 6), unitID: 3 }] }
  cell(game, 4, 6).groundTypeID = 3; cell(game, 4, 6).fireUntilRound = 4
  const actions = round(game)
  assert(unit(game, 4, 6).health === 9 && unit(game, 4, 6).burnUntilRound === 3, 'new unit must lose 1 HP immediately on its burning spawn')
  assert(actions.some(a => a.kind !== 'move' && a.outcome.effects.some(e => String(e.cause) === 'fire')), 'spawn burn needs visible damage feedback')
})

test('repeated grenades do not extend terrain fire, and reset clears all temporary state', () => {
  const map = field(); map[2][4].groundTypeID = 3
  const game = createGame(map, () => 0)
  assert(moveUnit(game, p(2, 1), p(2, 1)), 'validate movement before fire combat')
  attackOutcome(game, p(2, 1), p(2, 4)); round(game)
  assert(moveUnit(game, p(2, 1), p(2, 1)), 'validate movement in next round')
  attackOutcome(game, p(2, 1), p(2, 4))
  assert(cell(game, 2, 4).fireUntilRound === 3, 'second grenade cannot delay grass conversion')
  const fresh = createGame(map, () => 0)
  assert(fresh.playerTurn === 1 && fresh.map.flat().every(c => !(c as FireCell).fireUntilRound && !(c.unit as BurnUnit | null)?.burnUntilRound), 'new game must have no inherited fire or burn timers')
})

test('fire death of the final friendly unit resolves the existing result and perfect health objective', () => {
  const game = createGame(field(), () => 0)
  game.secondaryObjective.id = 'perfect-units'
  unit(game, 2, 1).health = 1
  cell(game, 2, 2).groundTypeID = 3; cell(game, 2, 2).fireUntilRound = 3
  assert(moveUnit(game, p(2, 1), p(2, 2)), 'legal lethal movement still commits')
  assert(game.winner === 1 && game.resultReason === 'elimination' && game.secondaryObjective.failed, 'fire death must settle defeat and secondary damage state')
})

test('corner blasts ignite only three clipped forest cells, never a diagonal neighbor', () => {
  const map = field()
  map[0][0].unit = { unitID: 1, teamID: 1 }
  for (const [r, c] of [[0, 0], [0, 1], [1, 0], [1, 1]]) map[r][c].groundTypeID = 3
  const game = createGame(map, () => 0)
  assert(moveUnit(game, p(2, 1), p(2, 1)), 'validate movement before fire combat')
  const outcome = attackOutcome(game, p(2, 1), p(0, 0))!
  assert(outcome.blast?.length === 3 && game.map.flat().filter(c => c.fireUntilRound !== undefined).length === 3, 'corner ignition must follow the three-cell clipped blast')
  assert(!cell(game, 1, 1).fireUntilRound, 'diagonal forest must never ignite')
})

test('late contact retains its final damage tick when the terrain turns to grass', () => {
  const map = field(); map[1][1].unit = { unitID: 1, teamID: 0 }
  const game = createGame(map, () => 0)
  cell(game, 1, 2).groundTypeID = 3; cell(game, 1, 2).fireUntilRound = 3
  round(game)
  assert(moveUnit(game, p(1, 1), p(1, 2)) && unit(game, 1, 2).health === 9, 'N+1 contact must apply its first tick immediately')
  round(game)
  assert(cell(game, 1, 2).groundTypeID === 2 && !cell(game, 1, 2).fireUntilRound, 'terrain converts at N+2')
  assert(unit(game, 1, 2).health === 8 && !unit(game, 1, 2).burnUntilRound, 'late unit burn must complete independently at N+2')
})

if (failures) throw new Error(`${failures} fire tests failed`)
