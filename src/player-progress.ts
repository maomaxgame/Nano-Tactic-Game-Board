import { battleHasResult, DAMAGE_CAUSES, planEnemyAttacks, SECONDARY_OBJECTIVES, UNIT_STATS, unitMaxHealth, type Game, type GameUnit, type Position } from './game.js'
import { MAX_DIMENSION } from './map.js'
import { BOSS_UNLOCK_COMBATS, OBJECTIVES } from './objectives.js'
import { missionEarnings } from './economy.js'
import { canEquipUpgrade, isUpgradeID, validUpgradeSlots, upgradeCount, UPGRADE_IDS, UPGRADES, type UpgradeID, type UpgradeInventory, type UpgradeSlots } from './upgrades.js'

export const PLAYER_SAVE_KEY = 'nano-tactic:player'
export const PLAYER_SAVE_VERSION = 4
export type RosterUnit = { id: string, unitID: 0 | 1 | 2 | 3 | 4, health: number, upgrades?: UpgradeSlots, inClinic?: true, clinicAdmissionId?: string }
export type BarracksUnit = { unitID: RosterUnit['unitID'], sold: boolean }
export const RECRUITMENT_PRICES = [100, 125, 75, 50, 150] as const
type SavedIntent = Omit<Game['enemyIntents'][number], 'attacker'> & { position: Position }
type TurnCheckpoint = Omit<Game, 'enemyIntents'> & { enemyIntents: SavedIntent[] }
type SavedMission = { id: string, game: Game, run?: string, checkpoint?: TurnCheckpoint }
type MissionAttempt = { id: string, game: Game, team: GameUnit['unitID'][], run?: string }
type PlayerStorage = Pick<Storage, 'getItem' | 'setItem'>
export type PlayerSave = { version: typeof PLAYER_SAVE_VERSION, status: 'none' | 'active' | 'lost' | 'won', coins: number, units: RosterUnit[], activeMission: SavedMission | null, completedCombats: number, servicesRevealed: boolean, barracksStock: BarracksUnit[], upgradeInventory: UpgradeInventory }
const emptySave = (): PlayerSave => ({ version: PLAYER_SAVE_VERSION, status: 'none', coins: 0, units: [], activeMission: null, completedCombats: 0, servicesRevealed: false, barracksStock: [], upgradeInventory: { protection: 0, power: 0, movement: 0 } })
const integer = (value: unknown, min: number, max = Number.MAX_SAFE_INTEGER): value is number => Number.isSafeInteger(value) && (value as number) >= min && (value as number) <= max
const identifier = (value: unknown): value is string => typeof value === 'string' && value.length > 0

export function createBarracksStock(random: () => number = Math.random): BarracksUnit[] {
  const pool: RosterUnit['unitID'][] = [0, 1, 2, 3, 4]
  return Array.from({ length: 3 }, () => ({ unitID: pool.splice(Math.floor(random() * pool.length), 1)[0], sold: false }))
}

function validUnit(unit: GameUnit): boolean {
  return Boolean(unit && integer(unit.unitID, 0, 10) && (unit.teamID === 0 || unit.teamID === 1)
    && validUpgradeSlots(unit) && !('upgrade' in unit) && (!unit.upgrades || unit.teamID === 0 && identifier(unit.rosterId))
    && (unit.maxHealth === undefined || integer(unit.maxHealth, 1)) && integer(unit.health, 1, unitMaxHealth(unit))
    && (unit.bossAttack === undefined || unit.unitID === 10 && [7, 8, 9].includes(unit.bossAttack))
    && typeof unit.moved === 'boolean' && typeof unit.attacked === 'boolean')
}

function positionOnMap(map: Game['map'], value: Position): boolean {
  return Boolean(value && integer(value.row, 0, map.length - 1) && integer(value.column, 0, map[0].length - 1))
}

