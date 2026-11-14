import { createGame, unitMaxHealth, UNIT_STATS } from './game.js'
import { createExampleMap } from './map.js'
import { createBarracksStock, PLAYER_SAVE_KEY, PLAYER_SAVE_VERSION, PlayerProgress, type RosterUnit, type PlayerSave } from './player-progress.js'
import { upgradeCount, type UpgradeID, type UpgradeInventory } from './upgrades.js'

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}
class MemoryStorage {
  value: string | null = null
  getItem(key: string) { return key === PLAYER_SAVE_KEY ? this.value : null }
  setItem(key: string, value: string) { if (key === PLAYER_SAVE_KEY) this.value = value }
}
type Snapshot = Omit<PlayerSave, 'version' | 'units' | 'upgradeInventory'> & { version: number, upgradeInventory?: unknown, units: (RosterUnit & { upgrade?: unknown, maxHealth?: number })[] }
const snapshot = (storage: MemoryStorage) => JSON.parse(storage.value!) as Snapshot
const prepared = createGame(createExampleMap(), () => 0, true, 'defend-building-timed', 1)
const owned = (): RosterUnit[] => ([0, 1, 2, 3, 4] as const).map(unitID => ({ id: `unit-${unitID}`, unitID, health: UNIT_STATS[unitID].health }))
function fixture(coins = 100, units: RosterUnit[] = owned(), inventory: UpgradeInventory = { protection: 0, power: 0, movement: 0 }) {
  const storage = new MemoryStorage()
  const progress = new PlayerProgress(storage)
  progress.reset(() => 0)
  storage.value = JSON.stringify({ ...snapshot(storage), coins, units, completedCombats: 1, servicesRevealed: true, barracksStock: createBarracksStock(() => 0), upgradeInventory: inventory })
  progress.refresh()
  assert(!progress.corrupt, 'valid fixture loads')
  return { storage, progress }
}
const unit = (progress: PlayerProgress, id = 'unit-0') => progress.units.find(unit => unit.id === id)!
const count = (progress: PlayerProgress, upgrade: UpgradeID) => progress.upgradeInventory[upgrade] + progress.units.reduce((total, item) => total + upgradeCount(item, upgrade), 0)
function unchanged(storage: MemoryStorage, action: () => unknown, message: string) {
  const before = storage.value
  assert(action() !== null, `${message}: action must be refused`)
  assert(storage.value === before, `${message}: refused action preserves saved state`)
}

for (const [upgrade, price] of [['protection', 25], ['power', 30], ['movement', 20]] as const) {
  const poor = fixture(price - 1)
  unchanged(poor.storage, () => poor.progress.buyUpgrade(upgrade), `${price - 1} coins cannot buy ${upgrade}`)
  const exact = fixture(price)
  assert(exact.progress.upgradeOffer(upgrade, 'buy').cost === price, 'offer quotes per-type price')
  assert(exact.progress.buyUpgrade(upgrade) === null && exact.progress.coins === 0 && exact.progress.upgradeInventory[upgrade] === 1, 'exact funds buy one owned copy')
  unchanged(exact.storage, () => exact.progress.buyUpgrade(upgrade), 'insufficient balance creates no extra copy')
  assert(exact.progress.sellUpgrade(upgrade) === null && Number(exact.progress.coins) === price && Number(exact.progress.upgradeInventory[upgrade]) === 0, 'sale consumes free copy for same per-type price')
  unchanged(exact.storage, () => exact.progress.sellUpgrade(upgrade), 'unowned copy cannot be sold')
}
const multiple = fixture(120)
for (let i = 0; i < 4; i++) assert(multiple.progress.buyUpgrade('power') === null, 'shop stock does not run out')
assert(multiple.progress.upgradeInventory.power === 4 && multiple.progress.coins === 0, 'four copies cost exactly 120 coins')
const inventoryCopy = multiple.progress.upgradeInventory
inventoryCopy.power = 0
assert(multiple.progress.upgradeInventory.power === 4, 'inventory getter cannot mutate ownership')
unchanged(multiple.storage, () => multiple.progress.buyUpgrade('unknown' as UpgradeID), 'unknown upgrade rejected')
for (const incompatible of ['unit-3', 'unit-4', 'foreign']) unchanged(multiple.storage, () => multiple.progress.equipUpgrade(incompatible, 'power', 0), 'power compatibility and ownership enforced')
assert(multiple.progress.equipUpgrade('unit-0', 'power', 1) === null && Number(multiple.progress.upgradeInventory.power) === 3 && unit(multiple.progress).upgrades?.[1] === 'power', 'requested second slot can be filled first')
unchanged(multiple.storage, () => multiple.progress.equipUpgrade('unit-0', 'power', 1), 'duplicate confirmation cannot consume another copy')
assert(multiple.progress.equipUpgrade('unit-0', 'power', 0) === null && Number(multiple.progress.upgradeInventory.power) === 2 && count(multiple.progress, 'power') === 4, 'identical upgrades occupy separate slots and conserve copies')
unchanged(multiple.storage, () => multiple.progress.equipUpgrade('unit-0', 'power', 0), 'full unit cannot replace equipment')
unchanged(multiple.storage, () => multiple.progress.removeUpgrade('unit-0'), 'installed upgrades cannot be removed')
unchanged(multiple.storage, () => multiple.progress.transferUpgrade('unit-0', 'unit-1'), 'installed upgrades cannot be transferred')
for (const slot of [-1, 2, .5, NaN]) unchanged(multiple.storage, () => multiple.progress.equipUpgrade('unit-1', 'power', slot as 0 | 1), 'invalid slot refused')
const allEquipped = fixture(0, [{ ...owned()[0], upgrades: ['power', 'power'] }])
unchanged(allEquipped.storage, () => allEquipped.progress.sellUpgrade('power'), 'installed copies cannot be sold')

