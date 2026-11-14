import { attackOutcome, createGame as createBalancedGame, endTurn, moveUnit, enemyTurnOrder, enemyAttackPreviews, enemyTurnActions, type AttackForecast, type Game } from './game.js'
import type { Cell } from './map.js'
import * as animation from './combat-animation.js'

const rotatedConnections = animation.intentConnections as (plans: ReturnType<typeof enemyAttackPreviews>, hovered: undefined, rows: number, rotation: number, columns: number) => { from: { x: number, y: number }, to: { x: number, y: number } }[]
const rotatedLine = rotatedConnections([{ order: 1, from: { row: 0, column: 0 }, to: { row: 0, column: 1 }, status: 'attack', outcome: null, target: null }], undefined, 3, 1, 5)[0]
if (rotatedLine.from.x !== 350 || rotatedLine.from.y !== 192.5 || rotatedLine.to.x !== 300 || rotatedLine.to.y !== 230) throw new Error('attack paths must use rotated rectangular centers')

// These combat scenarios use authored health to isolate their original damage assertions.
function createGame(...args: Parameters<typeof createBalancedGame>): ReturnType<typeof createBalancedGame> {
  const game = createBalancedGame(...args)
  for (const row of game.map) for (const cell of row) {
    if (cell.unit) cell.unit.health = [12, 10, 8, 12, 4][cell.unit.unitID]
  }
  return game
}

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

const api = animation as unknown as {
  strikeSequence?: (outcome: AttackForecast, targetPresent?: boolean) => { kind: string, effects: AttackForecast['effects'] }[]
  ActionPlayback?: new () => { readonly busy: boolean, play: (steps: { duration: number, show: () => void | Promise<void> }[]) => Promise<boolean>, cancel: () => void }
  intentConnections?: (plans: ReturnType<typeof enemyAttackPreviews>) => { order: number, path: string, from: { x: number, y: number }, to: { x: number, y: number }, start: { x: number, y: number }, end: { x: number, y: number } }[]
  displayedIntents?: (current: ReturnType<typeof enemyAttackPreviews>, before: ReturnType<typeof enemyAttackPreviews> | null, stage: { kind: string, effects: AttackForecast['effects'] } | null) => ReturnType<typeof enemyAttackPreviews>
  strikeFeedback?: (unitID: number, stage: { kind: string, effects: AttackForecast['effects'] }) => { cue: string | null, impact: string | null }
}

function field(team: 0 | 1 = 0): Game {
  const map: Cell[][] = Array.from({ length: 4 }, () => Array.from({ length: 6 }, () => ({ groundTypeID: 2, buildingID: 0, unit: null })))
  map[1][1].unit = { unitID: 0, teamID: team }
  map[1][2].unit = { unitID: 1, teamID: team === 0 ? 1 : 0 }
  map[3][5].buildingID = 1
  const game = createGame(map)
  if (team === 0) assert(moveUnit(game, { row: 1, column: 1 }, { row: 1, column: 1 }), 'animation fixture starts in action phase')
  return game
}

function resolved(game: Game, team: 0 | 1): AttackForecast {
  if (team === 0) return attackOutcome(game, { row: 1, column: 1 }, { row: 1, column: 2 })!
  endTurn(game)
  const action = enemyTurnActions(game).next().value
  assert(action?.kind === 'attack', 'enemy fixture must resolve its locked adjacent attack')
  return action.outcome
}

