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
