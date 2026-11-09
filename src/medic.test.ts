import { attackForecast, attackOutcome, attackRange, attackableCells, createGame, endTurn, enemyAttackPreviews, enemyTurnActions, moveUnit, reachableCells, UNIT_STATS, type Game, type GameUnit } from './game.js'
import { createScenario, describeCell, type Cell, type UnitID } from './map.js'

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}
let failures = 0
function test(name: string, run: () => void) {
  try {
    run()
    console.log(`✓ ${name}`)
  } catch (error) {
    failures++
    console.error(`✗ ${name}: ${error instanceof Error ? error.message : String(error)}`)
  }
}
const medic = 4 as UnitID
const from = { row: 3, column: 1 }
const enemy = { row: 3, column: 4 }
type StatusUnit = GameUnit & { darts?: number, poisonDamage?: number, poisonTurns?: number }
function subject(game: Game, position = from): StatusUnit { return game.map[position.row][position.column].unit! }
function fixture(): Game {
  const map: Cell[][] = Array.from({ length: 7 }, () => Array.from({ length: 10 }, () => ({ groundTypeID: 2, buildingID: 0, unit: null })))
  map[3][1].unit = { unitID: medic, teamID: 0 }
  map[3][2].unit = { unitID: 0, teamID: 0 }
  map[3][4].unit = { unitID: 0, teamID: 1 }
  map[6][9].unit = { unitID: 3, teamID: 1 }
  const game = createGame(map, () => 0)
  subject(game).moved = true
  return game
}
function ready(game: Game) {
  subject(game).attacked = false
  subject(game).moved = true
}
function tick(game: Game) {
  game.enemyIntents = []
  assert(endTurn(game), 'begin enemy turn')
  return Array.from(enemyTurnActions(game, () => 0))
}

test('Medic starts with four HP, three-step movement, four-step lobbed range and three darts', () => {
  const game = fixture()
  const unit = subject(game)
  assert(unit.health === 4 && unit.darts === 3, 'fresh Medic must have 4 HP and 3 darts')
  unit.moved = false
  assert(reachableCells(game, from).some(({ row, column }) => row === 0 && column === 1), 'three-step movement must work')
  assert(!reachableCells(game, from).some(({ row, column }) => row === 0 && column === 2), 'four-step movement must reject')
  game.map[3][3].groundTypeID = 4
  assert(attackRange(game, from).some(({ row, column }) => row === 3 && column === 5), 'lob range includes four steps over obstacles')
  assert(!attackRange(game, from).some(({ row, column }) => row === 3 && column === 6), 'range five must reject')
  assert(attackOutcome(game, from, enemy) === null && unit.darts === 3, 'move confirmation remains mandatory')
})

test('Medic is described and available alongside every original unit in generated scenarios', () => {
  const map = createScenario(10, 12, null, () => 0)
  assert(map.flat().filter(({ unit }) => unit?.teamID === 0).map(({ unit }) => unit!.unitID).sort((a, b) => a - b).join(',') === '0,1,2,3,4', 'retain original roster plus Medic')
  assert(describeCell({ groundTypeID: 2, buildingID: 0, unit: { unitID: medic, teamID: 0 } }).includes('Medic'), 'accessible unit identity must exist')
})

test('healing is immediate, capped, one target only and leaves occupied building unchanged', () => {
  const game = fixture()
  game.map[3][4].unit!.teamID = 0
  game.map[3][4].buildingID = 1
  game.map[3][4].buildingHealth = 4
  subject(game, enemy).health = 4
  subject(game, { row: 3, column: 2 }).health = 2
  const before = JSON.stringify(game)
  const preview = attackForecast(game, from, enemy)
  assert(preview?.remainingHealth === 5 && preview.effects.length === 1, 'preview must show capped heal of one HP')
  assert(JSON.stringify(game) === before, 'forecast cannot heal or spend live darts')
  const result = attackOutcome(game, from, enemy)
  assert(result !== null && String(result.effects[0].cause) === 'heal' && result.effects[0].damage === 0, 'healing must not masquerade as damage')
  assert(subject(game, enemy).health === 5 && subject(game).darts === 2, 'ranged heal restores HP and spends one dart')
  assert(game.map[3][4].buildingHealth === 4 && subject(game, { row: 3, column: 2 }).health === 2, 'building and neighbors remain unchanged')
  ready(game)
  assert(attackOutcome(game, from, enemy) === null && subject(game).darts === 2 && !subject(game).attacked, 'full-health ally cannot consume resources')
})