assert(typeof api.strikeSequence === 'function', 'strikeSequence must expose ordered presentation stages')
assert(typeof api.strikeFeedback === 'function', 'strikeFeedback must classify actual combat cues and impacts')
const hit = resolved(field(), 0).effects.filter(({ cause }) => cause === 'hit')
for (const [unitID, launchCue, impactCue, impactKind] of [
  [0, 'slash', 'slash-impact', 'melee'],
  [1, 'shot', 'shot-impact', 'projectile'],
  [2, 'grenade-launch', 'grenade-impact', 'grenade'],
  [3, 'strike', 'strike-impact', 'melee'],
] as const) {
  assert(api.strikeFeedback(unitID, { kind: 'aim', effects: [] }).cue === null, 'aim must not fire the weapon early')
  assert(api.strikeFeedback(unitID, { kind: 'travel', effects: [] }).cue === launchCue, `${unitID}: weapon type determines launch sound even for adjacent ranged shots`)
  const feedback = api.strikeFeedback(unitID, { kind: 'hit', effects: hit })
  assert(feedback.cue === impactCue && feedback.impact === impactKind, `${unitID}: actual contact must synchronize matching sound and visual impact`)
  const miss = api.strikeFeedback(unitID, { kind: 'hit', effects: [] })
  assert(unitID === 2 ? miss.cue === 'grenade-impact' && miss.impact === 'grenade' : miss.cue === null && miss.impact === null, 'grenades explode even on empty cells; other missed attacks have no impact')
  assert(api.strikeFeedback(unitID, { kind: 'death', effects: hit.map((effect) => ({ ...effect, defeated: true })) }).cue === null, 'ordinary destruction must not sound like drowning')
  assert(api.strikeFeedback(unitID, { kind: 'death', effects: hit.map((effect) => ({ ...effect, cause: 'water', defeated: true })) }).cue === 'drown', 'resolved water destruction needs its own sound')
}
assert(api.strikeFeedback(3, { kind: 'contact', effects: [] }).impact === 'melee', 'zero-damage Pusher contact still needs visual contact feedback')
assert(api.strikeFeedback(3, { kind: 'push', effects: [] }).cue === null, 'displacement must not replay contact sound')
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
    const resultStages = scenario === 'push' ? 'hit,push' : scenario === 'water' ? 'hit,push,death'
      : scenario === 'blocked' ? 'hit,collision' : scenario === 'lethal' ? 'hit,death' : 'hit,collision,death'
    assert(stages.map(({ kind }) => kind).join(',') === `aim,travel,${resultStages}`, `${team} ${scenario}: preparation and travel must precede impact, displacement/collision and death`)
    assert(stages.slice(0, 2).every(({ effects }) => effects.length === 0), 'preparation and travel must not apply damage or destruction')
    if (scenario === 'collateral unit') assert(stages.at(-1)!.effects.length === 2, 'both collision deaths must remain visible')
    if (scenario === 'water') assert(stages.at(-1)!.effects[0].cause === 'water', 'sink must use resolved water event')
    if (scenario === 'lethal' && team === 1) assert(game.winner === 1, 'final lethal attack must still provide death stages')
  }
}
assert(api.strikeSequence({ damage: 0, defeated: false, remainingHealth: 0, push: null, effects: [] }).map(({ kind }) => kind).join(',') === 'aim,travel,hit', 'empty locked attack still needs source and miss feedback')
console.log('✓ both teams present hit, push, collision, collateral and terminal deaths in causal order')

{
  const game = field()
  game.map[1][1].unit!.unitID = 2
  game.map[1][2].groundTypeID = 3
  game.map[1][2].unit!.health = 3
  const outcome = attackOutcome(game, { row: 1, column: 1 }, { row: 1, column: 2 })!
  const sequence = api.strikeSequence(outcome)
  assert(sequence.map(({ kind }) => kind).join(',') === 'aim,travel,hit,burn,death', 'grenade hit must precede immediate burn damage and fire death')
  const fire = outcome.effects.filter(({ cause }) => cause === 'fire')
  const tick = { ...outcome, blast: undefined, push: null, effects: fire }
  assert(api.strikeSequence(tick).map(({ kind }) => kind).join(',') === 'burn,death', 'scheduled fire damage must not fake an attack, projectile or miss')
  assert(sequence.at(-1)!.effects[0].unit?.health === 1, 'fire death stage must retain its actual last victim snapshot')
  assert(api.strikeFeedback(2, { kind: 'burn', effects: fire }).cue === null, 'burn tick must not replay the grenade weapon sound')

  const pushed = field()
  pushed.map[1][3].groundTypeID = 3
  pushed.map[1][3].fireUntilRound = 3
  const push = attackOutcome(pushed, { row: 1, column: 1 }, { row: 1, column: 2 })!
  assert(api.strikeSequence(push).map(({ kind }) => kind).join(',') === 'aim,travel,hit,push,burn', 'push landing must happen before fire damage feedback')
}
console.log('✓ fire follows actual hit or movement contact, presents its own tick, and retains final death feedback')

