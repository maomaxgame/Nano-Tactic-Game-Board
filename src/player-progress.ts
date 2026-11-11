import { planEnemyAttacks, SECONDARY_OBJECTIVES, UNIT_STATS, unitMaxHealth, type Game, type GameUnit } from './game.js'
import { MAX_DIMENSION } from './map.js'
import { OBJECTIVES } from './objectives.js'
import { missionEarnings } from './economy.js'

export const PLAYER_SAVE_KEY = 'nano-tactic:player'
export type RosterUnit = { id: string, unitID: 0 | 1 | 2 | 3 | 4, health: number, inClinic?: true }
type MissionAttempt = { id: string, game: Game }
type PlayerStorage = Pick<Storage, 'getItem' | 'setItem'>
type PlayerSave = { version: 2, status: 'none' | 'active' | 'lost', coins: number, units: RosterUnit[], activeMission: MissionAttempt | null }
const emptySave = (): PlayerSave => ({ version: 2, status: 'none', coins: 0, units: [], activeMission: null })
const integer = (value: unknown, min: number, max = Number.MAX_SAFE_INTEGER): value is number => Number.isSafeInteger(value) && (value as number) >= min && (value as number) <= max
const identifier = (value: unknown): value is string => typeof value === 'string' && value.length > 0

function validUnit(unit: GameUnit): boolean {
  return Boolean(unit && integer(unit.unitID, 0, 9) && (unit.teamID === 0 || unit.teamID === 1)
    && (unit.maxHealth === undefined || integer(unit.maxHealth, 1)) && integer(unit.health, 1, unitMaxHealth(unit))
    && typeof unit.moved === 'boolean' && typeof unit.attacked === 'boolean')
}

function validInitialGame(game: Game, units: RosterUnit[]): boolean {
  if (!game || game.campaign !== true || game.phase !== 'deployment' || game.winner !== null || game.turn !== 0
    || game.playerTurn !== 1 || game.completedRounds !== 0 || game.resultReason !== null
    || typeof game.protectBuildings !== 'boolean' || !Array.isArray(game.map)
    || !integer(game.map.length, 10, MAX_DIMENSION) || !Array.isArray(game.map[0])
    || !integer(game.map[0].length, 12, MAX_DIMENSION)) return false
  const position = (value: { row: number, column: number }) => value && integer(value.row, 0, game.map.length - 1) && integer(value.column, 0, game.map[0].length - 1)
  if (!game.map.every(row => Array.isArray(row) && row.length === game.map[0].length && row.every(cell => cell
    && integer(cell.groundTypeID, 0, 4) && integer(cell.buildingID, 0, 3)
    && (cell.buildingHealth === null || integer(cell.buildingHealth, 0)) && (cell.unit === null || validUnit(cell.unit))))) return false
  const mission = game.mission
  if (!mission || !OBJECTIVES.some(objective => objective.id === mission.objective) || !integer(mission.difficulty, 1, 3)
    || !['survival', 'elimination'].includes(mission.kind)
    || !(mission.turnLimit === null || integer(mission.turnLimit, 1))
    || !(mission.nextWaveTurn === null || integer(mission.nextWaveTurn, 1))
    || !Array.isArray(mission.spawns) || !mission.spawns.every(spawn => spawn && position(spawn.position) && integer(spawn.unitID, 0, 9))
    || mission.targetBuilding !== undefined && !position(mission.targetBuilding)
    || mission.extraction !== undefined && !position(mission.extraction)
    || mission.escortRoute !== undefined && (!Array.isArray(mission.escortRoute) || !mission.escortRoute.every(position))
    || !game.secondaryObjective || !SECONDARY_OBJECTIVES.some(objective => objective.id === game.secondaryObjective.id)
    || typeof game.secondaryObjective.failed !== 'boolean') return false
  const mapUnits = game.map.flat().flatMap(cell => cell.unit ? [cell.unit] : [])
  if (!mapUnits.some(unit => unit.teamID === 1) || mapUnits.some(unit => unit.teamID === 0 && unit.unitID <= 4)) return false
  if (mission.objective!.startsWith('defend-building') || mission.objective === 'destroy-building') {
    if (!mission.targetBuilding) return false
    const target = game.map[mission.targetBuilding.row][mission.targetBuilding.column]
    if (!(target.buildingID === 1 || target.buildingID === 2) || !integer(target.buildingHealth, 1)) return false
  }
  if (mission.objective!.startsWith('defend-civilians') && !mapUnits.some(unit => unit.teamID === 0 && unit.unitID === 5)) return false
  if (mission.objective === 'mini-boss' && !mapUnits.some(unit => unit.teamID === 1 && unit.unitID >= 7)) return false
  if (mission.objective === 'escort') {
    const route = mission.escortRoute
    if (!mission.extraction || !route || route.length < 2 || mission.escortActive !== false || mission.escortRouteIndex !== 0
      || game.map[route[0].row][route[0].column].unit?.unitID !== 6
      || route.at(-1)!.row !== mission.extraction.row || route.at(-1)!.column !== mission.extraction.column) return false
  }
  return Array.isArray(game.pendingDeployment) && integer(game.pendingDeployment.length, 1, 4)
    && new Set(game.pendingDeployment.map(unit => unit?.rosterId)).size === game.pendingDeployment.length
    && game.pendingDeployment.every(unit => validUnit(unit) && unit.teamID === 0 && units.some(owned => owned.id === unit.rosterId && owned.unitID === unit.unitID && owned.health === unit.health && !owned.inClinic))
}

