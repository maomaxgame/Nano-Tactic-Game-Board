import { attackOutcome, attackForecast, enemyAttackPreviews, SECONDARY_OBJECTIVES, SPAWN_BLOCK_DAMAGE, UNIT_STATS, movementPath, moveOutcome, type AttackForecast, type EnemyAction, type EnemyAttackPreview, type Game, type GameUnit, type Position } from './game.js'
import type { TeamID } from './map.js'

export type CombatEffect =
  | { kind: 'attack', from: Position, position: Position, damage: number, defeated: boolean, attacker: TeamID, outcome: AttackForecast }
  | { kind: 'failure', position: Position, reason: string }

type MovementEffect = Extract<EnemyAction, { kind: 'move' }>
export type Interaction = { selected: Position | null, message: string, effect: CombatEffect | MovementEffect | null }

export function matchStatus(game: Game): string {
  if (game.winner === 0) return game.resultReason === 'elimination' ? 'Victory — all enemies eliminated' : 'Victory — buildings defended'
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
    if (effect.cause === 'heal') return `heal: ${target} at ${coordinates(effect.position)} · +${effect.healing} HP · HP ${effect.remainingHealth - effect.healing!} → ${effect.remainingHealth}`
    if (effect.cause === 'poison-apply') return `poison: ${target} at ${coordinates(effect.position)} · ${effect.poisonDamage} damage at the start of each enemy turn · ${effect.poisonTurns} turns · no immediate damage`
    return `${effect.cause}: ${target} at ${coordinates(effect.position)} · ${effect.damage} damage · HP ${effect.remainingHealth + effect.damage} → ${effect.remainingHealth}${effect.defeated ? ' · Defeat' : ''}`
  }).join('; ')
  return `${push}${effects || (outcome.push ? 'No direct hit damage' : 'Miss · no damage')}`
}

export function describeStrike(team: TeamID, from: Position, to: Position, outcome: AttackForecast): string {
  const action = outcome.effects.some(({ cause }) => cause === 'heal') ? 'heals'
    : outcome.effects.some(({ cause }) => cause === 'poison-apply') ? 'poisons'
      : outcome.push && !outcome.effects.some(({ cause }) => cause === 'hit') ? 'pushes' : 'attacks'
  return `${team === 0 ? 'Player' : 'Enemy'} at ${coordinates(from)} ${action} ${coordinates(to)}. ${strikeText(outcome)}`
}

export function enemyIntentText(preview: EnemyAttackPreview): string {
  const origin = `#${preview.order} Enemy ${coordinates(preview.from)}`
  if (preview.status === 'wait') return `${origin}: no attack this round; repositions afterward.`
  if (preview.status === 'off-map') return `${origin}: attack cancelled — target outside map.`
  return `${origin} targets ${coordinates(preview.to!)}. ${strikeText(preview.outcome!)}`
}

export function compactAttackText(outcome: AttackForecast): string {
  const heal = outcome.effects.find(({ cause }) => cause === 'heal')
  if (heal) return `+${heal.healing} PV`
  const poison = outcome.effects.find(({ cause }) => cause === 'poison-apply')
  if (poison) return `Poison −${poison.poisonDamage} PV/t · ${poison.poisonTurns} tours`
  const collateral = outcome.effects.reduce((total, effect) => total + effect.damage, 0) - outcome.damage
  return [
    `${outcome.damage ? '−' : ''}${outcome.damage} PV`,
    outcome.push ? (outcome.push.blocked ? '↦×' : '↦') : '',
    collateral > 0 ? `✹+${collateral}` : '',
    outcome.defeated ? 'KO' : '',
  ].filter(Boolean).join(' ')
}

