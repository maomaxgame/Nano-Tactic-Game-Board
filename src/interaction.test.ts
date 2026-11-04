import { createGame } from './game.js'
import type { Game, Position } from './game.js'
import type { Cell } from './map.js'
import * as interactionExports from './interaction.js'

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

type Effect = { kind: 'attack', damage: number, defeated: boolean } | { kind: 'failure', reason: string } | { kind: 'move', from: Position, to: Position, path: Position[] }
type Result = { selected: Position | null, message: string, effect: Effect | null }
const choose = (interactionExports as unknown as { chooseCell?: (game: Game, selected: Position | null, to: Position, attackIntent?: boolean, deselectEnemy?: boolean) => Result }).chooseCell

function match(distance: number): Game {
  const map: Cell[][] = [Array.from({ length: 7 }, () => ({ groundTypeID: 2, buildingID: 0, unit: null }))]
  map[0][0].unit = { unitID: 1, teamID: 0 }
  map[0][distance].unit = { unitID: 0, teamID: 1 }
  return createGame(map)
}

test('player movement animation crosses an ally without moving or selecting it', () => {
  assert(typeof choose === 'function', 'chooseCell must handle player interaction')
  const game = match(6)
  game.map[0][1].unit = { unitID: 0, teamID: 0, health: 12, moved: true, attacked: true }
  const ally = game.map[0][1].unit
  const result = choose(game, { row: 0, column: 0 }, { row: 0, column: 2 })
  assert(result.effect?.kind === 'move', 'move beyond an ally must produce animation')
  assert(JSON.stringify(result.effect.path) === JSON.stringify([{ row: 0, column: 1 }, { row: 0, column: 2 }]), 'animation must include crossed ally cell')
  assert(result.selected?.column === 2 && game.map[0][2].unit?.moved === true, 'selection must follow moving unit')
  assert(game.map[0][1].unit === ally && ally.moved && ally.attacked, 'animation must preserve crossed ally')
})

test('selecting a legal enemy attacks once and reports actual damage and defeat', () => {
  assert(typeof choose === 'function', 'chooseCell must handle player interaction')
  const game = match(3)
  game.map[0][3].unit!.health = 2
  const result = choose(game, { row: 0, column: 0 }, { row: 0, column: 3 })
  assert(result.effect?.kind === 'attack' && result.effect.damage === 2 && result.effect.defeated, 'attack effect must report damage and defeat')
  assert(game.map[0][3].unit === null && game.winner === 0, 'attack should immediately defeat the target')
  assert(result.selected?.column === 0 && game.map[0][0].unit?.attacked === true, 'attacker stays selected and spends its attack')
})

test('a normal enemy choice inspects when no legal friendly attack exists', () => {
  assert(typeof choose === 'function', 'chooseCell must handle player interaction')
  for (const scenario of ['none', 'out of range', 'spent']) {
    const game = match(scenario === 'out of range' ? 5 : 3)
    if (scenario === 'spent') game.map[0][0].unit!.attacked = true
    const selected = scenario === 'none' ? null : { row: 0, column: 0 }
    const to = { row: 0, column: scenario === 'out of range' ? 5 : 3 }
    const before = JSON.stringify(game)
    const result = choose(game, selected, to)
    assert(result.selected?.column === to.column && result.effect === null, `${scenario} should inspect without a failure effect`)
    assert(JSON.stringify(game) === before, `${scenario} inspection must not mutate state`)
  }
})

test('an ordinary click on an empty cell clears enemy inspection without changing the match', () => {
  assert(typeof choose === 'function', 'chooseCell must handle player interaction')
  const game = match(5)
  const before = JSON.stringify(game)
  for (const column of [1, 4, 6]) {
    const result = choose(game, { row: 0, column: 5 }, { row: 0, column }, false, true)
    assert(result.selected === null, `empty cell ${column} must clear enemy inspection`)
    assert(result.effect === null && JSON.stringify(game) === before, 'deselection must not change the match')
  }
})

test('enemy inspection keeps keyboard and explicit attack behavior', () => {
  assert(typeof choose === 'function', 'chooseCell must handle player interaction')
  const game = match(5)
  const enemy = { row: 0, column: 5 }
  const empty = { row: 0, column: 1 }
  const before = JSON.stringify(game)
  const keyboard = choose(game, enemy, empty)
  assert(keyboard.selected?.column === 5, 'keyboard activation must keep enemy inspection')
  const attack = choose(game, enemy, empty, true, true)
  assert(attack.selected?.column === 5 && attack.effect?.kind === 'failure', 'explicit attack must retain its prior failure behavior')
  const outside = choose(game, enemy, { row: -1, column: 1 }, false, true)
  assert(outside.selected?.column === 5, 'an out-of-bounds position must retain inspection')
  assert(JSON.stringify(game) === before, 'these interactions must not change the match')
})