for (const team of [0, 1] as const) for (const scenario of ['push', 'water', 'blocked']) {
  const game = field(team)
  game.map[1][1].unit!.unitID = 3
  if (scenario === 'water') game.map[1][3].groundTypeID = 1
  if (scenario === 'blocked') game.map[1][3].groundTypeID = 4
  if (team === 1) assert(enemyAttackPreviews(game)[0].status === 'attack', 'zero-hit push is a real enemy action, not a miss')
  const stages = api.strikeSequence(resolved(game, team))
  assert(stages.map(({ kind }) => kind).join(',') === (scenario === 'push' ? 'aim,travel,contact,push' : scenario === 'water' ? 'aim,travel,contact,push,death' : 'aim,travel,contact,collision'), 'Pusher contact must precede displacement without a damaging-hit stage')
}
console.log('✓ both teams present push-only actions without fake hit or miss stages')

{
  const game = field(1)
  game.map[1][1].unit!.unitID = 3
  game.map[2][5].unit = { ...game.map[1][2].unit! }
  game.map[1][2].unit = null
  game.map[1][2].buildingID = 1
  game.map[1][2].buildingHealth = 4
  const outcome = resolved(game, 1)
  assert(outcome.effects.length === 0 && outcome.push === null && game.map[1][2].buildingHealth === 4, 'Pusher contact must preserve a building without inventing damage or movement')
  const stages = api.strikeSequence(outcome, true)
  assert(stages.map(({ kind }) => kind).join(',') === 'aim,travel,contact', 'Pusher contact with an intact building must not be presented as a miss')
  assert(api.strikeFeedback(3, stages[2]).cue === 'strike-impact', 'occupied zero-damage contact needs its impact cue')
  assert(api.strikeSequence(outcome, false).at(-1)!.kind === 'hit', 'an empty locked target must remain a miss without a false contact')
}
console.log('✓ enemy Pusher contact with buildings stays distinct from empty-target misses')

assert(typeof api.ActionPlayback === 'function', 'playback must own pending callbacks and input lock')
const playback = new api.ActionPlayback()
const shown: string[] = []
const cancelled = playback.play([{ duration: 10, show: () => { shown.push('old hit') } }, { duration: 1, show: () => { shown.push('stale death') } }])
assert(playback.busy, 'playback must lock synchronously before another action can start')
assert(!await playback.play([{ duration: 1, show: () => { shown.push('overlap') } }]), 'rapid input must not overwrite active playback')
playback.cancel()
assert(!await cancelled && !playback.busy, 'restart/resize cancellation must settle pending work and release lock')
assert(await playback.play([{ duration: 1, show: () => { shown.push('new hit') } }, { duration: 1, show: () => { shown.push('new death') } }]), 'fresh playback must work after cancellation')
await new Promise((resolve) => setTimeout(resolve, 20))
assert(shown.join(',') === 'old hit,new hit,new death' && !playback.busy, 'old callbacks must never mutate a restarted mission or unlock fresh playback')
console.log('✓ playback locks rapid input, settles cancellation and drops stale callbacks')

let land!: () => void
const arrivals: string[] = []
const introduced = playback.play([
  { duration: 0, show: async () => { arrivals.push('players'); await new Promise<void>((resolve) => { land = resolve }) } },
  { duration: 0, show: () => { arrivals.push('enemies') } },
])
await new Promise((resolve) => setTimeout(resolve, 10))
assert(playback.busy && arrivals.join() === 'players', 'enemies and input must wait for actual player animation completion, not a timer')
land()
assert(await introduced && arrivals.join() === 'players,enemies' && !playback.busy, 'finished player animation must release the enemy stage then input')