function validCampaignSnapshot(game: Pick<Game, 'map' | 'mission' | 'protectBuildings' | 'secondaryObjective'>): boolean {
  if (typeof game.protectBuildings !== 'boolean' || !Array.isArray(game.map)
    || !integer(game.map.length, 10, MAX_DIMENSION) || !Array.isArray(game.map[0])
    || !integer(game.map[0].length, 12, MAX_DIMENSION)) return false
  const position = (value: Position) => positionOnMap(game.map, value)
  if (!game.map.every(row => Array.isArray(row) && row.length === game.map[0].length && row.every(cell => cell
    && (cell.destroyed === undefined || typeof cell.destroyed === 'boolean') && integer(cell.groundTypeID, 0, 4) && integer(cell.buildingID, 0, 3)
    && (cell.buildingHealth === null || integer(cell.buildingHealth, 0)) && (cell.unit === null || validUnit(cell.unit))))) return false
  const mission = game.mission
  if (!mission || !OBJECTIVES.some(objective => objective.id === mission.objective) || !integer(mission.difficulty, 1, 3)
    || !['survival', 'elimination'].includes(mission.kind)
    || !(mission.turnLimit === null || integer(mission.turnLimit, 1))
    || !(mission.nextWaveTurn === null || integer(mission.nextWaveTurn, 1))
    || !Array.isArray(mission.spawns) || !mission.spawns.every(spawn => spawn && position(spawn.position) && integer(spawn.unitID, 0, 10))
    || mission.targetBuilding !== undefined && !position(mission.targetBuilding)
    || mission.extraction !== undefined && !position(mission.extraction)
    || mission.escortRoute !== undefined && (!Array.isArray(mission.escortRoute) || !mission.escortRoute.every(position))
    || !game.secondaryObjective || !SECONDARY_OBJECTIVES.some(objective => objective.id === game.secondaryObjective.id)
    || typeof game.secondaryObjective.failed !== 'boolean') return false
  const failure = game.secondaryObjective.failure
  if (failure !== undefined && (!failure || !game.secondaryObjective.failed || !DAMAGE_CAUSES.includes(failure.cause)
    || failure.unitID !== null && !integer(failure.unitID, 0, UNIT_STATS.length - 1)
    || !integer(failure.damage, 1) || typeof failure.defeated !== 'boolean')) return false
  return true
}

function validInitialGame(game: Game, units: RosterUnit[]): boolean {
  if (!game || game.campaign !== true || game.phase !== 'deployment' || game.winner !== null || game.turn !== 0
    || game.playerTurn !== 1 || game.completedRounds !== 0 || game.resultReason !== null || !validCampaignSnapshot(game)) return false
  const mission = game.mission
  const position = (value: Position) => positionOnMap(game.map, value)
  const mapUnits = game.map.flat().flatMap(cell => cell.unit ? [cell.unit] : [])
  if (!mapUnits.some(unit => unit.teamID === 1) || mapUnits.some(unit => unit.teamID === 0 && unit.unitID <= 4)) return false
  if (mission.objective!.startsWith('defend-building') || mission.objective === 'destroy-building') {
    if (!mission.targetBuilding) return false
    const target = game.map[mission.targetBuilding.row][mission.targetBuilding.column]
    if (!(target.buildingID === 1 || target.buildingID === 2) || !integer(target.buildingHealth, 1)) return false
  }
  if (mission.objective!.startsWith('defend-civilians') && !mapUnits.some(unit => unit.teamID === 0 && unit.unitID === 5)) return false
  if (mission.objective === 'mini-boss' && !mapUnits.some(unit => unit.teamID === 1 && unit.unitID >= 7)) return false
  if (mission.objective === 'boss' && (mission.difficulty !== 1 || !mission.arena || mission.arena.nextDestructionTurn !== 2
    || !Array.isArray(mission.arena.threatened) || mission.arena.threatened.length > 3
    || !mission.arena.threatened.every(at => position(at) && !game.map[at.row][at.column].destroyed)
    || new Set(mission.arena.threatened.map(at => `${at.row},${at.column}`)).size !== mission.arena.threatened.length
    || mapUnits.filter(unit => unit.teamID === 1 && unit.unitID === 10).length !== 1)) return false
  if (mission.objective === 'escort') {
    const route = mission.escortRoute
    if (!mission.extraction || !route || route.length < 2 || mission.escortActive !== false || mission.escortRouteIndex !== 0
      || game.map[route[0].row][route[0].column].unit?.unitID !== 6
      || route.at(-1)!.row !== mission.extraction.row || route.at(-1)!.column !== mission.extraction.column) return false
  }
  return Array.isArray(game.pendingDeployment) && integer(game.pendingDeployment.length, 1, 4)
    && new Set(game.pendingDeployment.map(unit => unit?.rosterId)).size === game.pendingDeployment.length
    && game.pendingDeployment.every(unit => validUnit(unit) && unit.teamID === 0 && unit.maxHealth === undefined && units.some(owned => owned.id === unit.rosterId && owned.unitID === unit.unitID && owned.health === unit.health && JSON.stringify(owned.upgrades ?? [null, null]) === JSON.stringify(unit.upgrades ?? [null, null]) && !owned.inClinic))
}

