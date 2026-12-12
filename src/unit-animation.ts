import { projectVector } from './isometric.js'
import type { Position } from './game.js'
import type { TeamID, UnitID } from './map.js'

export function unitFacing(teamID: TeamID, from: Position, to?: Position | null, rotation = 0): 1 | -1 {
  const x = to ? projectVector(from, to, 100, rotation).x : 0
  return x === 0 ? (teamID === 0 ? 1 : -1) : x < 0 ? -1 : 1
}

export const UNIT_ANIMATION_FRAMES = {
  idle: [0, 1], attack: [2, 3], hurt: [4, 5], still: [0],
  'self-heal': [0, 1],
  'shield-ready': [0], 'shield-brace': [1], 'shield-planted': [2],
} as const

export type UnitAnimationState = keyof typeof UNIT_ANIMATION_FRAMES

// Source atlas foot baselines, normalized to the Cutter's ground anchor.
export const UNIT_SPRITE_BASELINES = [169, 177, 169, 172, 171, 178, 158, 157, 169, 169] as const
export const UNIT_SPRITE_TOPS = [51, 61, 73, 59, 55, 65, 66, 43, 37, 38] as const
const MAX_NORMAL_UNIT_HEIGHT = Math.max(...UNIT_SPRITE_BASELINES.map((baseline, row) => baseline - UNIT_SPRITE_TOPS[row])) / 181

export function unitSpriteGeometry(unitID: UnitID, teamID: TeamID, state: UnitAnimationState) {
  if (state === 'shield-ready' || state === 'shield-brace' || state === 'shield-planted') {
    const pose = UNIT_ANIMATION_FRAMES[state][0]
    // Measured in the three 887 px poses. Match the original standing height and board ground pivot.
    const baseline = (pose === 0 ? 759 : 769) / 887
    const top = [147, teamID === 0 ? 250 : 252, 245][pose] / 887
    const scale = (113 / 181) / (612 / 887)
    return { row: teamID * 100, anchor: (169 / 181 - baseline) * scale * 100,
      head: 169 / 181 + (top - baseline) * scale, poseA: pose * 50, poseB: pose * 50, scale }
  }
  if (unitID >= 5) {
    const identity = unitID <= 6 ? 0 : unitID - 6
    const pose = state === 'hurt' ? 2 : state === 'attack' ? 1 : 0
    // Measured from retained 512px source cells; each state shares the same ground pivot.
    const baselines = [[471.5, 472, 472], [449, 464.5, 450], [483, 466, 469], [468, 468, 468], [479, 479, 479]][identity]
    const tops = [[41, 42, 47], [41, 11, 43], [37, 41, 34], [58, 50, 49], [16.5, 26, 27.5]][identity]
    const baseline = baselines[pose], top = tops[pose]
    // Keep one scale per identity: mini-bosses 125%, final BOSS 150% of the tallest soldier.
    const scale = unitID >= 7
      ? (unitID === 10 ? 1.5 : 1.25) * MAX_NORMAL_UNIT_HEIGHT / ((baselines[0] - tops[0]) / 512) : 1
    return { row: pose * 50, anchor: (169 / 181 - baseline / 512) * scale * 100,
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
