import { projectVector } from './isometric.js'
import type { Position } from './game.js'
import type { TeamID, UnitID } from './map.js'

export function unitFacing(teamID: TeamID, from: Position, to?: Position | null): 1 | -1 {
  const x = to ? projectVector(from, to).x : 0
  return x === 0 ? (teamID === 0 ? 1 : -1) : x < 0 ? -1 : 1
}

export const UNIT_ANIMATION_FRAMES = {
  idle: [0, 1], attack: [2, 3], hurt: [4, 5], still: [0],
  'self-heal': [0, 1],
} as const

export type UnitAnimationState = keyof typeof UNIT_ANIMATION_FRAMES

// Source atlas foot baselines, normalized to the Cutter's ground anchor.
export const UNIT_SPRITE_BASELINES = [169, 177, 169, 172, 171, 178, 158, 157, 169, 169] as const
export const UNIT_SPRITE_TOPS = [51, 61, 73, 59, 55, 65, 66, 43, 37, 38] as const

export function unitSpriteGeometry(unitID: UnitID, teamID: TeamID, state: UnitAnimationState) {
  if (unitID >= 5) {
    const identity = unitID <= 6 ? 0 : unitID - 6
    const pose = state === 'hurt' ? 2 : state === 'attack' ? 1 : 0
    // Measured from retained 512px source cells; each state shares the same ground pivot.
    const baseline = [[471.5, 472, 472], [449, 464.5, 450], [483, 466, 469], [468, 468, 468]][identity][pose]
    const top = [[41, 42, 47], [41, 11, 43], [37, 41, 34], [58, 50, 49]][identity][pose]
    const scale = unitID >= 7 ? 1.22 : 1
    return { row: pose * 50, anchor: (169 / 181 - baseline / 512) * 100,
      head: 169 / 181 + (top - baseline) / 512 * scale, poseA: 0, poseB: state === 'still' ? 0 : 100, scale }
  }
  const row = unitID === 4 ? 8 + teamID : teamID * 4 + unitID
  const frames = UNIT_ANIMATION_FRAMES[state]
  const step = state === 'self-heal' ? 100 : 20
  return { row: unitID === 4 ? teamID * 100 : row / 7 * 100,
    anchor: (169 - UNIT_SPRITE_BASELINES[row]) / 181 * 100,
    head: (UNIT_SPRITE_TOPS[row] + 169 - UNIT_SPRITE_BASELINES[row]) / 181,
    poseA: frames[0] * step, poseB: frames[frames.length - 1] * step, scale: 1 }
}

export function unitAnimationState({ alive, moving = false, attacking = false, selfHealing = false, effects = [] }: {
  alive: boolean
  moving?: boolean
  attacking?: boolean
  selfHealing?: boolean
  effects?: readonly { target: 'unit' | 'building', damage: number }[]
}): UnitAnimationState {
  if (effects.some((effect) => effect.target === 'unit' && effect.damage > 0)) return 'hurt'
  if (!alive || moving) return 'still'
  return attacking ? selfHealing ? 'self-heal' : 'attack' : 'idle'
}