for (const health of [5, 4, 1]) {
  const protection = fixture(0, [{ ...owned()[0], health }], { protection: 2, power: 0, movement: 0 })
  assert(protection.progress.equipUpgrade('unit-0', 'protection', 0) === null, 'Protection installs on wounded units')
  assert(protection.progress.equipUpgrade('unit-0', 'protection', 1) === null, 'two Protection copies can be installed')
  assert(unit(protection.progress).health === health + 2 && unitMaxHealth(unit(protection.progress)) === 7, 'two Protection add exactly two current and maximum HP')
  const reload = new PlayerProgress(protection.storage)
  assert(!reload.corrupt && unit(reload).health === health + 2 && unitMaxHealth(unit(reload)) === 7, 'reload preserves wounds and stacked HP without healing again')
}
for (const unitID of [0, 1, 2, 3, 4] as const) {
  const compatible = fixture(0, [owned()[unitID]], { protection: 1, power: 0, movement: 1 })
  assert(compatible.progress.equipUpgrade(`unit-${unitID}`, 'protection', 0) === null && compatible.progress.equipUpgrade(`unit-${unitID}`, 'movement', 1) === null, 'all player classes support Protection and Movement together')
  assert(compatible.progress.units[0].health === UNIT_STATS[unitID].health + 1, 'mixed equipment applies only its own health effect')
}
const critical = fixture(0, [{ ...owned()[0], health: 1, upgrades: ['protection', null] }, owned()[1]], { protection: 0, power: 1, movement: 0 })
unchanged(critical.storage, () => critical.progress.removeUpgrade('unit-0'), 'Protection remains permanent even at 1 HP')
unchanged(critical.storage, () => critical.progress.transferUpgrade('unit-0', 'unit-1'), 'critical Protection cannot be transferred')
assert(critical.progress.equipUpgrade('unit-0', 'power', 1) === null && unit(critical.progress).health === 1, 'free second slot can receive different upgrade without removing critical Protection')
const empty = fixture()
unchanged(empty.storage, () => empty.progress.equipUpgrade('unit-0', 'movement', 0), 'missing free copy cannot be installed')
unchanged(empty.storage, () => empty.progress.equipUpgrade('unit-0', 'unknown' as UpgradeID, 0), 'unknown installation refused')

const saved = fixture(60, [{ ...owned()[0], health: 4, upgrades: ['protection', 'protection'] }, { ...owned()[1], upgrades: ['power', 'movement'] }, owned()[2]], { protection: 2, power: 3, movement: 1 })
const reload = new PlayerProgress(saved.storage)
const attempt = reload.startMission(prepared, ['unit-0', 'unit-1'])
assert(attempt.game.pendingDeployment[0].upgrades?.join() === 'protection,protection' && attempt.game.pendingDeployment[0].health === 4 && unitMaxHealth(attempt.game.pendingDeployment[0]) === 7, 'deployment copies both slots without reapplying HP')
attempt.game.pendingDeployment[0].upgrades![0] = 'power'
const resumed = new PlayerProgress(saved.storage)
assert(!resumed.corrupt && resumed.resumeMission()?.game.pendingDeployment[0].upgrades?.[0] === 'protection', 'returned mission is a detached copy and both slots survive resume')
const result = resumed.resumeMission()!.game
result.winner = 1
result.pendingDeployment = result.pendingDeployment.filter(item => item.rosterId !== 'unit-1')
result.pendingDeployment[0].health = 6
resumed.completeMission(attempt.id, result)
assert(unit(resumed).health === 6 && resumed.upgradeInventory.power === 3 && resumed.upgradeInventory.movement === 1 && !unit(resumed, 'unit-1'), 'survivor retains loadout and both dead upgrades are lost without refund')
const settled = saved.storage.value
reload.completeMission(attempt.id, result)
new PlayerProgress(saved.storage).completeMission(attempt.id, result)
assert(saved.storage.value === settled, 'stale results cannot settle mission twice')

