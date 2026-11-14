import { UNIT_STATS } from './game.js'
import { PlayerProgress, PLAYER_SAVE_KEY, PLAYER_SAVE_VERSION, createBarracksStock, type PlayerSave } from './player-progress.js'

export function createServiceTestProgress(): PlayerProgress {
  const state: PlayerSave = {
    version: PLAYER_SAVE_VERSION,
    status: 'active',
    coins: 300,
    units: ([3, 2, 1] as const).map(unitID => ({ id: crypto.randomUUID(), unitID, health: UNIT_STATS[unitID].health })),
    activeMission: null,
    completedCombats: 1,
    servicesRevealed: true,
    barracksStock: createBarracksStock(),
    upgradeInventory: { protection: 0, power: 0, movement: 0 },
  }
  state.units[0].health -= 2
  let snapshot = JSON.stringify(state)
  return new PlayerProgress({
    getItem(key) { return key === PLAYER_SAVE_KEY ? snapshot : null },
    setItem(key, value) { if (key === PLAYER_SAVE_KEY) snapshot = value },
  })
}
