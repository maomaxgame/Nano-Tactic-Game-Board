import type { Cell, TeamID, UnitID } from './map.js'

export const UNIT_STATS = [
  { name: 'Cutter', health: 5, movement: 5, damage: 4, range: 1, pushes: true },
  { name: 'Rifle', health: 7, movement: 3, damage: 3, range: Infinity, pushes: false },
  { name: 'Grenade', health: 6, movement: 2, damage: 2, range: 5, pushes: false },
  { name: 'Pusher', health: 10, movement: 4, damage: 0, range: 1, pushes: true },
  { name: 'Medic', health: 4, movement: 3, damage: 0, range: 4, pushes: false },
] as const

export const BUILDING_HEALTH = 4
export const COLLISION_DAMAGE = 1
export const SPAWN_BLOCK_DAMAGE = 2
export const SECONDARY_OBJECTIVES = [
  { id: 'no-unit-loss', label: 'Aucune unité perdue' },
  { id: 'no-building-loss', label: 'Aucun bâtiment détruit' },
  { id: 'perfect-units', label: 'Perfect unités : aucun dégât' },
  { id: 'perfect-buildings', label: 'Perfect bâtiments : aucun dégât' },
  { id: 'masterpiece', label: 'Masterpiece : unités et bâtiments intacts' },
] as const

export type Position = { row: number, column: number }
export type GameUnit = NonNullable<Cell['unit']> & { health: number, moved: boolean, attacked: boolean, darts?: number, poisonDamage?: number, poisonTurns?: number, lastPoisonRound?: number, burnUntilRound?: number, lastBurnRound?: number }
export type GameCell = Omit<Cell, 'unit'> & { unit: GameUnit | null, buildingHealth: number | null, fireUntilRound?: number }
export type StrikeEffect = {
  position: Position
  unit: GameUnit | null
  target: 'unit' | 'building'
  team: TeamID | null
  cause: 'hit' | 'collision' | 'water' | 'reinforcement' | 'fire' | 'heal' | 'poison-apply' | 'poison'
  damage: number
  healing?: number
  poisonDamage?: number
  poisonTurns?: number
  remainingHealth: number
  defeated: boolean
}
export type AttackForecast = {
  delivery?: 'dart' | 'melee'
  impact?: Position
  blast?: Position[]
  damage: number
  remainingHealth: number
  defeated: boolean
  effects: StrikeEffect[]
  push: { from: Position, to: Position, blocked: boolean } | null
}
type EnemyIntent = { attacker: GameUnit, offset: Position | null, order: number, resolved: boolean }
export type Game = {
  map: GameCell[][]
  turn: TeamID
  phase: 'deployment' | 'opening' | 'battle'
  pendingDeployment: GameUnit[]
  winner: TeamID | null
  playerTurn: number
  completedRounds: number
  resultReason: 'defense' | 'buildings' | 'elimination' | null
  enemyIntents: EnemyIntent[]
  movementHistory: { unit: GameUnit, origin: Position }[]
  protectBuildings: boolean
  mission: {
    kind: 'survival' | 'elimination'
    turnLimit: number | null
    nextWaveTurn: number | null
    spawns: { position: Position, unitID: UnitID }[]
  }
  waveReport: string[]
  secondaryObjective: { id: typeof SECONDARY_OBJECTIVES[number]['id'], failed: boolean }
}
export type EnemyAttackPreview = {
  order: number
  from: Position
  to: Position | null
  status: 'attack' | 'miss' | 'off-map' | 'wait'
  outcome: AttackForecast | null
  // Current unit locations, indexed like outcome.effects, before simulated pushes.
  unitPositions?: (Position | null)[]
  // Zero-damage pushes still need the visible target's original location.
  targetPosition?: Position
  target: { unitID: UnitID | null, buildingID: Cell['buildingID'] } | null
}
export type EnemyAction =
  | { kind: 'move', from: Position, to: Position, path: Position[], effects?: StrikeEffect[] }
  | { kind: 'attack' | 'spawn-block' | 'burn' | 'poison', from: Position, to: Position, damage: number, defeated: boolean, outcome: AttackForecast }

function liveBuilding(cell: GameCell): boolean {
  return cell.buildingHealth !== null && cell.buildingHealth > 0
}

export function protectedBuildings(game: Game): { position: Position, health: number }[] {
  return game.map.flatMap((cells, row) => cells.flatMap((cell, column) => liveBuilding(cell) ? [{ position: { row, column }, health: cell.buildingHealth! }] : []))
}

function updateResult(game: Game) {
  if (game.winner !== null) return
  if (game.protectBuildings && protectedBuildings(game).length === 0) {
    game.winner = 1
    game.resultReason = 'buildings'
  } else if (!game.pendingDeployment.length && !game.map.some((row) => row.some((cell) => cell.unit?.teamID === 0))) {
    game.winner = 1
    game.resultReason = 'elimination'
  } else if (!game.map.some((row) => row.some((cell) => cell.unit?.teamID === 1))) {
    game.winner = 0
    game.resultReason = 'elimination'
  } else if (game.mission.turnLimit !== null && game.completedRounds >= game.mission.turnLimit) {
    game.winner = 0
    game.resultReason = 'defense'
  }
  if (game.winner !== null) {
    game.mission.nextWaveTurn = null
    game.mission.spawns = []
  }
}