let rejectOld!: (error: Error) => void
const oldArrival = playback.play([{ duration: 0, show: () => new Promise<void>((_resolve, reject) => { rejectOld = reject }) }])
playback.cancel()
let landFresh!: () => void
const freshArrival = playback.play([{ duration: 0, show: () => new Promise<void>((resolve) => { landFresh = resolve }) }])
rejectOld(new Error('cancelled animation'))
await new Promise((resolve) => setTimeout(resolve, 10))
assert(!await oldArrival && playback.busy, 'a stale rejected animation must not unlock or reject a new match')
landFresh()
assert(await freshArrival && !playback.busy, 'new match must finish after stale animation rejection')

const failedArrival = playback.play([{ duration: 0, show: async () => { throw new Error('arrival failed') } }])
let failure = ''
try { await failedArrival } catch (error) { failure = (error as Error).message }
assert(failure === 'arrival failed' && !playback.busy, 'a current async presentation failure must reject and release its input lock')
console.log('✓ async presentation waits for real completion and safely handles cancellation and errors')

assert(typeof api.intentConnections === 'function', 'planning must expose visible directional connections')
const intentions = field()
const original = api.intentConnections(enemyAttackPreviews(intentions))
assert(original.length === 1 && original[0].order === 1 && original[0].from.x === 50 && original[0].to.x === 0 && original[0].from.y === 230, 'warning endpoints and order must match the locked enemy attack')
attackOutcome(intentions, { row: 1, column: 1 }, { row: 1, column: 2 })
const shifted = api.intentConnections(enemyAttackPreviews(intentions))
assert(shifted[0].from.x === 100 && shifted[0].to.x === 0, 'pushed Rifle must preserve its firing direction and show the actual first impact')
const killed = field()
killed.map[1][2].unit!.health = 1
attackOutcome(killed, { row: 1, column: 1 }, { row: 1, column: 2 })
assert(api.intentConnections(enemyAttackPreviews(killed)).length === 0, 'dead enemies must leave no warning connection')
const sample = { order: 1, from: { row: 1, column: 1 }, to: { row: 1, column: 3 }, status: 'attack' as const, outcome: null, target: null }
const overlap = api.intentConnections([sample, { ...sample, order: 2 }, { ...sample, order: 3, status: 'wait', to: null }, { ...sample, order: 4, status: 'off-map' }])
assert(overlap.length === 2, 'shared threats need separate connections; waits and cancelled attacks need none')
assert(overlap[0].to.x === overlap[1].to.x && overlap[0].to.y === overlap[1].to.y, 'separating overlapping paths must preserve exact target cell')
console.log('✓ warning connections follow shifted locked attacks and keep overlapping threats separate')

for (const [row, column] of [[0, 0], [0, 1], [0, 2], [1, 0], [1, 2], [2, 0], [2, 1], [2, 2]]) {
  const line = api.intentConnections([{ ...sample, to: { row, column } }])[0]
  assert(line.start !== undefined && line.end !== undefined, 'adjacent warnings must expose visible source and arrow endpoints outside sprite centers')
  assert(!/NaN|Infinity/.test(line.path), 'adjacent route must remain finite in every direction')
  for (const [point, center] of [[line.start, line.from], [line.end, line.to]]) {
    assert(Math.abs(point.x - center.x) / 50 + Math.abs(point.y - center.y) / 37.5 <= 1, 'source and arrow endpoints must identify their actual cell, not a neighboring one')
    assert(Math.hypot(point.x - center.x, point.y - center.y) >= Math.min(24, Math.hypot(line.to.x - line.from.x, line.to.y - line.from.y) * .24) - 1e-9, 'path endpoints must leave sprite centers readable')
  }
  assert(Math.hypot(line.end.x - line.start.x, line.end.y - line.start.y) >= 30, 'adjacent arrows must keep a visible directional span')
}
assert(api.intentConnections([{ ...sample, to: sample.from }]).length === 0, 'zero-length warning must not create invalid SVG geometry')
console.log('✓ adjacent warning routes clear sprites in all eight directions')

