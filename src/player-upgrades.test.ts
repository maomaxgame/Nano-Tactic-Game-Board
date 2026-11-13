import { createGame, unitMaxHealth, UNIT_STATS } from './game.js'
import { createExampleMap } from './map.js'
import { createBarracksStock, PLAYER_SAVE_KEY, PlayerProgress, type RosterUnit, type PlayerSave } from './player-progress.js'
import type { UpgradeID, UpgradeInventory } from './upgrades.js'

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}
class MemoryStorage {
  value: string | null = null
  getItem(key: string) { return key === PLAYER_SAVE_KEY ? this.value : null }
  setItem(key: string, value: string) { if (key === PLAYER_SAVE_KEY) this.value = value }
}
type Snapshot = Omit<PlayerSave, 'upgradeInventory' | 'units'> & { upgradeInventory?: unknown, units: (RosterUnit & { maxHealth?: number })[] }
const snapshot = (storage: MemoryStorage) => JSON.parse(storage.value!) as Snapshot
const prepared = createGame(createExampleMap(), () => 0, true, 'defend-building-timed', 1)
const owned = () => ([0, 1, 2, 3, 4] as const).map(unitID => ({ id: `unit-${unitID}`, unitID, health: UNIT_STATS[unitID].health }))
function fixture(coins = 100, units: RosterUnit[] = owned(), inventory: UpgradeInventory = { protection: 0, power: 0 }) {
  const storage = new MemoryStorage()
  const progress = new PlayerProgress(storage) as PlayerProgress
  progress.reset(() => 0)
  storage.value = JSON.stringify({ ...snapshot(storage), coins, units, completedCombats: 1, servicesRevealed: true, barracksStock: createBarracksStock(() => 0), upgradeInventory: inventory })
  progress.refresh()
  return { storage, progress }
}
const unit = (progress: PlayerProgress, id = 'unit-0') => progress.units.find(unit => unit.id === id)! as RosterUnit
const count = (progress: PlayerProgress, upgrade: UpgradeID) => progress.upgradeInventory[upgrade] + progress.units.filter(item => (item as RosterUnit).upgrade === upgrade).length
function unchanged(storage: MemoryStorage, action: () => unknown, message: string) {
  const before = storage.value
  assert(action() !== null, `${message}: action must be refused`)
  assert(storage.value === before, `${message}: refused action must preserve saved state`)
}

const commerce = fixture(24)
assert(typeof commerce.progress.buyUpgrade === 'function', 'progress exposes upgrade purchases')
unchanged(commerce.storage, () => commerce.progress.buyUpgrade('protection'), '24 coins cannot buy an upgrade')
for (const upgrade of ['protection', 'power'] as const) {
  const exact = fixture(25)
  assert(exact.progress.upgradeOffer(upgrade, 'buy').cost === 25, 'offer quotes exact purchase price')
  assert(exact.progress.buyUpgrade(upgrade) === null && exact.progress.coins === 0 && exact.progress.upgradeInventory[upgrade] === 1, 'exact funds buy one owned copy')
  unchanged(exact.storage, () => exact.progress.buyUpgrade(upgrade), 'insufficient balance never creates another copy')
  assert(exact.progress.sellUpgrade(upgrade) === null && Number(exact.progress.coins) === 25 && Number(exact.progress.upgradeInventory[upgrade]) === 0, 'sale returns 25 coins and consumes one free copy')
  unchanged(exact.storage, () => exact.progress.sellUpgrade(upgrade), 'unowned copy cannot be sold')
}
const multiple = fixture(100)
for (let i = 0; i < 4; i++) assert(multiple.progress.buyUpgrade('power') === null, 'shop stock does not run out')
assert(multiple.progress.upgradeInventory.power === 4 && multiple.progress.coins === 0, 'identical copies are independent and charged exactly')
const inventoryCopy = multiple.progress.upgradeInventory
inventoryCopy.power = 0
assert(multiple.progress.upgradeInventory.power === 4, 'inventory getter cannot mutate player ownership')
unchanged(multiple.storage, () => multiple.progress.buyUpgrade('unknown' as UpgradeID), 'unknown upgrade rejected')
for (const incompatible of ['unit-3', 'unit-4', 'foreign']) unchanged(multiple.storage, () => multiple.progress.equipUpgrade(incompatible, 'power'), 'power compatibility and ownership enforced')
assert(multiple.progress.equipUpgrade('unit-0', 'power') === null && Number(multiple.progress.upgradeInventory.power) === 3 && unit(multiple.progress).upgrade === 'power', 'one copy equips exactly one owned instance')
assert(count(multiple.progress, 'power') === 4, 'equipping conserves total copies')
assert(multiple.progress.removeUpgrade('unit-0') === null && multiple.progress.upgradeInventory.power === 4, 'removal restores free inventory')
const allEquipped = fixture(0, [{ ...owned()[0], upgrade: 'power' }])
unchanged(allEquipped.storage, () => allEquipped.progress.sellUpgrade('power'), 'equipped copy cannot be sold')