export function createGame(map: Cell[][], random: () => number = Math.random, deployment = false): Game {
  const gameMap = map.map((row) => row.map((cell): GameCell => ({
    ...cell,
    buildingHealth: cell.buildingID === 1 || cell.buildingID === 2 ? BUILDING_HEALTH : null,
    unit: cell.unit === null ? null : {
      ...cell.unit,
      health: UNIT_STATS[cell.unit.unitID].health,
      moved: false,
      attacked: false,
      ...(cell.unit.unitID === 4 ? { darts: 3 } : {}),
    },
  })))
  const survival = map.some((row) => row.some((cell) => cell.buildingID === 2))
  const pendingDeployment: GameUnit[] = []
  if (deployment) {
    for (const row of gameMap) for (const cell of row) if (cell.unit?.teamID === 0) {
      pendingDeployment.push(cell.unit)
      cell.unit = null
    }
    pendingDeployment.sort((a, b) => a.unitID - b.unitID)
  }
  const game: Game = {
    map: gameMap, phase: deployment ? 'deployment' : 'battle', pendingDeployment, turn: 0, winner: null, playerTurn: 1, completedRounds: 0, resultReason: null, enemyIntents: [], movementHistory: [],
    protectBuildings: gameMap.some((row) => row.some(liveBuilding)),
    mission: { kind: survival ? 'survival' : 'elimination', turnLimit: survival ? 10 + Math.floor(random() * 16) : null, nextWaveTurn: null, spawns: [] },
    waveReport: [],
    secondaryObjective: { id: SECONDARY_OBJECTIVES[Math.floor(random() * SECONDARY_OBJECTIVES.length)].id, failed: false },
  }
  if (survival) scheduleWave(game, random)
  updateResult(game)
  if (game.winner === null) planEnemyAttacks(game)
  return game
}

export function deploymentCells(game: Game): Position[] {
  if (game.phase !== 'deployment' || game.winner !== null) return []
  const key = ({ row, column }: Position) => `${row},${column}`
  // Occupation is temporary; only terrain determines whether a deployment pocket is isolated.
  const terrain = game.map.flatMap((cells, row) => cells.flatMap((cell, column) =>
    cell.groundTypeID !== 4 && (cell.groundTypeID !== 1 || cell.buildingID === 3) ? [{ row, column }] : []))
  const remaining = new Map(terrain.map(position => [key(position), position]))
  let connected: Position[] = []
  for (const start of terrain) {
    if (!remaining.delete(key(start))) continue
    const component = [start]
    for (let index = 0; index < component.length; index++) for (const neighbor of neighbors(component[index])) {
      const next = remaining.get(key(neighbor))
      if (!next) continue
      remaining.delete(key(next))
      component.push(next)
    }
    if (component.length > connected.length && component.some(({ row, column }) => column >= Math.ceil(game.map[row].length / 4))) connected = component
  }
  const accessible = new Set(connected.map(key))
  return terrain.filter(position => position.column < Math.ceil(game.map[position.row].length / 4)
    && accessible.has(key(position)) && canTraverse(game, position, 0))
}

export function deployUnit(game: Game, from: Position | null, to: Position): boolean {
  const unit = from ? game.map[from.row]?.[from.column]?.unit : game.pendingDeployment[0]
  const cells = deploymentCells(game)
  const valid = (position: Position) => cells.some(cell => cell.row === position.row && cell.column === position.column)
  if (unit?.teamID !== 0 || !valid(to) || from && (!valid(from) || from.row === to.row && from.column === to.column)) return false
  const displaced = game.map[to.row][to.column].unit
  if (from) game.map[from.row][from.column].unit = displaced
  else {
    game.pendingDeployment.shift()
    if (displaced) game.pendingDeployment.unshift(displaced)
  }
  game.map[to.row][to.column].unit = unit
  planEnemyAttacks(game)
  return true
}

export function canStartBattle(game: Game): boolean {
  if (game.phase !== 'deployment' || game.winner !== null || game.pendingDeployment.length) return false
  const players = game.map.flatMap((cells, row) => cells.flatMap((cell, column) => cell.unit?.teamID === 0 ? [{ row, column }] : []))
  const cells = deploymentCells(game)
  return players.length > 0 && players.every(position => cells.some(cell => cell.row === position.row && cell.column === position.column))
}

export function startBattle(game: Game): boolean {
  if (!canStartBattle(game)) return false
  game.phase = 'opening'
  game.turn = 1
  refreshTeam(game, 1)
  planEnemyAttacks(game)
  return true
}

function scheduleWave(game: Game, random: () => number) {
  const turn = game.playerTurn + [3, 5, 7][Math.floor(random() * 3)]
  game.mission.nextWaveTurn = game.mission.turnLimit !== null && turn <= game.mission.turnLimit ? turn : null
}

function spawnable(game: Game, position: Position): boolean {
  const cell = game.map[position.row]?.[position.column]
  return cell !== undefined && cell.unit === null && !liveBuilding(cell)
    && cell.groundTypeID !== 4 && (cell.groundTypeID !== 1 || cell.buildingID === 3)
}