const old = fixture(73)
const legacy = snapshot(old.storage)
legacy.version = 3
legacy.units[0].upgrade = 'protection'
legacy.units[0].health = 6
delete legacy.upgradeInventory
old.storage.value = JSON.stringify(legacy)
const migrated = new PlayerProgress(old.storage)
assert(!migrated.corrupt && migrated.coins === 73 && migrated.units.length === 5 && unit(migrated).upgrades?.join() === 'protection,' && unit(migrated).health === 6 && migrated.upgradeInventory.movement === 0, 'legacy v3 equipment occupies one slot without duplicate HP or progression loss')
assert(snapshot(old.storage).version === PLAYER_SAVE_VERSION, 'valid migration writes current format')
const oldAttempt = migrated.startMission(prepared, ['unit-0'])
const oldSnapshot = snapshot(old.storage)
oldSnapshot.version = 3
for (const legacyUnit of [...oldSnapshot.units, ...oldSnapshot.activeMission!.game.pendingDeployment]) {
  if (legacyUnit.upgrades) { Object.assign(legacyUnit, { upgrade: legacyUnit.upgrades[0] }); delete legacyUnit.upgrades }
}
oldSnapshot.upgradeInventory = { protection: 2, power: 3 }
old.storage.value = JSON.stringify(oldSnapshot)
const oldResume = new PlayerProgress(old.storage)
assert(!oldResume.corrupt && oldResume.resumeMission()?.id === oldAttempt.id && oldResume.coins === 73 && oldResume.upgradeInventory.power === 3 && oldResume.resumeMission()?.game.pendingDeployment[0].health === 6, 'legacy active mission and inventory migrate together without duplicate health')

const poisonLegacy: ((state: Snapshot) => void)[] = [
  state => {
    state.units[0].upgrade = 'power'
    state.units[1].upgrades = ['protection', 'protection']
    state.units[1].health = 9
  },
  state => { state.units[0].upgrades = ['protection', 'protection']; state.units[0].health = 7 },
  state => { state.upgradeInventory = { protection: 0, power: 0, movement: 5 } },
  state => { state.upgradeInventory = { protection: 0, power: 0, movement: 0 } },
  state => { state.units[0].upgrade = 'movement' },
]
for (const poison of poisonLegacy) {
  const invalid = fixture()
  const state = snapshot(invalid.storage)
  state.version = 3
  state.upgradeInventory = { protection: 0, power: 0 }
  poison(state)
  invalid.storage.value = JSON.stringify(state)
  const original = invalid.storage.value
  assert(new PlayerProgress(invalid.storage).corrupt, 'legacy saves cannot introduce new slots, extra health or Movement copies')
  assert(invalid.storage.value === original, 'invalid legacy data is not rewritten as current progress')
}

for (const invalidInventory of [null, [], {}, { protection: -1, power: 0, movement: 0 }, { protection: 0, power: .5, movement: 0 }, { protection: 0, power: '1', movement: 0 }, { protection: 0, power: 0, movement: -1 }, { protection: Number.MAX_SAFE_INTEGER + 1, power: 0, movement: 0 }, { protection: 0, power: 0, movement: 0, unknown: 1 }]) {
  const invalid = fixture()
  const state = snapshot(invalid.storage)
  state.upgradeInventory = invalidInventory
  invalid.storage.value = JSON.stringify(state)
  const beforeLoad = invalid.storage.value
  assert(new PlayerProgress(invalid.storage).corrupt, 'malformed inventory cannot enter player state')
  assert(invalid.storage.value === beforeLoad, 'rejected inventory is not silently rewritten')
}
for (const upgrades of [null, [], ['power'], ['power', 'power', 'power'], ['unknown', null], [1, null], { 0: 'power', 1: null }]) {
  const invalid = fixture()
  const state = snapshot(invalid.storage)
  Object.assign(state.units[0], { upgrades })
  invalid.storage.value = JSON.stringify(state)
  assert(new PlayerProgress(invalid.storage).corrupt, 'malformed two-slot loadout is refused')
}
for (const changed of [{ unitID: 3, upgrades: ['power', null], health: 10 }, { upgrades: ['protection', 'protection'], health: 8 }, { maxHealth: 500 }, { upgrade: 'power', upgrades: ['power', null] }]) {
  const invalid = fixture()
  const state = snapshot(invalid.storage)
  Object.assign(state.units[0], changed)
  invalid.storage.value = JSON.stringify(state)
  assert(new PlayerProgress(invalid.storage).corrupt, 'incompatible, inflated or mixed legacy/new unit fields refused')
}
const inconsistent = fixture()
inconsistent.progress.startMission(prepared, ['unit-0'])
const mismatched = snapshot(inconsistent.storage)
mismatched.activeMission!.game.pendingDeployment[0].upgrades = ['movement', null]
inconsistent.storage.value = JSON.stringify(mismatched)
assert(new PlayerProgress(inconsistent.storage).corrupt, 'mission slots must match roster owner')
const enemy = fixture()
enemy.progress.startMission(prepared, ['unit-0'])
const enemySave = snapshot(enemy.storage)
enemySave.activeMission!.game.map.flat().find(cell => cell.unit?.teamID === 1)!.unit!.upgrades = ['movement', null]
enemy.storage.value = JSON.stringify(enemySave)
assert(new PlayerProgress(enemy.storage).corrupt, 'saved upgrades cannot be granted to enemies')

