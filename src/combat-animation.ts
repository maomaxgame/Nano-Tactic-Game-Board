import type { AttackForecast, EnemyAttackPreview, StrikeEffect, GameCell, Position, enemyTurnOrder } from './game.js'
import type { UnitID } from './map.js'
import type { SoundCue } from './sfx.js'
import { projectCell } from './isometric.js'
import { weaponID } from './game.js'

export function intentConnections(plans: EnemyAttackPreview[], hovered?: Position | null, rows = 0, rotation = 0, columns = rows) {
  return plans.flatMap((plan) => {
    if (!plan.to || plan.status === 'wait' || plan.status === 'off-map') return []
    if (hovered !== undefined && (!hovered || ![plan.from, plan.to].some(({ row, column }) => row === hovered.row && column === hovered.column))) return []
    const target = plan.outcome?.impact ?? plan.to
    const from = projectCell(plan.from, rows, 100, rotation, columns)
    const to = projectCell(target, rows, 100, rotation, columns)
    const dx = to.x - from.x, dy = to.y - from.y
    const length = Math.hypot(dx, dy)
    if (length === 0) return []
    const direction = { x: dx / length, y: dy / length }
    const blast = plan.outcome?.blast ?? []
    const bend = Math.min(100, length * .4)
    // Endpoints stay inside their own cells so adjacent targets cannot be mistaken for neighbors.
    const startTrim = Math.min(24, length * .24), endTrim = Math.min(24, length * .26)
    const start = { x: from.x + direction.x * startTrim, y: from.y + direction.y * startTrim }
    const end = { x: to.x - direction.x * endTrim, y: to.y - direction.y * endTrim }
    const first = { x: start.x + dx * .2, y: start.y + dy * .2 - bend }
    const last = { x: end.x - dx * .2, y: end.y - dy * .2 - bend }
    return [{ order: plan.order, from, to, start, end, blast,
      path: blast.length || plan.outcome?.delivery === 'dart' ? `M ${start.x} ${start.y} C ${first.x} ${first.y} ${last.x} ${last.y} ${end.x} ${end.y}`
        : `M ${start.x} ${start.y} L ${end.x} ${end.y}`,
    }]
  })
}

export type StrikeStage = { kind: 'aim' | 'travel' | 'hit' | 'contact' | 'push' | 'collision' | 'burn' | 'poison' | 'collapse' | 'death', effects: StrikeEffect[] }

type BadgeBounds = { left: number, top: number, right: number, bottom: number }

export function previewBadgePositions(boxes: BadgeBounds[], viewport: BadgeBounds, obstacles: BadgeBounds[] = []) {
  const placed = [...obstacles]
  return boxes.map((box) => {
    const width = box.right - box.left, height = box.bottom - box.top
    const lefts = [Math.max(viewport.left, Math.min(box.left, viewport.right - width)), viewport.left, ...placed.flatMap((other) => [other.left - width - 2, other.right + 2])]
      .filter((left) => left >= viewport.left && left + width <= viewport.right)
    const orderedLefts = [...new Set(lefts)].sort((a, b) => Math.abs(a - box.left) - Math.abs(b - box.left))
    const orderedObstacles = [...placed].sort((a, b) => a.top - b.top)
    const anchorTop = Math.max(viewport.top, Math.min(box.top, viewport.bottom - height))
    let nearest: { left: number, top: number } | undefined
    let distance = Infinity
    for (const left of orderedLefts) {
      const dx = Math.abs(left - box.left)
      if (dx >= distance) break
      // Sweep occupied vertical intervals instead of testing every x/y/obstacle combination.
      let above = anchorTop, below = anchorTop
      for (const other of orderedObstacles) {
        if (left + width > other.left && left < other.right && below + height > other.top && below < other.bottom) below = other.bottom + 2
      }
      for (let index = orderedObstacles.length - 1; index >= 0; index--) {
        const other = orderedObstacles[index]
        if (left + width > other.left && left < other.right && above + height > other.top && above < other.bottom) above = other.top - height - 2
      }
      for (const top of [above, below]) {
        if (top < viewport.top || top + height > viewport.bottom) continue
        const candidateDistance = dx + Math.abs(top - box.top)
        if (candidateDistance < distance) {
          nearest = { left, top }
          distance = candidateDistance
        }
      }
    }
    const { left, top } = nearest ?? { left: Math.max(viewport.left, Math.min(box.left, viewport.right - width)), top: anchorTop }
    placed.push({ left, top, right: left + width, bottom: top + height })
    return { left, top, overflow: nearest === undefined }
  })
}