function* advanceReinforcements(game: Game, random: () => number): Generator<EnemyAction, void> {
  const { mission } = game
  if (game.winner !== null || mission.kind !== 'survival' || mission.nextWaveTurn === null) return
  if (game.playerTurn === mission.nextWaveTurn) {
    game.waveReport = []
    const spawns = mission.spawns.slice()
    for (const { position, unitID } of spawns) {
      if (game.winner !== null || game.turn !== 1) return
      mission.spawns.shift()
      const cell = game.map[position.row][position.column]
      const location = `${position.row + 1},${position.column + 1}`
      if (cell.unit?.teamID === 0) {
        const effects: StrikeEffect[] = []
        damageAt(game, position, SPAWN_BLOCK_DAMAGE, 'reinforcement', effects)
        const effect = effects[0]
        game.waveReport.push(`Renfort annulé en ${location} : blocage, ${effect.damage} dégâts${effect.defeated ? ', unité détruite' : `, ${effect.remainingHealth} PV restants`}.`)
        updateResult(game)
        yield { kind: 'spawn-block', from: position, to: position, damage: effect.damage, defeated: effect.defeated,
          outcome: { damage: effect.damage, remainingHealth: effect.remainingHealth, defeated: effect.defeated, effects, push: null } }
      } else if (!spawnable(game, position)) {
        game.waveReport.push(`Renfort annulé en ${location} : case occupée ou terrain incompatible, sans dégâts.`)
      } else {
        cell.unit = { unitID, teamID: 1, health: UNIT_STATS[unitID].health, moved: false, attacked: false, ...(unitID === 4 ? { darts: 3 } : {}) }
        game.waveReport.push(`Renfort arrivé en ${location} : ${UNIT_STATS[unitID].name}.`)
        if (cell.fireUntilRound !== undefined) {
          const effects: StrikeEffect[] = []
          burnUnit(game, cell.unit, position, effects)
          updateResult(game)
          if (effects.length) yield statusAction(position, effects[0])
        }
      }
      updateResult(game)
    }
    if (game.winner === null) scheduleWave(game, random)
  }
  if (mission.nextWaveTurn !== game.playerTurn + 1) return
  const count = 1 + Math.floor(random() * 3)
  const candidates = game.map.flatMap((row, r) => row.flatMap((_, c) => spawnable(game, { row: r, column: c }) ? [{ row: r, column: c }] : []))
  mission.spawns = []
  while (mission.spawns.length < count && candidates.length) {
    const position = candidates.splice(Math.floor(random() * candidates.length), 1)[0]
    mission.spawns.push({ position, unitID: Math.floor(random() * UNIT_STATS.length) as UnitID })
  }
}

function neighbors({ row, column }: Position): Position[] {
  return [
    { row: row - 1, column }, { row, column: column - 1 },
    { row, column: column + 1 }, { row: row + 1, column },
  ]
}

function canTraverse(game: Game, { row, column }: Position, teamID: TeamID): boolean {
  const cell = game.map[row]?.[column]
  return cell !== undefined && (cell.unit === null || cell.unit.teamID === teamID) && (teamID === 0 || !liveBuilding(cell))
    && cell.groundTypeID !== 4 && (cell.groundTypeID !== 1 || cell.buildingID === 3)
}

function movementOptions(game: Game, from: Position): { position: Position, path: Position[] }[] {
  const unit = game.map[from.row]?.[from.column]?.unit
  if (game.phase === 'deployment' || !unit || unit.moved || unit.teamID !== game.turn || game.winner !== null) return []
  const visited = new Set([`${from.row},${from.column}`])
  const queue: { position: Position, path: Position[] }[] = [{ position: from, path: [] }]
  const reachable: { position: Position, path: Position[] }[] = []
  for (let index = 0; index < queue.length; index++) {
    const { position, path } = queue[index]
    if (path.length === UNIT_STATS[unit.unitID].movement) continue
    for (const next of neighbors(position)) {
      const key = `${next.row},${next.column}`
      if (visited.has(key) || !canTraverse(game, next, unit.teamID)) continue
      visited.add(key)
      const step = { position: next, path: [...path, next] }
      if (game.map[next.row][next.column].unit === null) reachable.push(step)
      queue.push(step)
    }
  }
  return reachable
}

export function reachableCells(game: Game, from: Position): Position[] {
  return movementOptions(game, from).map(({ position }) => position)
}

export function movementPath(game: Game, from: Position, to: Position): Position[] {
  return movementOptions(game, from).find(({ position }) => position.row === to.row && position.column === to.column)?.path ?? []
}

export function moveOutcome(game: Game, from: Position, to: Position): Extract<EnemyAction, { kind: 'move' }> | null {
  let path = movementPath(game, from, to)
  const unit = game.map[from.row]?.[from.column]?.unit
  const staying = from.row === to.row && from.column === to.column && game.phase === 'battle'
    && game.turn === 0 && unit?.teamID === 0 && !unit.moved && game.winner === null
  if (!unit || !path.length && !staying) return null
  const effects: StrikeEffect[] = []
  for (const [index, position] of path.entries()) {
    if (game.map[position.row][position.column].fireUntilRound !== undefined) burnUnit(game, unit, position, effects)
    if (unit.health === 0) {
      to = position
      path = path.slice(0, index + 1)
      break
    }
  }
  game.map[from.row][from.column].unit = null
  if (unit.health > 0) game.map[to.row][to.column].unit = unit
  unit.moved = true
  if (unit.teamID === 0 && unit.health > 0) game.movementHistory.push({ unit, origin: { ...from } })
  updateResult(game)
  return { kind: 'move', from, to, path, ...(effects.length ? { effects } : {}) }
}

export function moveUnit(game: Game, from: Position, to: Position): boolean {
  return moveOutcome(game, from, to) !== null
}

function undoableMovementIndex(game: Game): number {
  if (game.phase !== 'battle' || game.turn !== 0 || game.winner !== null) return -1
  for (let index = game.movementHistory.length - 1; index >= 0; index--) {
    const { unit, origin } = game.movementHistory[index]
    const cell = game.map[origin.row]?.[origin.column]
    if (unit.health > 0 && !unit.attacked && unitPosition(game, unit) !== null
      && (cell?.unit === null || cell?.unit === unit) && canTraverse(game, origin, 0)) return index
  }
  return -1
}

export function canUndoMovement(game: Game): boolean {
  return undoableMovementIndex(game) !== -1
}

export function undoLastMovement(game: Game): { from: Position, to: Position } | null {
  const index = undoableMovementIndex(game)
  if (index === -1) return null
  const [{ unit, origin }] = game.movementHistory.splice(index, 1)
  const from = unitPosition(game, unit)!
  game.map[from.row][from.column].unit = null
  game.map[origin.row][origin.column].unit = unit
  unit.moved = false
  return { from, to: { ...origin } }
}