function validTurnCheckpoint(checkpoint: TurnCheckpoint, initial: Game): boolean {
  if (!checkpoint || checkpoint.campaign !== true || checkpoint.phase !== 'battle' || checkpoint.turn !== 0
    || checkpoint.winner !== null || checkpoint.resultReason !== null
    || !integer(checkpoint.playerTurn, 1) || checkpoint.completedRounds !== checkpoint.playerTurn - 1
    || !Array.isArray(checkpoint.pendingDeployment) || checkpoint.pendingDeployment.length
    || !Array.isArray(checkpoint.movementHistory) || checkpoint.movementHistory.length
    || !Array.isArray(checkpoint.waveReport) || !checkpoint.waveReport.every(entry => typeof entry === 'string')
    || !validCampaignSnapshot(checkpoint) || checkpoint.map.length !== initial.map.length
    || checkpoint.map[0].length !== initial.map[0].length || checkpoint.protectBuildings !== initial.protectBuildings
    || checkpoint.secondaryObjective.id !== initial.secondaryObjective.id) return false
  const { map, mission } = checkpoint
  const position = (at: Position) => positionOnMap(map, at)
  const original = initial.mission
  if (mission.kind !== original.kind || mission.objective !== original.objective || mission.difficulty !== original.difficulty
    || mission.turnLimit !== original.turnLimit
    || JSON.stringify(mission.targetBuilding) !== JSON.stringify(original.targetBuilding)
    || JSON.stringify(mission.extraction) !== JSON.stringify(original.extraction)
    || JSON.stringify(mission.escortRoute) !== JSON.stringify(original.escortRoute)) return false
  if (mission.objective === 'escort' && (typeof mission.escortActive !== 'boolean'
    || !integer(mission.escortRouteIndex, 0, original.escortRoute!.length - 1))) return false
  if (mission.objective === 'boss' && (!mission.arena || !integer(mission.arena.nextDestructionTurn, checkpoint.playerTurn)
    || !Array.isArray(mission.arena.threatened) || !mission.arena.threatened.every(position))) return false

  const actors = new Set<string>()
  const optionalRound = (value: number | undefined) => value === undefined || integer(value, 1)
  for (const cell of map.flat()) {
    const unit = cell.unit
    if (!optionalRound(cell.fireUntilRound)) return false
    if (!unit) continue
    if ((unit.darts !== undefined && !integer(unit.darts, 0, 3))
      || (unit.poisonDamage !== undefined && !integer(unit.poisonDamage, 1))
      || (unit.poisonTurns !== undefined && (!integer(unit.poisonTurns, 1, 3) || !unit.poisonDamage))
      || ![unit.lastPoisonRound, unit.burnUntilRound, unit.lastBurnRound].every(optionalRound)) return false
    if (unit.teamID !== 0 || unit.unitID > 4) continue
    const deployed = initial.pendingDeployment.find(owned => owned.rosterId === unit.rosterId)
    if (!deployed || !unit.rosterId || actors.has(unit.rosterId) || unit.unitID !== deployed.unitID
      || unit.maxHealth !== undefined || unit.moved || unit.attacked
      || JSON.stringify(unit.upgrades) !== JSON.stringify(deployed.upgrades)) return false
    actors.add(unit.rosterId)
  }
  if (!actors.size || !Array.isArray(checkpoint.enemyIntents)
    || battleHasResult({ ...checkpoint, enemyIntents: [] })) return false
  const intentActors = new Set<GameUnit>()
  return checkpoint.enemyIntents.every((intent, index) => {
    if (!intent || !position(intent.position) || intent.order !== index + 1 || intent.resolved !== false) return false
    const actor = map[intent.position.row][intent.position.column].unit
    if (!actor || actor.teamID !== 1 || intentActors.has(actor)) return false
    intentActors.add(actor)
    const offset = intent.offset
    return offset === null || Boolean(offset && integer(offset.row, -map.length + 1, map.length - 1)
      && integer(offset.column, -map[0].length + 1, map[0].length - 1))
  })
}

