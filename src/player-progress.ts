import type { Game } from './game.js'
import { missionEarnings } from './economy.js'

export const PLAYER_SAVE_KEY = 'nano-tactic:player'
type PlayerStorage = Pick<Storage, 'getItem' | 'setItem'>
type PlayerSave = { version: 1, coins: number, activeMission: string | null }
const newPlayerSave = (): PlayerSave => ({ version: 1, coins: 0, activeMission: null })

export class PlayerProgress {
  private storage: PlayerStorage | null = null
  private state = newPlayerSave()
  persistent = false

  constructor(storage?: PlayerStorage | null) {
    try {
      this.storage = storage === undefined ? globalThis.localStorage : storage
      this.persistent = Boolean(this.storage)
    } catch { /* Storage may be denied by browser privacy settings. */ }
    this.read()
  }

  get coins() { return this.state.coins }

  private read() {
    if (!this.persistent || !this.storage) return
    let raw: string | null
    try { raw = this.storage.getItem(PLAYER_SAVE_KEY) }
    catch { this.persistent = false; return }
    try {
      const save = raw === null ? null : JSON.parse(raw) as Partial<PlayerSave> | null
      this.state = save && typeof save === 'object' && save.version === 1
        && typeof save.coins === 'number' && Number.isSafeInteger(save.coins) && save.coins >= 0
        && (save.activeMission === null || typeof save.activeMission === 'string' && save.activeMission.length > 0)
        ? { version: 1, coins: save.coins, activeMission: save.activeMission! } : newPlayerSave()
    } catch { this.state = newPlayerSave() }
  }

  private write() {
    if (!this.storage) return
    try {
      this.storage.setItem(PLAYER_SAVE_KEY, JSON.stringify(this.state))
      this.persistent = true
    } catch { this.persistent = false }
  }

  startMission(): string {
    this.read()
    this.state.activeMission = crypto.randomUUID()
    this.write()
    return this.state.activeMission
  }

  completeMission(id: string | null, game: Game): void {
    if (id === null || game.winner === null) return
    this.read()
    if (this.state.activeMission !== id) return
    this.state.coins = Math.min(Number.MAX_SAFE_INTEGER, this.state.coins + missionEarnings(game).total)
    this.state.activeMission = null
    this.write()
  }

  reset(): void {
    this.state = newPlayerSave()
    this.write()
  }
}