function distance(a: Position, b: Position): number {
  return Math.abs(a.row - b.row) + Math.abs(a.column - b.column)
}

export function attackRange(game: Game, from: Position): Position[] {
  const unit = game.map[from.row]?.[from.column]?.unit
  if (game.phase === 'deployment' || !unit || unit.attacked || unit.teamID !== game.turn || game.winner !== null) return []
  const range = unit.unitID === 4 && !unit.darts ? 1 : UNIT_STATS[unit.unitID].range
  const positions: Position[] = []
  for (let row = Math.max(0, from.row - range); row <= Math.min(game.map.length - 1, from.row + range); row++) {
    for (let column = Math.max(0, from.column - range); column <= Math.min(game.map[row].length - 1, from.column + range); column++) {
      const position = { row, column }
      if ((distance(from, position) > 0 || unit.unitID === 4) && distance(from, position) <= range
        && (unit.unitID !== 1 || row === from.row || column === from.column)) positions.push(position)
    }
  }
  return positions
}

export function attackableCells(game: Game, from: Position): Position[] {
  const unit = game.map[from.row]?.[from.column]?.unit
  return attackRange(game, from).filter(({ row, column }) => {
    const target = game.map[row][column].unit
    if (unit!.unitID === 4) return target !== null && (target.teamID !== unit!.teamID || target.health < UNIT_STATS[target.unitID].health)
    return unit!.unitID === 1 || unit!.unitID === 2 || target !== null && (target.teamID !== unit!.teamID || unit!.unitID === 3)
  })
}

function damageAt(game: Game, position: Position, amount: number, cause: StrikeEffect['cause'], effects: StrikeEffect[], building = false, victim?: GameUnit) {
  const cell = game.map[position.row]?.[position.column]
  if (!cell || amount === 0) return
  const unit = building ? null : victim ?? cell.unit
  const health = unit?.health ?? (liveBuilding(cell) ? cell.buildingHealth! : 0)
  if (health === 0) return
  const damage = Math.min(amount, health)
  const remainingHealth = health - damage
  const objective = game.secondaryObjective
  if (unit?.teamID === 0 && (objective.id === 'perfect-units' || objective.id === 'masterpiece' || remainingHealth === 0 && objective.id === 'no-unit-loss')
    || !unit && (objective.id === 'perfect-buildings' || objective.id === 'masterpiece' || remainingHealth === 0 && objective.id === 'no-building-loss')) objective.failed = true
  effects.push({ position: { ...position }, unit: unit ? { ...unit } : null, target: unit ? 'unit' : 'building', team: unit?.teamID ?? null, cause, damage, remainingHealth, defeated: remainingHealth === 0 })
  if (unit) {
    unit.health = remainingHealth
    if (remainingHealth === 0 && cell.unit === unit) cell.unit = null
  } else cell.buildingHealth = remainingHealth
}

function burnUnit(game: Game, unit: GameUnit, position: Position, effects: StrikeEffect[]) {
  if (unit.health <= 0 || unit.burnUntilRound !== undefined || unit.lastBurnRound === game.playerTurn) return
  unit.burnUntilRound = game.playerTurn + 1
  unit.lastBurnRound = game.playerTurn
  damageAt(game, position, 1, 'fire', effects, false, unit)
}

function statusAction(position: Position, effect: StrikeEffect, kind: 'burn' | 'poison' = 'burn'): EnemyAction {
  return { kind, from: position, to: position, damage: effect.damage, defeated: effect.defeated,
    outcome: { damage: effect.damage, remainingHealth: effect.remainingHealth, defeated: effect.defeated, effects: [effect], push: null } }
}

function directImpact(game: Game, from: Position, to: Position): Position {
  const dr = Math.sign(to.row - from.row), dc = Math.sign(to.column - from.column)
  let impact = { ...from }
  while (true) {
    const next = { row: impact.row + dr, column: impact.column + dc }
    const cell = game.map[next.row]?.[next.column]
    if (!cell) return impact
    impact = next
    if (cell.unit || liveBuilding(cell) || cell.groundTypeID === 4) return impact
  }
}