export function strikeFeedback(unitID: UnitID, stage: StrikeStage, delivery?: AttackForecast['delivery']): { cue: SoundCue | null, impact: 'projectile' | 'melee' | 'grenade' | 'heal' | 'poison' | null } {
  unitID = weaponID(unitID) ?? unitID
  if (stage.kind === 'poison') return { cue: 'shot-impact', impact: 'poison' }
  if (stage.kind === 'hit' && stage.effects.some(({ cause }) => cause === 'heal')) return { cue: 'confirm', impact: 'heal' }
  if (stage.kind === 'hit' && stage.effects.some(({ cause }) => cause === 'poison-apply')) return { cue: delivery === 'melee' ? 'strike-impact' : 'shot-impact', impact: 'poison' }
  if (unitID === 4 && stage.kind === 'travel') return { cue: delivery === 'melee' ? 'strike' : 'shot', impact: null }
  if (stage.kind === 'hit' && stage.effects.some(({ cause }) => cause === 'reinforcement')) return { cue: 'strike-impact', impact: 'melee' }
  if (unitID === 2 && stage.kind === 'travel') return { cue: 'grenade-launch', impact: null }
  if (unitID === 2 && stage.kind === 'hit') return { cue: 'grenade-impact', impact: 'grenade' }
  if (unitID === 0 && stage.kind === 'travel') return { cue: 'slash', impact: null }
  if (unitID === 0 && stage.kind === 'hit' && stage.effects.some(({ cause }) => cause === 'hit')) return { cue: 'slash-impact', impact: 'melee' }
  const melee = unitID === 0 || unitID === 3
  if (stage.kind === 'travel') return { cue: melee ? 'strike' : 'shot', impact: null }
  if (stage.kind === 'hit' && stage.effects.some(({ cause }) => cause === 'hit') || stage.kind === 'contact') {
    return { cue: melee ? 'strike-impact' : 'shot-impact', impact: melee ? 'melee' : 'projectile' }
  }
  return { cue: stage.kind === 'death' && stage.effects.some(({ cause, defeated }) => cause === 'water' && defeated) ? 'drown' : null, impact: null }
}

export function displayedIntents(current: EnemyAttackPreview[], before: EnemyAttackPreview[] | null, stage: StrikeStage | null): EnemyAttackPreview[] {
  if (before && (stage?.kind === 'aim' || stage?.kind === 'travel')) return before
  if (stage?.kind !== 'hit' && stage?.kind !== 'contact' || !before) return current
  return current.map((plan) => before.find(({ order }) => order === plan.order) ?? plan)
}

export function displayedEnemyOrder(current: ReturnType<typeof enemyTurnOrder>, before: ReturnType<typeof enemyTurnOrder> | null, map: GameCell[][] | null, stage: StrikeStage | null) {
  if (!before || !map || !stage || !['aim', 'travel', 'hit', 'contact'].includes(stage.kind)) return current
  return before.filter(({ position }) => {
    const unit = map[position.row][position.column].unit
    return unit?.teamID === 1 && unit.health > 0
  })
}

export function strikeSequence(outcome: AttackForecast, targetPresent = false): StrikeStage[] {
  if (outcome.effects.length && outcome.effects.every(({ cause }) => cause === 'collapse')) {
    return [{ kind: 'collapse', effects: outcome.effects }, { kind: 'death', effects: outcome.effects.filter(({ defeated }) => defeated) }]
  }
  if (outcome.effects.length && outcome.effects.every(({ cause }) => cause === 'poison')) {
    const deaths = outcome.effects.filter(({ defeated }) => defeated)
    return [{ kind: 'poison', effects: outcome.effects }, ...(deaths.length ? [{ kind: 'death' as const, effects: deaths }] : [])]
  }
  const blocking = outcome.effects.some(({ cause }) => cause === 'reinforcement')
  const burning = outcome.effects.length > 0 && outcome.effects.every(({ cause }) => cause === 'fire') && !outcome.blast && !outcome.push
  const stages: StrikeStage[] = blocking || burning ? [] : [{ kind: 'aim', effects: [] }, { kind: 'travel', effects: [] }]
  const hits = outcome.effects.filter(({ cause }) => cause === 'hit' || cause === 'reinforcement' || cause === 'heal' || cause === 'poison-apply')
  if (!burning) {
    if (hits.length || !outcome.push && !targetPresent) stages.push({ kind: 'hit', effects: hits })
    else stages.push({ kind: 'contact', effects: [] })
  }
  if (outcome.push) stages.push({ kind: outcome.push.blocked ? 'collision' : 'push', effects: outcome.effects.filter(({ cause }) => cause === 'collision') })
  const fire = outcome.effects.filter(({ cause }) => cause === 'fire')
  if (fire.length) stages.push({ kind: 'burn', effects: fire })
  const deaths = outcome.effects.filter(({ defeated }) => defeated)
  if (deaths.length) stages.push({ kind: 'death', effects: deaths })
  return stages
}

// One timer owns one action. Cancellation also settles its awaiting caller.
export class ActionPlayback {
  busy = false
  private timer: ReturnType<typeof setTimeout> | undefined
  private finish: ((completed: boolean) => void) | undefined

  play(steps: { duration: number, show: () => void | Promise<void> }[]): Promise<boolean> {
    if (this.busy) return Promise.resolve(false)
    this.busy = true
    return new Promise((resolve, reject) => {
      let index = 0
      const finish = (completed: boolean) => {
        this.timer = undefined
        this.finish = undefined
        this.busy = false
        resolve(completed)
      }
      this.finish = finish
      const fail = (error: unknown) => {
        if (this.finish !== finish) return
        this.timer = undefined
        this.finish = undefined
        this.busy = false
        reject(error)
      }
      const advance = () => {
        if (index === steps.length) return finish(true)
        const step = steps[index++]
        try {
          Promise.resolve(step.show()).then(() => {
            if (this.finish === finish) this.timer = setTimeout(advance, step.duration)
          }, fail)
        } catch (error) {
          fail(error)
        }
      }
      advance()
    })
  }

  cancel() {
    clearTimeout(this.timer)
    this.finish?.(false)
  }
}