for (const health of [5, 4, 1]) {
  const cycle = fixture(0, [{ ...owned()[0], health }], { protection: 1, power: 0 })
  assert(cycle.progress.equipUpgrade('unit-0', 'protection') === null, 'Protection equips even when wounded')
  assert(unit(cycle.progress).health === health + 1 && unitMaxHealth(unit(cycle.progress)) === 6, 'Protection adds exactly one current and maximum HP')
  assert(cycle.progress.removeUpgrade('unit-0') === null && unit(cycle.progress).health === health && unitMaxHealth(unit(cycle.progress)) === 5, 'Protection cycle preserves original HP')
}
for (const [before, after] of [[6, 5], [4, 3], [5, 4], [2, 1]] as const) {
  const removal = fixture(0, [{ ...owned()[0], health: before, upgrade: 'protection' }])
  assert(removal.progress.removeUpgrade('unit-0') === null && unit(removal.progress).health === after && unitMaxHealth(unit(removal.progress)) === 5, 'every specified Protection removal example holds')
}
for (const unitID of [3, 4] as const) {
  const compatible = fixture(0, [owned()[unitID]], { protection: 1, power: 0 })
  assert(compatible.progress.equipUpgrade(`unit-${unitID}`, 'protection') === null, 'Pusher and Medic support Protection')
  assert(compatible.progress.units[0].health === UNIT_STATS[unitID].health + 1, 'support classes get exact individual health bonus')
}
const critical = fixture(0, [{ ...owned()[0], health: 1, upgrade: 'protection' }, owned()[1]], { protection: 0, power: 1 })
const refusal = "Retrait impossible : l'unité doit avoir au moins 2 PV."
assert(critical.progress.removeUpgrade('unit-0') === refusal, 'critical Protection removal uses required message')
unchanged(critical.storage, () => critical.progress.equipUpgrade('unit-0', 'power'), 'replacement cannot remove critical Protection')
unchanged(critical.storage, () => critical.progress.transferUpgrade('unit-0', 'unit-1'), 'transfer cannot remove source critical Protection')
const beforeNoop = critical.storage.value
assert(critical.progress.equipUpgrade('unit-0', 'protection') === null && critical.progress.transferUpgrade('unit-0', 'unit-0') === null, 'same equipment and self-transfer are safe no-ops at 1 HP')
assert(critical.storage.value === beforeNoop && unit(critical.progress).health === 1, 'same-instance operations do not reapply or remove bonuses')

const targetCritical = fixture(0, [{ ...owned()[0], upgrade: 'power' }, { ...owned()[1], health: 1, upgrade: 'protection' }])
unchanged(targetCritical.storage, () => targetCritical.progress.transferUpgrade('unit-0', 'unit-1'), 'transfer refuses entire action when target Protection is critical')
const replacement = fixture(0, [{ ...owned()[0], health: 4, upgrade: 'protection' }], { protection: 0, power: 1 })
assert(replacement.progress.equipUpgrade('unit-0', 'power') === null && unit(replacement.progress).health === 3 && unit(replacement.progress).upgrade === 'power', 'replacement removes Protection HP before equipping power')
assert(replacement.progress.upgradeInventory.protection === 1 && replacement.progress.upgradeInventory.power === 0, 'replacement returns old copy and consumes exactly one new copy')
const transfer = fixture(0, [{ ...owned()[0], health: 4, upgrade: 'protection' }, { ...owned()[1], upgrade: 'power' }, owned()[2]])
assert(transfer.progress.transferUpgrade('unit-0', 'unit-1') === null, 'occupied target supports atomic replacement transfer')
assert(unit(transfer.progress).health === 3 && !unit(transfer.progress).upgrade && unit(transfer.progress, 'unit-1').health === 8 && unit(transfer.progress, 'unit-1').upgrade === 'protection', 'transfer applies source and target HP deltas once')
assert(transfer.progress.upgradeInventory.power === 1 && count(transfer.progress, 'protection') === 1 && count(transfer.progress, 'power') === 1, 'displaced upgrade returns to inventory without duplication')
assert(transfer.progress.transferUpgrade('unit-1', 'unit-2') === null && unit(transfer.progress, 'unit-2').health === 7, 'transfer to empty target conserves one protected copy')
unchanged(transfer.storage, () => transfer.progress.transferUpgrade('unit-0', 'unit-1'), 'empty source cannot transfer a copy')