export class PlayerProgress {
  private storage: PlayerStorage | null = null
  private state = emptySave()
  persistent = false
  corrupt = false

  constructor(storage?: PlayerStorage | null) {
    try {
      this.storage = storage === undefined ? globalThis.localStorage : storage
      this.persistent = Boolean(this.storage)
    } catch { /* Storage may be denied by browser privacy settings. */ }
    this.refresh()
  }

  get coins() { return this.state.coins }
  get units(): RosterUnit[] { return structuredClone(this.state.units) }
  get availableUnits() { return this.units.filter(unit => !unit.inClinic) }
  get hasGame() { return this.state.status === 'active' }
  get gameOver() { return this.state.status === 'lost' }

  refresh() {
    if (!this.persistent || !this.storage) return
    let raw: string | null
    try { raw = this.storage.getItem(PLAYER_SAVE_KEY) }
    catch { this.persistent = false; return }
    try {
      const save = raw === null ? null : JSON.parse(raw) as PlayerSave | null
      if (raw === null || (save as { version?: number } | null)?.version === 1) {
        this.state = emptySave()
        this.corrupt = false
        return
      }
      if (!save || save.version !== 2 || !integer(save.coins, 0) || !['none', 'active', 'lost'].includes(save.status)
        || !Array.isArray(save.units) || !save.units.every(unit => unit && identifier(unit.id) && integer(unit.unitID, 0, 4) && integer(unit.health, 1, UNIT_STATS[unit.unitID].health)
          && (unit.inClinic === undefined || unit.inClinic === true && unit.health < UNIT_STATS[unit.unitID].health))
        || new Set(save.units.map(unit => unit.id)).size !== save.units.length
        || save.units.filter(unit => unit.inClinic).length > 3
        || save.status === 'active' && !save.units.some(unit => !unit.inClinic)
        || (save.status === 'active' ? save.units.length === 0 : save.units.length !== 0)
        || save.status === 'none' && save.coins !== 0
        || save.activeMission !== null && (save.status !== 'active' || !identifier(save.activeMission?.id) || !validInitialGame(save.activeMission.game, save.units))) {
        this.state = emptySave()
        this.corrupt = true
        return
      }
      this.state = { version: 2, status: save.status, coins: save.coins, units: save.units, activeMission: save.activeMission }
      this.corrupt = false
    } catch { this.state = emptySave(); this.corrupt = true }
  }

  private write() {
    if (!this.storage) return
    try {
      this.storage.setItem(PLAYER_SAVE_KEY, JSON.stringify(this.state))
      this.persistent = true
    } catch { this.persistent = false }
  }