export class PlayerProgress {
  private storage: PlayerStorage | null = null
  private state = emptySave()
  private random = Math.random
  private practiceResults = new WeakSet<Game>()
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
  get campaignWon() { return this.state.status === 'won' }
  get gameOver() { return this.state.status === 'lost' }
  get hasActiveMission() { return this.state.activeMission !== null }
  get completedCombats() { return this.state.completedCombats }
  get servicesUnlocked() { return this.hasGame && this.completedCombats > 0 }
  get servicesRevealed() { return this.state.servicesRevealed }
  get barracksStock(): BarracksUnit[] { return structuredClone(this.state.barracksStock) }
  get upgradeInventory(): UpgradeInventory { return { ...this.state.upgradeInventory } }

  refresh() {
    if (!this.persistent || !this.storage) return
    let raw: string | null
    try { raw = this.storage.getItem(PLAYER_SAVE_KEY) }
    catch { this.persistent = false; return }
    try {
      const save = raw === null ? null : JSON.parse(raw) as PlayerSave | null
      const legacy = (save as { version?: number } | null)?.version === 3
      if (legacy && save) {
        const units = [...(save.units ?? []), ...(save.activeMission?.game.pendingDeployment ?? []), ...(save.activeMission?.game.map.flat().flatMap(cell => cell.unit ? [cell.unit] : []) ?? [])]
        for (const unit of units) {
          if ('upgrades' in unit) throw new Error('Invalid legacy slots')
          if ('upgrade' in unit) {
            if (unit.upgrade !== 'protection' && unit.upgrade !== 'power') throw new Error('Invalid legacy equipment')
            unit.upgrades = [unit.upgrade, null]
            delete unit.upgrade
          }
        }
        const inventory = save.upgradeInventory
        if (inventory !== undefined && (!inventory || Array.isArray(inventory) || Object.keys(inventory).some(key => key !== 'protection' && key !== 'power'))) throw new Error('Invalid legacy inventory')
        save.version = PLAYER_SAVE_VERSION
        save.upgradeInventory = inventory === undefined ? { protection: 0, power: 0, movement: 0 } : { ...inventory, movement: 0 }
      }
      if (raw === null || [1, 2].includes((save as { version?: number } | null)?.version ?? 0)) {
        this.state = emptySave()
        this.corrupt = false
        return
      }
      if (!save || save.version !== PLAYER_SAVE_VERSION || !integer(save.coins, 0) || !['none', 'active', 'lost', 'won'].includes(save.status)
        || !integer(save.completedCombats, 0) || typeof save.servicesRevealed !== 'boolean'
        || save.completedCombats === 0 && save.servicesRevealed
        || !Array.isArray(save.barracksStock) || save.barracksStock.length !== (save.completedCombats > 0 ? 3 : 0)
        || !save.barracksStock.every(item => item && integer(item.unitID, 0, 4) && typeof item.sold === 'boolean')
        || new Set(save.barracksStock.map(item => item.unitID)).size !== save.barracksStock.length
        || !Array.isArray(save.units) || !save.units.every(unit => unit && identifier(unit.id) && integer(unit.unitID, 0, 4)
          && (unit as RosterUnit & { maxHealth?: unknown }).maxHealth === undefined
          && validUpgradeSlots(unit) && !('upgrade' in unit)
          && integer(unit.health, 1, unitMaxHealth(unit))
          && (unit.inClinic === undefined || unit.inClinic === true && unit.health < unitMaxHealth(unit))
          && (unit.clinicAdmissionId === undefined || unit.inClinic === true && identifier(unit.clinicAdmissionId)))
        || new Set(save.units.map(unit => unit.id)).size !== save.units.length
        || save.units.filter(unit => unit.inClinic).length > 3
        || save.status === 'active' && !save.units.some(unit => !unit.inClinic)
        || save.status === 'active' && save.units.length === 0
        || (save.status === 'none' || save.status === 'lost') && save.units.length !== 0
        || save.status === 'none' && (save.coins !== 0 || save.completedCombats !== 0)
        || save.activeMission !== null && (save.status !== 'active' || !identifier(save.activeMission?.id) || !validInitialGame(save.activeMission.game, save.units))) {
        this.state = emptySave()
        this.corrupt = true
        return
      }
      const inventory = save.upgradeInventory
      if (!inventory || Array.isArray(inventory) || Object.keys(inventory).some(key => !isUpgradeID(key))
        || UPGRADE_IDS.some(upgrade => !integer(inventory[upgrade], 0, Number.MAX_SAFE_INTEGER - save.units.reduce((count, unit) => count + upgradeCount(unit, upgrade), 0)))) {
        this.state = emptySave()
        this.corrupt = true
        return
      }
      const attempt = save.activeMission
      if (attempt?.run !== undefined && !identifier(attempt.run)) {
        delete attempt.run
        delete attempt.checkpoint
      }
      if (attempt?.checkpoint !== undefined && !validTurnCheckpoint(attempt.checkpoint, attempt.game)) delete attempt.checkpoint
      this.state = { version: PLAYER_SAVE_VERSION, status: save.status, coins: save.coins, units: save.units, activeMission: save.activeMission, completedCombats: save.completedCombats, servicesRevealed: save.servicesRevealed, barracksStock: save.barracksStock, upgradeInventory: { ...inventory } }
      this.corrupt = false
      if (legacy) this.write()
    } catch { this.state = emptySave(); this.corrupt = true }
  }

