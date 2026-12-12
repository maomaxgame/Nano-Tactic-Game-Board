import { attackOutcome, attackForecast, enemyAttackPreviews, SECONDARY_OBJECTIVES, SPAWN_BLOCK_DAMAGE, UNIT_STATS, movementPath, moveOutcome, type AttackForecast, type EnemyAction, type EnemyAttackPreview, type Game, type GameUnit, type Position } from './game.js'
import type { TeamID } from './map.js'
import { attackUnitID, weaponID, talkToEscort, escortMovementPreview, unitMaxHealth, unitMovement, COLLISION_DAMAGE, MAX_SHIELD_CHARGES, plantShield, shieldCharges } from './game.js'
import { BUILDING_DEFENSE_DIFFICULTIES, CIVILIAN_DEFENSE_DIFFICULTIES, DESTROY_BUILDING_DIFFICULTIES, ESCORT_DIFFICULTIES, MINI_BOSS_DIFFICULTIES, OBJECTIVES } from './objectives.js'
import { unitAttackDamage } from './game.js'
import { UPGRADES, upgradeCount } from './upgrades.js'
import type { RosterUnit } from './player-progress.js'

export function unitDamageText(unit: GameUnit): string {
  const damageBonus = unit.teamID === 0 && unit.rosterId ? upgradeCount(unit, 'power') : 0
  const stat = (total: number) => `${total} DMG${damageBonus ? ` (+${damageBonus})` : ''}`
  const weapon = weaponID(attackUnitID(unit))
  let damage = stat(unitAttackDamage(unit))
  if (weapon === 2) damage += ` au centre · ${stat(unitAttackDamage(unit, true))} en zone`
  if (weapon === 0) damage += ' · Poussée'
  if (weapon === 3) damage += ` · Poussée · Collision : ${COLLISION_DAMAGE} DMG (2 DMG si ${unit.teamID === 0 ? 'ennemi contre allié' : 'allié contre ennemi'})`
  if (weapon === 4) damage += ' · Soin +2 PV · Poison +1 PV/t pendant 3 tours'
  return damage
}

export function teamUnitStatistics(unit: RosterUnit): { health: string, damage: string, movement: string } {
  const stat = (total: number | string, label: string, bonus: number) => `${total} ${label}${bonus ? ` (+${bonus})` : ''}`
  const actor: GameUnit = { ...unit, teamID: 0, rosterId: unit.id, moved: false, attacked: false }
  return {
    health: stat(`${unit.health} / ${unitMaxHealth(unit)}`, 'PV', upgradeCount(unit, 'protection')),
    damage: unitDamageText(actor),
    movement: stat(unitMovement(unit), 'MOV', upgradeCount(unit, 'movement')),
  }
}

export type CombatEffect =
  | { kind: 'attack', from: Position, position: Position, damage: number, defeated: boolean, attacker: TeamID, outcome: AttackForecast }
  | { kind: 'failure', position: Position, reason: string }
  | Extract<EnemyAction, { kind: 'shield' }>

type MovementEffect = Extract<EnemyAction, { kind: 'move' }>
export type Interaction = { selected: Position | null, message: string, effect: CombatEffect | MovementEffect | null }

export function matchStatus(game: Game): string {
  if (game.winner === 0 && game.mission.objective === 'boss') return 'Victoire — BOSS détruit · campagne terminée'
  if (game.winner === 0 && game.resultReason === 'objective') return `Victoire — ${game.mission.objective === 'escort' ? 'cible extraite' : game.mission.objective === 'mini-boss' ? 'mini-boss détruit' : 'bâtiment cible détruit'}`
  if (game.winner === 0 && game.resultReason === 'defense' && game.mission.objective?.startsWith('defend-civilians')) return `Victoire — civils protégés pendant ${game.mission.turnLimit} tours`
  if (game.winner === 1 && game.resultReason === 'civilians') return 'Défaite — tous les civils ont été tués'
  if (game.winner === 1 && game.resultReason === 'escort') return 'Défaite — cible d’escorte détruite'
  if (game.winner === 1 && game.resultReason === 'buildings' && game.mission.targetBuilding) return 'Défaite — bâtiment cible détruit'
  if (game.winner === 0) return game.resultReason === 'elimination' ? 'Victoire — tous les ennemis éliminés' : 'Victoire — bâtiments défendus'
  if (game.winner === 1) return game.resultReason === 'buildings' ? 'Défaite — tous les bâtiments détruits' : 'Défaite — toutes les unités alliées perdues'
  return game.turn === 0 ? 'À vous de jouer' : 'Tour ennemi'
}

