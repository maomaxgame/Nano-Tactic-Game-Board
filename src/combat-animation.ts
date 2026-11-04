import type { AttackForecast, EnemyAttackPreview, StrikeEffect } from './game.js'

export function intentConnections(plans: EnemyAttackPreview[]) {
  return plans.flatMap((plan) => {
    if (!plan.to || plan.status === 'wait' || plan.status === 'off-map') return []
    const from = { x: plan.from.column * 100 + 50, y: plan.from.row * 100 + 50 }
    const to = { x: plan.to.column * 100 + 50, y: plan.to.row * 100 + 50 }
    const dx = to.x - from.x, dy = to.y - from.y
    const length = Math.hypot(dx, dy)
    const bend = (plan.order % 2 ? 1 : -1) * (28 + plan.order * 4)
    const control = { x: (from.x + to.x) / 2 - dy / length * bend, y: (from.y + to.y) / 2 + dx / length * bend }
    // Stop inside the target cell, clear of its sprite and health label.
    const end = { x: to.x - dx / length * 38, y: to.y - dy / length * 38 }
    return [{ order: plan.order, from, to,
      path: `M ${from.x} ${from.y} Q ${control.x} ${control.y} ${end.x} ${end.y}`,
      label: { x: from.x * .25 + control.x * .5 + end.x * .25, y: from.y * .25 + control.y * .5 + end.y * .25 },
    }]
  })
}

export type StrikeStage = { kind: 'hit' | 'push' | 'collision' | 'death', effects: StrikeEffect[] }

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