  private write() {
    if (!this.storage) return
    try {
      this.storage.setItem(PLAYER_SAVE_KEY, JSON.stringify(this.state))
      this.persistent = true
    } catch { this.persistent = false }
  }

  markServicesRevealed(): void {
    this.refresh()
    if (!this.servicesUnlocked || this.state.servicesRevealed) return
    this.state.servicesRevealed = true
    this.write()
  }

  upgradeOffer(upgrade: UpgradeID, action: 'buy' | 'sell'): { cost: number, error: string | null } {
    const cost = isUpgradeID(upgrade) ? UPGRADES[upgrade].price : 0
    const error = !this.hasGame ? 'Commencez une partie pour utiliser la boutique.'
      : !this.servicesUnlocked ? 'La boutique sera disponible après votre premier combat.'
      : this.hasActiveMission ? 'Terminez votre mission en cours pour utiliser la boutique.'
      : !isUpgradeID(upgrade) || action !== 'buy' && action !== 'sell' ? 'Amélioration indisponible.'
      : action === 'buy' && this.coins < cost ? 'Pièces insuffisantes.'
      : action === 'buy' && this.state.upgradeInventory[upgrade] >= Number.MAX_SAFE_INTEGER - this.state.units.reduce((count, unit) => count + upgradeCount(unit, upgrade), 0) ? 'Inventaire maximal atteint.'
      : action === 'sell' && this.state.upgradeInventory[upgrade] === 0 ? 'Aucun exemplaire disponible à vendre.'
      : action === 'sell' && this.coins > Number.MAX_SAFE_INTEGER - cost ? 'Solde maximal atteint.' : null
    return { cost, error }
  }