test('ordinary clicks still select other units and perform valid friendly actions', () => {
  assert(typeof choose === 'function', 'chooseCell must handle player interaction')
  const game = match(3)
  let result = choose(game, { row: 0, column: 3 }, { row: 0, column: 0 }, false, true)
  assert(result.selected?.column === 0, 'a friendly unit must replace enemy inspection')
  result = choose(game, result.selected, { row: 0, column: 3 }, false, true)
  assert(result.effect?.kind === 'attack' && game.map[0][0].unit?.attacked === true, 'a legal attack must still take precedence')
  result = choose(game, result.selected, { row: 0, column: 1 }, false, true)
  assert(result.effect?.kind === 'move' && result.selected?.column === 1, 'a legal friendly move must still work')

  const other = match(5)
  other.map[0][4].unit = { ...other.map[0][5].unit! }
  const replacement = choose(other, { row: 0, column: 5 }, { row: 0, column: 4 }, false, true)
  assert(replacement.selected?.column === 4 && replacement.effect === null, 'another enemy must replace the inspected unit')
})

test('a friendly unit can move after attacking and select or deselect', () => {
  assert(typeof choose === 'function', 'chooseCell must handle player interaction')
  const game = match(3)
  let result = choose(game, null, { row: 0, column: 0 })
  assert(result.selected?.column === 0, 'friendly choice must select unit')
  result = choose(game, result.selected, { row: 0, column: 3 })
  result = choose(game, result.selected, { row: 0, column: 1 })
  assert(result.selected?.column === 1 && game.map[0][1].unit?.moved === true, 'attacker must be able to move')
  result = choose(game, result.selected, { row: 0, column: 1 })
  assert(result.selected === null, 'choosing selected friendly unit must deselect it')
})

test('ordinary clicks on invalid empty cells deselect a friendly unit without changing the match', () => {
  assert(typeof choose === 'function', 'chooseCell must handle player interaction')
  for (const scenario of ['out of range', 'blocked', 'already moved']) {
    const game = match(5)
    if (scenario === 'blocked') game.map[0][1].groundTypeID = 4
    if (scenario === 'already moved') game.map[0][0].unit!.moved = true
    const to = { row: 0, column: scenario === 'out of range' ? 4 : 1 }
    const before = JSON.stringify(game)
    const result = choose(game, { row: 0, column: 0 }, to)
    assert(result.selected === null, `${scenario} must deselect the friendly unit`)
    assert(result.effect === null && JSON.stringify(game) === before, `${scenario} must not change the match`)
  }
})

test('a player move exposes its legal route for movement animation', () => {
  assert(typeof choose === 'function', 'chooseCell must handle player interaction')
  const map: Cell[][] = Array.from({ length: 3 }, () => Array.from({ length: 5 }, () => ({ groundTypeID: 2, buildingID: 0, unit: null })))
  map[1][0].unit = { unitID: 0, teamID: 0 }
  map[1][1].groundTypeID = 4
  map[1][4].unit = { unitID: 0, teamID: 1 }
  const game = createGame(map)
  const result = choose(game, { row: 1, column: 0 }, { row: 0, column: 2 })
  assert(result.effect?.kind === 'move', 'successful movement must provide an animation')
  assert(JSON.stringify(result.effect.path) === JSON.stringify([{ row: 0, column: 0 }, { row: 0, column: 1 }, { row: 0, column: 2 }]), 'animation must follow the legal path around the mountain')
  assert(game.map[0][2].unit?.moved === true && result.selected?.column === 2, 'movement and selection must update once')
})

test('an explicit invalid attack reports a reason without damage or spending an action', () => {
  assert(typeof choose === 'function', 'chooseCell must handle player interaction')
  const game = match(5)
  const before = JSON.stringify(game)
  const result = choose(game, { row: 0, column: 0 }, { row: 0, column: 5 }, true)
  assert(result.effect?.kind === 'failure' && result.effect.reason.length > 0, 'invalid attack needs a reason and distinct effect')
  assert(JSON.stringify(game) === before, 'invalid attack must not cause damage or spend an action')
  assert(result.selected?.column === 0, 'invalid attempt should retain friendly selection')
})

test('live feedback includes match results and a way to restart', () => {
  const liveFeedback = (interactionExports as unknown as { liveFeedback?: (game: Game, message: string) => string }).liveFeedback
  assert(typeof liveFeedback === 'function', 'liveFeedback must announce match results')
  const game = match(3)
  assert(liveFeedback(game, 'Action complete.') === 'Action complete.', 'ongoing turns should retain the action message')
  for (const [winner, result] of [[0, 'Victory'], [1, 'Defeat'], ['draw', 'no units']] as const) {
    game.winner = winner
    const message = liveFeedback(game, 'Action complete.')
    assert(message.includes(result) && message.includes('new match'), `${winner} result and restart must be announced`)
  }
})

test('enemy attack announcements identify attacker and target even for equal damage', () => {
  const describeAttack = (interactionExports as unknown as { describeAttack?: (team: 0 | 1, from: Position, to: Position, damage: number, defeated: boolean) => string }).describeAttack
  assert(typeof describeAttack === 'function', 'describeAttack must identify each attack')
  const first = describeAttack(1, { row: 1, column: 2 }, { row: 3, column: 4 }, 3, false)
  const second = describeAttack(1, { row: 1, column: 3 }, { row: 3, column: 4 }, 3, true)
  assert(first.includes('2,3') && first.includes('4,5') && first.includes('3 damage'), 'message must identify both cells and damage')
  assert(second.includes('2,4') && second.includes('defeated') && first !== second, 'different attacks and a defeat must be distinguishable')
})