const saved = fixture(60, [{ ...owned()[0], health: 4, upgrade: 'protection' }, { ...owned()[1], upgrade: 'power' }, owned()[2]], { protection: 2, power: 3 })
const reload = new PlayerProgress(saved.storage) as PlayerProgress
assert(!reload.corrupt && reload.coins === 60 && unit(reload).health === 4 && unitMaxHealth(unit(reload)) === 6 && reload.upgradeInventory.protection === 2, 'equipped wounded roster and free copies survive reload without healing')
const attempt = reload.startMission(prepared, ['unit-0', 'unit-1'])
assert(attempt.game.pendingDeployment[0].upgrade === 'protection' && attempt.game.pendingDeployment[0].health === 4 && unitMaxHealth(attempt.game.pendingDeployment[0]) === 6, 'deployment copies equipment without applying current HP twice')
const resumed = new PlayerProgress(saved.storage) as PlayerProgress
assert(resumed.resumeMission()!.game.pendingDeployment[0].health === 4 && resumed.resumeMission()!.game.pendingDeployment[1].upgrade === 'power', 'active mission reload preserves equipment and initial wounds')
for (const action of [() => resumed.buyUpgrade('power'), () => resumed.sellUpgrade('power'), () => resumed.equipUpgrade('unit-0', 'power'), () => resumed.removeUpgrade('unit-0'), () => resumed.transferUpgrade('unit-0', 'unit-1')]) unchanged(saved.storage, action, 'active mission locks all upgrade transactions')
const result = structuredClone(attempt.game)
result.winner = 1
result.pendingDeployment = result.pendingDeployment.filter(item => item.rosterId !== 'unit-1')
result.pendingDeployment[0].health = 6
resumed.completeMission(attempt.id, result)
assert(unit(resumed).health === 6 && resumed.upgradeInventory.power === 4 && !unit(resumed, 'unit-1'), 'survivor keeps protected health and dead owner returns equipment once')
const settled = saved.storage.value
reload.completeMission(attempt.id, result)
new PlayerProgress(saved.storage).completeMission(attempt.id, result)
assert(saved.storage.value === settled, 'stale and reloaded results cannot return dead equipment twice')

const old = fixture(73)
const legacy = snapshot(old.storage)
delete legacy.upgradeInventory
old.storage.value = JSON.stringify(legacy)
const migrated = new PlayerProgress(old.storage) as PlayerProgress
assert(!migrated.corrupt && migrated.coins === 73 && migrated.units.length === 5 && migrated.upgradeInventory.power === 0, 'missing new inventory field migrates without resetting legacy v3 progress')
const oldAttempt = migrated.startMission(prepared, ['unit-0'])
const oldSnapshot = snapshot(old.storage)
delete oldSnapshot.upgradeInventory
old.storage.value = JSON.stringify(oldSnapshot)
const oldResume = new PlayerProgress(old.storage) as PlayerProgress
assert(!oldResume.corrupt && oldResume.resumeMission()?.id === oldAttempt.id && oldResume.coins === 73, 'legacy active initial mission remains resumable')

for (const invalidInventory of [null, [], {}, { protection: -1, power: 0 }, { protection: 0, power: .5 }, { protection: 0, power: '1' }, { protection: Number.MAX_SAFE_INTEGER + 1, power: 0 }, { protection: 0, power: 0, unknown: 1 }]) {
  const invalid = fixture()
  const state = snapshot(invalid.storage)
  state.upgradeInventory = invalidInventory
  invalid.storage.value = JSON.stringify(state)
  const beforeLoad = invalid.storage.value
  assert(new PlayerProgress(invalid.storage).corrupt, 'malformed inventory cannot enter player state')
  assert(invalid.storage.value === beforeLoad, 'rejected inventory is never silently rewritten')
}
for (const [unitID, upgrade, health] of [[3, 'power', 10], [0, 'unknown', 5], [0, null, 5], [0, 'protection', 7]] as const) {
  const invalid = fixture()
  const state = snapshot(invalid.storage)
  Object.assign(state.units[0], { unitID, upgrade, health })
  invalid.storage.value = JSON.stringify(state)
  assert(new PlayerProgress(invalid.storage).corrupt, 'incompatible, unknown or excessive upgraded stats are refused on load')
}
const inflatedRoster = fixture()
const inflatedSave = snapshot(inflatedRoster.storage)
inflatedSave.units[0].maxHealth = 500
inflatedRoster.storage.value = JSON.stringify(inflatedSave)
assert(new PlayerProgress(inflatedRoster.storage).corrupt, 'owned roster cannot smuggle arbitrary maximum HP into shared helper')
const inconsistent = fixture()
inconsistent.progress.startMission(prepared, ['unit-0'])
const mismatched = snapshot(inconsistent.storage)
mismatched.activeMission!.game.pendingDeployment[0].upgrade = 'protection'
inconsistent.storage.value = JSON.stringify(mismatched)
assert(new PlayerProgress(inconsistent.storage).corrupt, 'mission upgrade must match its roster owner')
const enemySnapshot = fixture()
enemySnapshot.progress.startMission(prepared, ['unit-0'])
const enemySave = snapshot(enemySnapshot.storage)
enemySave.activeMission!.game.map.flat().find(cell => cell.unit?.teamID === 1)!.unit!.upgrade = 'power'
enemySnapshot.storage.value = JSON.stringify(enemySave)
assert(new PlayerProgress(enemySnapshot.storage).corrupt, 'save cannot grant upgrades to enemy units')