  buyUpgrade(upgrade: UpgradeID): string | null {
    this.refresh()
    const { cost, error } = this.upgradeOffer(upgrade, 'buy')
    if (error) return error
    this.state.coins -= cost
    this.state.upgradeInventory[upgrade]++
    this.write()
    return null
  }

  sellUpgrade(upgrade: UpgradeID): string | null {
    this.refresh()
    const { cost, error } = this.upgradeOffer(upgrade, 'sell')
    if (error) return error
    this.state.coins += cost
    this.state.upgradeInventory[upgrade]--
    this.write()
    return null
  }

  private equipmentError(...units: (RosterUnit | undefined)[]): string | null {
    return !this.hasGame ? 'Commencez une partie pour gérer le groupe.'
      : this.hasActiveMission ? 'Terminez votre mission en cours pour modifier les équipements.'
      : units.some(unit => !unit) ? 'Unité indisponible.' : null
  }

  installationError(id: string, upgrade: UpgradeID, slot: 0 | 1): string | null {
    const unit = this.state.units.find(unit => unit.id === id)
    return this.equipmentError(unit)
      ?? (!isUpgradeID(upgrade) ? 'Amélioration indisponible.' : !canEquipUpgrade(unit!.unitID, upgrade) ? 'Amélioration incompatible avec cette unité.' : null)
      ?? (slot !== 0 && slot !== 1 ? 'Emplacement indisponible.' : unit!.upgrades?.[slot] ? 'Cet emplacement est déjà occupé.' : null)
      ?? (this.state.upgradeInventory[upgrade] === 0 ? 'Aucun exemplaire disponible.' : null)
  }

  equipUpgrade(id: string, upgrade: UpgradeID, slot: 0 | 1): string | null {
    this.refresh()
    const error = this.installationError(id, upgrade, slot)
    if (error) return error
    const unit = this.state.units.find(unit => unit.id === id)
    const slots: UpgradeSlots = unit!.upgrades ?? [null, null]
    slots[slot] = upgrade
    unit!.upgrades = slots
    if (upgrade === 'protection') unit!.health++
    this.state.upgradeInventory[upgrade]--
    this.write()
    return null
  }

  removeUpgrade(_id: string): string {
    return 'Une amélioration installée ne peut plus être retirée.'
  }

  transferUpgrade(_fromId: string, _toId: string): string {
    return 'Une amélioration installée ne peut plus être transférée.'
  }

  recruitmentOffer(unitID: number): { cost: number, error: string | null } {
    const item = this.state.barracksStock.find(item => item.unitID === unitID)
    const cost = item ? RECRUITMENT_PRICES[item.unitID] : 0
    const error = !this.hasGame ? 'Commencez une partie pour recruter.'
      : !this.servicesUnlocked ? 'La caserne sera disponible après votre premier combat.'
      : this.state.activeMission ? 'Terminez votre mission en cours pour recruter.'
      : !item ? 'Cette unité n’est pas proposée.'
      : item.sold ? 'Cette unité a déjà été recrutée.'
      : this.coins < cost ? 'Pièces insuffisantes.' : null
    return { cost, error }
  }

  recruit(unitID: number): string | null {
    this.refresh()
    const offer = this.recruitmentOffer(unitID)
    if (offer.error) return offer.error
    const item = this.state.barracksStock.find(item => item.unitID === unitID)!
    this.state.coins -= offer.cost
    this.state.units.push({ id: crypto.randomUUID(), unitID: item.unitID, health: UNIT_STATS[item.unitID].health })
    item.sold = true
    this.write()
    return null
  }