export function unitEffectsText(unit: GameUnit): string {
  return [unit.unitID === 4 ? `Fléchettes : ${unit.darts ?? 0}/3` : '',
    unit.poisonTurns ? `Poison : −${unit.poisonDamage} PV au début du tour ennemi · ${unit.poisonTurns} tour${unit.poisonTurns > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · ')
}

export function enemyHoverPreview(game: Game, position: Position | null): { text: string, summary: string } | null {
  const unit = position && game.map[position.row]?.[position.column]?.unit
  if (!position || unit?.teamID !== 1 || game.turn !== 0 || game.winner !== null) return null
  const origin = `Enemy ${coordinates(position)}`
  const intent = game.enemyIntents.find(({ attacker }) => attacker === unit)
  if (!intent || intent.resolved) return { text: `${origin}: no planned attack.`, summary: 'Sans attaque' }
  const preview = enemyAttackPreviews(game).find(({ order }) => order === intent.order)
  if (!preview) return { text: `${origin}: no attack — earlier attacks remove this enemy or end the battle.`, summary: 'Annulé' }
  const shiftedOrigin = preview.from.row !== position.row || preview.from.column !== position.column
    ? `${origin} now; attacks from ${coordinates(preview.from)} after earlier attacks. ` : ''
  const text = `Next enemy turn · ${shiftedOrigin}${enemyIntentText(preview)}`
  if (preview.status !== 'attack' || !preview.outcome) return {
    text, summary: preview.status === 'wait' ? 'Attente' : preview.status === 'off-map' ? 'Hors carte' : 'Raté',
  }
  const { damage, remainingHealth, defeated, effects } = preview.outcome
  const directDamage = effects.find(({ cause }) => cause === 'hit')?.damage ?? 0
  const damageDescription = preview.outcome.blast ? `${UNIT_STATS[2].damage} center damage · 1 adjacent damage` : `${directDamage} direct damage`
  const totalDamage = effects.reduce((total, effect) => total + effect.damage, 0)
  const targetName = preview.target?.unitID != null ? UNIT_STATS[preview.target.unitID].name
    : preview.target?.buildingID === 1 ? 'Maison' : preview.target?.buildingID === 2 ? 'Forteresse' : 'Cible'
  if (preview.outcome.delivery) return { text, summary: `${targetName} ${compactAttackText(preview.outcome)}` }
  return {
    text: `${text}. ${damageDescription} · ${totalDamage} damage total · ${damage} damage to target · HP ${remainingHealth + damage} → ${remainingHealth}${defeated ? ' · Defeat' : ''}`,
    summary: `${targetName} ${compactAttackText(preview.outcome)}`,
  }
}

export function missionText(game: Game): string {
  return game.mission.kind === 'elimination'
    ? `Élimination — Sans limite de tours · Tour ${game.playerTurn}`
    : `Survie — Tour ${game.playerTurn} / ${game.mission.turnLimit}`
}

export function missionObjective(game: Game): string {
  const goal = game.mission.kind === 'elimination' ? 'Détruire tous les ennemis' : 'Survivre au dernier tour ou éliminer tous les ennemis'
  return `${goal}${game.protectBuildings ? ' · Garder au moins 1 bâtiment' : ''}`
}

export function secondaryObjectiveInfo(game: Game) {
  const objective = SECONDARY_OBJECTIVES.find(({ id }) => id === game.secondaryObjective.id)!
  const state = game.secondaryObjective.failed ? 'failed' : game.winner === 0 ? 'complete' : game.winner === 1 ? 'incomplete' : 'active'
  const status = { failed: 'Échoué', complete: 'Réussi', incomplete: 'Non accompli', active: 'En cours' }[state]
  return { state, text: `Secondaire : ${objective.label} · ${status}` }
}

export function missionCountdowns(game: Game) {
  const { mission } = game
  if (mission.turnLimit === null || game.winner !== null) return null
  const remaining = Math.max(0, mission.turnLimit - game.completedRounds)
  const untilWave = mission.nextWaveTurn === null ? null : mission.nextWaveTurn - game.playerTurn
  const count = mission.spawns.length
  const imminent = untilWave === 1 && count > 0
  return {
    end: `Fin de partie : ${remaining} tour${remaining === 1 ? '' : 's'} restant${remaining === 1 ? '' : 's'}`,
    wave: untilWave === null ? 'Aucune autre vague prévue' : untilWave === 0 ? 'Vague en cours' : untilWave === 1
      ? (count ? 'Prochaine vague : au prochain tour' : 'Prochaine vague : aucune case disponible')
      : `Prochaine vague : dans ${untilWave} tours`,
    announcement: imminent ? `Renforts au prochain tour : ${count} ennemi${count === 1 ? '' : 's'} · Bloquer une case annule ce renfort et coûte ${SPAWN_BLOCK_DAMAGE} HP.` : '',
    imminent,
    ending: remaining <= 3,
  }
}

export function attackPreview(game: Game, selected: Position | null, target: Position | null) {
  if (!selected || !target || game.turn !== 0 || game.map[selected.row]?.[selected.column]?.unit?.teamID !== 0) return null
  const forecast = attackForecast(game, selected, target)
  if (!forecast) return null
  const impact = forecast.impact ?? target
  const victim = game.map[impact.row]?.[impact.column]
  const health = victim?.unit?.health ?? victim?.buildingHealth ?? 0
  const directDamage = forecast.effects.find(({ cause }) => cause === 'hit')?.damage ?? 0
  const damageDescription = forecast.blast ? `${UNIT_STATS[2].damage} center damage · 1 adjacent damage` : `${directDamage} direct damage`
  const totalDamage = forecast.effects.reduce((total, effect) => total + effect.damage, 0)
  const push = forecast.push
  const support = forecast.delivery ? `${forecast.delivery === 'melee' ? 'Melee' : 'Dart'} ${forecast.effects.some(({ cause }) => cause === 'heal') ? 'heal' : 'poison'}` : null
  const label = support ?? (forecast.blast ? 'Grenade blast' : push ? (directDamage ? 'Damage + push' : 'Push only') : 'Damage only')
  return {
    outcome: forecast, label, marks: attackPreviewMarks(forecast, target),
    interception: victim?.unit?.teamID === 0 && (impact.row !== target.row || impact.column !== target.column) ? impact : null,
    text: support ? `${label} · ${strikeText(forecast)}${forecast.delivery === 'melee' ? ' · No dart used' : ' · Uses 1 dart'}`
      : `${label} · ${damageDescription} · ${totalDamage} damage total · HP ${health} → ${forecast.remainingHealth}${forecast.defeated ? ' · Defeat' : ''}. ${strikeText(forecast)}`,
  }
}

export function attackPreviewMarks(forecast: AttackForecast, target: Position, unitPositions?: (Position | null)[], targetPosition?: Position) {
  const impact = forecast.impact ?? target
  const push = forecast.push
  const heal = forecast.effects.find(({ cause }) => cause === 'heal')
  const poison = forecast.effects.find(({ cause }) => cause === 'poison-apply')
  const marks: { position: Position, kind: 'target' | 'destination' | 'blocked' | 'death' | 'collateral', text: string }[] = [{
    position: targetPosition ?? unitPositions?.[forecast.effects.findIndex(({ target }) => target === 'unit')] ?? impact,
    kind: push?.blocked ? 'blocked' : forecast.defeated && !push ? 'death' : 'target',
    text: heal ? `HEAL\n+${heal.healing} HP` : poison ? `POISON\n−${poison.poisonDamage}/t ×${poison.poisonTurns}`
      : push?.blocked ? `BLOCK\n−${forecast.damage} HP${forecast.defeated ? ' · KO' : ''}`
      : forecast.defeated && !push ? `KO\n−${forecast.damage} HP`
        : forecast.damage ? `−${forecast.damage} HP${push ? '\n+ PUSH' : ''}` : push ? 'PUSH\n0 DIRECT' : 'BLOCKED\n0 HP',
  }]
  if (push && !push.blocked) {
    const death = forecast.effects.some(effect => effect.defeated && effect.cause === 'water') ? 'SINK' : 'KO'
    marks.push({ position: push.to, kind: forecast.defeated ? 'death' : 'destination', text: forecast.defeated ? death : 'LAND' })
  }
  for (const [index, effect] of forecast.effects.entries()) {
    if (effect.cause !== 'collision' || effect.position.row === impact.row && effect.position.column === impact.column) continue
    marks.push({ position: unitPositions?.[index] ?? effect.position, kind: effect.defeated ? 'death' : 'collateral', text: `${effect.defeated ? (effect.target === 'building' ? 'RUIN' : 'KO') : 'COLLISION'}\n−${effect.damage} HP` })
  }
  if (forecast.blast) {
    marks.length = 0
    for (const [index, effect] of forecast.effects.entries()) {
      const position = unitPositions?.[index] ?? effect.position
      let mark = marks.find((mark) => mark.position.row === position.row && mark.position.column === position.column)
      if (!mark) {
        mark = { position, kind: 'collateral', text: '' }
        marks.push(mark)
      }
      if (effect.defeated) mark.kind = 'death'
      mark.text += `${mark.text ? '\n' : ''}${effect.target === 'building' ? '⌂' : effect.team === 0 ? 'ALLY' : 'ENEMY'} −${effect.damage}${effect.defeated ? '\nKO' : ''}`
    }
  }
  return marks
}

export function attackPreviewText(game: Game, selected: Position | null, target: Position | null): string {
  return attackPreview(game, selected, target)?.text ?? ''
}

export function attackPreviewTarget(hovered: Position | null, focused: Position | null, previous: Position | null, reading: boolean): Position | null {
  return reading ? previous : hovered ?? focused
}

export function movementPreview(game: Game, selected: Position | null, destination: Position | null): { from: Position, to: Position, path: Position[] } | null {
  if (!selected || !destination || game.turn !== 0 || game.winner !== null) return null
  const unit = game.map[selected.row]?.[selected.column]?.unit
  if (unit?.teamID !== 0 || unit.attacked) return null
  const path = movementPath(game, selected, destination)
  return path.length ? { from: { ...selected }, to: { ...destination }, path } : null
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

  const automaticAttack = forecast && (cell?.unit?.teamID === 1 || friendly?.unitID === 3 && cell?.unit?.teamID === 0)
  if (attackIntent || automaticAttack) {
    const reason = !friendly || !selected ? 'Select a friendly unit to attack.'
      : friendly.attacked ? 'This unit has already attacked this turn.'
        : !friendly.moved ? 'Validez le déplacement avant de viser. Cliquez sur votre case pour rester sur place.'
          : !cell?.unit && friendly.unitID !== 1 && friendly.unitID !== 2 ? 'There is no enemy on this cell.'
            : cell?.unit?.teamID === 0 && friendly.unitID !== 1 && friendly.unitID !== 2 && friendly.unitID !== 3 && friendly.unitID !== 4 ? 'Cannot attack a friendly unit.'
              : !forecast ? 'Target is out of attack range.' : ''
    if (reason) return result(selected, reason, { kind: 'failure', position, reason })

    const outcome = attackOutcome(game, selected!, position)!
    const message = describeStrike(0, selected!, position, outcome)
    return result(selected, message, { kind: 'attack', from: selected!, position: outcome.impact ?? position, damage: outcome.damage, defeated: outcome.defeated, attacker: 0, outcome })
  }

  if (cell?.unit?.teamID === 0) {
    const same = selected?.row === position.row && selected.column === position.column
    if (same && !cell.unit.moved) {
      const staying = moveOutcome(game, position, position)
      if (staying) return result(position, 'Déplacement validé sur place. Choisissez votre action.', staying)
    }
    return result(same ? null : position, same ? 'Unit deselected.' : 'Vert : déplacement. Validez une destination ou votre case, puis choisissez votre action en bleu.')
  }
  if (cell?.unit?.teamID === 1) return result(position, 'Enemy inspection: dashed moves · red possible range. Numbered intentions show the exact locked attacks.')
  if (deselectEnemy && cell && unit?.teamID === 1) return result(null, 'Unit deselected.')
  if (!friendly || !selected) return result(selected, 'Select a friendly unit to move, or an enemy to inspect.')
  const movement = moveOutcome(game, selected, position)
  if (movement) return result(game.map[movement.to.row][movement.to.column].unit === friendly ? movement.to : null,
    movement.effects?.length ? `Unit moved. Fire: ${movement.effects.map(effect => `${effect.damage} damage, ${effect.remainingHealth} HP remaining`).join('; ')}.` : 'Unit moved. Attack remains available if unused.', movement)
  return result(cell ? null : selected, cell ? 'Unit deselected.' : 'Choose a cell on the map.')
}
