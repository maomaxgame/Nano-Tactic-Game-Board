import { createGame, UNIT_STATS, type Game } from './game.js'
import { createExampleMap } from './map.js'
import { PlayerProgress, PLAYER_SAVE_KEY } from './player-progress.js'
import { createServiceTestProgress } from './service-test-progress.js'

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}
const entries = new Map<string, string>()
let campaignReads = 0, campaignWrites = 0
const campaignStorage = {
  getItem(key: string) { campaignReads++; return entries.get(key) ?? null },
  setItem(key: string, value: string) { campaignWrites++; entries.set(key, value) },
}
const campaign = new PlayerProgress(campaignStorage)
campaign.reset()
const original = entries.get(PLAYER_SAVE_KEY)
campaignReads = campaignWrites = 0
const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: campaignStorage })
try {
  const progress = createServiceTestProgress()
  assert(progress.coins === 300 && progress.hasGame && !progress.corrupt, 'service test session starts with a real playable 300-coin wallet')
  assert(progress.servicesUnlocked && progress.servicesRevealed && progress.barracksStock.length === 3, 'test services and stock work without completing a combat')
  const wounded = progress.units.find(unit => unit.health < UNIT_STATS[unit.unitID].health)
  assert(wounded && UNIT_STATS[wounded.unitID].health - wounded.health === 2, 'test roster includes a unit missing two health for real care')
  const first = progress.barracksStock[0]
  const price = [100, 125, 75, 50, 150][first.unitID]
  assert(progress.recruit(first.unitID) === null && Number(progress.coins) === 300 - price, 'test purchase uses the existing recruitment rules and wallet')
  assert(progress.admitToClinic(wounded.id) === null && progress.coins === 295 - price, 'clinic shares the remaining recruitment balance and charges five coins and heals immediately')
  for (let visit = 0; visit < 3; visit++) progress.refresh()
  assert(progress.coins === 295 - price && progress.units.length === 4 && progress.units.every(unit => !unit.inClinic), 'returning to test services never reseeds wallet, treated HP or recruited units')
  const completePracticeCombat = Reflect.get(progress, 'completePracticeCombat') as ((game: Game) => void) | undefined
  assert(typeof completePracticeCombat === 'function', 'Test combat completion advances the same clinic and recruitment rules')
  const practice = createGame(createExampleMap(), () => 0, true, 'defend-building-timed', 1)
  completePracticeCombat.call(progress, practice)
  assert(progress.units.find(unit => unit.id === wounded.id)?.health === UNIT_STATS[wounded.unitID].health, 'unfinished Test combat preserves already completed care')
  practice.winner = 1
  completePracticeCombat.call(progress, practice)
  assert(progress.units.every(unit => !unit.inClinic) && progress.units.find(unit => unit.id === wounded.id)?.health === UNIT_STATS[wounded.unitID].health, 'finished Test defeat preserves completed care')
  assert(progress.barracksStock.every(item => !item.sold) && progress.completedCombats === 2 && progress.coins === 295 - price, 'Test defeat renews stock once without earnings')
  const settled = JSON.stringify([progress.coins, progress.units, progress.barracksStock, progress.completedCombats])
  completePracticeCombat.call(progress, practice)
  assert(JSON.stringify([progress.coins, progress.units, progress.barracksStock, progress.completedCombats]) === settled, 'repeated Test results never advance care, stock or wallet twice')
  const practiceVictory = createGame(createExampleMap(), () => 0, true, 'defend-building-timed', 1)
  practiceVictory.winner = 0
  completePracticeCombat.call(progress, practiceVictory)
  assert(Number(progress.coins) === 348 - price, 'Test victory credits the same fifty-three displayed mission coins')
  const independent = createServiceTestProgress()
  assert(independent.coins === 300 && independent.units.length === 3 && independent.units.every(unit => !unit.inClinic), 'new page session has its own isolated initial test state')
  assert(campaignReads === 0 && campaignWrites === 0 && entries.get(PLAYER_SAVE_KEY) === original, 'test services never read or write campaign storage')
} finally {
  if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor)
  else Reflect.deleteProperty(globalThis, 'localStorage')
}
console.log('✓ isolated 300-coin service sessions share recruitment and care state without touching campaign storage')
