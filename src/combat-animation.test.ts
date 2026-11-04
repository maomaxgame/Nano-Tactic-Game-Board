import { attackOutcome, createGame, endTurn, enemyAttackPreviews, enemyTurnActions, type AttackForecast, type Game } from './game.js'
import type { Cell } from './map.js'
import * as animation from './combat-animation.js'

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

const api = animation as unknown as {
  strikeSequence?: (outcome: AttackForecast) => { kind: string, effects: AttackForecast['effects'] }[]
  ActionPlayback?: new () => { readonly busy: boolean, play: (steps: { duration: number, show: () => void }[]) => Promise<boolean>, cancel: () => void }
  intentConnections?: (plans: ReturnType<typeof enemyAttackPreviews>) => { order: number, path: string, from: { x: number, y: number }, to: { x: number, y: number } }[]
}

function field(team: 0 | 1 = 0): Game {
  const map: Cell[][] = Array.from({ length: 4 }, () => Array.from({ length: 6 }, () => ({ groundTypeID: 2, buildingID: 0, unit: null })))
  map[1][1].unit = { unitID: 0, teamID: team }
  map[1][2].unit = { unitID: 1, teamID: team === 0 ? 1 : 0 }
  map[3][5].buildingID = 1
  return createGame(map)
}

function resolved(game: Game, team: 0 | 1): AttackForecast {
  if (team === 0) return attackOutcome(game, { row: 1, column: 1 }, { row: 1, column: 2 })!
  endTurn(game)
  const action = enemyTurnActions(game).next().value
  assert(action?.kind === 'attack', 'enemy fixture must resolve its locked adjacent attack')
  return action.outcome
}

assert(typeof api.strikeSequence === 'function', 'strikeSequence must expose ordered presentation stages')
for (const team of [0, 1] as const) {
  for (const scenario of ['push', 'water', 'blocked', 'lethal', 'collateral unit', 'collateral building']) {
    const game = field(team)
    if (scenario === 'water') game.map[1][3].groundTypeID = 1
    if (scenario === 'blocked') game.map[1][3].groundTypeID = 4
    if (scenario === 'lethal') game.map[1][2].unit!.health = 1
    if (scenario === 'collateral unit') {
      game.map[1][3].unit = { ...game.map[1][2].unit!, health: 1 }
      game.map[1][2].unit!.health = 5
    }
    if (scenario === 'collateral building') {
      game.map[1][3].buildingID = 1
      game.map[1][3].buildingHealth = 1
    }
    const outcome = resolved(game, team)
    const stages = api.strikeSequence(outcome)
    const expected = scenario === 'push' ? 'hit,push' : scenario === 'water' ? 'hit,push,death'
      : scenario === 'blocked' ? 'hit,collision' : scenario === 'lethal' ? 'hit,death' : 'hit,collision,death'
    assert(stages.map(({ kind }) => kind).join(',') === expected, `${team} ${scenario}: hit must precede displacement/collision and death`)
    if (scenario === 'collateral unit') assert(stages.at(-1)!.effects.length === 2, 'both collision deaths must remain visible')
    if (scenario === 'water') assert(stages.at(-1)!.effects[0].cause === 'water', 'sink must use resolved water event')
    if (scenario === 'lethal' && team === 1) assert(game.winner === 1, 'final lethal attack must still provide death stages')
  }
}
assert(api.strikeSequence({ damage: 0, defeated: false, remainingHealth: 0, push: null, effects: [] }).map(({ kind }) => kind).join(',') === 'hit', 'empty locked attack still needs source and miss feedback')
console.log('✓ both teams present hit, push, collision, collateral and terminal deaths in causal order')

assert(typeof api.ActionPlayback === 'function', 'playback must own pending callbacks and input lock')
const playback = new api.ActionPlayback()
const shown: string[] = []
const cancelled = playback.play([{ duration: 10, show: () => shown.push('old hit') }, { duration: 1, show: () => shown.push('stale death') }])
assert(playback.busy, 'playback must lock synchronously before another action can start')
assert(!await playback.play([{ duration: 1, show: () => shown.push('overlap') }]), 'rapid input must not overwrite active playback')
playback.cancel()
assert(!await cancelled && !playback.busy, 'restart/resize cancellation must settle pending work and release lock')
assert(await playback.play([{ duration: 1, show: () => shown.push('new hit') }, { duration: 1, show: () => shown.push('new death') }]), 'fresh playback must work after cancellation')
await new Promise((resolve) => setTimeout(resolve, 20))
assert(shown.join(',') === 'old hit,new hit,new death' && !playback.busy, 'old callbacks must never mutate a restarted mission or unlock fresh playback')
console.log('✓ playback locks rapid input, settles cancellation and drops stale callbacks')

assert(typeof api.intentConnections === 'function', 'planning must expose visible directional connections')
const intentions = field()
const original = api.intentConnections(enemyAttackPreviews(intentions))
assert(original.length === 1 && original[0].order === 1 && original[0].from.x === 250 && original[0].to.x === 150, 'warning endpoints and order must match the locked enemy attack')
attackOutcome(intentions, { row: 1, column: 1 }, { row: 1, column: 2 })
const shifted = api.intentConnections(enemyAttackPreviews(intentions))
assert(shifted[0].from.x === 350 && shifted[0].to.x === 250, 'pushing attacker must shift both locked endpoints')
const killed = field()
killed.map[1][2].unit!.health = 1
attackOutcome(killed, { row: 1, column: 1 }, { row: 1, column: 2 })
assert(api.intentConnections(enemyAttackPreviews(killed)).length === 0, 'dead enemies must leave no warning connection')
const sample = { order: 1, from: { row: 1, column: 1 }, to: { row: 1, column: 3 }, status: 'attack' as const, outcome: null }
const overlap = api.intentConnections([sample, { ...sample, order: 2 }, { ...sample, order: 3, status: 'wait', to: null }, { ...sample, order: 4, status: 'off-map' }])
assert(overlap.length === 2 && overlap[0].path !== overlap[1].path, 'shared threats need separate visible paths; waits and cancelled attacks need none')
assert(overlap[0].to.x === overlap[1].to.x && overlap[0].to.y === overlap[1].to.y, 'separating overlapping paths must preserve exact target cell')
console.log('✓ warning connections follow shifted locked attacks and keep overlapping threats separate')