test('self-healing and adjacent support use melee with three or zero darts, including inside buildings', () => {
  for (const darts of [3, 0]) {
    const game = fixture()
    subject(game).darts = darts
    subject(game).health = 3
    game.map[3][1].buildingID = 1
    game.map[3][1].buildingHealth = 4
    assert(attackableCells(game, from).some(({ row, column }) => row === 3 && column === 1), 'injured self must be a legal target')
    const heal = attackOutcome(game, from, from)
    assert(heal?.remainingHealth === 4 && subject(game).darts === darts && subject(game).attacked, 'self-heal uses normal action without darts')
    assert(game.map[3][1].buildingHealth === 4, 'self-heal does not heal building')
    ready(game)
    assert(attackOutcome(game, from, from) === null, 'full-health self cannot be healed')
    const ally = { row: 3, column: 2 }
    subject(game, ally).health = 2
    assert(attackOutcome(game, from, ally)?.remainingHealth === 4 && subject(game).darts === darts, 'adjacent ally always uses melee')
    ready(game)
    subject(game, ally).teamID = 1
    const health = subject(game, ally).health
    assert(attackOutcome(game, from, ally) !== null && subject(game, ally).health === health, 'adjacent poison has no immediate damage')
    assert(subject(game, ally).poisonDamage === 1 && subject(game, ally).poisonTurns === 3 && subject(game).darts === darts, 'adjacent poison never uses darts')
  }
})

test('mixed ranged healing and poison share three darts; invalid targets never spend resources', () => {
  const game = fixture()
  for (const target of [{ row: 1, column: 1 }, { row: 3, column: 6 }, from]) {
    assert(attackOutcome(game, from, target) === null, 'empty, far and full self targets reject')
  }
  game.map[1][1].buildingID = 1
  game.map[1][1].buildingHealth = 4
  assert(attackOutcome(game, from, { row: 1, column: 1 }) === null, 'building alone is not a target')
  assert(subject(game).darts === 3 && !subject(game).attacked, 'invalid attempts must preserve budget')
  for (const [index, team] of ([1, 0, 1] as const).entries()) {
    ready(game)
    subject(game, enemy).teamID = team
    subject(game, enemy).health = 2
    assert(attackOutcome(game, from, enemy) !== null, 'each valid ranged support action succeeds')
    assert(subject(game).darts === 2 - index, 'one shared dart is consumed')
    assert(attackOutcome(game, from, enemy) === null, 'one action per turn remains enforced')
  }
  ready(game)
  assert(attackOutcome(game, from, enemy) === null && subject(game).darts === 0, 'fourth ranged action rejects')
})

test('poison ticks at enemy-turn starts n, n+1 and n+2, then expires without tick n+3', () => {
  const game = fixture()
  subject(game, enemy).health = 10
  assert(attackOutcome(game, from, enemy) !== null && subject(game, enemy).health === 10, 'application has no immediate damage')
  for (const health of [9, 8, 7, 7]) {
    const actions = tick(game)
    assert(subject(game, enemy).health === health, `expected target health ${health}`)
    if (health > 7) assert(String(actions[0]?.kind) === 'poison' && 'outcome' in actions[0] && String(actions[0].outcome.effects[0].cause) === 'poison', 'poison feedback precedes enemy attacks')
  }
  assert(!subject(game, enemy).poisonTurns && !subject(game, enemy).poisonDamage, 'expired stack clears entirely')
})

test('reapplication stacks melee and darts and refreshes all damage to three future ticks', () => {
  const game = fixture()
  subject(game, enemy).health = 20
  assert(attackOutcome(game, from, enemy) !== null, 'first ranged application')
  tick(game)
  assert(subject(game, enemy).health === 19 && subject(game, enemy).poisonTurns === 2, 'first tick elapsed')
  const victim = subject(game, enemy)
  game.map[3][4].unit = null
  game.map[4][1].unit = victim
  ready(game)
  assert(attackOutcome(game, from, { row: 4, column: 1 }) !== null, 'melee reapplication')
  assert(victim.poisonDamage === 2 && victim.poisonTurns === 3 && subject(game).darts === 2, 'refresh entire stack without spending melee dart')
  for (const health of [17, 15, 13, 13]) {
    tick(game)
    assert(victim.health === health, 'stack follows moved unit for exactly three refreshed ticks')
  }
})