  clinicOffer(id: string): { cost: number, error: string | null } {
    const unit = this.state.units.find(unit => unit.id === id)
    const cost = unit ? (unitMaxHealth(unit) - unit.health) * 5 : 0
    const error = !this.hasGame ? 'Commencez une partie pour utiliser la clinique.'
      : !this.servicesUnlocked ? 'La clinique sera disponible après votre premier combat.'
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
    const unit = this.state.units.find(unit => unit.id === id)!
    unit.inClinic = true
    unit.clinicAdmissionId = crypto.randomUUID()
    this.write()
    return null
  }

  withdrawFromClinic(id: string, admissionId?: string): string | null {
    this.refresh()
    const unit = this.state.units.find(unit => unit.id === id)
    const refund = unit ? (unitMaxHealth(unit) - unit.health) * 5 : 0
    const error = !this.hasGame ? 'Commencez une partie pour utiliser la clinique.'
      : !this.servicesUnlocked ? 'La clinique sera disponible après votre premier combat.'
      : this.state.activeMission ? 'Terminez votre mission en cours pour accéder aux soins.'
      : !unit?.inClinic ? 'Cette unité n’est pas en soins.'
      : unit.clinicAdmissionId !== admissionId ? 'Ces soins ont changé. Actualisez la clinique.'
      : this.coins > Number.MAX_SAFE_INTEGER - refund ? 'Solde maximal atteint. Dépensez des pièces avant de retirer cette unité.' : null
    if (error) return error
    this.state.coins += refund
    delete unit!.inClinic
    delete unit!.clinicAdmissionId
    this.write()
    return null
  }

  startMission(prepared: Game, unitIds: readonly string[]): MissionAttempt {
    this.refresh()
    if (!this.hasGame || this.state.activeMission || unitIds.length < 1 || unitIds.length > 4
      || new Set(unitIds).size !== unitIds.length || unitIds.some(id => !this.state.units.some(unit => unit.id === id && !unit.inClinic))
      || prepared.phase !== 'deployment' || prepared.winner !== null
      || (prepared.mission.objective === 'boss') !== (this.completedCombats >= BOSS_UNLOCK_COMBATS)) throw new RangeError('Invalid campaign mission selection')
    const game = structuredClone(prepared)
    game.campaign = true
    for (const row of game.map) for (const cell of row) if (cell.unit?.teamID === 0 && cell.unit.unitID <= 4) cell.unit = null
    game.pendingDeployment = unitIds.map(id => {
      const owned = this.state.units.find(unit => unit.id === id)!
      return { rosterId: owned.id, unitID: owned.unitID, teamID: 0, health: owned.health, ...(owned.upgrades ? { upgrades: [...owned.upgrades] as UpgradeSlots } : {}), moved: false, attacked: false, ...(owned.unitID === 4 ? { darts: 3 } : {}) }
    })
    // Initial snapshots have no movement history; enemy intent object references are rebuilt on resume.
    game.enemyIntents = []
    game.movementHistory = []
    this.state.activeMission = { id: crypto.randomUUID(), game }
    this.write()
    return this.resumeMission()!
  }

  resumeMission(): MissionAttempt | null {
    const attempt = this.state.activeMission
    if (!this.hasGame || !attempt) return null
    const team = attempt.game.pendingDeployment.map(unit => unit.unitID)
    let game: Game
    if (attempt.checkpoint) {
      const checkpoint = structuredClone(attempt.checkpoint)
      game = {
        ...checkpoint,
        enemyIntents: checkpoint.enemyIntents.map(({ position, offset, order, resolved }) => ({
          attacker: checkpoint.map[position.row][position.column].unit!, offset, order, resolved,
        })),
      }
    } else {
      game = structuredClone(attempt.game)
      game.enemyIntents = []
      game.movementHistory = []
      game.waveReport = []
      planEnemyAttacks(game)
    }
    return { id: attempt.id, run: attempt.run, team, game }
  }

