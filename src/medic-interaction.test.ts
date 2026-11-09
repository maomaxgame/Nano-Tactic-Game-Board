import { attackForecast, attackOutcome, createGame, endTurn, enemyAttackPreviews, enemyTurnActions, type AttackForecast } from './game.js'
import { attackPreview, attackPreviewMarks, chooseCell, compactAttackText, describeStrike } from './interaction.js'
import { intentConnections, strikeFeedback, strikeSequence, type StrikeStage } from './combat-animation.js'
import { unitAnimationState } from './unit-animation.js'
import type { Cell } from './map.js'

function assert(condition: unknown, message: string): asserts condition { if (!condition) throw new Error(message) }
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
const from = { row: 2, column: 1 }, ally = { row: 2, column: 2 }, enemy = { row: 2, column: 4 }
function fixture() {
  const map: Cell[][] = Array.from({ length: 6 }, () => Array.from({ length: 8 }, () => ({ groundTypeID: 2, buildingID: 0, unit: null })))
  map[2][1].unit = { unitID: 4, teamID: 0 }
  map[2][2].unit = { unitID: 0, teamID: 0 }
  map[2][4].unit = { unitID: 3, teamID: 1 }
  const game = createGame(map, () => 0)
  game.map[2][1].unit!.health = 2
  game.map[2][2].unit!.health = 2
  return game
}

test('Medic self click validates movement first, then heals with one normal action', () => {
  const game = fixture()
  const unit = game.map[2][1].unit!
  const stay = chooseCell(game, from, from)
  assert(stay.effect?.kind === 'move' && unit.health === 2 && !unit.attacked, 'first self click is movement confirmation, not heal')
  const healed = chooseCell(game, from, from, true)
  assert(healed.effect?.kind === 'attack' && Number(unit.health) === 4 && unit.attacked && unit.darts === 3, 'second self click performs ammo-free heal')
  assert(healed.selected?.row === 2 && healed.selected.column === 1, 'healing keeps source selection')
  assert(healed.message.toLowerCase().includes('soin') && !healed.message.includes('0 dégât'), 'live announcement explains healing')
})

test('allied selection remains available before move confirmation, then wounded ally becomes support target', () => {
  const game = fixture()
  const select = chooseCell(game, from, ally)
  assert(select.selected?.column === 2 && select.effect === null, 'movement phase still permits normal ally selection')
  game.map[2][1].unit!.moved = true
  const heal = chooseCell(game, from, ally, true)
  assert(heal.effect?.kind === 'attack' && game.map[2][2].unit!.health === 4, 'action phase can heal by clicking ally')
  assert(game.map[2][1].unit!.darts === 3, 'adjacent ally cannot waste dart')
})

test('explicit keyboard aim supports self and rejects full health without spending action', () => {
  const game = fixture()
  game.map[2][1].unit!.moved = true
  assert(chooseCell(game, from, from, true).effect?.kind === 'attack', 'explicit aim can heal self')
  game.map[2][1].unit!.attacked = false
  const full = chooseCell(game, from, from, true)
  assert(full.effect?.kind === 'failure' && !game.map[2][1].unit!.attacked && game.map[2][1].unit!.darts === 3, 'full health aim cannot consume budget')
})

test('cancelled support targeting preserves plain allied selection, self deselection and movement undo', () => {
  for (const target of [ally, from]) {
    const game = fixture()
    const unit = game.map[2][1].unit!
    unit.moved = true
    game.movementHistory = [{ unit, origin: from }]
    const selection = chooseCell(game, from, target)
    assert(selection.effect === null && unit.health === 2 && !unit.attacked && unit.darts === 3, 'plain clicks after cancelling aim cannot heal or spend resources')
    assert(target === from ? selection.selected === null : selection.selected?.column === 2, 'normal self deselection and ally selection remain available')
    assert(game.movementHistory.length === 1, 'selection cannot erase undo history')
  }
})

test('support forecasts, badges and announcements explain healing or poison rather than zero damage', () => {
  const game = fixture()
  game.map[2][1].unit!.moved = true
  const heal = attackPreview(game, from, ally)!
  assert(heal.label.toLowerCase().includes('soin') && compactAttackText(heal.outcome).includes('+2'), 'healing preview has positive HP')
  assert(heal.marks[0].text.includes('+2') && !heal.marks[0].text.includes('BLOQUÉ'), 'healing badge is not blocked damage')
  const poison = attackPreview(game, from, enemy)!
  assert(poison.label.toLowerCase().includes('poison') && poison.text.includes('3'), 'poison preview includes duration')
  assert(compactAttackText(poison.outcome).toLowerCase().includes('poison') && poison.marks[0].text.includes('1'), 'poison summary conveys one damage per tick')
  attackOutcome(game, from, enemy)
  game.map[2][1].unit!.attacked = false
  const second = attackForecast(game, from, enemy)!
  assert(attackPreviewMarks(second, enemy)[0].text.includes('2'), 'stack forecast shows combined two damage per tick')
  assert(describeStrike(0, from, enemy, second).toLowerCase().includes('poison'), 'announcements identify status application')
})