// Both live attacks and cloned-state previews use this exact resolution order.
function resolveStrike(game: Game, from: Position, to: Position): AttackForecast {
  const attacker = game.map[from.row][from.column].unit!
  if (attacker.unitID === 1) to = directImpact(game, from, to)
  const blast = attacker.unitID === 2
    ? [{ ...to }, ...neighbors(to)].filter(({ row, column }) => game.map[row]?.[column] !== undefined)
    : undefined
  const cell = game.map[to.row]?.[to.column]
  const defender = cell?.unit ?? null
  const initialHealth = defender?.health ?? cell?.buildingHealth ?? 0
  const effects: StrikeEffect[] = []
  if (attacker.unitID === 4 && defender) {
    const delivery = distance(from, to) <= 1 ? 'melee' : 'dart'
    if (delivery === 'dart') attacker.darts!--
    const snapshot = { ...defender }
    if (defender.teamID === attacker.teamID) {
      const healing = Math.min(2, UNIT_STATS[defender.unitID].health - defender.health)
      defender.health += healing
      effects.push({ position: { ...to }, unit: snapshot, target: 'unit', team: defender.teamID, cause: 'heal', damage: 0, healing, remainingHealth: defender.health, defeated: false })
    } else {
      defender.poisonDamage = (defender.poisonDamage ?? 0) + 1
      defender.poisonTurns = 3
      if (game.turn === 1) defender.lastPoisonRound = game.playerTurn
      effects.push({ position: { ...to }, unit: snapshot, target: 'unit', team: defender.teamID, cause: 'poison-apply', damage: 0, poisonDamage: defender.poisonDamage, poisonTurns: 3, remainingHealth: defender.health, defeated: false })
    }
    return { impact: { ...to }, delivery, damage: 0, remainingHealth: defender.health, defeated: false, effects, push: null }
  }
  let push: AttackForecast['push'] = null
  const damage = UNIT_STATS[attacker.unitID].damage
  if (blast) {
    for (const position of blast) {
      const affected = game.map[position.row][position.column]
      const blastDamage = position.row === to.row && position.column === to.column ? damage : 1
      if (affected.unit) damageAt(game, position, blastDamage, 'hit', effects)
      if (liveBuilding(affected)) damageAt(game, position, blastDamage, 'hit', effects, true)
    }
    for (const position of blast) {
      const affected = game.map[position.row][position.column]
      if (affected.groundTypeID !== 3) continue
      affected.fireUntilRound ??= game.playerTurn + 2
      if (affected.unit) burnUnit(game, affected.unit, position, effects)
    }
  } else damageAt(game, to, damage, 'hit', effects)
  if (defender && defender.health > 0 && UNIT_STATS[attacker.unitID].pushes) {
    const dr = to.row - from.row, dc = to.column - from.column
    const destination = Math.abs(dr) > Math.abs(dc)
      ? { row: to.row + Math.sign(dr), column: to.column }
      : { row: to.row, column: to.column + Math.sign(dc) }
    const next = game.map[destination.row]?.[destination.column]
    const blocked = !next || next.unit !== null || liveBuilding(next) || next.groundTypeID === 4
    push = { from: { ...to }, to: destination, blocked }
    if (blocked) {
      damageAt(game, to, COLLISION_DAMAGE, 'collision', effects)
      if (next && !(defender.teamID !== attacker.teamID && next.unit?.teamID === attacker.teamID)) damageAt(game, destination, COLLISION_DAMAGE, 'collision', effects)
    } else {
      cell!.unit = null
      next.unit = defender
      if (next.groundTypeID === 1 && next.buildingID !== 3) damageAt(game, destination, defender.health, 'water', effects)
      else if (next.fireUntilRound !== undefined) burnUnit(game, defender, destination, effects)
    }
  }
  const remainingHealth = defender?.health ?? cell?.buildingHealth ?? 0
  return { impact: { ...to }, ...(blast ? { blast } : {}), damage: initialHealth - remainingHealth, remainingHealth, defeated: initialHealth > 0 && remainingHealth === 0, effects, push }
}

export function attackForecast(game: Game, from: Position, to: Position): AttackForecast | null {
  if (!attackableCells(game, from).some((cell) => cell.row === to.row && cell.column === to.column)) return null
  return resolveStrike(structuredClone(game), from, to)
}

export function attackOutcome(game: Game, from: Position, to: Position): AttackForecast | null {
  const attacker = game.map[from.row]?.[from.column]?.unit
  if (!attacker || attacker.teamID === 0 && !attacker.moved
    || !attackableCells(game, from).some((cell) => cell.row === to.row && cell.column === to.column)) return null
  const outcome = resolveStrike(game, from, to)
  attacker.attacked = true
  if (attacker.teamID === 0) {
    attacker.moved = true
    game.movementHistory = game.movementHistory.filter(({ unit }) => unit !== attacker)
  }
  updateResult(game)
  return outcome
}

export function attack(game: Game, from: Position, to: Position): boolean {
  return attackOutcome(game, from, to) !== null
}

export function previewUnit(game: Game, from: Position): { moves: Position[], range: Position[], targets: Position[] } {
  const unit = game.map[from.row]?.[from.column]?.unit
  if (!unit) return { moves: [], range: [], targets: [] }
  let preview = game
  if (unit.teamID === 1) {
    const map = game.map.slice()
    map[from.row] = map[from.row].slice()
    map[from.row][from.column] = { ...map[from.row][from.column], unit: { ...unit, moved: false, attacked: false } }
    preview = { ...game, map, turn: unit.teamID }
  }
  return { moves: reachableCells(preview, from), range: attackRange(preview, from), targets: attackableCells(preview, from) }
}

export function unitStatus(unit: GameUnit): string {
  return unit.moved ? (unit.attacked ? 'Deux phases terminées' : 'Action disponible') : (unit.attacked ? 'Action utilisée' : 'Déplacement disponible')
}

export function hasAvailableActions(game: Game): boolean {
  if (game.phase !== 'battle' || game.turn !== 0 || game.winner !== null) return false
  return game.map.some((cells, row) => cells.some((cell, column) => cell.unit?.teamID === 0
    && (!cell.unit.moved || attackableCells(game, { row, column }).length > 0)))
}

function refreshTeam(game: Game, team: TeamID) {
  for (const row of game.map) for (const cell of row) {
    if (cell.unit?.teamID === team) {
      cell.unit.moved = false
      cell.unit.attacked = false
    }
  }
}

function unitPosition(game: Game, unit: GameUnit): Position | null {
  for (let row = 0; row < game.map.length; row++) {
    const column = game.map[row].findIndex((cell) => cell.unit === unit)
    if (column !== -1) return { row, column }
  }
  return null
}

export function enemyTurnOrder(game: Game) {
  if (game.winner !== null) return []
  return game.enemyIntents.flatMap((intent) => {
    const position = unitPosition(game, intent.attacker)
    return position ? [{ order: intent.order, position, unitID: intent.attacker.unitID, resolved: intent.resolved }] : []
  })
}

function enemyGoals(game: Game, unitID: UnitID): Position[] {
  const buildings = unitID === 3 || unitID === 4 ? [] : protectedBuildings(game).map(({ position }) => position)
  const players = game.map.flatMap((cells, row) => cells.flatMap((cell, column) => cell.unit?.teamID === 0 ? [{ row, column }] : []))
  return [...buildings, ...players]
}