const patient = fixture(100, [{ ...owned()[0], health: 3 }, ...owned().slice(1)], { protection: 2, power: 0, movement: 0 })
assert(patient.progress.equipUpgrade('unit-0', 'protection', 0) === null && patient.progress.clinicOffer('unit-0').cost === 10, 'protected care price uses actual missing HP')
assert(patient.progress.admitToClinic('unit-0') === null && patient.progress.coins === 90, 'patient pays exact treatment cost')
const admissionId = unit(patient.progress).clinicAdmissionId
assert(patient.progress.equipUpgrade('unit-0', 'protection', 1) === null && unit(patient.progress).inClinic && unit(patient.progress).health === 5, 'second Protection preserves admission and missing health')
assert(patient.progress.withdrawFromClinic('unit-0', admissionId) === null && Number(patient.progress.coins) === 100, 'stacked equipment preserves clinic refund')
assert(patient.progress.admitToClinic('unit-0') === null, 'patient can be readmitted')
const careAttempt = patient.progress.startMission(prepared, ['unit-2'])
const careResult = structuredClone(careAttempt.game)
careResult.winner = 1
patient.progress.completeMission(careAttempt.id, careResult)
assert(unit(patient.progress).health === 7 && !unit(patient.progress).inClinic, 'clinic care heals to twice-protected maximum')

const staleFixture = fixture(30)
const stale = new PlayerProgress(staleFixture.storage)
assert(staleFixture.progress.buyUpgrade('power') === null, 'first instance spends exact balance')
unchanged(staleFixture.storage, () => stale.buyUpgrade('power'), 'stale instance cannot spend already used coins')
staleFixture.progress.startMission(prepared, ['unit-0'])
unchanged(staleFixture.storage, () => stale.equipUpgrade('unit-0', 'power', 0), 'stale instance cannot equip during another instance mission')
unchanged(staleFixture.storage, () => stale.sellUpgrade('power'), 'active mission locks free inventory sales')
const ceiling = fixture(Number.MAX_SAFE_INTEGER, owned(), { protection: 1, power: 0, movement: 0 })
unchanged(ceiling.storage, () => ceiling.progress.sellUpgrade('protection'), 'coin overflow refuses sale without consuming item')
const maxCopies = fixture(25, owned(), { protection: Number.MAX_SAFE_INTEGER, power: 0, movement: 0 })
unchanged(maxCopies.storage, () => maxCopies.progress.buyUpgrade('protection'), 'inventory overflow refuses purchase without debit')
const fresh = fixture(100)
assert(fresh.progress.recruit(0) === null && !fresh.progress.units.at(-1)!.upgrades, 'new recruit starts with two empty slots')
fresh.progress.reset(() => 0)
assert(fresh.progress.upgradeInventory.power === 0 && fresh.progress.upgradeInventory.protection === 0 && fresh.progress.upgradeInventory.movement === 0 && fresh.progress.units.every(item => !item.upgrades), 'new campaign clears all inventory and equipment')
unchanged(fresh.storage, () => fresh.progress.buyUpgrade('power'), 'shop stays locked before first combat')
const memory = new PlayerProgress(null)
memory.reset(() => 0)
const practice = createGame(createExampleMap(), () => 0, false, 'defend-building-timed', 1)
practice.winner = 0
memory.completePracticeCombat(practice)
assert(memory.buyUpgrade('protection') === null && memory.equipUpgrade(memory.units[0].id, 'protection', 0) === null && !memory.persistent, 'upgrades work without browser storage')
console.log('Permanent upgrade transactions, slots, stacking, saves, missions and clinic assertions passed')
