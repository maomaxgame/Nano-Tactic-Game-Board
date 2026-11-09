import { projectVector } from './isometric.js'
import type { Position } from './game.js'
import type { TeamID } from './map.js'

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