test('Medic darts use curved paths without blast, while melee stays straight and self has no projectile', () => {
  const game = fixture()
  const dart = attackForecast(game, from, enemy)!
  const curve = intentConnections([{ order: 1, from, to: enemy, status: 'attack', outcome: dart, target: null }], undefined, 6)[0]
  assert(curve.path.includes(' C ') && curve.blast.length === 0 && !dart.blast, 'dart is lobbed without grenade blast')
  const melee = attackForecast(game, from, ally)!
  const contact = intentConnections([{ order: 1, from, to: ally, status: 'attack', outcome: melee, target: null }], undefined, 6)[0]
  assert(contact.path.includes(' L '), 'melee does not lob a projectile')
  assert(intentConnections([{ order: 1, from, to: from, status: 'attack', outcome: attackForecast(game, from, from), target: null }], undefined, 6).length === 0, 'self healing has no flight path')
})

test('locked Medic misses retain dart curves and adjacent melee without changing their effects or ammunition', () => {
  for (const target of [enemy, ally]) {
    const game = fixture()
    const attacker = game.map[from.row][from.column].unit!
    attacker.teamID = 1
    const defender = game.map[target.row][target.column].unit!
    defender.teamID = 0
    game.enemyIntents = [{ attacker, offset: { row: target.row - from.row, column: target.column - from.column }, order: 1, resolved: false }]
    const delivery = target === ally ? 'melee' : 'dart'
    const occupied = enemyAttackPreviews(game)[0]
    assert(occupied.outcome?.delivery === delivery, 'occupied locked target retains its existing delivery')
    game.map[target.row][target.column].unit = null
    game.map[target.row + 1][target.column].unit = defender
    const before = JSON.stringify(game)
    const miss = enemyAttackPreviews(game)[0]
    assert(JSON.stringify(game) === before, 'miss preview cannot mutate live state')
    assert(miss.status === 'miss' && miss.outcome?.delivery === delivery, `${delivery}: vacated locked target must retain its delivery`)
    const path = intentConnections([miss], undefined, game.map.length)[0].path
    assert(path.includes(delivery === 'dart' ? ' C ' : ' L '), `${delivery}: miss preserves its projected trajectory`)
    assert(miss.to?.row === target.row && miss.to.column === target.column && miss.outcome.effects.length === 0, 'miss stays on the aimed cell with no effects')
    assert(strikeSequence(miss.outcome).map(({ kind }) => kind).join(',') === 'aim,travel,hit', 'miss retains every flight stage')
    assert(endTurn(game), 'locked miss starts the enemy turn')
    const action = enemyTurnActions(game, () => 0).next().value
    assert(action?.kind === 'attack' && action.outcome.delivery === delivery, 'live miss uses the same delivery as its preview')
    assert(action.outcome.effects.length === 0 && attacker.darts === 3 && !defender.poisonTurns, 'miss preserves existing ammunition and effect rules')
  }
})

test('healing and poison application get real hit stages; poison ticks skip attack flight and retain death', () => {
  const game = fixture()
  const heal = attackForecast(game, from, ally)!
  const poison = attackForecast(game, from, enemy)!
  assert(strikeSequence(heal, true).map(({ kind }) => kind).join(',') === 'aim,travel,hit', 'healing resolves support during hit')
  assert(strikeSequence(poison, true).at(-1)?.effects[0].cause === 'poison-apply', 'poison application is visible during hit')
  assert(unitAnimationState({ alive: true, attacking: true, effects: heal.effects }) === 'attack', 'self heal must not animate own hurt pose')
  const tick: AttackForecast = { damage: 1, remainingHealth: 0, defeated: true, push: null, effects: [{ position: enemy, unit: { ...game.map[2][4].unit!, health: 1 }, target: 'unit', team: 1, cause: 'poison', damage: 1, remainingHealth: 0, defeated: true }] }
  assert(strikeSequence(tick).map(({ kind }) => kind).join(',') === 'poison,death', 'poison tick has no fictitious shooter or projectile')
  const feedback = strikeFeedback as (unitID: 4, stage: StrikeStage, delivery?: AttackForecast['delivery']) => ReturnType<typeof strikeFeedback>
  assert(feedback(4, { kind: 'travel', effects: [] }, 'melee').cue === 'strike', 'melee reuses contact sound')
  assert(feedback(4, { kind: 'travel', effects: [] }, 'dart').cue === 'shot', 'dart reuses ranged sound')
  assert(feedback(4, { kind: 'hit', effects: heal.effects }, 'melee').cue === 'confirm', 'healing has support sound')
})

test('self-heal uses its own drawn pose instead of an outward attack or hurt pose', () => {
  const animation = unitAnimationState as (input: Parameters<typeof unitAnimationState>[0] & { selfHealing?: boolean }) => string
  assert(animation({ alive: true, attacking: true, selfHealing: true }) === 'self-heal', 'self-directed action must select dedicated self-heal frames')
  assert(animation({ alive: true, attacking: true }) === 'attack', 'ordinary attacks retain original pose')
})

if (failures) throw new Error(`${failures} Medic interaction checks failed`)
