import { attackOutcome, createGame, endTurn, enemyAttackPreviews, enemyTurnActions, type AttackForecast, type Game } from './game.js'
import type { Cell } from './map.js'
import * as animation from './combat-animation.js'

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

const api = animation as unknown as {
  strikeSequence?: (outcome: AttackForecast) => { kind: string, effects: AttackForecast['effects'] }[]
  ActionPlayback?: new () => { readonly busy: boolean, play: (steps: { duration: number, show: () => void }[]) => Promise<boolean>, cancel: () => void }
  intentConnections?: (plans: ReturnType<typeof enemyAttackPreviews>) => { order: number, path: string, from: { x: number, y: number }, to: { x: number, y: number }, start: { x: number, y: number }, end: { x: number, y: number }, label: { x: number, y: number } }[]
  displayedIntents?: (current: ReturnType<typeof enemyAttackPreviews>, before: ReturnType<typeof enemyAttackPreviews> | null, stage: animation.StrikeStage | null) => ReturnType<typeof enemyAttackPreviews>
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

for (const [row, column] of [[0, 0], [0, 1], [0, 2], [1, 0], [1, 2], [2, 0], [2, 1], [2, 2]]) {
  const line = api.intentConnections([{ ...sample, to: { row, column } }])[0]
  assert(line.start !== undefined && line.end !== undefined, 'adjacent warnings must expose visible source and arrow endpoints outside sprite centers')
  assert(!/NaN|Infinity/.test(line.path), 'adjacent route must remain finite in every direction')
  assert(Math.hypot(line.start.x - line.from.x, line.start.y - line.from.y) >= 28, 'source ring must clear attacker sprite center')
  assert(Math.hypot(line.end.x - line.to.x, line.end.y - line.to.y) >= 28, 'arrowhead must clear target sprite center')
  assert(Math.hypot(line.end.x - line.start.x, line.end.y - line.start.y) >= 90, 'adjacent arrow must span the cells rather than collapse between sprites')
  assert(Math.hypot(line.label.x - line.from.x, line.label.y - line.from.y) >= 55
    && Math.hypot(line.label.x - line.to.x, line.label.y - line.to.y) >= 55, 'attack number must not cover either adjacent sprite')
  for (const center of [line.from, line.to]) {
    const nearestX = Math.max(center.x - 50, Math.min(center.x + 50, line.label.x))
    const nearestY = Math.max(center.y - 50, Math.min(center.y + 50, line.label.y))
    assert(Math.hypot(line.label.x - nearestX, line.label.y - nearestY) >= 20, 'foreground number circle must clear both endpoint cells, including HP corners')
  }
  for (const [point, center] of [[line.start, line.from], [line.end, line.to]]) {
    const nearestX = Math.max(center.x - 50, Math.min(center.x + 50, point.x))
    const nearestY = Math.max(center.y - 50, Math.min(center.y + 50, point.y))
    assert(Math.hypot(point.x - nearestX, point.y - nearestY) >= 9, 'foreground source ring and arrow tip must clear HP and intent badges inside their cells')
  }
}
assert(api.intentConnections([{ ...sample, to: sample.from }]).length === 0, 'zero-length warning must not create invalid SVG geometry')
console.log('✓ adjacent warning routes clear sprites in all eight directions')

const sharedTarget = { row: 2, column: 2 }
const perpendicular = api.intentConnections([
  { ...sample, order: 1, from: { row: 2, column: 1 }, to: sharedTarget },
  { ...sample, order: 2, from: { row: 3, column: 2 }, to: sharedTarget },
])
assert(Math.hypot(perpendicular[0].label.x - perpendicular[1].label.x, perpendicular[0].label.y - perpendicular[1].label.y) >= 44, 'perpendicular shared-target numbers must not cover each other')
const surrounding = api.intentConnections([[1, 1], [1, 2], [1, 3], [2, 1], [2, 3], [3, 1], [3, 2], [3, 3]].map(([row, column], index) => ({
  ...sample, order: index + 1, from: { row, column }, to: sharedTarget,
})))
for (let index = 0; index < surrounding.length; index++) {
  for (const other of surrounding.slice(0, index)) {
    assert(Math.hypot(surrounding[index].label.x - other.label.x, surrounding[index].label.y - other.label.y) >= 44, 'every incoming threat number must remain separately readable')
  }
}
console.log('✓ shared-target number circles remain separate for perpendicular and surrounding attacks')

assert(typeof api.displayedIntents === 'function', 'pending intentions must align with visible combat stages')
const before = [sample, { ...sample, order: 2 }, { ...sample, order: 3 }]
const current = [{ ...sample, from: { row: 1, column: 2 }, to: { row: 1, column: 4 } }]
const shownHit = api.displayedIntents(current, before, { kind: 'hit', effects: [] })
assert(shownHit.length === 1 && shownHit[0].from.column === 1 && shownHit[0].to?.column === 3, 'hit must retain pre-push geometry only for still-pending attackers')
assert(api.displayedIntents(current, before, { kind: 'push', effects: [] })[0].from.column === 2, 'push must move pending warnings to the resolved attacker position')
assert(api.displayedIntents([], before, { kind: 'hit', effects: [] }).length === 0, 'dead or resolved enemies must leave no stale warning')
assert(api.displayedIntents(current, null, null) === current, 'idle presentation must use current intentions without a hover or selection dependency')
assert(api.displayedIntents(current, before, null) === current, 'completed presentation must not retain old endpoints')
console.log('✓ pending warnings track hit, push, death, resolution and idle stages')
