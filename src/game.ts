import type { Cell, TeamID, UnitID } from './map.js'

export const UNIT_STATS = [
  { name: 'Close combat', health: 12, damage: 4, range: 1, pushes: true },
  { name: 'Medium range', health: 10, damage: 3, range: 3, pushes: false },
  { name: 'Long range', health: 8, damage: 2, range: 5, pushes: false },
  { name: 'Pusher', health: 12, damage: 0, range: 1, pushes: true },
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
export type GameUnit = NonNullable<Cell['unit']> & { health: number, moved: boolean, attacked: boolean }
export type GameCell = Omit<Cell, 'unit'> & { unit: GameUnit | null, buildingHealth: number | null }
export type StrikeEffect = {
  position: Position
  unit: GameUnit | null
  target: 'unit' | 'building'
  team: TeamID | null
  cause: 'hit' | 'collision' | 'water' | 'reinforcement'
  damage: number
  remainingHealth: number
  defeated: boolean
}
export type AttackForecast = {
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
  winner: TeamID | null
  playerTurn: number
  completedRounds: number
  resultReason: 'defense' | 'buildings' | 'elimination' | null
  enemyIntents: EnemyIntent[]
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
  target: { unitID: UnitID | null, buildingID: Cell['buildingID'] } | null
}
export type EnemyAction =
  | { kind: 'move', from: Position, to: Position, path: Position[] }
  | { kind: 'attack' | 'spawn-block', from: Position, to: Position, damage: number, defeated: boolean, outcome: AttackForecast }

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
  } else if (!game.map.some((row) => row.some((cell) => cell.unit?.teamID === 0))) {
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

export function createGame(map: Cell[][], random: () => number = Math.random): Game {
  const gameMap = map.map((row) => row.map((cell): GameCell => ({
    ...cell,
    buildingHealth: cell.buildingID === 1 || cell.buildingID === 2 ? BUILDING_HEALTH : null,
    unit: cell.unit === null ? null : {
      ...cell.unit,
      health: UNIT_STATS[cell.unit.unitID].health,
      moved: false,
      attacked: false,
    },
  })))
  const survival = map.some((row) => row.some((cell) => cell.buildingID === 2))
  const game: Game = {
    map: gameMap, turn: 0, winner: null, playerTurn: 1, completedRounds: 0, resultReason: null, enemyIntents: [],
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
        game.waveReport.push(`Renfort annulé en ${location} : blocage, ${effect.damage} dégâts${effect.defeated ? ', unité détruite' : `, ${effect.remainingHealth} HP restants`}.`)
        updateResult(game)
        yield { kind: 'spawn-block', from: position, to: position, damage: effect.damage, defeated: effect.defeated,
          outcome: { damage: effect.damage, remainingHealth: effect.remainingHealth, defeated: effect.defeated, effects, push: null } }
      } else if (!spawnable(game, position)) {
        game.waveReport.push(`Renfort annulé en ${location} : case occupée ou terrain incompatible, sans dégâts.`)
      } else {
        cell.unit = { unitID, teamID: 1, health: UNIT_STATS[unitID].health, moved: false, attacked: false }
        game.waveReport.push(`Renfort arrivé en ${location} : ${UNIT_STATS[unitID].name}.`)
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
  return cell !== undefined && (cell.unit === null || cell.unit.teamID === teamID) && !liveBuilding(cell)
    && cell.groundTypeID !== 4 && (cell.groundTypeID !== 1 || cell.buildingID === 3)
}

function movementOptions(game: Game, from: Position): { position: Position, path: Position[] }[] {
  const unit = game.map[from.row]?.[from.column]?.unit
  if (!unit || unit.moved || unit.teamID !== game.turn || game.winner !== null) return []
  const visited = new Set([`${from.row},${from.column}`])
  const queue: { position: Position, path: Position[] }[] = [{ position: from, path: [] }]
  const reachable: { position: Position, path: Position[] }[] = []
  for (let index = 0; index < queue.length; index++) {
    const { position, path } = queue[index]
    if (path.length === 3) continue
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

export function moveUnit(game: Game, from: Position, to: Position): boolean {
  if (!reachableCells(game, from).some((cell) => cell.row === to.row && cell.column === to.column)) return false
  const unit = game.map[from.row][from.column].unit!
  game.map[from.row][from.column].unit = null
  game.map[to.row][to.column].unit = unit
  unit.moved = true
  return true
}

function distance(a: Position, b: Position): number {
  return Math.abs(a.row - b.row) + Math.abs(a.column - b.column)
}

export function attackRange(game: Game, from: Position): Position[] {
  const unit = game.map[from.row]?.[from.column]?.unit
  if (!unit || unit.attacked || unit.teamID !== game.turn || game.winner !== null) return []
  const range = UNIT_STATS[unit.unitID].range
  const positions: Position[] = []
  for (let row = Math.max(0, from.row - range); row <= Math.min(game.map.length - 1, from.row + range); row++) {
    for (let column = Math.max(0, from.column - range); column <= Math.min(game.map[row].length - 1, from.column + range); column++) {
      const position = { row, column }
      if (distance(from, position) > 0 && distance(from, position) <= range) positions.push(position)
    }
  }
  return positions
}

export function attackableCells(game: Game, from: Position): Position[] {
  const unit = game.map[from.row]?.[from.column]?.unit
  return attackRange(game, from).filter(({ row, column }) => {
    const target = game.map[row][column].unit
    return target !== null && target.teamID !== unit!.teamID
  })
}

function damageAt(game: Game, position: Position, amount: number, cause: StrikeEffect['cause'], effects: StrikeEffect[], building = false) {
  const cell = game.map[position.row]?.[position.column]
  if (!cell || amount === 0) return
  const unit = building ? null : cell.unit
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
    if (remainingHealth === 0) cell.unit = null
  } else cell.buildingHealth = remainingHealth
}

function directImpact(game: Game, from: Position, to: Position): Position {
  let { row, column } = from
  const dx = Math.abs(to.column - column), dy = Math.abs(to.row - row)
  const stepX = Math.sign(to.column - column), stepY = Math.sign(to.row - row)
  let crossingX = 1, crossingY = 1
  while (row !== to.row || column !== to.column) {
    // Compare boundary times as integers; exact corner crossings enter the diagonal cell.
    const nextX = dx ? crossingX * dy : Infinity
    const nextY = dy ? crossingY * dx : Infinity
    if (nextX <= nextY) {
      column += stepX
      crossingX += 2
    }
    if (nextY <= nextX) {
      row += stepY
      crossingY += 2
    }
    const cell = game.map[row]?.[column]
    if (!cell || cell.unit || liveBuilding(cell) || cell.groundTypeID === 4) return { row, column }
  }
  return { ...to }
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
  let push: AttackForecast['push'] = null
  const damage = UNIT_STATS[attacker.unitID].damage
  if (blast) {
    for (const position of blast) {
      const affected = game.map[position.row][position.column]
      const blastDamage = position.row === to.row && position.column === to.column ? damage : 1
      if (affected.unit) damageAt(game, position, blastDamage, 'hit', effects)
      if (liveBuilding(affected)) damageAt(game, position, blastDamage, 'hit', effects, true)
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
      if (next) damageAt(game, destination, COLLISION_DAMAGE, 'collision', effects)
    } else {
      cell!.unit = null
      next.unit = defender
      if (next.groundTypeID === 1 && next.buildingID !== 3) damageAt(game, destination, defender.health, 'water', effects)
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
  if (!attackableCells(game, from).some((cell) => cell.row === to.row && cell.column === to.column)) return null
  const attacker = game.map[from.row][from.column].unit!
  const outcome = resolveStrike(game, from, to)
  attacker.attacked = true
  if (attacker.teamID === 0) attacker.moved = true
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
  return unit.moved ? (unit.attacked ? 'Used' : 'Walked') : (unit.attacked ? 'Attack used' : 'Ready')
}

export function hasAvailableActions(game: Game): boolean {
  if (game.turn !== 0 || game.winner !== null) return false
  return game.map.some((cells, row) => cells.some((cell, column) => cell.unit?.teamID === 0
    && (reachableCells(game, { row, column }).length > 0 || attackableCells(game, { row, column }).length > 0)))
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

function enemyGoals(game: Game): Position[] {
  const buildings = protectedBuildings(game).map(({ position }) => position)
  const players = game.map.flatMap((cells, row) => cells.flatMap((cell, column) => cell.unit?.teamID === 0 ? [{ row, column }] : []))
  return [...buildings, ...players]
}

function nextTarget(game: Game, from: Position): Position | null {
  const range = UNIT_STATS[game.map[from.row][from.column].unit!.unitID].range
  return enemyGoals(game).find((target) => distance(from, target) <= range) ?? null
}

function planEnemyAttacks(game: Game) {
  game.enemyIntents = []
  game.map.forEach((cells, row) => cells.forEach((cell, column) => {
    if (cell.unit?.teamID !== 1) return
    const target = nextTarget(game, { row, column })
    game.enemyIntents.push({ attacker: cell.unit, offset: target ? { row: target.row - row, column: target.column - column } : null, order: game.enemyIntents.length + 1, resolved: false })
  }))
}

function intentPreview(game: Game, intent: EnemyIntent): EnemyAttackPreview | null {
  const from = unitPosition(game, intent.attacker)
  if (!from || intent.resolved) return null
  if (!intent.offset) return { order: intent.order, from, to: null, status: 'wait', outcome: null, target: null }
  const to = { row: from.row + intent.offset.row, column: from.column + intent.offset.column }
  const cell = game.map[to.row]?.[to.column]
  if (!cell) return { order: intent.order, from, to, status: 'off-map', outcome: null, target: null }
  const impact = intent.attacker.unitID === 1 ? directImpact(game, from, to) : to
  const victim = game.map[impact.row]?.[impact.column]
  const target = { unitID: victim?.unit?.unitID ?? null, buildingID: victim?.buildingID ?? 0 }
  const outcome = resolveStrike(game, from, to)
  return { order: intent.order, from, to, status: outcome.effects.length || outcome.push ? 'attack' : 'miss', outcome, target }
}

export function enemyAttackPreviews(game: Game): EnemyAttackPreview[] {
  if (game.winner !== null) return []
  const preview = structuredClone(game)
  const origins = new Map<GameUnit, Position>()
  preview.map.forEach((cells, row) => cells.forEach((cell, column) => {
    if (cell.unit) origins.set(cell.unit, { row, column })
  }))
  const attacks: EnemyAttackPreview[] = []
  for (const intent of preview.enemyIntents) {
    const units = preview.map.map((cells) => cells.map(({ unit }) => unit))
    const attack = intentPreview(preview, intent)
    if (attack?.outcome) attack.unitPositions = attack.outcome.effects.map((effect) => {
      const position = effect.cause === 'water' ? attack.outcome!.push!.from : effect.position
      return effect.target === 'unit' ? origins.get(units[position.row][position.column]!) ?? null : null
    })
    if (attack) attacks.push(attack)
    updateResult(preview)
    if (preview.winner !== null) break
  }
  return attacks
}

export function endTurn(game: Game): boolean {
  if (game.turn !== 0 || game.winner !== null) return false
  game.turn = 1
  refreshTeam(game, 1)
  return true
}

function pathToGoal(game: Game, from: Position): Position[] {
  const range = UNIT_STATS[game.map[from.row][from.column].unit!.unitID].range
  const goals = protectedBuildings(game).map(({ position }) => position)
  const targets = goals.length ? goals : enemyGoals(game)
  const queue: { position: Position, parent: number }[] = [{ position: from, parent: -1 }]
  const visited = new Set([`${from.row},${from.column}`])
  for (let index = 0; index < queue.length; index++) {
    const { position } = queue[index]
    if ((index === 0 || game.map[position.row][position.column].unit === null) && targets.some((target) => distance(position, target) <= range)) {
      const path: Position[] = []
      for (let step = index; queue[step].parent !== -1; step = queue[step].parent) path.push(queue[step].position)
      return path.reverse()
    }
    for (const next of neighbors(position)) {
      const key = `${next.row},${next.column}`
      if (visited.has(key) || !canTraverse(game, next, 1)) continue
      visited.add(key)
      queue.push({ position: next, parent: index })
    }
  }
  return []
}

export function* enemyTurnActions(game: Game, random: () => number = Math.random): Generator<EnemyAction, void> {
  if (game.turn !== 1 || game.winner !== null) return
  for (const intent of game.enemyIntents) {
    if (game.turn !== 1 || game.winner !== null) return
    const attack = intentPreview(game, intent)
    intent.resolved = true
    if (attack?.to && attack.outcome) {
      updateResult(game)
      yield { kind: 'attack', from: attack.from, to: attack.outcome.impact ?? attack.to, damage: attack.outcome.damage, defeated: attack.outcome.defeated, outcome: attack.outcome }
    }
  }
  if (game.turn !== 1 || game.winner !== null) return
  for (const intent of game.enemyIntents) {
    const from = unitPosition(game, intent.attacker)
    if (!from || intent.attacker.moved || nextTarget(game, from)) continue
    const path = pathToGoal(game, from)
    const to = path.slice(0, 3).reverse().find(({ row, column }) => game.map[row][column].unit === null)
    if (to && moveUnit(game, from, to)) {
      yield { kind: 'move', from, to, path: path.slice(0, path.indexOf(to) + 1) }
      if (game.turn !== 1 || game.winner !== null) return
    }
  }
  if (game.completedRounds < game.playerTurn) game.completedRounds++
  updateResult(game)
  if (game.winner !== null) return
  game.playerTurn = game.completedRounds + 1
  refreshTeam(game, 0)
  yield* advanceReinforcements(game, random)
  if (game.winner !== null) return
  planEnemyAttacks(game)
  game.turn = 0
}

export function runEnemyTurn(game: Game, random: () => number = Math.random) {
  Array.from(enemyTurnActions(game, random))
}
