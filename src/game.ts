import type { Cell, TeamID, UnitID } from './map.js'
import { upgradeCount, type UpgradeSlots } from './upgrades.js'
import { BUILDING_DEFENSE_DIFFICULTIES, CIVILIAN_DEFENSE_DIFFICULTIES, DESTROY_BUILDING_DIFFICULTIES, ESCORT_DIFFICULTIES, MINI_BOSS_DIFFICULTIES, UNLIMITED_BUILDING_DEFENSE_DIFFICULTIES, UNLIMITED_CIVILIAN_DEFENSE_DIFFICULTIES, type Difficulty, type ObjectiveID } from './objectives.js'

export const UNIT_STATS = [
  { name: 'Cutter', health: 5, movement: 5, damage: 4, range: 1, pushes: true },
  { name: 'Rifle', health: 7, movement: 3, damage: 3, range: Infinity, pushes: false },
  { name: 'Grenade', health: 6, movement: 2, damage: 2, range: 5, pushes: false },
  { name: 'Pusher', health: 10, movement: 4, damage: 0, range: 1, pushes: true },
  { name: 'Medic', health: 4, movement: 3, damage: 0, range: 4, pushes: false },
  { name: 'Civil', health: 5, movement: 1, damage: 0, range: 1, pushes: true },
  { name: 'Civil-escorte', health: 5, movement: 1, damage: 0, range: 0, pushes: false },
  { name: 'Mini-boss Cutter', health: 10, movement: 3, damage: 5, range: 1, pushes: true },
  { name: 'Mini-boss Rifle', health: 10, movement: 3, damage: 4, range: Infinity, pushes: false },
  { name: 'Mini-boss Grenade', health: 10, movement: 3, damage: 3, range: 5, pushes: false },
  { name: 'BOSS', health: 50, movement: 3, damage: 5, range: 1, pushes: true },
] as const

export function weaponID(unitID: UnitID): 0 | 1 | 2 | 3 | 4 | null {
  return ([0, 1, 2, 3, 4, 3, null, 0, 1, 2, 0] as const)[unitID]
}

export function attackUnitID(unit: Pick<GameUnit, 'unitID' | 'bossAttack'>): UnitID {
  return unit.unitID === 10 ? unit.bossAttack ?? 7 : unit.unitID
}

export const BUILDING_HEALTH = 4
export const COLLISION_DAMAGE = 1
export const SPAWN_BLOCK_DAMAGE = 1
export const SECONDARY_OBJECTIVES = [
  { id: 'no-unit-loss', label: 'Aucune unité perdue' },
  { id: 'no-building-loss', label: 'Aucun bâtiment détruit' },
  { id: 'perfect-units', label: 'Perfect unités : aucun dégât' },
  { id: 'perfect-buildings', label: 'Perfect bâtiments : aucun dégât' },
  { id: 'masterpiece', label: 'Masterpiece : unités et bâtiments intacts' },
] as const

export type Position = { row: number, column: number }
export type GameUnit = NonNullable<Cell['unit']> & { rosterId?: string, upgrades?: UpgradeSlots, health: number, maxHealth?: number, moved: boolean, attacked: boolean, guard?: boolean, bossAttack?: 7 | 8 | 9, darts?: number, poisonDamage?: number, poisonTurns?: number, lastPoisonRound?: number, burnUntilRound?: number, lastBurnRound?: number }
  & { shieldCharges?: number, shieldMoved?: true, shieldActive?: true, lastShieldRound?: number }

export const MAX_SHIELD_CHARGES = 3

export function shieldCharges(unit: GameUnit): number {
  return unit.shieldCharges ?? MAX_SHIELD_CHARGES
}
export function unitMaxHealth(unit: Pick<GameUnit, 'unitID' | 'maxHealth' | 'upgrades'>): number {
  return (unit.maxHealth ?? UNIT_STATS[unit.unitID].health) + upgradeCount(unit, 'protection')
}

export function unitAttackDamage(unit: GameUnit, splash = false): number {
  const base = splash ? attackUnitID(unit) === 9 ? 2 : 1 : UNIT_STATS[attackUnitID(unit)].damage
  return base + (unit.teamID === 0 && unit.rosterId ? upgradeCount(unit, 'power') : 0)
}
export function unitMovement(unit: Pick<GameUnit, 'unitID' | 'upgrades'> & Partial<Pick<GameUnit, 'teamID' | 'rosterId'>>): number {
  return UNIT_STATS[unit.unitID].movement + (unit.teamID === undefined || unit.teamID === 0 && unit.rosterId ? upgradeCount(unit, 'movement') : 0)
}
export type GameCell = Omit<Cell, 'unit'> & { unit: GameUnit | null, buildingHealth: number | null, fireUntilRound?: number, destroyed?: boolean }
export const DAMAGE_CAUSES = ['hit', 'collision', 'water', 'reinforcement', 'fire', 'poison', 'collapse'] as const
type DamageCause = typeof DAMAGE_CAUSES[number]
type SecondaryFailure = { unitID: UnitID | null, cause: DamageCause, damage: number, defeated: boolean }