  clinicOffer(id: string): { cost: number, error: string | null } {
    const unit = this.state.units.find(unit => unit.id === id)
    const cost = unit ? (UNIT_STATS[unit.unitID].health - unit.health) * 5 : 0
    const error = !this.hasGame ? 'Commencez une partie pour utiliser la clinique.'
      : this.state.activeMission ? 'Terminez votre mission en cours pour accéder aux soins.'
      : !unit ? 'Unité indisponible.'
      : unit.inClinic ? 'Unité déjà en soins.'
      : cost === 0 ? 'Cette unité est déjà à pleine santé.'
      : this.state.units.filter(unit => unit.inClinic).length >= 3 ? 'Clinique pleine.'
      : this.availableUnits.length <= 1 ? 'Gardez au moins une unité disponible pour partir en mission.'
      : this.coins < cost ? 'Pièces insuffisantes.' : null
    return { cost, error }
  }

  admitToClinic(id: string): string | null {
    this.refresh()
    const offer = this.clinicOffer(id)
    if (offer.error) return offer.error
    this.state.coins -= offer.cost
    this.state.units.find(unit => unit.id === id)!.inClinic = true
    this.write()
    return null
  }

  startMission(prepared: Game, unitIds: readonly string[]): MissionAttempt {
    this.refresh()
    if (!this.hasGame || this.state.activeMission || unitIds.length < 1 || unitIds.length > 4
      || new Set(unitIds).size !== unitIds.length || unitIds.some(id => !this.state.units.some(unit => unit.id === id && !unit.inClinic))
      || prepared.phase !== 'deployment' || prepared.winner !== null) throw new RangeError('Invalid campaign mission selection')
    const game = structuredClone(prepared)
    game.campaign = true
    for (const row of game.map) for (const cell of row) if (cell.unit?.teamID === 0 && cell.unit.unitID <= 4) cell.unit = null
    game.pendingDeployment = unitIds.map(id => {
      const owned = this.state.units.find(unit => unit.id === id)!
      return { rosterId: owned.id, unitID: owned.unitID, teamID: 0, health: owned.health, moved: false, attacked: false, ...(owned.unitID === 4 ? { darts: 3 } : {}) }
    })
    // Initial snapshots have no movement history; enemy intent object references are rebuilt on resume.
    game.enemyIntents = []
    game.movementHistory = []
    this.state.activeMission = { id: crypto.randomUUID(), game }
    this.write()
    return this.resumeMission()!
  }

  resumeMission(): MissionAttempt | null {
    if (!this.hasGame || !this.state.activeMission) return null
    const attempt = structuredClone(this.state.activeMission)
    attempt.game.enemyIntents = []
    attempt.game.movementHistory = []
    attempt.game.waveReport = []
    planEnemyAttacks(attempt.game)
    return attempt
  }

  completeMission(id: string | null, game: Game): void {
    if (id === null || game.winner === null || game.campaign !== true) return
    this.refresh()
    const attempt = this.state.activeMission
    if (!this.hasGame || !attempt || attempt.id !== id) return
    const engaged = new Set(attempt.game.pendingDeployment.map(unit => unit.rosterId))
    const survivors = [...game.pendingDeployment, ...game.map.flat().flatMap(cell => cell.unit?.teamID === 0 ? [cell.unit] : [])]
    this.state.units = this.state.units.flatMap(owned => {
      if (owned.inClinic) {
        const healed = { ...owned, health: UNIT_STATS[owned.unitID].health }
        delete healed.inClinic
        return [healed]
      }
      if (!engaged.has(owned.id)) return [owned]
      const survivor = survivors.find(unit => unit.rosterId === owned.id && unit.unitID === owned.unitID && unit.health > 0)
      return survivor ? [{ ...owned, health: Math.min(survivor.health, UNIT_STATS[owned.unitID].health) }] : []
    })
    this.state.coins = Math.min(Number.MAX_SAFE_INTEGER, this.state.coins + missionEarnings(game, engaged.size).total)
    this.state.activeMission = null
    if (!this.state.units.length) this.state.status = 'lost'
    this.write()
  }

  reset(random: () => number = Math.random): void {
    const pool: RosterUnit['unitID'][] = [0, 1, 2, 3, 4]
    const units = Array.from({ length: 3 }, () => {
      const unitID = pool.splice(Math.floor(random() * pool.length), 1)[0]
      return { id: crypto.randomUUID(), unitID, health: UNIT_STATS[unitID].health }
    })
    this.state = { version: 2, status: 'active', coins: 0, units, activeMission: null }
    this.corrupt = false
    this.write()
  }
}
