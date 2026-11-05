import { attackOutcome, attackForecast, BUILDING_HEALTH, DEFENSE_ROUNDS, movementPath, moveUnit, protectedBuildings, type AttackForecast, type EnemyAction, type EnemyAttackPreview, type Game, type Position } from './game.js'
import type { TeamID } from './map.js'

export type CombatEffect =
  | { kind: 'attack', from: Position, position: Position, damage: number, defeated: boolean, attacker: TeamID, outcome: AttackForecast }
  | { kind: 'failure', position: Position, reason: string }

type MovementEffect = Extract<EnemyAction, { kind: 'move' }>
export type Interaction = { selected: Position | null, message: string, effect: CombatEffect | MovementEffect | null }

export function matchStatus(game: Game): string {
  if (game.winner === 0) return 'Victory — buildings defended'
  if (game.winner === 1) return game.resultReason === 'buildings' ? 'Defeat — all buildings destroyed' : 'Defeat — all friendly units lost'
  return game.turn === 0 ? 'Your turn' : 'Enemy turn'
}

export function battleResult(game: Game, busy: boolean): { label: 'Victory' | 'Defeat', detail: string } | null {
  if (busy || game.winner === null) return null
  const label = game.winner === 0 ? 'Victory' : 'Defeat'
  return { label, detail: matchStatus(game).replace(`${label} — `, '') }
}

function coordinates(position: Position): string {
  return `${position.row + 1},${position.column + 1}`
}

function strikeText(outcome: AttackForecast): string {
  const push = outcome.push ? `Push ${outcome.push.blocked ? 'blocked at' : 'to'} ${coordinates(outcome.push.to)}. ` : ''
  const effects = outcome.effects.map((effect) => {
    const target = effect.target === 'building' ? 'building' : `${effect.team === 0 ? 'Player' : 'Enemy'} unit`
    return `${effect.cause}: ${target} at ${coordinates(effect.position)} · ${effect.damage} damage · HP ${effect.remainingHealth + effect.damage} → ${effect.remainingHealth}${effect.defeated ? ' · Defeat' : ''}`
  }).join('; ')
  return `${push}${effects || (outcome.push ? 'No direct hit damage' : 'Miss · no damage')}`
}

export function describeStrike(team: TeamID, from: Position, to: Position, outcome: AttackForecast): string {
  const action = outcome.push && !outcome.effects.some(({ cause }) => cause === 'hit') ? 'pushes' : 'attacks'
  return `${team === 0 ? 'Player' : 'Enemy'} at ${coordinates(from)} ${action} ${coordinates(to)}. ${strikeText(outcome)}`
}

export function enemyIntentText(preview: EnemyAttackPreview): string {
  const origin = `#${preview.order} Enemy ${coordinates(preview.from)}`
  if (preview.status === 'wait') return `${origin}: no attack this round; repositions afterward.`
  if (preview.status === 'off-map') return `${origin}: attack cancelled — target outside map.`
  return `${origin} targets ${coordinates(preview.to!)}. ${strikeText(preview.outcome!)}`
}

export function missionText(game: Game): string {
  const buildings = protectedBuildings(game)
  const health = buildings.map(({ position, health }) => `${coordinates(position)}: ${health}/${BUILDING_HEALTH} HP`).join(' · ')
  const remaining = Math.max(0, DEFENSE_ROUNDS - game.completedRounds)
  return `Defend at least 1 building · Round ${game.playerTurn}/${DEFENSE_ROUNDS} · ${remaining} round${remaining === 1 ? '' : 's'} remaining · ${buildings.length} building${buildings.length === 1 ? '' : 's'} standing${health ? ` (${health})` : ''}`
}

