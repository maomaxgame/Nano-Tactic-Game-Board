import type { AttackForecast, EnemyAttackPreview, StrikeEffect } from './game.js'

export function intentConnections(plans: EnemyAttackPreview[]) {
  const labels: { x: number, y: number }[] = []
  return plans.flatMap((plan) => {
    if (!plan.to || plan.status === 'wait' || plan.status === 'off-map') return []
    const from = { x: plan.from.column * 100 + 50, y: plan.from.row * 100 + 50 }
    const to = { x: plan.to.column * 100 + 50, y: plan.to.row * 100 + 50 }
    const dx = to.x - from.x, dy = to.y - from.y
    const length = Math.hypot(dx, dy)
    if (length === 0) return []
    const side = plan.order % 2 ? 1 : -1
    const normal = { x: -dy / length * side, y: dx / length * side }
    let bend = 28 + Math.floor((plan.order - 1) / 2) % 3 * 8
    // Route along cell edges so adjacent sprites cannot hide the connection.
    const edge = 60 / Math.max(Math.abs(normal.x), Math.abs(normal.y))
    const start = { x: from.x + normal.x * edge, y: from.y + normal.y * edge }
    const end = { x: to.x + normal.x * edge, y: to.y + normal.y * edge }
    const label = { x: (start.x + end.x) / 2 + normal.x * bend * .75, y: (start.y + end.y) / 2 + normal.y * bend * .75 }
    // Keep 18-unit number circles separated, including perpendicular attacks.
    while (labels.some((other) => Math.hypot(label.x - other.x, label.y - other.y) < 44)) {
      bend += 24
      label.x += normal.x * 18
      label.y += normal.y * 18
    }
    labels.push(label)
    const first = { x: start.x + normal.x * bend, y: start.y + normal.y * bend }
    const last = { x: end.x + normal.x * bend, y: end.y + normal.y * bend }
    return [{ order: plan.order, from, to, start, end,
      path: `M ${start.x} ${start.y} C ${first.x} ${first.y} ${last.x} ${last.y} ${end.x} ${end.y}`,
      label,
    }]
  })
}

export type StrikeStage = { kind: 'hit' | 'push' | 'collision' | 'death', effects: StrikeEffect[] }

export function displayedIntents(current: EnemyAttackPreview[], before: EnemyAttackPreview[] | null, stage: StrikeStage | null): EnemyAttackPreview[] {
  if (stage?.kind !== 'hit' || !before) return current
  return current.map((plan) => before.find(({ order }) => order === plan.order) ?? plan)
}

export function strikeSequence(outcome: AttackForecast): StrikeStage[] {
  const stages: StrikeStage[] = [{ kind: 'hit', effects: outcome.effects.filter(({ cause }) => cause === 'hit') }]
  if (outcome.push) stages.push({ kind: outcome.push.blocked ? 'collision' : 'push', effects: outcome.effects.filter(({ cause }) => cause === 'collision') })
  const deaths = outcome.effects.filter(({ defeated }) => defeated)
  if (deaths.length) stages.push({ kind: 'death', effects: deaths })
  return stages
}

// One timer owns one action. Cancellation also settles its awaiting caller.
export class ActionPlayback {
  busy = false
  private timer: ReturnType<typeof setTimeout> | undefined
  private finish: ((completed: boolean) => void) | undefined

  play(steps: { duration: number, show: () => void }[]): Promise<boolean> {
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
      const advance = () => {
        if (index === steps.length) return finish(true)
        const step = steps[index++]
        try {
          step.show()
          if (this.finish === finish) this.timer = setTimeout(advance, step.duration)
        } catch (error) {
          this.timer = undefined
          this.finish = undefined
          this.busy = false
          reject(error)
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