test('poison can kill a locked attacker before it acts and never damages its building', () => {
  const game = fixture()
  subject(game, enemy).health = 1
  game.map[3][4].buildingID = 1
  game.map[3][4].buildingHealth = 4
  attackOutcome(game, from, enemy)
  const victim = subject(game, enemy)
  game.enemyIntents = [{ attacker: victim, offset: { row: 0, column: -2 }, order: 1, resolved: false }]
  assert(endTurn(game), 'enemy turn starts')
  const actions = Array.from(enemyTurnActions(game, () => 0))
  assert(String(actions[0]?.kind) === 'poison' && 'defeated' in actions[0] && actions[0].defeated, 'poison defeat is first action')
  assert(!actions.some((action) => action.kind === 'attack' && action.from.row === 3 && action.from.column === 4), 'dead attacker never attacks')
  assert(game.map[3][4].unit === null && game.map[3][4].buildingHealth === 4, 'only unit is removed')
})

test('enemy Medic forecasts are pure, heal injured allies and poison instead of damaging buildings', () => {
  const game = fixture()
  game.map[3][4].unit = { ...subject(game), teamID: 1, moved: false, attacked: false }
  game.map[3][5].unit = { unitID: 3, teamID: 1, health: 1, moved: false, attacked: false }
  game.map[3][4].buildingID = 1
  game.map[3][4].buildingHealth = 4
  // Regenerate intents through a real round, without allowing any existing action.
  tick(game)
  const before = JSON.stringify(game)
  const previews = enemyAttackPreviews(game)
  assert(JSON.stringify(game) === before, 'enemy forecasts must not heal, consume darts or mutate poison')
  assert(previews.some(({ outcome }) => outcome?.effects.some(({ cause }) => String(cause) === 'heal')), 'enemy Medic must plan useful healing')
  assert(previews.every(({ outcome }) => !outcome?.effects.some(({ target }) => target === 'building')), 'Medic never plans to harm a building')
  assert(String(UNIT_STATS[medic].name) === 'Medic', 'roster has a readable name')
})

test('enemy previews account for beginning-of-turn poison deaths without mutating live state', () => {
  const game = fixture()
  const victim = subject(game, enemy)
  victim.health = 1
  attackOutcome(game, from, enemy)
  game.enemyIntents = [{ attacker: victim, offset: { row: 0, column: -2 }, order: 1, resolved: false }]
  const before = JSON.stringify(game)
  assert(enemyAttackPreviews(game).length === 0, 'poison-doomed attacker must not forecast a strike')
  assert(JSON.stringify(game) === before && victim.health === 1, 'forecast cannot apply live poison damage')
})

test('poison damage is not repeated after an interrupted enemy-turn iterator and updates objectives', () => {
  const game = fixture()
  subject(game).poisonDamage = 1
  subject(game).poisonTurns = 3
  game.secondaryObjective = { id: 'perfect-units', failed: false }
  game.enemyIntents = []
  endTurn(game)
  const first = enemyTurnActions(game, () => 0)
  assert(first.next().value?.kind === 'poison', 'first visible event is poison')
  first.return()
  assert(subject(game).health === 3 && game.secondaryObjective.failed, 'poison damage counts for player objectives')
  const resumed = Array.from(enemyTurnActions(game, () => 0))
  assert(!resumed.some(({ kind }) => kind === 'poison') && subject(game).health === 3, 'same enemy turn must not tick poison twice')
})

test('healing does not cleanse poison, which follows actual movement and excludes building health', () => {
  const game = fixture()
  const ally = { row: 3, column: 2 }
  subject(game, ally).health = 2
  subject(game, ally).poisonDamage = 1
  subject(game, ally).poisonTurns = 3
  assert(attackOutcome(game, from, ally) !== null && subject(game, ally).poisonTurns === 3, 'heal preserves poison')
  assert(moveUnit(game, ally, { row: 2, column: 2 }), 'poisoned ally can move normally')
  tick(game)
  assert(subject(game, { row: 2, column: 2 }).health === 3 && game.map[3][2].unit === null, 'tick follows moved unit, not original tile')
})

if (failures) throw new Error(`${failures} Medic checks failed`)