function nextTarget(game: Game, from: Position): Position | null {
  return bestEnemyAttack(game, from)?.target ?? null
}

function betterScore(score: number[], previous: number[]): boolean {
  for (let index = 0; index < score.length; index++) {
    if (score[index] !== previous[index]) return score[index] > previous[index]
  }
  return false
}

function projectStrike(game: Game, from: Position, to: Position): { game: Game, outcome: AttackForecast } {
  const impact = game.map[from.row][from.column].unit!.unitID === 1 ? directImpact(game, from, to) : to
  const projected = { ...game, map: game.map.slice(), mission: { ...game.mission }, secondaryObjective: { ...game.secondaryObjective } }
  // Copy the source ammunition and every cell a strike can affect before simulating it.
  for (const { row, column } of [from, impact, ...neighbors(impact)]) {
    const cell = game.map[row]?.[column]
    if (!cell) continue
    if (projected.map[row] === game.map[row]) projected.map[row] = game.map[row].slice()
    projected.map[row][column] = { ...cell, unit: cell.unit ? { ...cell.unit } : null }
  }
  const outcome = resolveStrike(projected, from, to)
  updateResult(projected)
  return { game: projected, outcome }
}

function resolvePlanningStrike(game: Game, from: Position, to: Position): AttackForecast {
  const projected = projectStrike(game, from, to)
  // A predicted win can be prevented; keep an ongoing board for the remaining units' plans.
  return projected.game.winner !== null ? projected.outcome : resolveStrike(game, from, to)
}

function incomingDamage(game: Game, position: Position): number {
  const subject = game.map[position.row][position.column].unit!
  let damage = subject.burnUntilRound !== undefined ? 1 : 0
  for (const [row, cells] of game.map.entries()) for (const [column, cell] of cells.entries()) {
    if (cell.unit?.teamID !== 0) continue
    const from = { row, column }
    const view = { ...game, turn: 0 as const, map: game.map.slice() }
    view.map[row] = cells.slice()
    view.map[row][column] = { ...cell, unit: { ...cell.unit, attacked: false } }
    let worst = 0
    // shortcut: assess current firing positions; add reachable-position search if deeper defense is needed.
    for (const target of attackableCells(view, from)) {
      if (cell.unit.unitID !== 1 && distance(target, position) > 1) continue
      const outcome = projectStrike(view, from, target).outcome
      const impact = outcome.impact!
      const harm = impact.row === position.row && impact.column === position.column ? outcome.damage
        : outcome.effects.reduce((total, effect) => total + (effect.target === 'unit' && effect.position.row === position.row && effect.position.column === position.column ? effect.damage : 0), 0)
      worst = Math.max(worst, harm)
    }
    damage += worst
  }
  return Math.min(subject.health, damage)
}

function bestEnemyAttack(game: Game, from: Position, protectAllies = true): { target: Position, score: number[] } | null {
  const cell = game.map[from.row][from.column]
  const unit = cell.unit!
  const view = { ...game, turn: 1 as const, map: game.map.slice() }
  view.map[from.row] = game.map[from.row].slice()
  view.map[from.row][from.column] = { ...cell, unit: { ...unit, attacked: false } }
  let best: { target: Position, score: number[] } | null = null
  for (const target of (unit.unitID === 4 ? attackableCells(view, from) : attackRange(view, from))) {
    const impact = unit.unitID === 1 ? directImpact(game, from, target) : target
    const victim = game.map[impact.row][impact.column]
    const alliedPush = unit.unitID === 3 && victim.unit?.teamID === 1
    if (alliedPush && !protectAllies) continue
    if (unit.unitID !== 2 && unit.unitID !== 4 && victim.unit?.teamID !== 0 && !alliedPush && (unit.unitID === 3 || !liveBuilding(victim))) continue
    const projected = projectStrike(game, from, target)
    if (projected.game.winner === 0) continue
    let damage = 0, friendlyDamage = 0, eliminations = 0, friendlyLosses = 0, buildingDamage = 0, drownings = 0
    for (const effect of projected.outcome.effects) {
      if (effect.team === 1) {
        friendlyDamage += effect.damage
        damage += effect.healing ?? 0
        if (effect.defeated) friendlyLosses++
      } else {
        damage += effect.damage
        if (effect.cause === 'poison-apply') damage++
        if (effect.defeated) eliminations++
        if (effect.target === 'building') buildingDamage += effect.damage
        if (effect.cause === 'water') drownings++
      }
    }
    let protection = 0
    if (alliedPush) {
      const push = projected.outcome.push
      if (!push || push.blocked || friendlyLosses) continue
      const remaining = incomingDamage(projected.game, push.to)
      if (remaining >= projected.game.map[push.to.row][push.to.column].unit!.health) continue
      protection = incomingDamage(game, target) - remaining
      const beforeAttack = bestEnemyAttack(game, target, false)?.score
      const afterAttack = bestEnemyAttack(projected.game, push.to, false)?.score
      if ((beforeAttack?.[0] ?? 0) > (afterAttack?.[0] ?? 0)) continue
      protection -= Math.max(0, (beforeAttack?.[2] ?? 0) - (afterAttack?.[2] ?? 0))
      if (protection <= 0) continue
    }
    const push = !alliedPush && projected.outcome.push && !projected.outcome.push.blocked ? 1 : 0
    const score = [projected.game.winner === 1 ? 1 : 0, drownings, damage + protection - friendlyDamage * 2 - friendlyLosses * 4, eliminations, buildingDamage, push]
    if (betterScore(score, best?.score ?? [0, 0, 0, 0, 0, 0])) best = { target: unit.unitID === 1 ? impact : target, score }
  }
  return best
}