for (let rotation = 0; rotation < 4; rotation++) {
  const line = animation.intentConnections([{ ...sample, from: { row: 1, column: 1 }, to: { row: 1, column: 4 } }], undefined, 3, rotation, 5)[0]
  for (const [point, center] of [[line.start, line.from], [line.end, line.to]]) {
    assert(Math.abs(point.x - center.x) / 50 + Math.abs(point.y - center.y) / 37.5 <= .95, 'long-range endpoints stay inside their own diamonds with room for borders')
  }
}

const sharedTarget = { row: 2, column: 2 }
const surrounding = api.intentConnections([[1, 1], [1, 2], [1, 3], [2, 1], [2, 3], [3, 1], [3, 2], [3, 3]].map(([row, column], index) => ({
  ...sample, order: index + 1, from: { row, column }, to: sharedTarget,
})))
assert(surrounding.length === 8 && new Set(surrounding.map(({ path }) => path)).size === 8, 'surrounding attackers must keep distinct connections to the shared target')
assert(surrounding.every(({ to }) => to.x === 0 && to.y === 267.5), 'all shared-target paths must identify the same target center')
console.log('✓ surrounding threats remain connected to their own source and shared target')

assert(typeof api.displayedIntents === 'function', 'pending intentions must align with visible combat stages')
const before = [sample, { ...sample, order: 2 }, { ...sample, order: 3 }]
const current = [{ ...sample, from: { row: 1, column: 2 }, to: { row: 1, column: 4 } }]
for (const kind of ['aim', 'travel']) {
  assert(api.displayedIntents(current, before, { kind, effects: [] }) === before, 'pre-impact warnings must still match the unchanged visible board')
}
const shownHit = api.displayedIntents(current, before, { kind: 'hit', effects: [] })
assert(shownHit.length === 1 && shownHit[0].from.column === 1 && shownHit[0].to?.column === 3, 'hit must retain pre-push geometry only for still-pending attackers')
assert(api.displayedIntents(current, before, { kind: 'push', effects: [] })[0].from.column === 2, 'push must move pending warnings to the resolved attacker position')
assert(api.displayedIntents([], before, { kind: 'hit', effects: [] }).length === 0, 'dead or resolved enemies must leave no stale warning')
assert(api.displayedIntents(current, null, null) === current, 'idle presentation must use current intentions without a hover or selection dependency')
assert(api.displayedIntents(current, before, null) === current, 'completed presentation must not retain old endpoints')
console.log('✓ pending warnings track hit, push, death, resolution and idle stages')

for (const defeated of [false, true]) {
  const effects: import('./game.js').StrikeEffect[] = [{
    position: { row: 1, column: 1 }, unit: { unitID: 0, teamID: 0, health: defeated ? 1 : 12, moved: false, attacked: false },
    target: 'unit', team: 0, cause: 'reinforcement', damage: 1, remainingHealth: defeated ? 0 : 11, defeated,
  }]
  const outcome = { effects, damage: 1, remainingHealth: defeated ? 0 : 11, defeated, push: null }
  const stages = animation.strikeSequence(outcome)
  assert(stages.map(({ kind }) => kind).join(',') === (defeated ? 'hit,death' : 'hit'), 'spawn blocking must show actual damage and optional death without an invented attack/travel')
  assert(stages[0].effects[0].damage === 1, 'blocking feedback must preserve the actual one-HP damage')
  for (const unitID of [0, 1, 2, 3, 4] as const) {
    const feedback = animation.strikeFeedback(unitID, stages[0])
    assert(feedback.cue === 'strike-impact' && feedback.impact === 'melee', 'blocking damage must retain its original impact regardless of the blocker weapon')
  }
}
console.log('✓ spawn-block damage uses hit feedback, then destruction when lethal')