export function battleResult(game: Game, busy: boolean): { label: 'Victoire' | 'Défaite', detail: string } | null {
  if (busy || game.winner === null) return null
  const label = game.winner === 0 ? 'Victoire' : 'Défaite'
  return { label, detail: matchStatus(game).replace(`${label} — `, '') }
}

function coordinates(position: Position): string {
  return `${position.row + 1},${position.column + 1}`
}

const damageCauseLabel = { hit: 'impact', collision: 'collision', water: 'noyade', collapse: 'effondrement', reinforcement: 'renfort', fire: 'feu', poison: 'poison' }

function strikeText(outcome: AttackForecast): string {
  const push = outcome.push ? `Poussée ${outcome.push.blocked ? 'bloquée en' : 'vers'} ${coordinates(outcome.push.to)}. ` : ''
  const effects = outcome.effects.map((effect) => {
    const target = effect.target === 'building' ? 'bâtiment' : `unité ${effect.team === 0 ? 'alliée' : 'ennemie'}`
    if (effect.cause === 'heal') return `soin : ${target} en ${coordinates(effect.position)} · +${effect.healing} PV · PV ${effect.remainingHealth - effect.healing!} → ${effect.remainingHealth}`
    if (effect.cause === 'poison-apply') return `poison : ${target} en ${coordinates(effect.position)} · ${effect.poisonDamage} PV au début de chaque tour ennemi · ${effect.poisonTurns} tours · aucun dégât immédiat`
    if (effect.blockedByShield) return `bouclier : ${target} en ${coordinates(effect.position)} · 0 PV de dégâts`
    return `${damageCauseLabel[effect.cause]} : ${target} en ${coordinates(effect.position)} · ${effect.damage} dégâts · PV ${effect.remainingHealth + effect.damage} → ${effect.remainingHealth}${effect.defeated ? ' · Défaite' : ''}`
  }).join('; ')
  return `${push}${effects || (outcome.push ? 'Aucun dégât direct' : 'Raté · aucun dégât')}`
}

export function describeStrike(team: TeamID, from: Position, to: Position, outcome: AttackForecast): string {
  const action = outcome.effects.some(({ cause }) => cause === 'heal') ? 'soigne'
    : outcome.effects.some(({ cause }) => cause === 'poison-apply') ? 'empoisonne'
      : outcome.push && !outcome.effects.some(({ cause }) => cause === 'hit') ? 'pousse' : 'attaque'
  return `${team === 0 ? 'Allié' : 'Ennemi'} en ${coordinates(from)} ${action} ${coordinates(to)}. ${strikeText(outcome)}`
}