function planEnemyAttacks(game: Game) {
  game.enemyIntents = []
  const projected = structuredClone(game)
  if (projected.phase === 'deployment') projected.phase = 'battle'
  const attackers: { live: GameUnit, projected: GameUnit }[] = []
  game.map.forEach((cells, row) => cells.forEach((cell, column) => {
    if (cell.unit?.teamID === 1) attackers.push({ live: cell.unit, projected: projected.map[row][column].unit! })
  }))
  for (const attacker of attackers) {
    const from = unitPosition(projected, attacker.projected)
    const target = from ? nextTarget(projected, from) : null
    game.enemyIntents.push({ attacker: attacker.live, offset: from && target ? { row: target.row - from.row, column: target.column - from.column } : null, order: game.enemyIntents.length + 1, resolved: false })
    if (from && target) {
      resolvePlanningStrike(projected, from, target)
    }
  }
}

function intentPreview(game: Game, intent: EnemyIntent, planning = false): EnemyAttackPreview | null {
  const from = unitPosition(game, intent.attacker)
  if (!from || intent.resolved) return null
  if (!intent.offset) return { order: intent.order, from, to: null, status: 'wait', outcome: null, target: null }
  const to = { row: from.row + intent.offset.row, column: from.column + intent.offset.column }
  const cell = game.map[to.row]?.[to.column]
  if (!cell) return { order: intent.order, from, to, status: 'off-map', outcome: null, target: null }
  const impact = intent.attacker.unitID === 1 ? directImpact(game, from, to) : to
  const victim = game.map[impact.row]?.[impact.column]
  const target = { unitID: victim?.unit?.unitID ?? null, buildingID: victim?.buildingID ?? 0 }
  if (intent.attacker.unitID === 4 && !attackableCells({ ...game, turn: 1 }, from).some((position) => position.row === to.row && position.column === to.column)) {
    return { order: intent.order, from, to, status: 'miss', outcome: { impact: to, damage: 0, remainingHealth: victim?.unit?.health ?? 0, defeated: false, effects: [], push: null }, target }
  }
  const outcome = planning ? resolvePlanningStrike(game, from, to) : resolveStrike(game, from, to)
  return { order: intent.order, from, to, status: outcome.effects.length || outcome.push ? 'attack' : 'miss', outcome, target }
}

export function enemyAttackPreviews(game: Game): EnemyAttackPreview[] {
  if (game.winner !== null) return []
  const preview = structuredClone(game)
  Array.from(poisonActions(preview))
  if (preview.winner !== null) return []
  const origins = new Map<GameUnit, Position>()
  preview.map.forEach((cells, row) => cells.forEach((cell, column) => {
    if (cell.unit) origins.set(cell.unit, { row, column })
  }))
  const attacks: EnemyAttackPreview[] = []
  for (const intent of preview.enemyIntents) {
    const units = preview.map.map((cells) => cells.map(({ unit }) => unit))
    const attack = intentPreview(preview, intent, true)
    if (attack?.outcome) {
      const impact = attack.outcome.impact ?? attack.to!
      const victim = units[impact.row]?.[impact.column]
      attack.targetPosition = victim ? origins.get(victim) ?? impact : impact
      attack.unitPositions = attack.outcome.effects.map((effect) => {
        const position = effect.cause === 'water' ? attack.outcome!.push!.from : effect.position
        return effect.target === 'unit' ? origins.get(units[position.row][position.column]!) ?? null : null
      })
    }
    if (attack) attacks.push(attack)
  }
  return attacks
}

export function endTurn(game: Game): boolean {
  if (game.phase !== 'battle' || game.turn !== 0 || game.winner !== null) return false
  game.movementHistory = []
  game.turn = 1
  refreshTeam(game, 1)
  return true
}

function positionedGame(game: Game, from: Position, to: Position): Game {
  if (from.row === to.row && from.column === to.column) return game
  const positioned = { ...game, map: game.map.slice() }
  for (const row of new Set([from.row, to.row])) positioned.map[row] = game.map[row].slice()
  positioned.map[from.row][from.column] = { ...game.map[from.row][from.column], unit: null }
  positioned.map[to.row][to.column] = { ...game.map[to.row][to.column], unit: game.map[from.row][from.column].unit }
  return positioned
}

function supportAt(game: Game, from: Position, target: Position): number {
  const melee = UNIT_STATS[game.map[from.row][from.column].unit!.unitID].pushes
  let support = 0
  game.map.forEach((cells, row) => cells.forEach((cell, column) => {
    const ally = cell.unit
    if (ally?.teamID !== 1 || UNIT_STATS[ally.unitID].pushes === melee) return
    const position = { row, column }
    if (distance(position, target) > UNIT_STATS[ally.unitID].range || ally.unitID === 1 && position.row !== target.row && position.column !== target.column) return
    const impact = ally.unitID === 1 ? directImpact(game, position, target) : target
    if (impact.row === target.row && impact.column === target.column) support++
  }))
  return support
}

function beforeEnemyAttack(game: Game, from: Position): { game: Game, from: Position | null } {
  const unit = game.map[from.row][from.column].unit!
  const order = game.enemyIntents.findIndex(({ attacker }) => attacker === unit)
  if (order <= 0) return { game, from }
  const earlier = game.enemyIntents.slice(0, order).flatMap(({ attacker }) => {
    const position = unitPosition(game, attacker)
    return position ? [position] : []
  })
  if (!earlier.some((position) => bestEnemyAttack(game, position))) return { game, from }
  const projected = structuredClone(game)
  const subject = projected.map[from.row][from.column].unit!
  const attackers = earlier.map(({ row, column }) => projected.map[row][column].unit!)
  for (const attacker of attackers) {
    const position = unitPosition(projected, attacker)
    const target = position ? nextTarget(projected, position) : null
    if (position && target) {
      resolvePlanningStrike(projected, position, target)
    }
  }
  return { game: projected, from: unitPosition(projected, subject) }
}