export type StrikeEffect = {
  position: Position
  unit: GameUnit | null
  target: 'unit' | 'building'
  team: TeamID | null
  cause: DamageCause | 'heal' | 'poison-apply'
  damage: number
  healing?: number
  poisonDamage?: number
  poisonTurns?: number
  blockedByShield?: true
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
  campaign?: boolean
  map: GameCell[][]
  turn: TeamID
  phase: 'deployment' | 'opening' | 'battle'
  pendingDeployment: GameUnit[]
  winner: TeamID | null
  playerTurn: number
  completedRounds: number
  resultReason: 'defense' | 'buildings' | 'elimination' | 'civilians' | 'escort' | 'objective' | null
  enemyIntents: EnemyIntent[]
  movementHistory: { unit: GameUnit, origin: Position }[]
  protectBuildings: boolean
  mission: {
    kind: 'survival' | 'elimination'
    turnLimit: number | null
    nextWaveTurn: number | null
    spawns: { position: Position, unitID: UnitID }[]
    objective?: ObjectiveID
    difficulty?: Difficulty
    targetBuilding?: Position
    targetBuildingMaxHealth?: number
    extraction?: Position
    escortActive?: boolean
    escortRoute?: Position[]
    escortRouteIndex?: number
    escortMovedRound?: number
    civilianCount?: number
    arena?: { threatened: Position[], nextDestructionTurn: number }
  }
  waveReport: string[]
  secondaryObjective: { id: typeof SECONDARY_OBJECTIVES[number]['id'], failed: boolean, failure?: SecondaryFailure }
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
  | { kind: 'move', from: Position, to: Position, path: Position[], effects?: StrikeEffect[], push?: { from: Position, to: Position } }
  | { kind: 'shield', position: Position }
  | { kind: 'attack' | 'spawn-block' | 'burn' | 'poison' | 'collapse', from: Position, to: Position, damage: number, defeated: boolean, outcome: AttackForecast }

function liveBuilding(cell: GameCell): boolean {
  return cell.buildingHealth !== null && cell.buildingHealth > 0
}

function enemyObjectiveBuilding(game: Game, position: Position): boolean {
  return game.mission.objective === 'destroy-building'
    && game.mission.targetBuilding?.row === position.row && game.mission.targetBuilding.column === position.column
}

export function protectedBuildings(game: Game): { position: Position, health: number }[] {
  return game.map.flatMap((cells, row) => cells.flatMap((cell, column) => liveBuilding(cell)
    && !enemyObjectiveBuilding(game, { row, column })
    ? [{ position: { row, column }, health: cell.buildingHealth! }] : []))
}

function updateResult(game: Game) {
  if (game.winner !== null) return
  const { objective, targetBuilding, extraction } = game.mission
  const units: GameUnit[] = []
  for (const row of game.map) for (const cell of row) if (cell.unit) units.push(cell.unit)
  const buildingHealth = targetBuilding ? game.map[targetBuilding.row][targetBuilding.column].buildingHealth ?? 0 : 0
  const escort = units.find(unit => unit.unitID === 6)
  const defense = objective?.startsWith('defend-')
  if (objective === 'boss' && !units.some(unit => unit.teamID === 1 && unit.unitID === 10)) {
    game.winner = 0
    game.resultReason = 'objective'
  } else if (objective?.startsWith('defend-building') && buildingHealth <= 0 || !objective && game.protectBuildings && !game.map.some(row => row.some(liveBuilding))) {
    game.winner = 1
    game.resultReason = 'buildings'
  } else if (objective?.startsWith('defend-civilians') && !units.some(unit => unit.unitID === 5 && unit.teamID === 0)) {
    game.winner = 1
    game.resultReason = 'civilians'
  } else if (objective === 'escort' && (!escort || !game.pendingDeployment.length && !units.some(unit => unit.teamID === 0 && unit.unitID <= 4))) {
    game.winner = 1
    game.resultReason = !escort ? 'escort' : 'elimination'
  } else if (!game.pendingDeployment.length && !units.some(unit => unit.teamID === 0 && (!game.campaign || unit.rosterId))) {
    game.winner = 1
    game.resultReason = 'elimination'
  } else if (objective === 'destroy-building' && buildingHealth <= 0
    || objective === 'mini-boss' && !units.some(unit => unit.teamID === 1 && unit.unitID >= 7)
    || objective === 'escort' && game.mission.escortActive && extraction && game.map[extraction.row][extraction.column].unit === escort) {
    game.winner = 0
    game.resultReason = 'objective'
  } else if ((!objective || defense) && !units.some(unit => unit.teamID === 1)) {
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

export function battleHasResult(game: Game): boolean {
  const copy = { ...game, mission: { ...game.mission } }
  updateResult(copy)
  return copy.winner !== null
}

export function createGame(map: Cell[][], random: () => number = Math.random, deployment = false, objective?: ObjectiveID, difficulty: Difficulty = 1): Game {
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
  const game: Game = {
    map: gameMap, phase: deployment ? 'deployment' : 'battle', pendingDeployment, turn: 0, winner: null, playerTurn: 1, completedRounds: 0, resultReason: null, enemyIntents: [], movementHistory: [],
    protectBuildings: !objective && gameMap.some((row) => row.some(liveBuilding)),
    mission: { kind: survival ? 'survival' : 'elimination', turnLimit: survival ? 10 + Math.floor(random() * 16) : null, nextWaveTurn: null, spawns: [] },
    waveReport: [],
    secondaryObjective: { id: SECONDARY_OBJECTIVES[Math.floor(random() * SECONDARY_OBJECTIVES.length)].id, failed: false },
  }
  if (objective) configureObjective(game, objective, random, difficulty)
  Array.from(advanceArena(game, random))
  if (deployment) {
    for (const row of gameMap) for (const cell of row) if (cell.unit?.teamID === 0 && cell.unit.unitID <= 4) {
      pendingDeployment.push(cell.unit)
      cell.unit = null
    }
    pendingDeployment.sort((a, b) => a.unitID - b.unitID)
  }
  if (game.mission.kind === 'survival' || objective === 'destroy-building' || objective === 'mini-boss') scheduleWave(game, random)
  updateResult(game)
  if (game.winner === null) planEnemyAttacks(game)
  return game
}

function configureObjective(game: Game, objective: ObjectiveID, random: () => number, difficulty: Difficulty) {
  const timed = objective.endsWith('-timed')
  const defense = objective === 'defend-building-timed' ? BUILDING_DEFENSE_DIFFICULTIES[difficulty - 1]
    : objective === 'defend-building-unlimited' ? UNLIMITED_BUILDING_DEFENSE_DIFFICULTIES[difficulty - 1] : null
  const civilianDefense = objective === 'defend-civilians-timed' ? CIVILIAN_DEFENSE_DIFFICULTIES[difficulty - 1]
    : objective === 'defend-civilians-unlimited' ? UNLIMITED_CIVILIAN_DEFENSE_DIFFICULTIES[difficulty - 1] : null
  const bossDifficulty = objective === 'mini-boss' ? MINI_BOSS_DIFFICULTIES[difficulty - 1] : null
  const assault = objective === 'destroy-building' ? DESTROY_BUILDING_DIFFICULTIES[difficulty - 1] : null
  const escortDifficulty = objective === 'escort' ? ESCORT_DIFFICULTIES[difficulty - 1] : null
  game.mission = { kind: timed ? 'survival' : 'elimination', objective, turnLimit: timed ? 15 : null, nextWaveTurn: null, spawns: [] }
  if (defense || civilianDefense || bossDifficulty || assault || escortDifficulty) game.mission.difficulty = difficulty
  if (assault) game.mission.targetBuildingMaxHealth = assault.health
  if (civilianDefense && 'rounds' in civilianDefense) game.mission.turnLimit = civilianDefense.rounds
  if (defense) {
    if ('rounds' in defense) game.mission.turnLimit = defense.rounds[0] + Math.floor(random() * (defense.rounds[1] - defense.rounds[0] + 1))
    game.mission.targetBuildingMaxHealth = defense.health[0] + Math.floor(random() * (defense.health[1] - defense.health[0] + 1))
  }
  const all = game.map.flatMap((cells, row) => cells.map((_, column) => ({ row, column })))
  const floor = ({ row, column }: Position) => {
    const cell = game.map[row]?.[column]
    return cell && cell.groundTypeID !== 4 && (cell.groundTypeID !== 1 || cell.buildingID === 3)
  }
  const start = all.find(({ row, column }) => game.map[row][column].unit?.teamID === 0) ?? all.find(floor)
  if (!start) throw new RangeError('No reachable terrain for mission objective')
  const connected = new Set([`${start.row},${start.column}`])
  const queue = [start]
  for (let index = 0; index < queue.length; index++) for (const next of neighbors(queue[index])) {
    const key = `${next.row},${next.column}`
    if (!floor(next) || connected.has(key)) continue
    connected.add(key)
    queue.push(next)
  }
  const free = () => all.filter(position => connected.has(`${position.row},${position.column}`) && spawnable(game, position))
  const take = (pool: Position[]) => {
    if (!pool.length) throw new RangeError('No reachable cell for mission objective')
    return pool.splice(Math.floor(random() * pool.length), 1)[0]
  }
  const put = (position: Position, unitID: UnitID, teamID: TeamID, guard = false) => {
    game.map[position.row][position.column].unit = { unitID, teamID, health: UNIT_STATS[unitID].health, moved: false, attacked: false,
      ...(guard ? { guard: true } : {}), ...(unitID === 4 ? { darts: 3 } : {}) }
  }
  if (objective.startsWith('defend-building') || objective === 'destroy-building') {
    const buildings = protectedBuildings(game).filter(({ position }) => connected.has(`${position.row},${position.column}`))
    const enemyStart = game.map[0].length - Math.ceil(game.map[0].length / 4)
    const targetBuildings = objective === 'destroy-building' ? buildings.filter(({ position }) => position.column >= enemyStart && !game.map[position.row][position.column].unit) : buildings
    const position = targetBuildings[0]?.position ?? take(objective === 'destroy-building' ? free().filter(position => position.column >= enemyStart && game.map[position.row][position.column].buildingID !== 3) : free())
    game.map[position.row][position.column].buildingID ||= 2
    game.map[position.row][position.column].buildingHealth = game.mission.targetBuildingMaxHealth ?? 10
    game.mission.targetBuilding = { ...position }
  } else if (objective.startsWith('defend-civilians')) {
    const count = civilianDefense?.civilians ?? 1 + Math.floor(random() * 3)
    game.mission.civilianCount = count
    const cells = free().sort((a, b) => a.column - b.column)
    const near = cells.filter(position => position.column < Math.ceil(game.map[0].length / 2))
    const pool = near.length >= count ? near : cells
    for (let index = 0; index < count; index++) put(take(pool), 5, 0)
  } else if (objective === 'escort') {
    const cells = free()
    const width = game.map[0].length
    const left = cells.filter(position => position.column < Math.ceil(width / 4))
    const right = cells.filter(position => position.column >= width - Math.ceil(width / 4))
    const walkable = (position: Position) => floor(position) && !liveBuilding(game.map[position.row][position.column])
    let route: Position[] | null = null
    for (const escort of right) {
      const queue = [{ position: escort, path: [escort] }]
      const seen = new Set([`${escort.row},${escort.column}`])
      for (let index = 0; index < queue.length && !route; index++) {
        const { position, path } = queue[index]
        if (path.length > 1 && left.some(target => distance(target, position) === 0)) { route = path; break }
        for (const next of neighbors(position)) {
          const key = `${next.row},${next.column}`
          if (seen.has(key) || !walkable(next)) continue
          seen.add(key)
          queue.push({ position: next, path: [...path, next] })
        }
      }
      if (route) break
    }
    if (!route || route.length < 2) throw new RangeError('No reachable escort route')
    put(route[0], 6, 0)
    const escort = game.map[route[0].row][route[0].column].unit!
    escort.health = escortDifficulty!.health
    escort.maxHealth = escortDifficulty!.health
    game.mission.extraction = { ...route[route.length - 1] }
    game.mission.escortRoute = route
    game.mission.escortRouteIndex = 0
    game.mission.escortActive = false
  } else if (objective === 'boss') {
    game.mission.difficulty = 1
    game.mission.arena = { threatened: [], nextDestructionTurn: 2 }
    for (const cell of game.map.flat()) if (cell.unit?.teamID === 1) cell.unit = null
    const candidates = free().filter(position => position.column >= Math.ceil(game.map[0].length / 2))
    const center = { row: Math.floor(game.map.length / 2), column: Math.floor(game.map[0].length * .75) }
    const boss = (candidates.length >= 4 ? candidates : free()).sort((a, b) => distance(a, center) - distance(b, center))[0]
    if (!boss) throw new RangeError('No reachable cell for BOSS')
    put(boss, 10, 1)
    game.map[boss.row][boss.column].unit!.maxHealth = 50
    const guards = free().sort((a, b) => distance(a, boss) - distance(b, boss))
    for (const unitID of [7, 8, 9] as const) {
      const position = guards.shift()
      if (!position) throw new RangeError('No reachable cell for BOSS escort')
      put(position, unitID, 1, true)
    }
  } else if (objective === 'mini-boss') {
    for (const row of game.map) for (const cell of row) if (cell.unit?.teamID === 1) cell.unit = null
    const { health, guards: [minimum, maximum] } = bossDifficulty!
    const count = minimum + Math.floor(random() * (maximum - minimum + 1))
    const candidates = free()
    const freeKeys = new Set(candidates.map(position => `${position.row},${position.column}`))
    const safe = candidates.filter(position => safeForBoss(game, position)
      && cellsWithin(game, position, 3).filter(next => distance(position, next) > 0 && freeKeys.has(`${next.row},${next.column}`)).length >= count)
    safe.sort((a, b) => b.column - a.column)
    const boss = take(safe.filter(position => position.column >= Math.floor(game.map[0].length / 2)).length
      ? safe.filter(position => position.column >= Math.floor(game.map[0].length / 2)) : safe)
    put(boss, (7 + Math.floor(random() * 3)) as UnitID, 1)
    const bossUnit = game.map[boss.row][boss.column].unit!
    bossUnit.health = health
    bossUnit.maxHealth = health
    const guards = free().filter(position => distance(boss, position) <= 3)
    for (let index = 0; index < count; index++) put(take(guards), Math.floor(random() * 5) as UnitID, 1, true)
  }
  const army = defense ?? civilianDefense ?? assault ?? escortDifficulty
  if (army) {
    for (const cell of game.map.flat()) if (cell.unit?.teamID === 1) cell.unit = null
    const candidates = free().filter(position => position.column >= Math.ceil(game.map[0].length / 4))
    const count = army.enemies[0] + Math.floor(random() * (army.enemies[1] - army.enemies[0] + 1))
    for (let index = 0; index < count && candidates.length; index++) put(take(candidates), Math.floor(random() * 5) as UnitID, 1)
  }
}

export function deploymentCells(game: Game): Position[] {
  if (game.phase !== 'deployment' || game.winner !== null) return []
  const key = ({ row, column }: Position) => `${row},${column}`
  // Occupation is temporary; only terrain determines whether a deployment pocket is isolated.
  const terrain = game.map.flatMap((cells, row) => cells.flatMap((cell, column) =>
    !cell.destroyed && cell.groundTypeID !== 4 && (cell.groundTypeID !== 1 || cell.buildingID === 3) ? [{ row, column }] : []))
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
  if (unit?.teamID !== 0 || unit.unitID > 4 || !valid(to) || from && (!valid(from) || from.row === to.row && from.column === to.column)) return false
  const displaced = game.map[to.row][to.column].unit
  if (displaced && displaced.unitID > 4) return false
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
  const players = game.map.flatMap((cells, row) => cells.flatMap((cell, column) => cell.unit?.teamID === 0 && cell.unit.unitID <= 4 ? [{ row, column }] : []))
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
  if (game.mission.objective === 'mini-boss') {
    game.mission.nextWaveTurn = game.mission.difficulty === 3 ? Math.floor(game.playerTurn / 5) * 5 + 5
      : game.mission.difficulty === 2 && game.playerTurn < 5 ? 5 : null
    return
  }
  const levels = game.mission.objective === 'defend-building-timed' ? BUILDING_DEFENSE_DIFFICULTIES
    : game.mission.objective === 'defend-civilians-timed' ? CIVILIAN_DEFENSE_DIFFICULTIES : null
  if (levels) {
    game.mission.nextWaveTurn = levels[(game.mission.difficulty ?? 1) - 1].waveTurns
      .find(turn => turn > game.playerTurn && turn <= game.mission.turnLimit!) ?? null
    return
  }
  const interval = game.mission.objective === 'destroy-building' ? DESTROY_BUILDING_DIFFICULTIES[(game.mission.difficulty ?? 1) - 1].waveInterval : 5
  const turn = game.mission.objective ? Math.floor(game.playerTurn / interval) * interval + interval : game.playerTurn + [3, 5, 7][Math.floor(random() * 3)]
  game.mission.nextWaveTurn = game.mission.objective === 'destroy-building' || game.mission.turnLimit !== null && turn <= game.mission.turnLimit ? turn : null
}

function spawnable(game: Game, position: Position): boolean {
  const cell = game.map[position.row]?.[position.column]
  return cell !== undefined && cell.unit === null && !liveBuilding(cell)
    && cell.groundTypeID !== 4 && (cell.groundTypeID !== 1 || cell.buildingID === 3)
}

function* advanceReinforcements(game: Game, random: () => number): Generator<EnemyAction, void> {
  const { mission } = game
  if (game.winner !== null || mission.kind !== 'survival' && mission.objective !== 'escort' && mission.objective !== 'destroy-building' && mission.objective !== 'mini-boss' || mission.nextWaveTurn === null) return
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
    if (game.winner === null) {
      if (mission.objective === 'escort') mission.nextWaveTurn += ESCORT_DIFFICULTIES[(mission.difficulty ?? 1) - 1].waveInterval
      else scheduleWave(game, random)
    }
  }
  if (mission.nextWaveTurn !== game.playerTurn + 1) return
  if (mission.spawns.length) return
  generateWave(game, random)
}

function generateWave(game: Game, random: () => number) {
  const { mission } = game
  const levels = mission.objective === 'defend-building-timed' ? BUILDING_DEFENSE_DIFFICULTIES
    : mission.objective === 'defend-civilians-timed' ? CIVILIAN_DEFENSE_DIFFICULTIES : null
  const [minimum, maximum] = mission.objective === 'mini-boss' ? [3, 3]
    : mission.objective === 'destroy-building' ? DESTROY_BUILDING_DIFFICULTIES[(mission.difficulty ?? 1) - 1].waveSize
      : mission.objective === 'escort' ? ESCORT_DIFFICULTIES[(mission.difficulty ?? 1) - 1].waveSize
        : levels?.[(mission.difficulty ?? 1) - 1].waveSize ?? [1, 3]
  const count = minimum + Math.floor(random() * (maximum - minimum + 1))
  const candidates = game.map.flatMap((row, r) => row.flatMap((_, c) => spawnable(game, { row: r, column: c }) ? [{ row: r, column: c }] : []))
  mission.spawns = []
  while (mission.spawns.length < count && candidates.length) {
    const position = candidates.splice(Math.floor(random() * candidates.length), 1)[0]
    mission.spawns.push({ position, unitID: Math.floor(random() * 5) as UnitID })
  }
}

function neighbors({ row, column }: Position): Position[] {
  return [
    { row: row - 1, column }, { row, column: column - 1 },
    { row, column: column + 1 }, { row: row + 1, column },
  ]
}

function* advanceArena(game: Game, random: () => number): Generator<EnemyAction, void> {
  const arena = game.mission.arena
  if (!arena || game.winner !== null) return
  if (game.playerTurn === arena.nextDestructionTurn) {
    const actions: EnemyAction[] = []
    let destroyed = 0
    for (const position of arena.threatened) {
      const cell = game.map[position.row][position.column]
      if (cell.unit?.shieldActive) continue
      const effects: StrikeEffect[] = []
      if (cell.unit) damageAt(game, position, cell.unit.health, 'collapse', effects)
      if (liveBuilding(cell)) damageAt(game, position, cell.buildingHealth!, 'collapse', effects, true)
      cell.destroyed = true
      cell.groundTypeID = 0
      cell.buildingID = 0
      cell.buildingHealth = null
      delete cell.fireUntilRound
      destroyed++
      if (effects.length) actions.push({ kind: 'collapse', from: position, to: position,
        damage: effects.reduce((total, effect) => total + effect.damage, 0), defeated: true,
        outcome: { damage: effects[0].damage, remainingHealth: 0, defeated: true, effects, push: null } })
    }
    game.waveReport = [`Effondrement : ${destroyed} case(s) détruite(s).`]
    arena.threatened = []
    arena.nextDestructionTurn += 2
    updateResult(game)
    yield* actions
  } else if (game.playerTurn === arena.nextDestructionTurn - 1 && !arena.threatened.length) {
    const eligible = game.map.flatMap((cells, row) => cells.flatMap((cell, column) =>
      !cell.destroyed && cell.groundTypeID !== 0 && cell.groundTypeID !== 1 && cell.buildingID !== 3 ? [{ row, column }] : []))
    // Peel outer rings; permanent rivers/bridges and internal holes cannot hold back or expose inner rings.
    const depth = ({ row, column }: Position) => Math.min(row, column, game.map.length - row - 1, game.map[row].length - column - 1)
    const outer = eligible.reduce((minimum, position) => Math.min(minimum, depth(position)), Infinity)
    const boundary = eligible.filter(position => depth(position) === outer)
    const count = Math.min(1 + Math.floor(random() * 3), boundary.length)
    for (let index = 0; index < count; index++) arena.threatened.push(boundary.splice(Math.floor(random() * boundary.length), 1)[0])
  }
}

function cellsWithin(game: Game, center: Position, radius: number): Position[] {
  const cells: Position[] = [{ ...center }]
  for (let row = Math.max(0, center.row - radius); row <= Math.min(game.map.length - 1, center.row + radius); row++) {
    for (let column = Math.max(0, center.column - radius); column <= Math.min(game.map[row].length - 1, center.column + radius); column++) {
      const position = { row, column }
      if (distance(center, position) > 0 && distance(center, position) <= radius) cells.push(position)
    }
  }
  return cells
}

function safeForBoss(game: Game, position: Position): boolean {
  return !neighbors(position).some(({ row, column }) => {
    const cell = game.map[row]?.[column]
    return cell?.groundTypeID === 1 && cell.buildingID !== 3
  })
}

function bossPosition(game: Game): Position | null {
  for (const [row, cells] of game.map.entries()) {
    const column = cells.findIndex(cell => cell.unit?.teamID === 1 && (game.mission.objective === 'boss' ? cell.unit.unitID === 10 : cell.unit.unitID >= 7))
    if (column !== -1) return { row, column }
  }
  return null
}

function canTraverse(game: Game, { row, column }: Position, teamID: TeamID): boolean {
  const cell = game.map[row]?.[column]
  return cell !== undefined && !cell.destroyed && (cell.unit === null || cell.unit.teamID === teamID) && (teamID === 0 || !liveBuilding(cell))
    && cell.groundTypeID !== 4 && (cell.groundTypeID !== 1 || cell.buildingID === 3)
}

function movementOptions(game: Game, from: Position): { position: Position, path: Position[] }[] {
  const unit = game.map[from.row]?.[from.column]?.unit
  if (game.phase === 'deployment' || !unit || unit.unitID === 6 || unit.moved || unit.teamID !== game.turn || game.winner !== null) return []
  const visited = new Set([`${from.row},${from.column}`])
  const queue: { position: Position, path: Position[] }[] = [{ position: from, path: [] }]
  const reachable: { position: Position, path: Position[] }[] = []
  for (let index = 0; index < queue.length; index++) {
    const { position, path } = queue[index]
    if (path.length === unitMovement(unit)) continue
    for (const next of neighbors(position)) {
      const key = `${next.row},${next.column}`
      if (visited.has(key) || !canTraverse(game, next, unit.teamID) || unit.unitID >= 7 && unit.unitID !== 10 && !safeForBoss(game, next)) continue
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
    && game.turn === 0 && unit?.teamID === 0 && unit.unitID !== 6 && !unit.moved && game.winner === null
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
  if (unit.unitID === 3) unit.shieldMoved = true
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
  delete unit.shieldMoved
  return { from, to: { ...origin } }
}

function distance(a: Position, b: Position): number {
  return Math.abs(a.row - b.row) + Math.abs(a.column - b.column)
}

export function attackRange(game: Game, from: Position): Position[] {
  const unit = game.map[from.row]?.[from.column]?.unit
  if (game.phase === 'deployment' || !unit || unit.attacked || unit.teamID !== game.turn || game.winner !== null) return []
  const range = unit.unitID === 4 && !unit.darts ? 1 : UNIT_STATS[attackUnitID(unit)].range
  const positions: Position[] = []
  for (let row = Math.max(0, from.row - range); row <= Math.min(game.map.length - 1, from.row + range); row++) {
    for (let column = Math.max(0, from.column - range); column <= Math.min(game.map[row].length - 1, from.column + range); column++) {
      const position = { row, column }
      if ((distance(from, position) > 0 || unit.unitID === 4) && distance(from, position) <= range
        && (weaponID(attackUnitID(unit)) !== 1 || row === from.row || column === from.column)) positions.push(position)
    }
  }
  return positions
}

export function attackableCells(game: Game, from: Position): Position[] {
  const unit = game.map[from.row]?.[from.column]?.unit
  return attackRange(game, from).filter(({ row, column }) => {
    const target = game.map[row][column].unit
    if (unit!.unitID === 4) return target !== null && (target.teamID !== unit!.teamID || target.health < unitMaxHealth(target))
    const weapon = weaponID(attackUnitID(unit!))
    const buildingTarget = game.mission.objective === 'destroy-building' && game.mission.targetBuilding?.row === row
      && game.mission.targetBuilding.column === column && liveBuilding(game.map[row][column])
    return weapon === 1 || weapon === 2 || target !== null && (target.teamID !== unit!.teamID || weapon === 3)
      || unit!.teamID === 0 && weapon === 0 && buildingTarget
  })
}

function damageAt(game: Game, position: Position, amount: number, cause: DamageCause, effects: StrikeEffect[], building = false, victim?: GameUnit) {
  const cell = game.map[position.row]?.[position.column]
  if (!cell) return
  const unit = building ? null : victim ?? cell.unit
  if (unit?.shieldActive && cause !== 'poison') {
    effects.push({ position: { ...position }, unit: { ...unit }, target: 'unit', team: unit.teamID,
      cause, damage: 0, remainingHealth: unit.health, defeated: false, blockedByShield: true })
    return
  }
  if (amount === 0) return
  const health = unit?.health ?? (liveBuilding(cell) ? cell.buildingHealth! : 0)
  if (health === 0) return
  const damage = Math.min(amount, health)
  const remainingHealth = health - damage
  const defeated = remainingHealth === 0
  const objective = game.secondaryObjective
  const failedUnit = unit?.teamID === 0 && (objective.id === 'perfect-units' || objective.id === 'masterpiece' || defeated && objective.id === 'no-unit-loss')
  const failedBuilding = !unit && !enemyObjectiveBuilding(game, position)
    && (objective.id === 'perfect-buildings' || objective.id === 'masterpiece' || defeated && objective.id === 'no-building-loss')
  if (!objective.failed && (failedUnit || failedBuilding)) {
    objective.failed = true
    objective.failure = { unitID: unit?.unitID ?? null, cause, damage, defeated }
  }
  effects.push({ position: { ...position }, unit: unit ? { ...unit } : null, target: unit ? 'unit' : 'building', team: unit?.teamID ?? null, cause, damage, remainingHealth, defeated })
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
  if (weaponID(attackUnitID(attacker)) === 1) to = directImpact(game, from, to)
  const blast = weaponID(attackUnitID(attacker)) === 2
    ? cellsWithin(game, to, attackUnitID(attacker) === 9 ? 2 : 1)
    : undefined
  const cell = game.map[to.row]?.[to.column]
  const protectedEscort = (unit: GameUnit | null | undefined) => attacker.teamID === 1 && unit?.unitID === 6 && !game.mission.escortActive
  const defender = protectedEscort(cell?.unit) ? null : cell?.unit ?? null
  const initialHealth = defender?.health ?? cell?.buildingHealth ?? 0
  const effects: StrikeEffect[] = []
  if (attacker.unitID === 4 && defender) {
    const delivery = distance(from, to) <= 1 ? 'melee' : 'dart'
    if (delivery === 'dart') attacker.darts!--
    const snapshot = { ...defender }
    if (defender.teamID === attacker.teamID) {
      const healing = Math.min(2, unitMaxHealth(defender) - defender.health)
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
  const damage = unitAttackDamage(attacker)
  if (blast) {
    for (const position of blast) {
      const affected = game.map[position.row][position.column]
      const blastDamage = position.row === to.row && position.column === to.column ? damage : unitAttackDamage(attacker, true)
      if (affected.unit && !protectedEscort(affected.unit)) damageAt(game, position, blastDamage, 'hit', effects)
      if (liveBuilding(affected)) damageAt(game, position, blastDamage, 'hit', effects, true)
    }
    for (const position of blast) {
      const affected = game.map[position.row][position.column]
      if (affected.groundTypeID !== 3) continue
      affected.fireUntilRound ??= game.playerTurn + 2
      if (affected.unit && !protectedEscort(affected.unit)) burnUnit(game, affected.unit, position, effects)
    }
  } else if (!protectedEscort(cell?.unit)) damageAt(game, to, damage, 'hit', effects)
  if (defender && defender.health > 0 && UNIT_STATS[attackUnitID(attacker)].pushes) {
    const dr = to.row - from.row, dc = to.column - from.column
    const destination = Math.abs(dr) > Math.abs(dc)
      ? { row: to.row + Math.sign(dr), column: to.column }
      : { row: to.row, column: to.column + Math.sign(dc) }
    const next = game.map[destination.row]?.[destination.column]
    const blocked = Boolean(defender.shieldActive || !next || next.destroyed === true || next.unit !== null || liveBuilding(next) || next.groundTypeID === 4)
    push = { from: { ...to }, to: destination, blocked }
    if (blocked && !defender.shieldActive) {
      const allyBlocksEnemy = defender.teamID !== attacker.teamID && next?.unit?.teamID === attacker.teamID
      damageAt(game, to, allyBlocksEnemy ? 2 : COLLISION_DAMAGE, 'collision', effects)
      if (next && !protectedEscort(next.unit) && !allyBlocksEnemy) damageAt(game, destination, COLLISION_DAMAGE, 'collision', effects)
    } else if (!blocked) {
      cell!.unit = null
      next.unit = defender
      if (next.groundTypeID === 1 && next.buildingID !== 3 && defender.unitID !== 10) damageAt(game, destination, defender.health, 'water', effects)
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
  if (unit.unitID === 6) return 'Escorte automatique'
  return unit.moved ? (unit.attacked ? 'Deux phases terminées' : 'Action non utilisée') : (unit.attacked ? 'Action utilisée' : 'Déplacement non utilisé')
}

export function canPlantShield(game: Game, position: Position): boolean {
  const unit = game.map[position.row]?.[position.column]?.unit
  return game.phase === 'battle' && game.winner === null && unit?.unitID === 3 && unit.teamID === game.turn
    && unit.moved && unit.shieldMoved === true && !unit.attacked && !unit.shieldActive && shieldCharges(unit) > 0
    && (unit.teamID === 0 || unit.lastShieldRound === undefined || game.playerTurn > unit.lastShieldRound + 1)
}

export function plantShield(game: Game, position: Position): Extract<EnemyAction, { kind: 'shield' }> | null {
  if (!canPlantShield(game, position)) return null
  const unit = game.map[position.row][position.column].unit!
  unit.shieldCharges = shieldCharges(unit) - 1
  unit.shieldActive = true
  unit.attacked = true
  if (unit.teamID === 1) unit.lastShieldRound = game.playerTurn
  game.movementHistory = game.movementHistory.filter((move) => move.unit !== unit)
  return { kind: 'shield', position }
}

export function canUnitStillAct(game: Game, from: Position): boolean {
  const unit = game.map[from.row]?.[from.column]?.unit
  if (game.phase !== 'battle' || game.turn !== 0 || game.winner !== null || unit?.teamID !== 0 || unit.unitID === 6 || unit.attacked) return false
  // A unit can stay on its tile to unlock an action, even when surrounded.
  return movementOptions(game, from).length > 0 || attackableCells(game, from).length > 0 || canPlantShield(game, from)
    || unit.unitID <= 4 && neighbors(from).some(to => isEscortTalkTarget(game, from, to))
}

export function hasAvailableActions(game: Game): boolean {
  if (game.phase !== 'battle' || game.turn !== 0 || game.winner !== null) return false
  return game.map.some((cells, row) => cells.some((cell, column) => cell.unit?.teamID === 0 && cell.unit.unitID !== 6
    && (!cell.unit.moved || attackableCells(game, { row, column }).length > 0 || canPlantShield(game, { row, column }))))
}

function refreshTeam(game: Game, team: TeamID) {
  for (const row of game.map) for (const cell of row) {
    if (cell.unit?.teamID === team) {
      cell.unit.moved = false
      cell.unit.attacked = false
      delete cell.unit.shieldActive
      delete cell.unit.shieldMoved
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
  const buildings = weaponID(unitID) === 3 || unitID === 4 ? [] : protectedBuildings(game).map(({ position }) => position)
  const players = game.map.flatMap((cells, row) => cells.flatMap((cell, column) => cell.unit?.teamID === 0 && (cell.unit.unitID !== 6 || game.mission.escortActive) ? [{ row, column }] : []))
  if (unitID >= 7) {
    const boss = bossPosition(game)!
    return players.sort((a, b) => game.map[a.row][a.column].unit!.health - game.map[b.row][b.column].unit!.health
      || distance(boss, a) - distance(boss, b)).slice(0, 1)
  }
  return [...buildings, ...players]
}

function nextTarget(game: Game, from: Position): Position | null {
  const choice = bestEnemyAttack(game, from)
  if (choice?.bossAttack) game.map[from.row][from.column].unit!.bossAttack = choice.bossAttack
  return choice?.target ?? null
}

function betterScore(score: number[], previous: number[]): boolean {
  for (let index = 0; index < score.length; index++) {
    if (score[index] !== previous[index]) return score[index] > previous[index]
  }
  return false
}

function projectStrike(game: Game, from: Position, to: Position): { game: Game, outcome: AttackForecast } {
  const unitID = attackUnitID(game.map[from.row][from.column].unit!)
  const impact = weaponID(unitID) === 1 ? directImpact(game, from, to) : to
  const projected = { ...game, map: game.map.slice(), mission: { ...game.mission }, secondaryObjective: { ...game.secondaryObjective } }
  // Copy the source ammunition and every cell a strike can affect before simulating it.
  for (const { row, column } of [from, ...cellsWithin(game, impact, unitID === 9 ? 2 : 1)]) {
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
      if (weaponID(attackUnitID(cell.unit)) !== 1 && distance(target, position) > (attackUnitID(cell.unit) === 9 ? 2 : 1)) continue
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

function bestEnemyAttack(game: Game, from: Position, protectAllies = true): { target: Position, score: number[], bossAttack?: 7 | 8 | 9 } | null {
  const cell = game.map[from.row][from.column]
  if (cell.unit?.unitID !== 10) return scoreEnemyAttack(game, from, protectAllies)
  let best: ReturnType<typeof bestEnemyAttack> = null
  for (const bossAttack of [7, 8, 9] as const) {
    const view = { ...game, map: game.map.slice() }
    view.map[from.row] = game.map[from.row].slice()
    view.map[from.row][from.column] = { ...cell, unit: { ...cell.unit, bossAttack } }
    const choice = scoreEnemyAttack(view, from, protectAllies)
    if (choice && (!best || betterScore(choice.score, best.score))) best = { ...choice, bossAttack }
  }
  return best
}

function scoreEnemyAttack(game: Game, from: Position, protectAllies = true): { target: Position, score: number[] } | null {
  const cell = game.map[from.row][from.column]
  const unit = cell.unit!
  const weapon = weaponID(attackUnitID(unit))
  const view = { ...game, turn: 1 as const, map: game.map.slice() }
  view.map[from.row] = game.map[from.row].slice()
  view.map[from.row][from.column] = { ...cell, unit: { ...unit, attacked: false } }
  let best: { target: Position, score: number[] } | null = null
  for (const target of (unit.unitID === 4 ? attackableCells(view, from) : attackRange(view, from))) {
    const impact = weapon === 1 ? directImpact(game, from, target) : target
    const victim = game.map[impact.row][impact.column]
    const alliedPush = weapon === 3 && victim.unit?.teamID === 1
    if (alliedPush && !protectAllies) continue
    if (weapon !== 2 && unit.unitID !== 4 && victim.unit?.teamID !== 0 && !alliedPush
      && (weapon === 3 || !liveBuilding(victim) || enemyObjectiveBuilding(game, impact))) continue
    const projected = projectStrike(game, from, target)
    if (projected.game.winner === 0) continue
    let damage = 0, friendlyDamage = 0, eliminations = 0, friendlyLosses = 0, buildingDamage = 0, drownings = 0
    for (const effect of projected.outcome.effects) {
      if (effect.team === 1 || effect.target === 'building' && enemyObjectiveBuilding(game, effect.position)) {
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
      protection -= Math.max(0, (beforeAttack?.[3] ?? 0) - (afterAttack?.[3] ?? 0))
      if (protection <= 0) continue
    }
    const push = !alliedPush && projected.outcome.push && !projected.outcome.push.blocked ? 1 : 0
    const harmedPlayers = projected.outcome.effects.filter(effect => effect.team === 0 && effect.target === 'unit' && effect.damage > 0)
    if (unit.unitID >= 7 && !harmedPlayers.length) continue
    const priority = unit.unitID >= 7 ? -Math.min(...harmedPlayers.map(effect => effect.unit!.health)) : drownings
    const proximity = unit.unitID >= 7 ? -Math.min(...harmedPlayers.filter(effect => effect.unit!.health === -priority).map(effect => distance(from, effect.position))) : 0
    const escortPriority = game.mission.objective === 'escort' && game.mission.escortActive
      && (victim.unit?.teamID === 0 && victim.unit.unitID === 6 || projected.outcome.effects.some(effect => effect.team === 0 && effect.unit?.unitID === 6)) ? 2 : 0
    // Escort targeting outranks victory from eliminating the squad; retain the existing score positions.
    const score = [escortPriority + (projected.game.winner === 1 ? 1 : 0), priority, proximity, damage + protection - friendlyDamage * 2 - friendlyLosses * 4, eliminations, buildingDamage, push]
    if (unit.unitID >= 7 && !best || betterScore(score, best?.score ?? [0, 0, 0, 0, 0, 0, 0])) best = { target: weapon === 1 ? impact : target, score }
  }
  return best
}

export function planEnemyAttacks(game: Game) {
  game.enemyIntents = []
  const projected = structuredClone(game)
  if (projected.phase === 'deployment') projected.phase = 'battle'
  const attackers: { live: GameUnit, projected: GameUnit }[] = []
  game.map.forEach((cells, row) => cells.forEach((cell, column) => {
    if (cell.unit?.teamID === 1) attackers.push({ live: cell.unit, projected: projected.map[row][column].unit! })
  }))
  Array.from(escortTurnActions(projected))
  if (projected.winner !== null) return
  attackers.sort((a, b) => Number(b.live.unitID === 10) - Number(a.live.unitID === 10) || Number(b.live.unitID >= 7) - Number(a.live.unitID >= 7))
  for (const attacker of attackers) {
    const from = unitPosition(projected, attacker.projected)
    const target = from ? nextTarget(projected, from) : null
    if (attacker.live.unitID === 10) attacker.live.bossAttack = attacker.projected.bossAttack
    game.enemyIntents.push({ attacker: attacker.live, offset: from && target ? { row: target.row - from.row, column: target.column - from.column } : null, order: game.enemyIntents.length + 1, resolved: false })
    if (from && target && !plannedEnemyShieldPosition(projected, from)) {
      resolvePlanningStrike(projected, from, target)
    }
  }
}

function intentPreview(game: Game, intent: EnemyIntent, planning = false): EnemyAttackPreview | null {
  const from = unitPosition(game, intent.attacker)
  if (!from || intent.resolved) return null
  if (!intent.offset || planning && plannedEnemyShieldPosition(game, from)) return { order: intent.order, from, to: null, status: 'wait', outcome: null, target: null }
  const to = { row: from.row + intent.offset.row, column: from.column + intent.offset.column }
  const cell = game.map[to.row]?.[to.column]
  if (!cell) return { order: intent.order, from, to, status: 'off-map', outcome: null, target: null }
  const impact = weaponID(attackUnitID(intent.attacker)) === 1 ? directImpact(game, from, to) : to
  const victim = game.map[impact.row]?.[impact.column]
  const target = { unitID: victim?.unit?.unitID ?? null, buildingID: victim?.buildingID ?? 0 }
  if (intent.attacker.unitID === 4 && !attackableCells({ ...game, turn: 1 }, from).some((position) => position.row === to.row && position.column === to.column)) {
    return { order: intent.order, from, to, status: 'miss', outcome: { impact: to, delivery: distance(from, to) <= 1 ? 'melee' : 'dart', damage: 0, remainingHealth: victim?.unit?.health ?? 0, defeated: false, effects: [], push: null }, target }
  }
  const outcome = planning ? resolvePlanningStrike(game, from, to) : resolveStrike(game, from, to)
  return { order: intent.order, from, to, status: outcome.effects.length || outcome.push ? 'attack' : 'miss', outcome, target }
}

export function enemyAttackPreviews(game: Game): EnemyAttackPreview[] {
  if (game.winner !== null) return []
  const preview = structuredClone(game)
  const origins = new Map<GameUnit, Position>()
  preview.map.forEach((cells, row) => cells.forEach((cell, column) => {
    if (cell.unit) origins.set(cell.unit, { row, column })
  }))
  Array.from(poisonActions(preview))
  Array.from(escortTurnActions(preview))
  if (preview.winner !== null) return []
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

export function canTalkToEscort(game: Game, from: Position, to: Position): boolean {
  const unit = game.map[from.row]?.[from.column]?.unit
  return game.phase === 'battle' && game.turn === 0 && game.winner === null
    && unit?.teamID === 0 && unit.unitID <= 4 && unit.moved && !unit.attacked
    && isEscortTalkTarget(game, from, to)
}

function isEscortTalkTarget(game: Game, from: Position, to: Position): boolean {
  return isPendingEscort(game, game.map[to.row]?.[to.column]?.unit) && distance(from, to) === 1
}

export function isPendingEscort(game: Game, unit: GameUnit | null | undefined): boolean {
  return game.mission.objective === 'escort' && !game.mission.escortActive
    && unit?.unitID === 6 && unit.teamID === 0
}

export function talkToEscort(game: Game, from: Position, to: Position): boolean {
  if (!canTalkToEscort(game, from, to)) return false
  const unit = game.map[from.row][from.column].unit!
  unit.attacked = true
  game.movementHistory = game.movementHistory.filter(entry => entry.unit !== unit)
  game.mission.escortActive = true
  updateResult(game)
  if (game.winner === null) planEnemyAttacks(game)
  return true
}

export function escortMovementPreview(game: Game): Extract<EnemyAction, { kind: 'move' }> | null {
  const { extraction } = game.mission
  if (!game.mission.escortActive || !extraction || game.phase !== 'battle' || game.winner !== null
    || game.mission.escortMovedRound === game.playerTurn) return null
  const from = game.map.flatMap((cells, row) => cells.flatMap((cell, column) => cell.unit?.unitID === 6 ? [{ row, column }] : []))[0]
  if (!from) return null
  const unit = game.map[from.row][from.column].unit!
  if (unit.poisonTurns && unit.lastPoisonRound !== game.playerTurn && unit.health <= (unit.poisonDamage ?? 0)) return null
  const route = game.mission.escortRoute ?? []
  const waypoint = route[game.mission.escortRouteIndex ?? 0]
  if (!waypoint) return null
  let to: Position | undefined = route[(game.mission.escortRouteIndex ?? 0) + 1]
  if (distance(from, waypoint) !== 0) {
    const queue = [{ position: from, path: [] as Position[] }]
    const seen = new Set([`${from.row},${from.column}`])
    to = undefined
    for (let index = 0; index < queue.length; index++) {
      const { position, path } = queue[index]
      if (distance(position, waypoint) === 0) { to = path[0]; break }
      for (const next of neighbors(position)) {
        const key = `${next.row},${next.column}`
        const cell = game.map[next.row]?.[next.column]
        if (seen.has(key) || !cell || liveBuilding(cell) || cell.groundTypeID === 4
          || cell.groundTypeID === 1 && cell.buildingID !== 3) continue
        seen.add(key)
        queue.push({ position: next, path: [...path, next] })
      }
    }
  }
  if (!to) return null
  const destination = game.map[to.row]?.[to.column]
  if (!destination || liveBuilding(destination) || destination.groundTypeID === 4
    || destination.groundTypeID === 1 && destination.buildingID !== 3) return null
  if (destination.unit) return null
  return { kind: 'move', from, to, path: [to] }
}

function* escortTurnActions(game: Game): Generator<EnemyAction, void> {
  const movement = escortMovementPreview(game)
  if (!game.mission.escortActive || game.phase !== 'battle' || game.winner !== null) return
  game.mission.escortMovedRound = game.playerTurn
  if (!movement) return
  const unit = game.map[movement.from.row][movement.from.column].unit!
  const effects: StrikeEffect[] = []
  const destination = game.map[movement.to.row][movement.to.column]
  if (destination.fireUntilRound !== undefined) burnUnit(game, unit, movement.to, effects)
  game.map[movement.from.row][movement.from.column].unit = null
  if (unit.health > 0) destination.unit = unit
  const route = game.mission.escortRoute ?? []
  const index = game.mission.escortRouteIndex ?? 0
  if (route[index] && route[index + 1] && distance(movement.from, route[index]) === 0 && distance(movement.to, route[index + 1]) === 0) {
    game.mission.escortRouteIndex = index + 1
    // The ensuing player turn is the full warning turn before the first arrival.
    if (game.mission.nextWaveTurn === null) game.mission.nextWaveTurn = game.playerTurn + 2
  }
  unit.moved = true
  unit.attacked = true
  updateResult(game)
  yield { ...movement, ...(effects.length ? { effects } : {}) }
}

function positionedGame(game: Game, from: Position, to: Position): Game {
  if (from.row === to.row && from.column === to.column) return game
  const positioned = { ...game, map: game.map.slice() }
  for (const row of new Set([from.row, to.row])) positioned.map[row] = game.map[row].slice()
  positioned.map[from.row][from.column] = { ...game.map[from.row][from.column], unit: null }
  positioned.map[to.row][to.column] = { ...game.map[to.row][to.column], unit: game.map[from.row][from.column].unit }
  return positioned
}

function shieldThreat(game: Game, pusher: Position): number {
  const subjects = game.map.flatMap((cells, row) => cells.flatMap((cell, column) =>
    (cell.unit?.teamID === 1 && (row !== pusher.row || column !== pusher.column)
      || liveBuilding(cell) && enemyObjectiveBuilding(game, { row, column })) ? [{ row, column }] : []))
  let threat = 0
  for (const [row, cells] of game.map.entries()) for (const [column, cell] of cells.entries()) {
    if (cell.unit?.teamID !== 0 || cell.unit.unitID === 6) continue
    const from = { row, column }
    const ready = { ...game, turn: 0 as const, phase: 'battle' as const, map: game.map.slice() }
    ready.map[row] = cells.slice()
    ready.map[row][column] = { ...cell, unit: { ...cell.unit, moved: false, attacked: false } }
    const weapon = weaponID(attackUnitID(cell.unit))
    let worst = 0
    for (const option of [{ position: from, path: [] as Position[] }, ...movementOptions(ready, from)]) {
      let view = positionedGame(ready, from, option.position)
      if (option.path.some(position => game.map[position.row][position.column].fireUntilRound !== undefined)) {
        view = structuredClone(ready)
        moveOutcome(view, from, option.position)
        if (!view.map[option.position.row][option.position.column].unit || view.winner !== null) continue
      }
      const impacts = new Set<string>()
      for (const target of attackableCells(view, option.position)) {
        const impact = weapon === 1 ? directImpact(view, option.position, target) : target
        const radius = weapon === 1 || weapon === 4 ? 0 : attackUnitID(cell.unit) === 9 ? 2 : 1
        if (!subjects.some(subject => distance(subject, impact) <= radius)) continue
        const key = `${impact.row},${impact.column}`
        if (impacts.has(key)) continue
        impacts.add(key)
        const outcome = projectStrike(view, option.position, target).outcome
        const damage = outcome.effects.reduce((total, effect) => {
          const position = effect.cause === 'water' ? outcome.push!.from : effect.position
          const ownUnit = effect.target === 'unit' && effect.team === 1
            && (position.row !== pusher.row || position.column !== pusher.column)
          const ownBuilding = effect.target === 'building' && enemyObjectiveBuilding(game, effect.position)
          return total + (ownUnit || ownBuilding ? effect.damage + (effect.poisonDamage ?? 0) : 0)
        }, 0)
        worst = Math.max(worst, damage)
      }
    }
    threat += worst
  }
  return threat
}

function enemyShieldPosition(game: Game, from: Position): Position | null {
  const unit = game.map[from.row][from.column].unit!
  if (game.phase !== 'battle' || unit.unitID !== 3 || unit.moved || unit.attacked || shieldCharges(unit) === 0
    || unit.lastShieldRound !== undefined && game.playerTurn <= unit.lastShieldRound + 1) return null
  const hasSubject = game.map.some((cells, row) => cells.some((cell, column) => cell.unit?.teamID === 1 && cell.unit !== unit
    || liveBuilding(cell) && enemyObjectiveBuilding(game, { row, column })))
  if (!hasSubject) return null
  const before = shieldThreat(game, from)
  if (before <= 0) return null
  let best: { position: Position, protection: number, steps: number } | null = null
  let attackValue = 0
  for (const { position, path } of [{ position: from, path: [] as Position[] }, ...movementOptions(game, from)]) {
    const positioned = positionedGame(game, from, position)
    const attack = bestEnemyAttack(positioned, position)
    // Keep winning and drowning attacks, including credible positions for the next turn.
    if (attack && (attack.score[0] > 0 || attack.score[1] > 0)) return null
    attackValue = Math.max(attackValue, attack?.score[3] ?? 0)
    if (!path.length || path.some(step => game.map[step.row][step.column].fireUntilRound !== undefined)) continue
    const view = { ...positioned, map: positioned.map.slice() }
    view.map[position.row] = positioned.map[position.row].slice()
    view.map[position.row][position.column] = { ...positioned.map[position.row][position.column], unit: { ...unit, moved: true, shieldMoved: true } }
    if (!canPlantShield(view, position)) continue
    view.map[position.row][position.column].unit!.shieldActive = true
    view.map[position.row][position.column].unit!.attacked = true
    const protection = before - shieldThreat(view, position)
    if (protection > 0 && (!best || protection > best.protection || protection === best.protection && path.length < best.steps)) {
      best = { position, protection, steps: path.length }
    }
  }
  return best && best.protection > attackValue ? best.position : null
}

function plannedEnemyShieldPosition(game: Game, from: Position): Position | null {
  const cell = game.map[from.row][from.column]
  if (cell.unit?.unitID !== 3) return null
  const ready = { ...game, turn: 1 as const, map: game.map.map(cells => cells.map(cell => {
    if (cell.unit?.teamID !== 1) return cell
    const unit = { ...cell.unit, moved: false, attacked: false }
    delete unit.shieldActive
    return { ...cell, unit }
  })) }
  return enemyShieldPosition(ready, from)
}

function supportAt(game: Game, from: Position, target: Position): number {
  const melee = UNIT_STATS[attackUnitID(game.map[from.row][from.column].unit!)].pushes
  let support = 0
  game.map.forEach((cells, row) => cells.forEach((cell, column) => {
    const ally = cell.unit
    if (ally?.teamID !== 1 || UNIT_STATS[attackUnitID(ally)].pushes === melee) return
    const position = { row, column }
    if (distance(position, target) > UNIT_STATS[attackUnitID(ally)].range || weaponID(attackUnitID(ally)) === 1 && position.row !== target.row && position.column !== target.column) return
    const impact = weaponID(attackUnitID(ally)) === 1 ? directImpact(game, position, target) : target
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

function pathToGoal(game: Game, from: Position, firstOptions: ReturnType<typeof movementOptions>, escortNext?: Position): Position[] {
  const unitID = game.map[from.row][from.column].unit!.unitID
  const attackID = attackUnitID(game.map[from.row][from.column].unit!)
  const range = UNIT_STATS[attackID].range + (weaponID(attackID) === 2 ? attackID === 9 ? 2 : 1 : 0)
  const targets = escortNext ? [escortNext] : enemyGoals(game, unitID)
  let nearest = { path: [] as Position[], distance: Math.min(...targets.map(target => distance(from, target))) }
  const queue: { position: Position, path: Position[] }[] = [{ position: from, path: [] }]
  const visited = new Set([`${from.row},${from.column}`])
  for (let index = 0; index < queue.length; index++) {
    const { position, path } = queue[index]
    const separation = Math.min(...targets.map(target => distance(position, target)))
    if ((unitID >= 7 || escortNext) && separation < nearest.distance) nearest = { path, distance: separation }
    if (escortNext && separation <= 1) return path
    const view = positionedGame(game, from, position)
    if (!escortNext && index > 0 && targets.some((target) => distance(position, target) <= range)) {
      const projected = beforeEnemyAttack(view, position)
      if (projected.from && bestEnemyAttack(projected.game, projected.from)) return path
    }
    // Search legal turn-ending cells, so a route through allies never requires stopping on one.
    for (const option of (index === 0 ? firstOptions : movementOptions(view, position)).sort((a, b) => b.path.length - a.path.length
      || (escortNext ? Math.abs(a.position.column - escortNext.column) - Math.abs(b.position.column - escortNext.column) : 0))) {
      const key = `${option.position.row},${option.position.column}`
      if (visited.has(key)) continue
      visited.add(key)
      queue.push({ position: option.position, path: index === 0 ? option.path : path })
    }
  }
  return nearest.path
}

function enemyMovementPath(game: Game, from: Position): Position[] {
  const unit = game.map[from.row][from.column].unit!
  const ranged = !UNIT_STATS[attackUnitID(unit)].pushes
  const route = game.mission.escortActive ? game.mission.escortRoute : undefined
  const escortNext = route?.[(game.mission.escortRouteIndex ?? 0) + 1]
  let options = [{ position: from, path: [] as Position[] }, ...movementOptions(game, from)]
  if (unit.unitID === 10) {
    const threatened = new Set((game.mission.arena?.threatened ?? []).map(position => `${position.row},${position.column}`))
    const fireIsLethal = unit.health === 1 && unit.burnUntilRound === undefined && unit.lastBurnRound !== game.playerTurn
    const safe = options.filter(option => !threatened.has(`${option.position.row},${option.position.column}`)
      && (!fireIsLethal || !option.path.some(({ row, column }) => game.map[row][column].fireUntilRound !== undefined)))
    if (safe.length) options = safe
  }
  if (unit.guard) {
    const boss = bossPosition(game)
    if (!boss) return []
    const nearby = options.filter(option => distance(option.position, boss) <= 3)
    if (!nearby.length) return options.sort((a, b) => distance(a.position, boss) - distance(b.position, boss) || a.path.length - b.path.length)[0].path
    const players = game.map.flatMap((cells, row) => cells.flatMap((cell, column) => cell.unit?.teamID === 0 ? [{ row, column }] : []))
    return nearby.map(option => ({ ...option, attack: bestEnemyAttack(positionedGame(game, from, option.position), option.position) }))
      .sort((a, b) => (b.attack?.score[3] ?? 0) - (a.attack?.score[3] ?? 0)
        || Math.min(...players.map(player => distance(a.position, player))) - Math.min(...players.map(player => distance(b.position, player)))
        || distance(a.position, boss) - distance(b.position, boss) || a.path.length - b.path.length)[0].path
  }
  if (unit.unitID >= 7) {
    const guards = game.map.flatMap((cells, row) => cells.flatMap((cell, column) => cell.unit?.guard ? [{ position: { row, column }, unit: cell.unit }] : []))
    const guarded = options.filter(option => guards.every(guard => distance(guard.position, option.position) <= 3 + unitMovement(guard.unit)))
    if (unit.unitID !== 10 || guarded.length) options = guarded
  }
  const staying = beforeEnemyAttack(game, from)
  if (game.winner !== null) return []
  let best: { path: Position[], score: number[] } | null = null
  for (const { position, path } of options) {
    const projected = path.length ? beforeEnemyAttack(positionedGame(game, from, position), position) : staying
    if (!projected.from) continue
    const attack = bestEnemyAttack(projected.game, projected.from)
    if (!attack) continue
    const players = projected.game.map.flatMap((cells, row) => cells.flatMap((cell, column) => cell.unit?.teamID === 0 ? [{ row, column }] : []))
    const weak = unit.unitID >= 7 ? enemyGoals(projected.game, unit.unitID)[0] : null
    const separation = weak ? -distance(projected.from, weak) : ranged ? Math.min(...players.map((player) => distance(projected.from!, player))) : -path.length
    const building = game.mission.objective === 'destroy-building' ? game.mission.targetBuilding : undefined
    const score = [...attack.score, building ? -distance(projected.from, building) : 0, escortNext ? -distance(projected.from, escortNext) : 0, separation, supportAt(projected.game, projected.from, attack.target), -path.length]
    if (!best || betterScore(score, best.score)) best = { path, score }
  }
  if (best) return best.path
  const target = game.mission.objective === 'destroy-building' ? game.mission.targetBuilding : undefined
  if (target && !enemyGoals(game, unit.unitID).some(player => distance(player, target) <= 6)) {
    return options.sort((a, b) => distance(a.position, target) - distance(b.position, target) || a.path.length - b.path.length)[0].path
  }
  const path = pathToGoal(game, from, options, escortNext)
  if (unit.unitID === 10 && !path.length && !options.some(option => !option.path.length)) return options[0]?.path ?? []
  return path
}

function* poisonActions(game: Game): Generator<EnemyAction, void> {
  const simultaneous: EnemyAction[] = []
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
    const action = statusAction(position, effects[0], 'poison')
    if (game.mission.objective === 'boss') simultaneous.push(action)
    else {
      updateResult(game)
      yield action
      if (game.winner !== null) return
    }
  }
  if (game.mission.objective === 'boss') {
    updateResult(game)
    yield* simultaneous
  }
}

export function* enemyTurnActions(game: Game, random: () => number = Math.random): Generator<EnemyAction, void> {
  if (game.phase === 'deployment' || game.turn !== 1 || game.winner !== null) return
  yield* poisonActions(game)
  if (game.turn !== 1 || game.winner !== null) return
  yield* escortTurnActions(game)
  if (game.turn !== 1 || game.winner !== null) return
  for (const intent of game.enemyIntents) {
    if (game.turn !== 1 || game.winner !== null) return
    const from = unitPosition(game, intent.attacker)
    if (from && enemyShieldPosition(game, from)) {
      intent.resolved = true
      continue
    }
    const attack = game.phase === 'opening' ? null : intentPreview(game, intent)
    intent.resolved = true
    if (attack?.to && attack.outcome) {
      intent.attacker.attacked = true
      updateResult(game)
      yield { kind: 'attack', from: attack.from, to: attack.outcome.impact ?? attack.to, damage: attack.outcome.damage, defeated: attack.outcome.defeated, outcome: attack.outcome }
    }
  }
  if (game.turn !== 1 || game.winner !== null) return
  for (const intent of game.enemyIntents) {
    const from = unitPosition(game, intent.attacker)
    if (!from || intent.attacker.moved) continue
    const shield = enemyShieldPosition(game, from)
    const path = shield ? movementPath(game, from, shield) : enemyMovementPath(game, from)
    const to = path.at(-1)
    const movement = to && moveOutcome(game, from, to)
    if (movement) {
      yield movement
      if (game.turn !== 1 || game.winner !== null) return
      if (shield && game.map[to!.row][to!.column].unit === intent.attacker) {
        const planted = plantShield(game, to!)
        if (planted) yield planted
      }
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
  yield* advanceArena(game, random)
  if (game.winner !== null) return
  for (const cells of game.map) for (const cell of cells) {
    if (cell.fireUntilRound !== undefined && cell.fireUntilRound <= game.playerTurn) {
      cell.groundTypeID = 2
      delete cell.fireUntilRound
    }
  }
  const simultaneousBurns: EnemyAction[] = []
  for (const [row, cells] of game.map.entries()) for (const [column, cell] of cells.entries()) {
    const unit = cell.unit
    if (unit?.burnUntilRound === undefined || unit.burnUntilRound > game.playerTurn) continue
    const position = { row, column }
    const effects: StrikeEffect[] = []
    unit.lastBurnRound = game.playerTurn
    damageAt(game, position, 1, 'fire', effects)
    delete unit.burnUntilRound
    const action = statusAction(position, effects[0])
    if (game.mission.objective === 'boss') simultaneousBurns.push(action)
    else {
      updateResult(game)
      yield action
      if (game.winner !== null) return
    }
  }
  if (game.mission.objective === 'boss') {
    updateResult(game)
    yield* simultaneousBurns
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