  saveTurnCheckpoint(id: string | null, run: string | undefined, game: Game): void {
    if (id === null || !game.campaign || game.phase !== 'battle' || game.turn !== 0 || game.winner !== null) return
    this.refresh()
    const attempt = this.state.activeMission
    if (!this.hasGame || !attempt || attempt.id !== id || attempt.run !== run
      || (attempt.checkpoint?.playerTurn ?? 0) >= game.playerTurn) return
    const positions = new Map<GameUnit, Position>()
    for (const [row, cells] of game.map.entries()) for (const [column, { unit }] of cells.entries()) {
      if (unit?.teamID === 1) positions.set(unit, { row, column })
    }
    const enemyIntents: SavedIntent[] = []
    for (const { attacker, offset, order, resolved } of game.enemyIntents) {
      const position = positions.get(attacker)
      if (!position) return
      enemyIntents.push({ position, offset, order, resolved })
    }
    const checkpoint = { ...game, enemyIntents }
    if (!validTurnCheckpoint(checkpoint, attempt.game)) return
    attempt.checkpoint = structuredClone(checkpoint)
    this.write()
  }

  restartMission(id: string | null): MissionAttempt | null {
    this.refresh()
    const attempt = this.state.activeMission
    if (!this.hasGame || !attempt || attempt.id !== id) return null
    delete attempt.checkpoint
    attempt.run = crypto.randomUUID()
    this.write()
    return this.resumeMission()
  }

  private advanceCombatServices() {
    this.state.units = this.state.units.map(owned => {
      if (!owned.inClinic) return owned
      const healed = { ...owned, health: unitMaxHealth(owned) }
      delete healed.inClinic
      delete healed.clinicAdmissionId
      return healed
    })
    this.state.completedCombats = Math.min(Number.MAX_SAFE_INTEGER, this.state.completedCombats + 1)
    this.state.barracksStock = createBarracksStock(this.random)
  }

  completePracticeCombat(game: Game): void {
    if (game.campaign || game.mission.objective === 'boss' || game.winner === null || this.practiceResults.has(game)) return
    this.refresh()
    if (!this.hasGame || this.hasActiveMission) return
    this.practiceResults.add(game)
    this.state.coins = Math.min(Number.MAX_SAFE_INTEGER, this.state.coins + missionEarnings(game, 0).total)
    this.advanceCombatServices()
    this.write()
  }

  completeMission(id: string | null, game: Game, run?: string): void {
    if (id === null || game.winner === null || game.campaign !== true) return
    this.refresh()
    const attempt = this.state.activeMission
    if (!this.hasGame || !attempt || attempt.id !== id || attempt.run !== run) return
    const engaged = new Set(attempt.game.pendingDeployment.map(unit => unit.rosterId))
    const survivors = [...game.pendingDeployment, ...game.map.flat().flatMap(cell => cell.unit?.teamID === 0 ? [cell.unit] : [])]
    this.state.units = this.state.units.flatMap(owned => {
      if (owned.inClinic) return [owned]
      if (!engaged.has(owned.id)) return [owned]
      const survivor = survivors.find(unit => unit.rosterId === owned.id && unit.unitID === owned.unitID && unit.health > 0)
      if (survivor) return [{ ...owned, health: Math.min(survivor.health, unitMaxHealth(owned)) }]
      return []
    })
    this.state.coins = Math.min(Number.MAX_SAFE_INTEGER, this.state.coins + missionEarnings(game, engaged.size).total)
    this.advanceCombatServices()
    this.state.activeMission = null
    if (attempt.game.mission.objective === 'boss' && game.winner === 0) this.state.status = 'won'
    else if (!this.state.units.length) this.state.status = 'lost'
    this.write()
  }

  reset(random: () => number = Math.random): void {
    this.random = random
    const units = ([3, 2, 1] as const).map(unitID => ({ id: crypto.randomUUID(), unitID, health: UNIT_STATS[unitID].health }))
    this.state = { ...emptySave(), status: 'active', units }
    this.corrupt = false
    this.write()
  }
}