const patient = fixture(100, [{ ...owned()[0], health: 3 }, ...owned().slice(1)], { protection: 1, power: 1 })
assert(patient.progress.equipUpgrade('unit-0', 'protection') === null && patient.progress.clinicOffer('unit-0').cost === 10, 'protected clinic price uses actual missing HP')
assert(patient.progress.admitToClinic('unit-0') === null && patient.progress.coins === 90, 'protected patient pays exact treatment cost')
const admissionId = unit(patient.progress).clinicAdmissionId
assert(patient.progress.transferUpgrade('unit-0', 'unit-1') === null && unit(patient.progress).inClinic && unit(patient.progress).health === 3, 'clinic patient can transfer equipment without losing admission or changing missing HP')
assert(patient.progress.withdrawFromClinic('unit-0', admissionId) === null && Number(patient.progress.coins) === 100, 'equipment change preserves original clinic refund')
assert(patient.progress.equipUpgrade('unit-0', 'power') === null && patient.progress.admitToClinic('unit-0') === null, 'patient can be readmitted with replacement equipment')
assert(patient.progress.transferUpgrade('unit-1', 'unit-0') === null, 'patient can receive Protection while awaiting care')
const careAttempt = patient.progress.startMission(prepared, ['unit-2'])
const careResult = structuredClone(careAttempt.game)
careResult.winner = 1
patient.progress.completeMission(careAttempt.id, careResult)
assert(unit(patient.progress).health === 6 && unit(patient.progress).upgrade === 'protection' && !unit(patient.progress).inClinic, 'completed clinic care heals to protected maximum')

const staleFixture = fixture(25)
const stale = new PlayerProgress(staleFixture.storage) as PlayerProgress
assert(staleFixture.progress.buyUpgrade('power') === null, 'first instance spends exact balance')
unchanged(staleFixture.storage, () => stale.buyUpgrade('power'), 'stale instance cannot spend already used coins')
staleFixture.progress.startMission(prepared, ['unit-0'])
unchanged(staleFixture.storage, () => stale.equipUpgrade('unit-0', 'power'), 'stale instance cannot equip after another instance starts mission')
const ceiling = fixture(Number.MAX_SAFE_INTEGER, owned(), { protection: 1, power: 0 })
unchanged(ceiling.storage, () => ceiling.progress.sellUpgrade('protection'), 'coin overflow refuses sale without consuming item')
const maxCopies = fixture(25, owned(), { protection: Number.MAX_SAFE_INTEGER, power: 0 })
unchanged(maxCopies.storage, () => maxCopies.progress.buyUpgrade('protection'), 'inventory overflow refuses purchase without debit')
const fresh = fixture(100)
assert(fresh.progress.recruit(0) === null && !(fresh.progress.units.at(-1)! as RosterUnit).upgrade, 'new recruit has empty upgrade slot')
fresh.progress.reset(() => 0)
assert(fresh.progress.upgradeInventory.power === 0 && fresh.progress.upgradeInventory.protection === 0 && fresh.progress.units.every(item => !(item as RosterUnit).upgrade), 'new campaign clears all inventory and equipment')
unchanged(fresh.storage, () => fresh.progress.buyUpgrade('power'), 'shop remains locked before first completed combat')
const memory = new PlayerProgress(null) as PlayerProgress
memory.reset(() => 0)
const practice = createGame(createExampleMap(), () => 0, false, 'defend-building-timed', 1)
practice.winner = 0
memory.completePracticeCombat(practice)
assert(memory.buyUpgrade('protection') === null && memory.equipUpgrade(memory.units[0].id, 'protection') === null && !memory.persistent, 'upgrades remain playable without browser storage')
console.log('Player upgrade transactions, HP rules, saves, missions and clinic assertions passed')