const initiativeMap: Cell[][] = Array.from({ length: 6 }, () => Array.from({ length: 8 }, () => ({ groundTypeID: 2, buildingID: 0, unit: null })))
initiativeMap[5][7].buildingID = 2
for (const [row, column, teamID] of [[2, 1, 1], [3, 2, 1], [2, 2, 0], [4, 2, 0], [1, 2, 0]] as const) initiativeMap[row][column].unit = { unitID: 0, teamID }
const initiativeGame = createGame(initiativeMap)
moveUnit(initiativeGame, { row: 2, column: 2 }, { row: 2, column: 4 })
moveUnit(initiativeGame, { row: 4, column: 2 }, { row: 4, column: 2 })
attackOutcome(initiativeGame, { row: 4, column: 2 }, { row: 3, column: 2 })
const realOrder = enemyTurnOrder(initiativeGame)
const visibleMap = structuredClone(initiativeGame.map)
const projected = enemyAttackPreviews(initiativeGame).find(({ order }) => order === 2)!
assert(projected.from.column === 3 && realOrder[1].position.column === 2, 'fixture must distinguish projected enemy push from actual displayed position')
moveUnit(initiativeGame, { row: 1, column: 2 }, { row: 1, column: 2 })
attackOutcome(initiativeGame, { row: 1, column: 2 }, { row: 2, column: 2 })
const displayOrder = (animation as unknown as { displayedEnemyOrder?: (current: typeof realOrder, before: typeof realOrder | null, map: typeof visibleMap | null, stage: animation.StrikeStage | null) => typeof realOrder }).displayedEnemyOrder
assert(typeof displayOrder === 'function', 'initiative playback must use actual unit snapshots rather than simulated threat positions')
const aiming = displayOrder(enemyTurnOrder(initiativeGame), realOrder, visibleMap, { kind: 'aim', effects: [] })
assert(aiming[1].position.row === 2 && aiming[1].position.column === 2, 'aim highlight must remain on displayed unit, never projected destination')
const pushed = displayOrder(enemyTurnOrder(initiativeGame), realOrder, visibleMap, { kind: 'push', effects: [] })
assert(pushed[1].position.row === 3 && pushed[1].position.column === 2, 'after push, initiative highlight must follow actual new position')
console.log('✓ initiative uses real animation snapshots even when earlier enemy attacks project another displacement')

const hoveredConnections = animation.intentConnections as (plans: Parameters<typeof animation.intentConnections>[0], hovered: import('./game.js').Position | null) => ReturnType<typeof animation.intentConnections>
assert(hoveredConnections([sample], null).length === 0, 'no hovered source or target must hide all warning arrows')
assert(hoveredConnections([sample], sample.from).length === 1 && hoveredConnections([sample], sample.to).length === 1, 'hovering source or planned target must reveal its arrow')
assert(hoveredConnections([sample], { row: 0, column: 0 }).length === 0, 'unrelated cells must not reveal warnings')
assert(hoveredConnections([sample, { ...sample, order: 2, from: { row: 2, column: 3 } }], sample.to).length === 2, 'shared target hover must reveal every incoming arrow')
const direct = animation.intentConnections([sample])[0]
assert(direct.path.includes(' L ') && !direct.path.includes(' C '), 'direct-fire preview must be straight')
const blast = [{ row: 1, column: 3 }]
const grenade = animation.intentConnections([{ ...sample, outcome: { damage: 2, remainingHealth: 10, defeated: false, effects: [], push: null, impact: sample.to, blast } }])[0]
assert(grenade.path.includes(' C ') && grenade.path !== direct.path, 'grenade preview must visibly arc')
const intercepted = animation.intentConnections([{ ...sample, outcome: { damage: 3, remainingHealth: 9, defeated: false, effects: [], push: null, impact: { row: 1, column: 2 } } }])[0]
assert(intercepted.to.x === 50, 'straight arrow must end on the real blocker, not the intended target')
console.log('✓ hover filtering distinguishes straight, intercepted and arcing intentions')