export function enemyIntentText(preview: EnemyAttackPreview, unit?: GameUnit): string {
  const origin = `#${preview.order} Ennemi ${coordinates(preview.from)}${unit?.unitID === 10 ? ` · BOSS · attaque ${UNIT_STATS[attackUnitID(unit)].name.replace('Mini-boss ', '')}` : ''}`
  if (preview.status === 'wait') return `${origin}: aucune attaque ce tour ; se repositionne ensuite.`
  if (preview.status === 'off-map') return `${origin}: attaque annulée — cible hors carte.`
  return `${origin} vise ${coordinates(preview.to!)}. ${strikeText(preview.outcome!)}`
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
  return [...(unit.upgrades ?? []).flatMap(upgrade => upgrade ? [`${UPGRADES[upgrade].name} : ${UPGRADES[upgrade].effect}`] : []),
    unit.unitID === 10 ? `Attaque annoncée : ${UNIT_STATS[attackUnitID(unit)].name.replace('Mini-boss ', '')}` : '',
    unit.unitID === 4 ? `Fléchettes : ${unit.darts ?? 0}/3` : '',
    unit.unitID === 3 ? `Bouclier : ${shieldCharges(unit)}/${MAX_SHIELD_CHARGES}${unit.shieldActive ? ' · Mode tank actif' : shieldCharges(unit) === 0 ? ' · Épuisé' : ''}` : '',
    unit.burnUntilRound !== undefined ? 'Brûlure : −1 PV au prochain tour ennemi, même hors du feu' : '',
    unit.poisonTurns ? `Poison : −${unit.poisonDamage} PV au début du tour ennemi · ${unit.poisonTurns} tour${unit.poisonTurns > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · ')
}

export function enemyHoverPreview(game: Game, position: Position | null): { text: string, summary: string } | null {
  const unit = position && game.map[position.row]?.[position.column]?.unit
  if (!position || unit?.teamID !== 1 || game.turn !== 0 || game.winner !== null) return null
  const origin = `Ennemi ${coordinates(position)}`
  const intent = game.enemyIntents.find(({ attacker }) => attacker === unit)
  if (!intent || intent.resolved) return { text: `${origin}: aucune attaque prévue.`, summary: 'Sans attaque' }
  const preview = enemyAttackPreviews(game).find(({ order }) => order === intent.order)
  if (!preview) return { text: `${origin}: aucune attaque — les actions précédentes éliminent cet ennemi ou terminent la partie.`, summary: 'Annulé' }
  const shiftedOrigin = preview.from.row !== position.row || preview.from.column !== position.column
    ? `${origin} actuellement ; attaque depuis ${coordinates(preview.from)} après les actions précédentes. ` : ''
  const text = `Prochain tour ennemi · ${shiftedOrigin}${enemyIntentText(preview, unit)}`
  if (preview.status !== 'attack' || !preview.outcome) return {
    text, summary: preview.status === 'wait' ? 'Attente' : preview.status === 'off-map' ? 'Hors carte' : 'Raté',
  }
  const { damage, remainingHealth, defeated, effects } = preview.outcome
  const directDamage = effects.find(({ cause }) => cause === 'hit')?.damage ?? 0
  const damageDescription = preview.outcome.blast ? grenadeDescription(unit) : `${directDamage} dégâts directs`
  const totalDamage = effects.reduce((total, effect) => total + effect.damage, 0)
  const impact = preview.outcome.impact ?? preview.to
  const objective = game.mission.targetBuilding
  const objectiveBuilding = impact && objective && impact.row === objective.row && impact.column === objective.column
  const targetName = preview.target?.unitID != null ? UNIT_STATS[preview.target.unitID].name
    : preview.target?.buildingID === 1 && !objectiveBuilding ? 'Maison'
      : preview.target?.buildingID === 1 || preview.target?.buildingID === 2 ? 'Forteresse' : 'Cible'
  if (preview.outcome.delivery) return { text, summary: `${targetName} ${compactAttackText(preview.outcome)}` }
  return {
    text: `${text}. ${damageDescription} · ${totalDamage} dégâts au total · ${damage} dégâts sur la cible · PV ${remainingHealth + damage} → ${remainingHealth}${defeated ? ' · Défaite' : ''}`,
    summary: `${targetName} ${compactAttackText(preview.outcome)}`,
  }
}

export function missionHeading(game: Game) {
  const choice = OBJECTIVES.find(objective => objective.id === game.mission.objective)
  const unlimited = game.mission.turnLimit === null
  return {
    title: choice?.title ?? (game.mission.kind === 'elimination' ? 'Élimination' : 'Survie'),
    difficulty: choice && game.mission.objective !== 'boss' && game.mission.difficulty ? BUILDING_DEFENSE_DIFFICULTIES[game.mission.difficulty - 1].label : null,
    unlimited,
    turn: `Tour ${game.playerTurn}${unlimited ? '' : ` / ${game.mission.turnLimit}`}`,
  }
}

export function missionText(game: Game): string {
  const info = missionHeading(game)
  return `${info.title} — ${info.difficulty ? `${info.difficulty} · ` : ''}${info.unlimited ? 'Sans limite de tours · ' : ''}${info.turn}`
}

export function missionObjective(game: Game): string {
  const { objective, targetBuilding, civilianCount } = game.mission
  const health = targetBuilding ? game.map[targetBuilding.row][targetBuilding.column].buildingHealth ?? 0 : 0
  const units = game.map.flat().flatMap(cell => cell.unit && cell.unit.health > 0 ? [cell.unit] : [])
  const defense = game.mission.turnLimit === null ? 'Éliminer tous les ennemis' : `Tenir ${game.mission.turnLimit} tours ou éliminer tous les ennemis`
  if (objective?.startsWith('defend-building')) return `Protéger le bâtiment cible · ${health}/${game.mission.targetBuildingMaxHealth ?? 10} PV · ${defense}`
  if (objective?.startsWith('defend-civilians')) return `Civils en vie : ${units.filter(unit => unit.unitID === 5).length}/${civilianCount} · ${defense}`
  if (objective === 'destroy-building') return `Détruire le bâtiment cible · ${health}/${game.mission.targetBuildingMaxHealth ?? 10} PV`
  if (objective === 'boss') {
    const boss = units.find(unit => unit.unitID === 10)
    return `Détruire le BOSS · ${boss?.health ?? 0}/50 PV · ${units.filter(unit => unit.guard).length} mini-boss · Sa mort termine la campagne`
  }
  if (objective === 'mini-boss') {
    const boss = units.find(unit => unit.unitID >= 7)
    const maximum = boss ? unitMaxHealth(boss) : MINI_BOSS_DIFFICULTIES[(game.mission.difficulty ?? 1) - 1].health
    return `${boss ? UNIT_STATS[boss.unitID].name : 'Mini-boss'} · ${boss?.health ?? 0}/${maximum} PV · ${units.filter(unit => unit.guard).length} gardes`
  }
  if (objective === 'escort') {
    const escort = units.find(unit => unit.unitID === 6)
    const maximum = escort ? unitMaxHealth(escort) : ESCORT_DIFFICULTIES[(game.mission.difficulty ?? 1) - 1].health
    if (!game.mission.escortActive) return `Parler à la cible adjacente : 1 action · ${escort?.health ?? 0}/${maximum} PV · Garder au moins un soldat`
    const next = escortMovementPreview(game)
    return `Extraction indiquée · ${escort?.health ?? 0}/${maximum} PV · Trajet fixe · ${next ? 'Prochain pas indiqué' : 'Escorte en attente'} · Garder au moins un soldat`
  }
  const goal = game.mission.kind === 'elimination' ? 'Détruire tous les ennemis' : 'Survivre au dernier tour ou éliminer tous les ennemis'
  return `${goal}${game.protectBuildings ? ' · Garder au moins 1 bâtiment' : ''}`
}

function grenadeDescription(unit: GameUnit): string {
  const splash = unitAttackDamage(unit, true)
  return `${unitAttackDamage(unit)} dégâts au centre · ${attackUnitID(unit) === 9 ? `${splash} dégâts dans un rayon de 2 cases` : `${splash} dégât${splash > 1 ? 's' : ''} adjacent${splash > 1 ? 's' : ''}`}`
}

export function secondaryObjectiveInfo(game: Game) {
  const objective = SECONDARY_OBJECTIVES.find(({ id }) => id === game.secondaryObjective.id)!
  const state = game.secondaryObjective.failed ? 'failed' : game.winner === 0 ? 'complete' : game.winner === 1 ? 'incomplete' : 'active'
  const status = { failed: 'Échoué', complete: 'Réussi', incomplete: 'Non accompli', active: 'En cours' }[state]
  const failure = game.secondaryObjective.failure
  let reason = ''
  if (state === 'failed' && failure) {
    const target = failure.unitID === null
      ? failure.defeated ? 'Bâtiment allié détruit' : 'Bâtiment allié endommagé'
      : `Unité alliée ${failure.defeated ? 'perdue' : 'blessée'} (${UNIT_STATS[failure.unitID].name})`
    reason = `${target} · ${damageCauseLabel[failure.cause]}, −${failure.damage} PV`
  }
  return { state, label: objective.label, status, reason, text: `Secondaire : ${objective.label} · ${status}${reason ? ` · ${reason}` : ''}` }
}

export function missionCountdowns(game: Game) {
  const { mission } = game
  if (mission.arena && game.winner === null) {
    const count = mission.arena.threatened.length
    return {
      end: `Effondrement : tour ${mission.arena.nextDestructionTurn}`,
      wave: 'Poussée vers le vide : bloquée · 1 PV de dégât',
      calendar: '1 à 3 cases · tours 2, 4, 6… · toute unité présente est perdue',
      announcement: count ? `${count} case${count > 1 ? 's' : ''} menacée${count > 1 ? 's' : ''} : quittez les cases marquées avant le tour ${mission.arena.nextDestructionTurn}.` : '',
      imminent: count > 0,
      ending: false,
    }
  }
  const escort = mission.objective === 'escort' && mission.escortActive
  const boss = mission.objective === 'mini-boss'
  const assault = mission.objective === 'destroy-building' ? DESTROY_BUILDING_DIFFICULTIES[(mission.difficulty ?? 1) - 1] : null
  const escortDifficulty = mission.objective === 'escort' ? ESCORT_DIFFICULTIES[(mission.difficulty ?? 1) - 1] : null
  const unlimited = escort || boss || mission.objective === 'destroy-building'
  if (game.winner !== null || mission.turnLimit === null && mission.nextWaveTurn === null && !escort) return null
  const remaining = Math.max(0, (mission.turnLimit ?? 0) - game.completedRounds)
  const untilWave = mission.nextWaveTurn === null ? null : mission.nextWaveTurn - game.playerTurn
  const count = mission.spawns.length
  const imminent = untilWave === 1 && count > 0
  const calendar = mission.objective === 'defend-civilians-timed' ? CIVILIAN_DEFENSE_DIFFICULTIES[(mission.difficulty ?? 1) - 1].waveTurns : null
  return {
    end: boss ? `Mini-boss · ${mission.difficulty === 2 ? 'vague unique au tour 5' : 'renforts tous les 5 tours'}`
      : unlimited ? `${escort ? 'Escorte' : 'Assaut'} · renforts tous les ${assault?.waveInterval ?? escortDifficulty?.waveInterval ?? 5} tours` : `Fin de partie : ${remaining} tour${remaining === 1 ? '' : 's'} restant${remaining === 1 ? '' : 's'}`,
    wave: untilWave === null ? escort ? 'Premiers renforts : un tour après le premier déplacement' : '' : untilWave === 0 ? 'Vague en cours'
      : `Prochaine vague : dans ${untilWave} tour${untilWave === 1 ? '' : 's'}${untilWave === 1 && !count ? ' · aucune case disponible' : ''}`,
    calendar: calendar ? `Renforts : tours ${calendar.join(' / ')}` : '',
    announcement: imminent ? `Renforts au prochain tour : ${count} ennemi${count === 1 ? '' : 's'} · Bloquer une case annule ce renfort et coûte ${SPAWN_BLOCK_DAMAGE} PV.` : '',
    imminent,
    ending: !unlimited && remaining <= 3,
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
  const damageDescription = forecast.blast ? grenadeDescription(game.map[selected.row][selected.column].unit!) : `${directDamage} dégâts directs`
  const totalDamage = forecast.effects.reduce((total, effect) => total + effect.damage, 0)
  const push = forecast.push
  const support = forecast.delivery ? `${forecast.delivery === 'melee' ? 'Contact' : 'Fléchette'} ${forecast.effects.some(({ cause }) => cause === 'heal') ? 'soin' : 'poison'}` : null
  const label = support ?? (forecast.blast ? 'Explosion de grenade' : push ? (directDamage ? 'Dégâts + poussée' : 'Poussée seule') : 'Dégâts seuls')
  return {
    outcome: forecast, label, marks: attackPreviewMarks(forecast, target),
    interception: victim?.unit?.teamID === 0 && (impact.row !== target.row || impact.column !== target.column) ? impact : null,
    text: support ? `${label} · ${strikeText(forecast)}${forecast.delivery === 'melee' ? ' · Aucune fléchette utilisée' : ' · Utilise 1 fléchette'}`
      : `${label} · ${damageDescription} · ${totalDamage} dégâts au total · PV ${health} → ${forecast.remainingHealth}${forecast.defeated ? ' · Défaite' : ''}. ${strikeText(forecast)}`,
  }
}

export function attackPreviewMarks(forecast: AttackForecast, target: Position, unitPositions?: (Position | null)[], targetPosition?: Position) {
  const impact = forecast.impact ?? target
  const push = forecast.push
  const heal = forecast.effects.find(({ cause }) => cause === 'heal')
  const poison = forecast.effects.find(({ cause }) => cause === 'poison-apply')
  const protectedImpact = forecast.effects.some((effect) => effect.blockedByShield && effect.position.row === impact.row && effect.position.column === impact.column)
  const marks: { position: Position, kind: 'target' | 'destination' | 'blocked' | 'death' | 'collateral', text: string }[] = [{
    position: targetPosition ?? unitPositions?.[forecast.effects.findIndex(({ target }) => target === 'unit')] ?? impact,
    kind: push?.blocked ? 'blocked' : forecast.defeated && !push ? 'death' : 'target',
    text: heal ? `SOIN\n+${heal.healing} PV` : poison ? `POISON\n−${poison.poisonDamage}/t ×${poison.poisonTurns}`
      : protectedImpact ? 'BOUCLIER\n0 PV'
        : push?.blocked ? `BLOCAGE\n−${forecast.damage} PV${forecast.defeated ? ' · KO' : ''}`
      : forecast.defeated && !push ? `KO\n−${forecast.damage} PV`
        : forecast.damage ? `−${forecast.damage} PV${push ? '\n+ POUSSÉE' : ''}` : push ? 'POUSSÉE\n0 DIRECT' : 'BLOQUÉ\n0 PV',
  }]
  if (push && !push.blocked) {
    const death = forecast.effects.some(effect => effect.defeated && effect.cause === 'water') ? 'NOYADE' : 'KO'
    marks.push({ position: push.to, kind: forecast.defeated ? 'death' : 'destination', text: forecast.defeated ? death : 'ARRIVÉE' })
  }
  for (const [index, effect] of forecast.effects.entries()) {
    if (effect.cause !== 'collision' || effect.position.row === impact.row && effect.position.column === impact.column) continue
    marks.push({ position: unitPositions?.[index] ?? effect.position, kind: effect.defeated ? 'death' : 'collateral', text: effect.blockedByShield ? 'BOUCLIER\n0 PV' : `${effect.defeated ? (effect.target === 'building' ? 'RUINE' : 'KO') : 'COLLISION'}\n−${effect.damage} PV` })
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
      if (effect.blockedByShield) {
        if (!mark.text.includes('BOUCLIER')) mark.text += `${mark.text ? '\n' : ''}BOUCLIER\n0 PV`
      } else mark.text += `${mark.text ? '\n' : ''}${effect.target === 'building' ? '⌂' : effect.team === 0 ? 'ALLIÉ' : 'ENNEMI'} −${effect.damage}${effect.defeated ? '\nKO' : ''}`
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
  return game.winner === null ? message : `${matchStatus(game)}. ${message} Lancez une nouvelle partie pour rejouer.`
}

export function chooseCell(game: Game, selected: Position | null, position: Position, attackIntent = false, deselectEnemy = false): Interaction {
  const result = (next: Position | null, message: string, effect: Interaction['effect'] = null): Interaction => ({ selected: next, message, effect })
  if (game.winner !== null) return result(selected, matchStatus(game))
  if (game.turn !== 0) return result(selected, 'Attendez votre tour.')
  const cell = game.map[position.row]?.[position.column]
  const unit = selected && game.map[selected.row]?.[selected.column]?.unit
  const friendly = unit?.teamID === 0 && unit.unitID !== 6 ? unit : null
  if (!attackIntent && cell?.unit?.unitID === 6 && game.mission.objective === 'escort' && !game.mission.escortActive && friendly && selected) {
    if (talkToEscort(game, selected, position)) return result(selected, 'Dialogue terminé. Escorte activée : son prochain déplacement est annoncé et précède les ennemis.')
    const reason = friendly.unitID > 4 ? 'Un soldat doit parler à la cible.' : friendly.attacked ? 'Cette unité a déjà agi ce tour.'
      : !friendly.moved ? 'Validez le déplacement avant de parler à la cible.' : 'Approchez-vous sur une case adjacente pour parler à la cible.'
    return result(selected, reason, { kind: 'failure', position, reason })
  }
  const forecast = friendly && selected ? attackForecast(game, selected, position) : null

  const automaticAttack = forecast && (cell?.unit?.teamID === 1 || friendly && weaponID(friendly.unitID) === 3 && cell?.unit?.teamID === 0
    || game.mission.objective === 'destroy-building' && game.mission.targetBuilding?.row === position.row && game.mission.targetBuilding.column === position.column)
  if (attackIntent || automaticAttack) {
    const reason = !friendly || !selected ? 'Sélectionnez une unité alliée pour attaquer.'
      : friendly.attacked ? 'Cette unité a déjà agi ce tour.'
        : !friendly.moved ? 'Validez le déplacement avant de viser. Cliquez sur votre case pour rester sur place.'
          : !cell?.unit && weaponID(friendly.unitID) !== 1 && weaponID(friendly.unitID) !== 2 && !forecast ? 'Aucun ennemi sur cette case.'
            : cell?.unit?.teamID === 0 && weaponID(friendly.unitID) !== 1 && weaponID(friendly.unitID) !== 2 && weaponID(friendly.unitID) !== 3 && friendly.unitID !== 4 ? 'Impossible d’attaquer une unité alliée.'
              : !forecast ? 'Cible hors de portée.' : ''
    if (reason) return result(selected, reason, { kind: 'failure', position, reason })

    const outcome = attackOutcome(game, selected!, position)!
    const message = describeStrike(0, selected!, position, outcome)
    return result(selected, message, { kind: 'attack', from: selected!, position: outcome.impact ?? position, damage: outcome.damage, defeated: outcome.defeated, attacker: 0, outcome })
  }

  if (cell?.destroyed) return result(selected, 'Case détruite : déplacement et placement impossibles. Une poussée vers le vide est bloquée et inflige 1 PV de dégât.')
  if (cell?.unit?.teamID === 0) {
    const same = selected?.row === position.row && selected.column === position.column
    if (cell.unit.unitID === 6) return result(same ? null : position, game.mission.escortActive ? 'Escorte automatique : prochain mouvement annoncé avant les ennemis.' : 'Un soldat adjacent doit lui parler pendant sa phase d’action.')
    if (same && !cell.unit.moved) {
      const staying = moveOutcome(game, position, position)
      if (staying) return result(position, 'Déplacement validé sur place. Choisissez votre action.', staying)
    }
    if (same && cell.unit.unitID === 3 && cell.unit.shieldMoved) {
      if (shieldCharges(cell.unit) === 0) return result(position, 'Bouclier épuisé pour ce combat.', { kind: 'failure', position, reason: 'Bouclier épuisé pour ce combat.' })
      const shield = plantShield(game, position)
      if (shield) return result(position, 'Bouclier planté. Mode tank actif.', shield)
    }
    return result(same ? null : position, same ? 'Unité désélectionnée.' : 'Vert : déplacement. Validez une destination ou votre case, puis choisissez votre action en bleu.')
  }
  if (cell?.unit?.teamID === 1) return result(position, 'Inspection ennemie : déplacements en pointillés et portée en rouge. Les intentions numérotées indiquent les attaques annoncées.')
  if (deselectEnemy && cell && unit?.teamID === 1) return result(null, 'Unité désélectionnée.')
  if (!friendly || !selected) return result(selected, 'Sélectionnez une unité alliée à déplacer ou un ennemi à inspecter.')
  const movement = moveOutcome(game, selected, position)
  if (movement) return result(game.map[movement.to.row][movement.to.column].unit === friendly ? movement.to : null,
    movement.effects?.length ? `Unité déplacée. Feu : ${movement.effects.map(effect => `${effect.damage} damage, ${effect.remainingHealth} PV restants`).join('; ')}.` : 'Unité déplacée. Action disponible si elle n’a pas encore été utilisée.', movement)
  return result(cell ? null : selected, cell ? 'Unité désélectionnée.' : 'Choisissez une case du plateau.')
}