function pathToGoal(game: Game, from: Position): Position[] {
  const unitID = game.map[from.row][from.column].unit!.unitID
  const range = UNIT_STATS[unitID].range + (unitID === 2 ? 1 : 0)
  const targets = enemyGoals(game, unitID)
  const queue: { position: Position, path: Position[] }[] = [{ position: from, path: [] }]
  const visited = new Set([`${from.row},${from.column}`])
  for (let index = 0; index < queue.length; index++) {
    const { position, path } = queue[index]
    const view = positionedGame(game, from, position)
    if (index > 0 && targets.some((target) => distance(position, target) <= range)) {
      const projected = beforeEnemyAttack(view, position)
      if (projected.from && bestEnemyAttack(projected.game, projected.from)) return path
    }
    // Search legal turn-ending cells, so a route through allies never requires stopping on one.
    for (const option of movementOptions(view, position).sort((a, b) => b.path.length - a.path.length)) {
      const key = `${option.position.row},${option.position.column}`
      if (visited.has(key)) continue
      visited.add(key)
      queue.push({ position: option.position, path: index === 0 ? option.path : path })
    }
  }
  return []
}

function enemyMovementPath(game: Game, from: Position): Position[] {
  const ranged = !UNIT_STATS[game.map[from.row][from.column].unit!.unitID].pushes
  const staying = beforeEnemyAttack(game, from)
  if (game.winner !== null) return []
  let best: { path: Position[], score: number[] } | null = null
  for (const { position, path } of [{ position: from, path: [] }, ...movementOptions(game, from)]) {
    const projected = path.length ? beforeEnemyAttack(positionedGame(game, from, position), position) : staying
    if (!projected.from) continue
    const attack = bestEnemyAttack(projected.game, projected.from)
    if (!attack) continue
    const players = projected.game.map.flatMap((cells, row) => cells.flatMap((cell, column) => cell.unit?.teamID === 0 ? [{ row, column }] : []))
    const separation = ranged ? Math.min(...players.map((player) => distance(projected.from!, player))) : -path.length
    const score = [...attack.score, separation, supportAt(projected.game, projected.from, attack.target), -path.length]
    if (!best || betterScore(score, best.score)) best = { path, score }
  }
  if (best) return best.path
  return pathToGoal(game, from)
}

function* poisonActions(game: Game): Generator<EnemyAction, void> {
  for (const [row, cells] of game.map.entries()) for (const [column, cell] of cells.entries()) {
    const unit = cell.unit
    if (!unit?.poisonTurns || unit.lastPoisonRound === game.playerTurn) continue
    const position = { row, column }
    const effects: StrikeEffect[] = []
    unit.lastPoisonRound = game.playerTurn
    const damage = unit.poisonDamage!
    if (--unit.poisonTurns === 0) {
      delete unit.poisonTurns
      delete unit.poisonDamage
    }
    damageAt(game, position, damage, 'poison', effects)
    updateResult(game)
    yield statusAction(position, effects[0], 'poison')
    if (game.winner !== null) return
  }
}

export function* enemyTurnActions(game: Game, random: () => number = Math.random): Generator<EnemyAction, void> {
  if (game.phase === 'deployment' || game.turn !== 1 || game.winner !== null) return
  yield* poisonActions(game)
  if (game.turn !== 1 || game.winner !== null) return
  for (const intent of game.enemyIntents) {
    if (game.turn !== 1 || game.winner !== null) return
    const attack = game.phase === 'opening' ? null : intentPreview(game, intent)
    intent.resolved = true
    if (attack?.to && attack.outcome) {
      updateResult(game)
      yield { kind: 'attack', from: attack.from, to: attack.outcome.impact ?? attack.to, damage: attack.outcome.damage, defeated: attack.outcome.defeated, outcome: attack.outcome }
    }
  }
  if (game.turn !== 1 || game.winner !== null) return
  for (const intent of game.enemyIntents) {
    const from = unitPosition(game, intent.attacker)
    if (!from || intent.attacker.moved) continue
    const path = enemyMovementPath(game, from)
    const to = path.at(-1)
    const movement = to && moveOutcome(game, from, to)
    if (movement) {
      yield movement
      if (game.turn !== 1 || game.winner !== null) return
    }
  }
  if (game.phase === 'opening') {
    game.phase = 'battle'
    refreshTeam(game, 0)
    planEnemyAttacks(game)
    game.turn = 0
    return
  }
  if (game.completedRounds < game.playerTurn) game.completedRounds++
  updateResult(game)
  if (game.winner !== null) return
  game.playerTurn = game.completedRounds + 1
  for (const cells of game.map) for (const cell of cells) {
    if (cell.fireUntilRound !== undefined && cell.fireUntilRound <= game.playerTurn) {
      cell.groundTypeID = 2
      delete cell.fireUntilRound
    }
  }
  for (const [row, cells] of game.map.entries()) for (const [column, cell] of cells.entries()) {
    const unit = cell.unit
    if (unit?.burnUntilRound === undefined || unit.burnUntilRound > game.playerTurn) continue
    const position = { row, column }
    const effects: StrikeEffect[] = []
    unit.lastBurnRound = game.playerTurn
    damageAt(game, position, 1, 'fire', effects)
    delete unit.burnUntilRound
    updateResult(game)
    yield statusAction(position, effects[0])
    if (game.winner !== null) return
  }
  refreshTeam(game, 0)
  yield* advanceReinforcements(game, random)
  if (game.winner !== null) return
  planEnemyAttacks(game)
  game.turn = 0
}

export function runEnemyTurn(game: Game, random: () => number = Math.random) {
  Array.from(enemyTurnActions(game, random))
}
