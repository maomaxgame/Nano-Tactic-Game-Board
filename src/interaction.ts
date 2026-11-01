import { attack, attackableCells, movementPath, moveUnit, UNIT_STATS, type EnemyAction, type Game, type Position } from './game.js'
import type { TeamID } from './map.js'

export type CombatEffect =
  | { kind: 'attack', position: Position, damage: number, defeated: boolean, attacker: TeamID }
  | { kind: 'failure', position: Position, reason: string }

type MovementEffect = Extract<EnemyAction, { kind: 'move' }>
export type Interaction = { selected: Position | null, message: string, effect: CombatEffect | MovementEffect | null }

export function matchStatus(game: Game): string {
  return game.winner === 'draw' ? 'Match ended: no units' : game.winner === 0 ? 'Victory — player wins' : game.winner === 1 ? 'Defeat — enemy wins' : game.turn === 0 ? 'Your turn' : 'Enemy turn'
}

export function liveFeedback(game: Game, message: string): string {
  return game.winner === null ? message : `${matchStatus(game)}. ${message} Start a new match to play again.`
}

export function describeAttack(team: TeamID, from: Position, to: Position, damage: number, defeated: boolean): string {
  const attacker = team === 0 ? 'Player' : 'Enemy'
  const defender = team === 0 ? 'enemy' : 'player'
  return `${attacker} at ${from.row + 1},${from.column + 1} dealt ${damage} damage to ${defender} at ${to.row + 1},${to.column + 1}.${defeated ? ` ${team === 0 ? 'Enemy' : 'Player'} unit defeated.` : ''}`
}

export function chooseCell(game: Game, selected: Position | null, position: Position, attackIntent = false, deselectEnemy = false): Interaction {
  const result = (next: Position | null, message: string, effect: Interaction['effect'] = null): Interaction => ({ selected: next, message, effect })
  if (game.turn !== 0 || game.winner !== null) return result(selected, 'Wait for your turn.')

  const cell = game.map[position.row]?.[position.column]
  const unit = selected && game.map[selected.row]?.[selected.column]?.unit
  const friendly = unit?.teamID === 0 ? unit : null
  const legalTarget = friendly && selected && cell?.unit?.teamID === 1
    && attackableCells(game, selected).some((target) => target.row === position.row && target.column === position.column)

  if (attackIntent || legalTarget) {
    const reason = !friendly || !selected ? 'Select a friendly unit to attack.'
      : friendly.attacked ? 'This unit has already attacked this turn.'
        : !cell?.unit ? 'There is no enemy on this cell.'
          : cell.unit.teamID === 0 ? 'Cannot attack a friendly unit.'
            : !legalTarget ? 'Enemy is out of attack range.' : ''
    if (reason) return result(selected, reason, { kind: 'failure', position, reason })

    const target = cell!.unit!
    const damage = Math.min(target.health, UNIT_STATS[friendly!.unitID].damage)
    attack(game, selected!, position)
    const defeated = game.map[position.row][position.column].unit === null
    const message = describeAttack(0, selected!, position, damage, defeated)
    return result(selected, message, { kind: 'attack', position, damage, defeated, attacker: 0 })
  }

  if (cell?.unit?.teamID === 0) {
    const same = selected?.row === position.row && selected.column === position.column
    return result(same ? null : position, same ? 'Unit deselected.' : 'Dashed: move · blue: attack range · cross: target. Shift-click or press A to attempt an attack.')
  }
  if (cell?.unit?.teamID === 1) return result(position, 'Enemy preview: dashed moves · red attack range · cross: threatened unit.')
  if (deselectEnemy && cell && unit?.teamID === 1) return result(null, 'Unit deselected.')
  if (!friendly || !selected) return result(selected, 'Select a friendly unit to move, or an enemy to inspect.')
  const path = movementPath(game, selected, position)
  if (moveUnit(game, selected, position)) return result(position, 'Unit moved. Attack remains available if unused.', { kind: 'move', from: selected, to: position, path })
  return result(cell ? null : selected, cell ? 'Unit deselected.' : 'Choose a cell on the map.')
}