export function attackPreview(game: Game, selected: Position | null, target: Position | null) {
  if (!selected || !target || game.turn !== 0 || game.map[selected.row]?.[selected.column]?.unit?.teamID !== 0) return null
  const forecast = attackForecast(game, selected, target)
  if (!forecast) return null
  const health = game.map[target.row][target.column].unit!.health
  const directDamage = forecast.effects.find(({ cause }) => cause === 'hit')?.damage ?? 0
  const push = forecast.push
  const label = push ? (directDamage ? 'Damage + push' : 'Push only') : 'Damage only'
  const marks: { position: Position, kind: 'target' | 'destination' | 'blocked' | 'death' | 'collateral', text: string }[] = [{
    position: target,
    kind: push?.blocked ? 'blocked' : forecast.defeated && !push ? 'death' : 'target',
    text: push?.blocked ? `BLOCK\n−${forecast.damage} HP${forecast.defeated ? ' · KO' : ''}`
      : forecast.defeated && !push ? `KO\n−${directDamage} HP`
        : directDamage ? `−${directDamage} HP${push ? '\n+ PUSH' : ''}` : 'PUSH\n0 DIRECT',
  }]
  if (push && !push.blocked) marks.push({ position: push.to, kind: forecast.defeated ? 'death' : 'destination', text: forecast.defeated ? 'SINK' : 'LAND' })
  for (const effect of forecast.effects) {
    if (effect.cause !== 'collision' || effect.position.row === target.row && effect.position.column === target.column) continue
    marks.push({ position: effect.position, kind: effect.defeated ? 'death' : 'collateral', text: `${effect.defeated ? (effect.target === 'building' ? 'RUIN' : 'KO') : 'COLLISION'}\n−${effect.damage} HP` })
  }
  return {
    outcome: forecast, label, marks,
    text: `${label} · ${directDamage} direct damage · ${forecast.damage} damage total · HP ${health} → ${forecast.remainingHealth}${forecast.defeated ? ' · Defeat' : ''}. ${strikeText(forecast)}`,
  }
}

export function attackPreviewText(game: Game, selected: Position | null, target: Position | null): string {
  return attackPreview(game, selected, target)?.text ?? ''
}

export function attackPreviewTarget(hovered: Position | null, focused: Position | null, previous: Position | null, reading: boolean): Position | null {
  return reading ? previous : hovered ?? focused
}

export function liveFeedback(game: Game, message: string): string {
  return game.winner === null ? message : `${matchStatus(game)}. ${message} Start a new match to play again.`
}

export function chooseCell(game: Game, selected: Position | null, position: Position, attackIntent = false, deselectEnemy = false): Interaction {
  const result = (next: Position | null, message: string, effect: Interaction['effect'] = null): Interaction => ({ selected: next, message, effect })
  if (game.winner !== null) return result(selected, matchStatus(game))
  if (game.turn !== 0) return result(selected, 'Wait for your turn.')

  const cell = game.map[position.row]?.[position.column]
  const unit = selected && game.map[selected.row]?.[selected.column]?.unit
  const friendly = unit?.teamID === 0 ? unit : null
  const forecast = friendly && selected ? attackForecast(game, selected, position) : null

  if (attackIntent || forecast) {
    const reason = !friendly || !selected ? 'Select a friendly unit to attack.'
      : friendly.attacked ? 'This unit has already attacked this turn.'
        : !cell?.unit ? 'There is no enemy on this cell.'
          : cell.unit.teamID === 0 ? 'Cannot attack a friendly unit.'
            : !forecast ? 'Enemy is out of attack range.' : ''
    if (reason) return result(selected, reason, { kind: 'failure', position, reason })

    const outcome = attackOutcome(game, selected!, position)!
    const message = describeStrike(0, selected!, position, outcome)
    return result(selected, message, { kind: 'attack', from: selected!, position, damage: outcome.damage, defeated: outcome.defeated, attacker: 0, outcome })
  }

  if (cell?.unit?.teamID === 0) {
    const same = selected?.row === position.row && selected.column === position.column
    return result(same ? null : position, same ? 'Unit deselected.' : 'Dashed: move · blue: attack range · cross: target. Shift-click or press A to attempt an attack.')
  }
  if (cell?.unit?.teamID === 1) return result(position, 'Enemy inspection: dashed moves · red possible range. Numbered intentions show the exact locked attacks.')
  if (deselectEnemy && cell && unit?.teamID === 1) return result(null, 'Unit deselected.')
  if (!friendly || !selected) return result(selected, 'Select a friendly unit to move, or an enemy to inspect.')
  const path = movementPath(game, selected, position)
  if (moveUnit(game, selected, position)) return result(position, 'Unit moved. Attack remains available if unused.', { kind: 'move', from: selected, to: position, path })
  return result(cell ? null : selected, cell ? 'Unit deselected.' : 'Choose a cell on the map.')
}
