import * as animation from './unit-animation.js'

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

type Input = { alive: boolean, moving?: boolean, attacking?: boolean, effects?: { target: 'unit' | 'building', damage: number }[] }
const state = (animation as { unitAnimationState?: (input: Input) => string }).unitAnimationState
assert(typeof state === 'function', 'sprite state must be derived from actual playback effects')
assert(state({ alive: true }) === 'idle', 'waiting survivors must idle')
assert(state({ alive: true, attacking: true }) === 'attack', 'real attackers must play attack poses')
assert(state({ alive: true, moving: true, attacking: true }) === 'still', 'movement suppresses idle and stationary attack poses')
assert(state({ alive: false }) === 'still', 'defeated units must not idle before removal')
assert(state({ alive: true, effects: [{ target: 'building', damage: 4 }] }) === 'idle', 'building-only damage must not injure a colocated unit')
assert(state({ alive: true, effects: [{ target: 'unit', damage: 0 }] }) === 'idle', 'misses and zero-damage previews must not trigger hurt')
assert(state({ alive: true, effects: [{ target: 'unit', damage: 1 }] }) === 'hurt', 'actual unit damage must trigger hurt regardless of its source')
assert(state({ alive: true, effects: [{ target: 'building', damage: 2 }, { target: 'unit', damage: 1 }] }) === 'hurt', 'collateral damage can hurt a unit and its colocated building independently')
assert(state({ alive: false, effects: [{ target: 'unit', damage: 10 }] }) === 'hurt', 'fatal damage may show its hit pose before the separate death stage')
assert(state({ alive: true, moving: true, attacking: true, effects: [{ target: 'unit', damage: 1 }] }) === 'hurt', 'actual injury has priority over other poses')

const frames = (animation as { UNIT_ANIMATION_FRAMES?: Record<string, readonly number[]> }).UNIT_ANIMATION_FRAMES
assert(frames !== undefined, 'drawn animation frame metadata must exist')
assert(['idle', 'attack', 'hurt'].every((key) => frames[key].length >= 2 && frames[key].length <= 4), 'every animation needs multiple drawn frames within the four-frame limit')
assert(frames.idle.join() === '0,1' && frames.attack.join() === '2,3' && frames.hurt.join() === '4,5', 'runtime frame indices must agree with the retained sprite atlas')
console.log('✓ drawn sprite state follows real unit damage, movement, attacks and defeat with bounded frame sequences')

const facing = (animation as { unitFacing?: (teamID: number, from: { row: number, column: number }, to?: { row: number, column: number } | null, rotation?: number) => number }).unitFacing
assert(typeof facing === 'function', 'unitFacing must derive facing from faction or projected direction')
const origin = { row: 3, column: 3 }
assert(facing(0, origin) === 1 && facing(1, origin) === -1, 'targetless factions must face opposing default directions')
for (const team of [0, 1]) {
  for (const [row, column, expected] of [[4, 3, -1], [2, 3, 1], [3, 4, 1], [3, 2, -1], [4, 2, -1], [2, 4, 1]]) {
    assert(facing(team, origin, { row, column }) === expected, 'movement and targets must follow projected horizontal direction for either faction')
  }
  assert(facing(team, origin, { row: 4, column: 4 }) === (team === 0 ? 1 : -1), 'screen-vertical targets keep faction facing with the existing two-direction artwork')
  assert(facing(team, origin, origin) === (team === 0 ? 1 : -1), 'zero-length directions must use faction defaults')
}
console.log('✓ all factions face projected movement and targets with stable defaults')

for (let rotation = 0; rotation < 4; rotation++) {
  assert(facing(0, origin, { row: 3, column: 4 }, rotation) === [1, -1, -1, 1][rotation], 'facing follows rotated movement and attacks')
}

const geometry = (animation as { unitSpriteGeometry?: (unitID: number, teamID: number, state: string) => { row: number, anchor: number, head: number, poseA: number, poseB: number, scale: number } }).unitSpriteGeometry
assert(typeof geometry === 'function', 'renderer must share calibrated sprite geometry for all unit types')
const normalHeight = Math.max(...[0, 1, 2, 3, 4].flatMap(id => [0, 1].map(team => 169 / 181 - geometry(id, team, 'idle').head)))
for (const [id, baselines] of [[5, [471.5, 472, 472]], [6, [471.5, 472, 472]], [7, [449, 464.5, 450]], [8, [483, 466, 469]], [9, [468, 468, 468]]] as const) {
  for (const [index, pose] of ['idle', 'attack', 'hurt'].entries()) {
    const sprite = geometry(id, id >= 7 ? 1 : 0, pose)
    assert(sprite.row === index * 50 && sprite.poseA === 0 && sprite.poseB === 100, 'new sprite states select their two drawn cells in the correct atlas row')
    assert(Math.abs((baselines[index] / 512 - 169 / 181) * sprite.scale + sprite.anchor / 100) < .000001, 'all states retain the same ground pivot after scaling and anchoring')
    assert(Number.isFinite(sprite.head) && sprite.head < 169 / 181, 'healthbar anchor is finite and above feet')
    assert(sprite.scale === (id >= 7 ? geometry(id, 1, 'idle').scale : 1), 'boss scale stays stable across poses, civilians keep ordinary scale')
  }
  if (id >= 7) {
    const boss = geometry(id, 1, 'idle')
    assert(Math.abs((169 / 181 - boss.head) / normalHeight - 1.25) < .000001, 'each mini-boss must be 25% taller than the tallest ordinary unit')
  }
  assert(geometry(id, 0, 'still').poseB === 0, 'movement and reduced-motion still state cannot play idle poses')
}
assert(geometry(1, 0, 'attack').poseA === 40 && geometry(1, 0, 'attack').poseB === 60, 'existing six-column soldier frames are preserved')
assert(geometry(4, 1, 'self-heal').row === 100 && geometry(4, 1, 'self-heal').poseB === 100, 'Medic self-heal keeps separate two-column sheet')
console.log('✓ special sprite rows and state-specific foot anchors remain stable without changing existing artwork geometry')

const finalBoss = geometry(10, 1, 'idle')
assert(Math.abs((169 / 181 - finalBoss.head) / normalHeight - 1.5) < .000001, 'final BOSS is 50% taller than ordinary units and larger than mini-bosses')
for (const [index, pose] of ['idle', 'attack', 'hurt'].entries()) {
  const sprite = geometry(10, 1, pose)
  assert(sprite.row === index * 50 && sprite.scale === finalBoss.scale, 'final BOSS retains the calibrated scale for every pose')
  assert(Math.abs((479 / 512 - 169 / 181) * sprite.scale + sprite.anchor / 100) < .000001, 'final BOSS feet remain on the shared ground pivot in all states')
  assert(Number.isFinite(sprite.head), 'final BOSS healthbar stays anchored to the drawn head')
}
assert(geometry(10, 1, 'still').poseB === 0, 'final BOSS still frame supports movement and reduced motion')
console.log('✓ final BOSS is larger with a stable pivot across all drawn states')

for (const team of [0, 1] as const) {
  for (const [index, pose] of ['shield-ready', 'shield-brace', 'shield-planted'].entries()) {
    const sprite = geometry(3, team, pose)
    assert(sprite.row === team * 100 && sprite.poseA === index * 50 && sprite.poseB === sprite.poseA, 'Pusher shield playback selects the drawn team pose')
    const baseline = (index === 0 ? 759 : 769) / 887
    assert(Math.abs((baseline - 169 / 181) * sprite.scale + sprite.anchor / 100) < .000001, 'shield poses share a stable ground pivot')
  }
}