type BadgeBounds = { left: number, top: number, right: number, bottom: number }
const layoutBadges = (animation as unknown as { previewBadgePositions?: (boxes: BadgeBounds[], viewport: BadgeBounds, obstacles?: BadgeBounds[]) => { left: number, top: number }[] }).previewBadgePositions
assert(typeof layoutBadges === 'function', 'damage labels need collision-free placement for small tiles')
const boxes = [
  { left: 70, top: 80, right: 110, bottom: 96 },
  { left: 84, top: 80, right: 124, bottom: 96 },
  { left: 98, top: 80, right: 138, bottom: 96 },
  { left: 84, top: 66, right: 134, bottom: 121 },
  { left: 170, top: 120, right: 200, bottom: 136 },
]
const originalBoxes = JSON.stringify(boxes)
const positions = layoutBadges(boxes, { left: 0, top: 0, right: 200, bottom: 200 })
const placed = boxes.map((box, index) => ({ left: positions[index].left, top: positions[index].top, right: positions[index].left + box.right - box.left, bottom: positions[index].top + box.bottom - box.top }))
for (const [index, box] of placed.entries()) {
  assert(box.left >= 0 && box.right <= 200 && box.top >= 0 && box.bottom <= 200, 'visible labels must stay within the viewport')
  assert(placed.slice(0, index).every((other) => box.right <= other.left || box.left >= other.right || box.bottom <= other.top || box.top >= other.bottom), '14px-separated victims and tall shared labels must remain distinct')
}
assert(positions[4].left === 170 && positions[4].top === 120, 'unobstructed labels must keep their original anchor')
assert(JSON.stringify(boxes) === originalBoxes, 'placement must not mutate input geometry')
console.log('✓ small-tile and shared damage labels retain readable size without overlap')
const packed = layoutBadges(Array.from({ length: 3 }, () => ({ left: 100, top: 150, right: 160, bottom: 250 })), { left: 0, top: 0, right: 300, bottom: 300 })
assert(packed.every(({ left, top }) => left >= 0 && left + 60 <= 300 && top >= 0 && top + 100 <= 300), 'tall shared badges must use horizontal room instead of leaving the viewport')
assert(packed.some(({ left }) => left !== 100), 'packed labels need horizontal displacement when vertical room is exhausted')
const belowHud = layoutBadges([{ left: 10, top: 10, right: 50, bottom: 26 }], { left: 0, top: 0, right: 200, bottom: 200 }, [{ left: 0, top: 0, right: 200, bottom: 50 }])
assert(belowHud[0].top >= 50, 'damage labels must avoid the mission and controls overlay')
const nearBottom = layoutBadges([{ left: 80, top: 240, right: 120, bottom: 260 }], { left: 0, top: 0, right: 200, bottom: 200 })
assert(nearBottom[0].left === 80 && nearBottom[0].top === 180, 'edge labels stay at the nearest viewport edge instead of crossing the board')
const saturated = animation.previewBadgePositions([{ left: 40, top: 40, right: 60, bottom: 50 }], { left: 0, top: 0, right: 100, bottom: 100 }, [{ left: 0, top: 0, right: 100, bottom: 100 }])
assert(saturated[0].left >= 0 && saturated[0].top >= 0 && saturated[0].left + 20 <= 100 && saturated[0].top + 10 <= 100, 'saturated placement must report bounded fallback geometry')
assert((saturated[0] as { overflow?: boolean }).overflow === true, 'saturated placement must expose lack of free space to its UI consumer')

const collapseEffects = hit.map(effect => ({ ...effect, cause: 'collapse' as const, defeated: true, remainingHealth: 0 }))
const collapseStages = api.strikeSequence!({ damage: 5, remainingHealth: 0, defeated: true, effects: collapseEffects, push: null })
assert(collapseStages.map(stage => stage.kind).join(',') === 'collapse,death', 'terrain collapse shows a loss without aim, projectile or fake impact')
assert(api.strikeFeedback!(10, collapseStages[0]).impact === null && api.strikeFeedback!(10, collapseStages[0]).cue !== 'drown', 'terrain collapse never uses a weapon or drowning feedback')
assert(api.strikeFeedback!(10, collapseStages[1]).cue !== 'drown', 'collapse loss is distinct from river drowning')
console.log('✓ arena collapse has its own presentation without a projectile or drowning cue')
