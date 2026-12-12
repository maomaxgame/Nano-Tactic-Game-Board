import { createGame, deployUnit, deploymentCells, endTurn, runEnemyTurn, startBattle, UNIT_STATS, type Game } from './game.js'
import { createExampleMap } from './map.js'
import { PLAYER_SAVE_KEY, PlayerProgress, type PlayerSave } from './player-progress.js'

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}
class MemoryStorage {
  entries = new Map<string, string>()
  getItem(key: string) { return this.entries.get(key) ?? null }
  setItem(key: string, value: string) { this.entries.set(key, value) }
}
const source = createGame(createExampleMap(), () => 0, true)
Object.assign(source.mission, { objective: 'defend-building-timed', difficulty: 1, targetBuilding: { row: 4, column: 10 } })
function finish(initial: Game, winner: 0 | 1 = 0) {
  const game = structuredClone(initial)
  while (game.pendingDeployment.length) {
    const position = deploymentCells(game).find(({ row, column }) => game.map[row][column].unit === null)!
    assert(deployUnit(game, null, position), 'fixture deploys each owned instance')
  }
  game.phase = 'battle'
  game.winner = winner
  return game
}
function throws(action: () => unknown, message: string) {
  let rejected = false
  try { action() } catch { rejected = true }
  assert(rejected, message)
}
function kill(game: Game, id: string) {
  for (const row of game.map) for (const cell of row) if (cell.unit?.rosterId === id) cell.unit = null
}

const storage = new MemoryStorage()
const progress = new PlayerProgress(storage)
assert(!progress.hasGame && !progress.gameOver && progress.coins === 0, 'first visit has no implicit campaign')
throws(() => progress.startMission(source, []), 'cannot launch before creating a campaign')
progress.reset(() => 0)
assert(progress.hasGame && progress.units.length === 3, 'new campaign owns exactly three units')
assert(progress.units.map(unit => unit.unitID).join(',') === '3,2,1', 'every campaign starts with Pusher, Grenade and Rifle instead of random classes')
assert(new Set(progress.units.map(unit => unit.unitID)).size === 3 && new Set(progress.units.map(unit => unit.id)).size === 3, 'types and instance identities are distinct')
assert(progress.units.every(unit => unit.health === UNIT_STATS[unit.unitID].health), 'initial units have full health')
const ids = progress.units.map(unit => unit.id)
assert(JSON.stringify(new PlayerProgress(storage).units) === JSON.stringify(progress.units), 'reload preserves exact identity and health without reroll')
const untouched = storage.getItem(PLAYER_SAVE_KEY)
for (const selection of [[], [ids[0], ids[0]], ['foreign'], [...ids, 'foreign', 'extra']]) {
  throws(() => progress.startMission(source, selection), 'empty, duplicate, foreign and oversized selections are rejected')
  assert(storage.getItem(PLAYER_SAVE_KEY) === untouched, 'invalid selection never changes saved progression')
}
const attempt = progress.startMission(source, ids)
assert(Reflect.get(progress, 'hasActiveMission') === true, 'active snapshot is exposed without rebuilding the saved game so menus can guard competing missions')
assert(attempt.game.pendingDeployment.length === 3 && source.pendingDeployment.length === 5, 'only selected units deploy and authored source is untouched')
assert(attempt.game.pendingDeployment.every(unit => ids.includes(unit.rosterId!)), 'combat units carry stable roster identities')
attempt.game.pendingDeployment[0].health = 1
const restart = progress.resumeMission()!
assert(restart.id === attempt.id && restart.game.pendingDeployment[0].health === UNIT_STATS[restart.game.pendingDeployment[0].unitID].health, 'restart uses immutable initial health and same mission')
const roundTrip = new PlayerProgress(storage).resumeMission()!
assert(JSON.stringify(roundTrip.game.map) === JSON.stringify(restart.game.map), 'JSON round trip restores the same map')
assert(roundTrip.game.enemyIntents.every(intent => roundTrip.game.map.flat().some(cell => cell.unit === intent.attacker)), 'hydrated enemy intent attackers reference live map units')
const failureStorage = new MemoryStorage()
const bonusSave = JSON.parse(storage.getItem(PLAYER_SAVE_KEY)!) as { activeMission: { game: Game } }
const savedBonus = bonusSave.activeMission.game.secondaryObjective
savedBonus.failed = true
failureStorage.setItem(PLAYER_SAVE_KEY, JSON.stringify(bonusSave))
assert(new PlayerProgress(failureStorage).resumeMission()?.game.secondaryObjective.failed, 'legacy mission snapshot with a failed bonus still loads')
savedBonus.failure = { unitID: 0, cause: 'fire', damage: 1, defeated: false }
failureStorage.setItem(PLAYER_SAVE_KEY, JSON.stringify(bonusSave))
assert(new PlayerProgress(failureStorage).resumeMission()?.game.secondaryObjective.failure?.cause === 'fire', 'stored failure reason survives a mission snapshot round trip')
savedBonus.failure.damage = 0
failureStorage.setItem(PLAYER_SAVE_KEY, JSON.stringify(bonusSave))
assert(new PlayerProgress(failureStorage).corrupt, 'a stored damage event must report positive damage')
progress.completeMission(attempt.id, restart.game)
assert(progress.coins === 0 && progress.resumeMission() !== null, 'ongoing mission never pays or consumes snapshot')
const victory = finish(restart.game)
victory.map.flat().find(cell => cell.unit?.rosterId === ids[0])!.unit!.health = 2
progress.completeMission(attempt.id, victory)
assert(Number(progress.coins) === 53 && progress.units.find(unit => unit.id === ids[0])!.health === 2, 'victory preserves wounds and pays all existing rewards')
assert(progress.resumeMission() === null, 'completed mission clears restart snapshot')
assert(Reflect.get(progress, 'hasActiveMission') === false, 'settled result releases the campaign mission lock')
progress.completeMission(attempt.id, victory)
const reloaded = new PlayerProgress(storage)
reloaded.completeMission(attempt.id, victory)
assert(reloaded.coins === 53, 'repeated and reloaded results never pay twice')
const next = reloaded.startMission(source, ids)
assert(next.game.pendingDeployment[0].health === 2, 'next mission starts with the actual wound')
reloaded.completeMission(next.id, finish(next.game, 1))
assert(reloaded.coins === 53 && reloaded.hasGame, 'defeat keeps surviving units and existing balance without reward')
const third = reloaded.startMission(source, ids)
reloaded.completeMission(third.id, finish(third.game))
progress.completeMission(attempt.id, victory)
assert(new PlayerProgress(storage).coins === 106, 'stale instance cannot overwrite newer progression with an old result')

const reserveStorage = new MemoryStorage()
const reserves = new PlayerProgress(reserveStorage)
reserves.reset(() => 0)
const reserveIds = reserves.units.map(unit => unit.id)
const small = reserves.startMission(source, reserveIds.slice(0, 2))
const defeat = finish(small.game, 1)
kill(defeat, reserveIds[0])
defeat.map.flat().find(cell => cell.unit?.rosterId === reserveIds[1])!.unit!.health = 1
reserves.completeMission(small.id, defeat)
assert(reserves.units.length === 2 && !reserves.units.some(unit => unit.id === reserveIds[0]), 'dead unit permanently leaves roster on defeat')
assert(reserves.units.find(unit => unit.id === reserveIds[1])!.health === 1 && reserves.units.find(unit => unit.id === reserveIds[2])!.health === UNIT_STATS[1].health, 'wounded survivor and unused reserve keep exact health')
const solo = reserves.startMission(source, [reserveIds[1]])
const soloLoss = finish(solo.game, 1)
kill(soloLoss, reserveIds[1])
reserves.completeMission(solo.id, soloLoss)
assert(reserves.hasGame && Number(reserves.units.length) === 1, 'losing all deployed units keeps campaign alive when reserve survives')
const last = reserves.startMission(source, [reserveIds[2]])
const totalLoss = finish(last.game, 1)
kill(totalLoss, reserveIds[2])
reserves.completeMission(last.id, totalLoss)
assert(reserves.gameOver && !reserves.hasGame && Number(reserves.units.length) === 0 && reserves.resumeMission() === null, 'last permanent loss ends campaign and removes restart')
const lostReload = new PlayerProgress(reserveStorage)
assert(lostReload.gameOver && !lostReload.hasGame, 'game over remains terminal after reload')
throws(() => lostReload.startMission(source, [reserveIds[2]]), 'dead campaign cannot start another mission')

const bonusStorage = new MemoryStorage()
const bonusProgress = new PlayerProgress(bonusStorage)
bonusProgress.reset(() => 0)
const civilians = bonusProgress.startMission(createGame(createExampleMap(), () => 0, true, 'defend-civilians-unlimited', 1), [bonusProgress.units[0].id])
const noSoldiers = finish(civilians.game)
noSoldiers.winner = null
kill(noSoldiers, civilians.game.pendingDeployment[0].rosterId!)
noSoldiers.enemyIntents = []
assert(noSoldiers.map.flat().some(cell => cell.unit?.unitID === 5), 'civilian survival regression includes living protected civilians')
endTurn(noSoldiers)
runEnemyTurn(noSoldiers, () => 0)
assert(noSoldiers.winner === 1, 'protected civilians cannot keep a campaign mission alive after all deployed soldiers die')
bonusProgress.completeMission(civilians.id, noSoldiers)
assert(bonusProgress.hasGame && bonusProgress.units.length === 2, 'civilian mission defeat still keeps unused owned reserves')
bonusProgress.reset(() => 0)
const pair = bonusProgress.startMission(source, bonusProgress.units.slice(0, 2).map(unit => unit.id))
const pairVictory = finish(pair.game)
pairVictory.mission.difficulty = 3
kill(pairVictory, pair.game.pendingDeployment[0].rosterId!)
bonusProgress.completeMission(pair.id, pairVictory)
assert(bonusProgress.coins === 134 && bonusProgress.units.length === 2, 'hard two-unit victory with one survivor pays base 94 plus 40 and preserves reserve')
const paidBonus = bonusStorage.getItem(PLAYER_SAVE_KEY)
bonusProgress.completeMission(pair.id, pairVictory)
const reloadedBonus = new PlayerProgress(bonusStorage)
reloadedBonus.completeMission(pair.id, pairVictory)
assert(reloadedBonus.coins === 134 && bonusStorage.getItem(PLAYER_SAVE_KEY) === paidBonus, 'increased initial-squad bonus is persisted once across repeated results and reload')

progress.reset(() => .999999)
assert(progress.units.map(unit => unit.unitID).join(',') === '3,2,1', 'random source cannot change the fixed starting team')
const five = [0, 1, 2, 3, 4].map(unitID => ({ id: `owned-${unitID}`, unitID, health: UNIT_STATS[unitID].health }))
storage.setItem(PLAYER_SAVE_KEY, JSON.stringify({ ...JSON.parse(storage.getItem(PLAYER_SAVE_KEY)!), units: five }))
const future = new PlayerProgress(storage)
throws(() => future.startMission(source, five.map(unit => unit.id)), 'five owned units still cannot deploy together')
assert(future.startMission(source, five.slice(0, 4).map(unit => unit.id)).game.pendingDeployment.length === 4, 'four owned instances supported without recruitment')
storage.setItem('another-app', 'keep')
storage.setItem('nano-tactic:preferences', 'keep settings')
storage.setItem(PLAYER_SAVE_KEY, JSON.stringify({ ...JSON.parse(storage.getItem(PLAYER_SAVE_KEY)!), inventory: ['future'], wounds: [1] }))
future.reset()
assert(future.coins === 0 && future.units.length === 3 && future.resumeMission() === null, 'reset replaces all campaign progression')
assert(!('inventory' in JSON.parse(storage.getItem(PLAYER_SAVE_KEY)!)) && !('wounds' in JSON.parse(storage.getItem(PLAYER_SAVE_KEY)!)), 'reset removes unknown future player fields')
assert(storage.getItem('another-app') === 'keep' && storage.getItem('nano-tactic:preferences') === 'keep settings', 'reset preserves foreign storage and preferences')
future.completeMission(attempt.id, victory)
assert(future.coins === 0, 'pre-reset attempt cannot reward new campaign')

const activeResetStorage = new MemoryStorage()
const activeReset = new PlayerProgress(activeResetStorage)
activeReset.reset(() => 0)
const abandoned = activeReset.startMission(source, activeReset.units.map(unit => unit.id))
const abandonedVictory = finish(abandoned.game)
const staleOwner = new PlayerProgress(activeResetStorage)
activeReset.reset(() => 0)
const replacementSave = activeResetStorage.getItem(PLAYER_SAVE_KEY)
activeReset.completeMission(abandoned.id, abandonedVictory)
staleOwner.completeMission(abandoned.id, abandonedVictory)
assert(activeResetStorage.getItem(PLAYER_SAVE_KEY) === replacementSave && !activeReset.hasActiveMission, 'reset during combat rejects old results from current and stale instances without changing new campaign')
const replacementAttempt = activeReset.startMission(source, activeReset.units.map(unit => unit.id))
const activeReplacementSave = activeResetStorage.getItem(PLAYER_SAVE_KEY)
staleOwner.completeMission(abandoned.id, abandonedVictory)
assert(activeResetStorage.getItem(PLAYER_SAVE_KEY) === activeReplacementSave && activeReset.resumeMission()?.id === replacementAttempt.id, 'old campaign cannot reward or consume the replacement campaign mission')

const checkpointStorage = new MemoryStorage()
const checkpointProgress = new PlayerProgress(checkpointStorage)
checkpointProgress.reset(() => 0)
const assaultSource = createGame(createExampleMap(), () => 0, true, 'destroy-building')
const checkpointAttempt = checkpointProgress.startMission(assaultSource, checkpointProgress.units.slice(0, 2).map(unit => unit.id))
const checkpointGame = checkpointAttempt.game
while (checkpointGame.pendingDeployment.length) {
  const position = deploymentCells(checkpointGame).find(({ row, column }) => checkpointGame.map[row][column].unit === null)!
  assert(deployUnit(checkpointGame, null, position), 'checkpoint fixture deploys its squad')
}
assert(startBattle(checkpointGame), 'checkpoint fixture enters opening')
runEnemyTurn(checkpointGame, () => 0)
for (const intent of checkpointGame.enemyIntents) intent.offset = null
const wounded = checkpointGame.map.flat().find(cell => cell.unit?.rosterId)!.unit!
Object.assign(wounded, { poisonDamage: 1, poisonTurns: 3 })
assert(endTurn(checkpointGame), 'checkpoint fixture ends first player turn')
runEnemyTurn(checkpointGame, () => 0)
assert(checkpointGame.playerTurn === 2 && checkpointGame.turn === 0 && wounded.poisonTurns === 2, 'ready checkpoint contains a resolved status effect')

checkpointProgress.saveTurnCheckpoint(checkpointAttempt.id, checkpointAttempt.run, checkpointGame)
const checkpointSave = checkpointStorage.getItem(PLAYER_SAVE_KEY)!
const snapshotGame = JSON.stringify(checkpointGame)
wounded.health--
wounded.attacked = true
const resumedProgress = new PlayerProgress(checkpointStorage)
const resumed = resumedProgress.resumeMission()!
assert(resumed.game.playerTurn === 2 && JSON.stringify(resumed.game) === snapshotGame, 'reload restores exact game data and discards later in-memory actions')
assert(resumed.game.enemyIntents.every(intent => resumed.game.map.flat().some(cell => cell.unit === intent.attacker)), 'restored enemy intents point at actual units')
assert(JSON.stringify(resumedProgress.resumeMission()?.game) === snapshotGame, 'resume returns a detached copy')

// Saved shields must be validated before resuming the battle.
for (const fields of [
  { shieldCharges: -1 }, { shieldCharges: 4 }, { shieldCharges: 1.5 },
  { shieldActive: false }, { shieldActive: true }, { shieldMoved: 'yes' }, { lastShieldRound: 0 }, { lastShieldRound: 1 },
]) {
  const invalidShield = JSON.parse(checkpointSave) as { activeMission: { checkpoint: Game } }
  const pusher = invalidShield.activeMission.checkpoint.map.flat().find(cell => cell.unit?.unitID === 3 && cell.unit.teamID === 0)!.unit!
  Object.assign(pusher, fields)
  const invalidStorage = new MemoryStorage()
  invalidStorage.setItem(PLAYER_SAVE_KEY, JSON.stringify(invalidShield))
  assert(new PlayerProgress(invalidStorage).resumeMission()?.game.phase === 'deployment', 'malformed optional shield state falls back to original deployment')
}
for (const fields of [{ shieldCharges: 2 }, { shieldMoved: true }, { shieldActive: true }, { lastShieldRound: 1 }]) {
  const invalidShield = JSON.parse(checkpointSave) as { activeMission: { checkpoint: Game } }
  const other = invalidShield.activeMission.checkpoint.map.flat().find(cell => cell.unit?.unitID === 2)!.unit!
  Object.assign(other, fields)
  const invalidStorage = new MemoryStorage()
  invalidStorage.setItem(PLAYER_SAVE_KEY, JSON.stringify(invalidShield))
  assert(new PlayerProgress(invalidStorage).resumeMission()?.game.phase === 'deployment', 'shield fields on ordinary units cannot resume')
}
const protectedPoint = JSON.parse(checkpointSave) as { activeMission: { checkpoint: Game } }
const enemyPusher = protectedPoint.activeMission.checkpoint.map.flat().find(cell => cell.unit?.teamID === 1)!.unit!
enemyPusher.unitID = 3
enemyPusher.health = 3
Object.assign(enemyPusher, { shieldCharges: 2, shieldActive: true, shieldMoved: true, lastShieldRound: 2 })
const protectedStorage = new MemoryStorage()
protectedStorage.setItem(PLAYER_SAVE_KEY, JSON.stringify(protectedPoint))
assert(new PlayerProgress(protectedStorage).resumeMission()?.game.phase === 'battle', 'enemy shield state with bounded charges and cooldown survives checkpoint load')
for (const fields of [{ lastShieldRound: 3 }]) {
  const invalid = structuredClone(protectedPoint)
  Object.assign(invalid.activeMission.checkpoint.map.flat().find(cell => cell.unit?.teamID === 1)!.unit!, fields)
  protectedStorage.setItem(PLAYER_SAVE_KEY, JSON.stringify(invalid))
  assert(new PlayerProgress(protectedStorage).resumeMission()?.game.phase === 'deployment', 'future shield cooldown invalidates checkpoint')
}

const futureInitialShield = JSON.parse(checkpointSave) as { activeMission: { game: Game } }
const futureInitialPusher = futureInitialShield.activeMission.game.map.flat().find(cell => cell.unit?.teamID === 1)!.unit!
futureInitialPusher.unitID = 3
futureInitialPusher.health = 3
futureInitialPusher.lastShieldRound = 2
const futureInitialStorage = new MemoryStorage()
futureInitialStorage.setItem(PLAYER_SAVE_KEY, JSON.stringify(futureInitialShield))
assert(new PlayerProgress(futureInitialStorage).corrupt, 'initial mission snapshot rejects shield cooldown beyond its player turn')

const corruptPoint = new MemoryStorage()
const badPoint = JSON.parse(checkpointSave) as { activeMission: { checkpoint: { turn: number } } }
badPoint.activeMission.checkpoint.turn = 1
corruptPoint.setItem(PLAYER_SAVE_KEY, JSON.stringify(badPoint))
const fallback = new PlayerProgress(corruptPoint)
assert(fallback.hasGame && fallback.resumeMission()?.game.phase === 'deployment', 'malformed optional checkpoint falls back to the original mission')

const completedObjectivePoint = JSON.parse(checkpointSave) as { activeMission: { checkpoint: Pick<Game, 'map' | 'mission'> } }
const { map: checkpointMap, mission: checkpointMission } = completedObjectivePoint.activeMission.checkpoint
const { row: targetRow, column: targetColumn } = checkpointMission.targetBuilding!
checkpointMap[targetRow][targetColumn].buildingHealth = 0
corruptPoint.setItem(PLAYER_SAVE_KEY, JSON.stringify(completedObjectivePoint))
assert(new PlayerProgress(corruptPoint).resumeMission()?.game.phase === 'deployment', 'a checkpoint with an already destroyed assault target cannot resume as an ongoing battle')

const success = structuredClone(resumed.game)
success.winner = 0
resumedProgress.completeMission(resumed.id, success)
const credited = checkpointStorage.getItem(PLAYER_SAVE_KEY)!
assert(credited !== checkpointSave && resumedProgress.coins > 0 && !resumedProgress.hasActiveMission, 'victory on a resumed point earns rewards and clears the mission')
new PlayerProgress(checkpointStorage).completeMission(resumed.id, success)
assert(checkpointStorage.getItem(PLAYER_SAVE_KEY) === credited, 'replaying a resumed victory cannot credit the result twice')

checkpointStorage.setItem(PLAYER_SAVE_KEY, checkpointSave)
const restartedProgress = new PlayerProgress(checkpointStorage)
const restarted = restartedProgress.restartMission(resumed.id)
assert(restarted?.id === resumed.id && restarted.run && restarted.game.phase === 'deployment', 'restart keeps the mission and gives the new run initial deployment')
const restartSave = checkpointStorage.getItem(PLAYER_SAVE_KEY)!
checkpointProgress.saveTurnCheckpoint(resumed.id, resumed.run, resumed.game)
checkpointProgress.completeMission(resumed.id, success)
assert(checkpointStorage.getItem(PLAYER_SAVE_KEY) === restartSave && new PlayerProgress(checkpointStorage).resumeMission()?.game.phase === 'deployment',
  'a stale run cannot restore its checkpoint or claim a victory after restarting')

const validSave = JSON.parse(storage.getItem(PLAYER_SAVE_KEY)!) as Record<string, unknown>
for (const [objective, field] of [['destroy-building', 'targetBuilding'], ['defend-building-timed', 'targetBuilding'], ['escort', 'extraction'], ['escort', 'escortRoute']] as const) {
  const damagedStorage = new MemoryStorage()
  const saved = new PlayerProgress(damagedStorage)
  saved.reset(() => 0)
  saved.startMission(createGame(createExampleMap(), () => 0, true, objective), [saved.units[0].id])
  const damaged = JSON.parse(damagedStorage.getItem(PLAYER_SAVE_KEY)!) as { activeMission: { game: { mission: Record<string, unknown> } } }
  delete damaged.activeMission.game.mission[field]
  damagedStorage.setItem(PLAYER_SAVE_KEY, JSON.stringify(damaged))
  const rejected = new PlayerProgress(damagedStorage)
  assert(!rejected.hasGame && rejected.resumeMission() === null, `incomplete ${objective} snapshot missing ${field} cannot resume or earn an instant victory`)
  assert(Reflect.get(rejected, 'corrupt') === true && rejected.persistent, 'corrupt snapshot is distinguished from missing save and storage denial')
}
for (const raw of ['{', 'null', '[]', '{}', '{"version":1,"coins":24,"activeMission":null}', ...[-1, .5, '20', null, 1e100].map(coins => JSON.stringify({ ...validSave, coins })), JSON.stringify({ ...validSave, units: [{ ...five[0], health: -1 }] }), JSON.stringify({ ...validSave, units: [five[0], five[0]] }), JSON.stringify({ ...validSave, activeMission: { id: 'broken', game: {} } })]) {
  storage.setItem(PLAYER_SAVE_KEY, raw)
  const recovered = new PlayerProgress(storage)
  assert(!recovered.hasGame && recovered.coins === 0, `legacy or invalid data cannot resume: ${raw}`)
  assert(Reflect.get(recovered, 'corrupt') === !raw.includes('"version":1'), 'invalid data warns while deliberate legacy reset does not')
  recovered.reset(() => 0)
  const fresh = recovered.startMission(source, recovered.units.map(unit => unit.id))
  recovered.completeMission(fresh.id, finish(fresh.game))
  assert(Number(recovered.coins) === 53, 'recovered save remains playable and writable')
}
for (const brokenStorage of [null, { getItem() { throw new Error('denied') }, setItem() { throw new Error('quota') } }, { getItem() { return null }, setItem() { throw new Error('quota') } }]) {
  const memory = new PlayerProgress(brokenStorage)
  memory.reset(() => 0)
  const local = memory.startMission(source, memory.units.map(unit => unit.id))
  memory.completeMission(local.id, finish(local.game))
  memory.completeMission(local.id, finish(local.game))
  assert(memory.coins === 53 && !memory.persistent && memory.units.length === 3, 'absent, denied or quota-limited storage retains exactly-once in-memory play')
}
storage.setItem(PLAYER_SAVE_KEY, JSON.stringify({ ...validSave, coins: Number.MAX_SAFE_INTEGER - 1 }))
const limit = new PlayerProgress(storage)
const final = limit.startMission(source, limit.units.map(unit => unit.id))
limit.completeMission(final.id, finish(final.game))
assert(limit.coins === Number.MAX_SAFE_INTEGER, 'balance stays a safe exact nonnegative integer at representation limit')
console.log('✓ campaign ownership, JSON restart, wounds/losses, reserves, game over, bonuses, stale results, reset and storage boundaries')

const clinicUnits = [
  { id: 'pusher', unitID: 3, health: 4 },
  { id: 'rifle', unitID: 1, health: 3 },
  { id: 'cutter', unitID: 0, health: 2 },
  { id: 'medic', unitID: 4, health: 1 },
  { id: 'reserve', unitID: 2, health: 6 },
]
function clinicFixture(coins: number, units = clinicUnits) {
  const storage = new MemoryStorage()
  storage.setItem(PLAYER_SAVE_KEY, JSON.stringify({ version: 3, status: 'active', coins, units, activeMission: null, completedCombats: 1, servicesRevealed: true, barracksStock: [{ unitID: 3, sold: false }, { unitID: 2, sold: false }, { unitID: 1, sold: false }] }))
  return { storage, care: new PlayerProgress(storage) }
}
// A wrong rounding rule or deferred healing must fail these treatment checks.
for (const [missing, cost] of [[1, 3], [2, 5], [3, 8]] as const) {
  const fixture = clinicFixture(cost, [{ id: 'patient', unitID: 3, health: 10 - missing }])
  assert(fixture.care.clinicOffer('patient').cost === cost, 'half-price treatment rounds the total up once')
  const stale = new PlayerProgress(fixture.storage)
  assert(fixture.care.admitToClinic('patient') === null && fixture.care.coins === 0, 'exact funds pay one confirmed treatment')
  assert(fixture.care.units[0].health === 10 && !fixture.care.units[0].inClinic && fixture.care.availableUnits.length === 1, 'treatment heals immediately and keeps the last unit deployable')
  const paid = fixture.storage.getItem(PLAYER_SAVE_KEY)
  assert(fixture.care.admitToClinic('patient') !== null && stale.admitToClinic('patient') !== null, 'repeat and stale confirmations cannot charge twice')
  assert(fixture.storage.getItem(PLAYER_SAVE_KEY) === paid, 'repeat confirmation leaves persisted health and coins unchanged')
  const reload = new PlayerProgress(fixture.storage)
  assert(reload.coins === 0 && reload.units[0].health === 10 && reload.availableUnits.length === 1, 'reload preserves treatment and immediate availability')
  assert(reload.startMission(source, ['patient']).game.pendingDeployment[0].health === 10, 'treated unit deploys at full health without waiting for combat')
}
const poor = clinicFixture(14)
const poorSave = poor.storage.getItem(PLAYER_SAVE_KEY)
assert(poor.care.clinicOffer('pusher').cost === 15 && poor.care.admitToClinic('pusher') === 'Pièces insuffisantes.', 'confirmation refuses insufficient funds at half price')
assert(poor.storage.getItem(PLAYER_SAVE_KEY) === poorSave, 'insufficient funds preserve every saved field')
const capacity = clinicFixture(100)
for (const id of ['pusher', 'rifle', 'cutter', 'medic']) assert(capacity.care.admitToClinic(id) === null, 'all wounded units can be treated without admission limits')
assert(capacity.care.units.every(unit => unit.health === UNIT_STATS[unit.unitID].health), 'multiple treatments restore each unit')
for (const id of ['foreign', 'reserve']) assert(capacity.care.admitToClinic(id) !== null, 'unknown and healthy units cannot be treated')
const locked = clinicFixture(100)
const active = locked.care.startMission(source, ['rifle'])
const lockedSave = locked.storage.getItem(PLAYER_SAVE_KEY)
assert(locked.care.admitToClinic('pusher')?.includes('mission en cours') && locked.storage.getItem(PLAYER_SAVE_KEY) === lockedSave, 'active mission still blocks clinic transactions')
assert(locked.care.resumeMission()?.id === active.id, 'refused treatment preserves active mission')

// A stale quoted health or price must never purchase a different treatment silently.
const changedOffer = clinicFixture(100)
const quote = changedOffer.care.clinicOffer('pusher')
const changedSave = JSON.parse(changedOffer.storage.getItem(PLAYER_SAVE_KEY)!) as PlayerSave
changedSave.units[0].health = 5
changedOffer.storage.setItem(PLAYER_SAVE_KEY, JSON.stringify(changedSave))
const beforeChanged = changedOffer.storage.getItem(PLAYER_SAVE_KEY)
assert(changedOffer.care.admitToClinic('pusher', quote)?.includes('changé'), 'confirmation revalidates the quoted unit health and price')
assert(changedOffer.storage.getItem(PLAYER_SAVE_KEY) === beforeChanged, 'stale quote cannot change HP or coins')
const fundsChanged = clinicFixture(15)
const fundsQuote = fundsChanged.care.clinicOffer('pusher')
const fundsSave = JSON.parse(fundsChanged.storage.getItem(PLAYER_SAVE_KEY)!) as PlayerSave
fundsSave.coins = 14
fundsChanged.storage.setItem(PLAYER_SAVE_KEY, JSON.stringify(fundsSave))
assert(fundsChanged.care.admitToClinic('pusher', fundsQuote) === 'Pièces insuffisantes.', 'confirmation refreshes funds after opening the quote')
assert(fundsChanged.storage.getItem(PLAYER_SAVE_KEY) === JSON.stringify(fundsSave), 'lost funds preserve wounds and wallet')

for (const withMission of [false, true]) {
  const legacy = clinicFixture(87)
  if (withMission) legacy.care.startMission(source, ['rifle'])
  const old = JSON.parse(legacy.storage.getItem(PLAYER_SAVE_KEY)!) as PlayerSave
  old.units[0].inClinic = true
  old.units[0].clinicAdmissionId = 'paid-legacy'
  legacy.storage.setItem(PLAYER_SAVE_KEY, JSON.stringify(old))
  const migrated = new PlayerProgress(legacy.storage)
  assert(!migrated.corrupt && migrated.coins === 87 && migrated.units[0].health === 10 && !migrated.units[0].inClinic && !migrated.units[0].clinicAdmissionId, 'legacy paid care heals during load without a second charge')
  assert(JSON.stringify((JSON.parse(legacy.storage.getItem(PLAYER_SAVE_KEY)!) as PlayerSave).activeMission) === JSON.stringify(old.activeMission), 'paid-care migration preserves the complete active mission')
  const again = new PlayerProgress(legacy.storage)
  assert(again.coins === 87 && again.units[0].health === 10, 'legacy migration persists once and cannot charge on reload')
}
const legacyCheckpoint = JSON.parse(checkpointSave) as PlayerSave
legacyCheckpoint.units[2].health = 3
legacyCheckpoint.units[2].inClinic = true
legacyCheckpoint.units[2].clinicAdmissionId = 'paid-reserve'
const legacyCheckpointStorage = new MemoryStorage()
legacyCheckpointStorage.setItem(PLAYER_SAVE_KEY, JSON.stringify(legacyCheckpoint))
const migratedCheckpoint = new PlayerProgress(legacyCheckpointStorage)
assert(migratedCheckpoint.units[2].health === 7 && migratedCheckpoint.resumeMission()?.game.phase === 'battle', 'legacy paid reserve heals without losing in-progress player-turn checkpoint')
assert(JSON.stringify((JSON.parse(legacyCheckpointStorage.getItem(PLAYER_SAVE_KEY)!) as PlayerSave).activeMission) === JSON.stringify(legacyCheckpoint.activeMission), 'migration preserves checkpoint and active mission exactly')
for (const units of [
  [{ ...clinicUnits[0], inClinic: false }, ...clinicUnits.slice(1)],
  [{ ...clinicUnits[0], inClinic: 'yes' }, ...clinicUnits.slice(1)],
  [{ ...clinicUnits[0], inClinic: null }, ...clinicUnits.slice(1)],
  [{ ...clinicUnits[4], inClinic: true }, ...clinicUnits.slice(0, 3)],
  [{ ...clinicUnits[0], inClinic: true, clinicAdmissionId: '' }, ...clinicUnits.slice(1)],
  [{ ...clinicUnits[0], clinicAdmissionId: 'orphan' }, ...clinicUnits.slice(1)],
]) assert(clinicFixture(100, units).care.corrupt, 'malformed legacy patient data remains invalid')
const allLegacyPatients = clinicFixture(100, clinicUnits.slice(0, 4).map(unit => ({ ...unit, inClinic: true })))
assert(!allLegacyPatients.care.corrupt && allLegacyPatients.care.availableUnits.length === 4, 'loading old paid care removes obsolete capacity and reserve limits')
const quotaSource = clinicFixture(100)
const quotaCare = new PlayerProgress({ getItem: key => quotaSource.storage.getItem(key), setItem() { throw new Error('quota') } })
assert(quotaCare.admitToClinic('pusher') === null && !quotaCare.persistent && quotaCare.coins === 85 && quotaCare.units[0].health === 10, 'quota failure retains atomic treatment in memory')
assert(quotaCare.admitToClinic('pusher') !== null && quotaCare.coins === 85, 'unwritten old storage cannot charge healed unit twice')
console.log('✓ instant clinic prices, exact funds, repeat confirmations, stale offers, mission locks, legacy care and storage failure')

type RecruitmentProgress = PlayerProgress & {
  completedCombats: number
  servicesUnlocked: boolean
  servicesRevealed: boolean
  barracksStock: { unitID: 0 | 1 | 2 | 3 | 4, sold: boolean }[]
  recruitmentOffer(unitID: number): { cost: number, error: string | null }
  recruit(unitID: number): string | null
  markServicesRevealed(): void
}
const barracksStorage = new MemoryStorage()
const recruitProgress = new PlayerProgress(barracksStorage) as RecruitmentProgress
recruitProgress.reset(() => 0)
assert(recruitProgress.completedCombats === 0 && !recruitProgress.servicesUnlocked && !recruitProgress.servicesRevealed, 'new campaign locks both services and starts at combat zero')
assert(recruitProgress.barracksStock.length === 0, 'no recruit stock exists before the first completed combat')
assert(recruitProgress.recruit(3) !== null && recruitProgress.admitToClinic(recruitProgress.units[0].id) !== null, 'model refuses service use before unlock')
const initialAttempt = recruitProgress.startMission(source, recruitProgress.units.map(unit => unit.id))
recruitProgress.completeMission(initialAttempt.id, initialAttempt.game)
assert(recruitProgress.completedCombats === 0 && recruitProgress.barracksStock.length === 0, 'unfinished combat cannot unlock services or create offers')
const firstResult = finish(initialAttempt.game, 1)
recruitProgress.completeMission(initialAttempt.id, firstResult)
assert(Number(recruitProgress.completedCombats) === 1 && recruitProgress.servicesUnlocked && !recruitProgress.servicesRevealed, 'first defeat unlocks services and schedules their introduction')
assert(recruitProgress.barracksStock.map(item => item.unitID).join(',') === '0,1,2' && recruitProgress.barracksStock.every(item => !item.sold), 'three distinct recruits selected without retry loops at constant randomness')
const afterFirst = barracksStorage.getItem(PLAYER_SAVE_KEY)
recruitProgress.completeMission(initialAttempt.id, firstResult)
assert(barracksStorage.getItem(PLAYER_SAVE_KEY) === afterFirst, 'duplicate result cannot increment count or refresh stock')
recruitProgress.markServicesRevealed()
const savedIntroduction = new PlayerProgress(barracksStorage) as RecruitmentProgress
assert(savedIntroduction.servicesRevealed && savedIntroduction.completedCombats === 1, 'service introduction and counter persist after reload')
const detachedStock = savedIntroduction.barracksStock
detachedStock[0].sold = true
assert(!savedIntroduction.barracksStock[0].sold, 'stock getter cannot mutate saved purchase availability')

for (const [unitID, price] of [[3, 50], [2, 75], [0, 100], [1, 125], [4, 150]] as const) {
  const fixture = clinicFixture(price - 1)
  const save = JSON.parse(fixture.storage.getItem(PLAYER_SAVE_KEY)!) as Record<string, unknown>
  save.barracksStock = [{ unitID, sold: false }, ...[0, 1, 2, 3, 4].filter(id => id !== unitID).slice(0, 2).map(unitID => ({ unitID, sold: false }))]
  fixture.storage.setItem(PLAYER_SAVE_KEY, JSON.stringify(save))
  const buyer = new PlayerProgress(fixture.storage) as RecruitmentProgress
  assert(buyer.recruitmentOffer(unitID).cost === price, 'each type exposes its exact recruitment price')
  const before = fixture.storage.getItem(PLAYER_SAVE_KEY)
  assert(buyer.recruit(unitID) !== null && fixture.storage.getItem(PLAYER_SAVE_KEY) === before, 'insufficient coins leave roster, stock and balance unchanged')
  fixture.storage.setItem(PLAYER_SAVE_KEY, JSON.stringify({ ...save, coins: price }))
  const oldIds = buyer.units.map(unit => unit.id)
  assert(buyer.recruit(unitID) === null && buyer.coins === 0, 'exact-price balance buys one recruit')
  const owned = buyer.units.filter(unit => !oldIds.includes(unit.id))
  assert(owned.length === 1 && owned[0].unitID === unitID && owned[0].health === UNIT_STATS[unitID].health && !owned[0].inClinic, 'purchase adds a distinct, full-health instance usable in combat and clinic')
  const purchased = fixture.storage.getItem(PLAYER_SAVE_KEY)
  assert(buyer.recruit(unitID) !== null && (new PlayerProgress(fixture.storage) as RecruitmentProgress).recruit(unitID) !== null, 'same offered unit cannot be purchased twice even after reload')
  assert(fixture.storage.getItem(PLAYER_SAVE_KEY) === purchased && buyer.barracksStock.length === 3 && buyer.barracksStock.find(item => item.unitID === unitID)?.sold, 'purchase persists sold state without immediate replacement')
  assert(buyer.units.length === clinicUnits.length + 1 && new Set(buyer.units.map(unit => unit.id)).size === buyer.units.length, 'owned roster grows beyond deployment cap and permits duplicate types with unique identity')
  const available = buyer.availableUnits
  const launch = buyer.startMission(source, [owned[0].id, available.find(unit => unit.id !== owned[0].id)!.id])
  assert(launch.game.pendingDeployment.some(unit => unit.rosterId === owned[0].id), 'recruit can be selected for deployment')
  const during = fixture.storage.getItem(PLAYER_SAVE_KEY)
  assert(buyer.recruit(buyer.barracksStock.find(item => !item.sold)!.unitID) !== null && fixture.storage.getItem(PLAYER_SAVE_KEY) === during, 'active snapshot prevents recruitment even when another unit is offered')
  buyer.completeMission(launch.id, finish(launch.game))
  assert(buyer.completedCombats === 2 && buyer.barracksStock.length === 3 && buyer.barracksStock.every(item => !item.sold), 'victory advances count and renews the complete offer once')
}
const persistedStock = JSON.parse(barracksStorage.getItem(PLAYER_SAVE_KEY)!) as Record<string, unknown>
for (const changed of [
  { completedCombats: -1 }, { completedCombats: 1.5 }, { completedCombats: '1' },
  { servicesRevealed: 'true' }, { completedCombats: 0 }, { barracksStock: [] },
  { barracksStock: [{ unitID: 0, sold: false }, { unitID: 0, sold: false }, { unitID: 2, sold: false }] },
  { barracksStock: [{ unitID: 9, sold: false }, { unitID: 1, sold: false }, { unitID: 2, sold: false }] },
  { barracksStock: [{ unitID: 0, sold: 'false' }, { unitID: 1, sold: false }, { unitID: 2, sold: false }] },
]) {
  const broken = new MemoryStorage()
  broken.setItem(PLAYER_SAVE_KEY, JSON.stringify({ ...persistedStock, ...changed }))
  const rejected = new PlayerProgress(broken)
  assert(rejected.corrupt && !rejected.hasGame, 'invalid progression and stock cannot bypass unlock or purchase rules')
}
recruitProgress.reset(() => .999999)
assert(recruitProgress.completedCombats === 0 && !recruitProgress.servicesRevealed && recruitProgress.barracksStock.length === 0, 'new campaign clears all battle, reveal and stock progression')
console.log('✓ fixed starters, campaign counter, locked services, persistent finite recruitment, exact prices, duplicate instances and invalid saves')

function atCombatCount(count: number) {
  const storage = new MemoryStorage()
  const progress = new PlayerProgress(storage)
  progress.reset(() => 0)
  storage.setItem(PLAYER_SAVE_KEY, JSON.stringify({ ...JSON.parse(storage.getItem(PLAYER_SAVE_KEY)!), completedCombats: count,
    servicesRevealed: count > 0, barracksStock: count > 0 ? [{ unitID: 0, sold: false }, { unitID: 1, sold: false }, { unitID: 2, sold: false }] : [] }))
  return { storage, progress: new PlayerProgress(storage) }
}
const bossSource = createGame(createExampleMap(), () => 0, true, 'boss', 1)
for (const [count, prepared] of [[0, createGame(createExampleMap(), () => 0, true, 'escort')], [20, bossSource]] as const) {
  const { storage, progress } = atCombatCount(count)
  const attempt = progress.startMission(prepared, progress.units.map(unit => unit.id))
  const game = attempt.game
  while (game.pendingDeployment.length) {
    const position = deploymentCells(game).find(({ row, column }) => row >= 2 && row <= 7 && column > 0 && game.map[row][column].unit === null)!
    assert(deployUnit(game, null, position), 'special mission checkpoint deploys safely inside the arena')
  }
  assert(startBattle(game), 'special mission enters opening')
  runEnemyTurn(game, () => 0)
  if (game.mission.objective === 'escort') game.mission.escortActive = true
  for (const intent of game.enemyIntents) intent.offset = null
  assert(endTurn(game), 'special mission resolves a complete enemy turn')
  runEnemyTurn(game, () => 0)
  assert(game.turn === 0 && game.playerTurn === 2 && game.winner === null, 'special mission remains playable')
  assert(game.mission.objective === 'boss' ? game.map.flat().some(cell => cell.destroyed) : game.mission.escortActive,
    'fixture changes arena terrain or escort state')
  progress.saveTurnCheckpoint(attempt.id, attempt.run, game)
  const reloaded = new PlayerProgress(storage).resumeMission()
  assert(reloaded && JSON.stringify(reloaded.game) === JSON.stringify(game), 'BOSS arena and active escort checkpoints round-trip unchanged')
}
for (const winner of [0, 1] as const) {
  const { storage, progress } = atCombatCount(19)
  throws(() => progress.startMission(bossSource, [progress.units[0].id]), 'cannot launch final combat before twenty resolved fights')
  const before = storage.getItem(PLAYER_SAVE_KEY)
  const attempt = progress.startMission(source, [progress.units[0].id])
  assert(progress.completedCombats === 19 && new PlayerProgress(storage).completedCombats === 19, 'start and reload do not increment existing save counter')
  const result = finish(attempt.game, winner)
  progress.completeMission(attempt.id, result)
  assert(Number(progress.completedCombats) === 20 && progress.hasGame, 'victory and continuing defeat both unlock BOSS at twenty')
  const after = storage.getItem(PLAYER_SAVE_KEY)
  progress.completeMission(attempt.id, result)
  assert(storage.getItem(PLAYER_SAVE_KEY) === after && before !== after, 'boundary resolution counts once')
  throws(() => progress.startMission(source, [progress.units[0].id]), 'stale ordinary offer cannot launch after final combat unlock')
  const final = progress.startMission(bossSource, [progress.units[0].id])
  const reloaded = new PlayerProgress(storage)
  assert(!reloaded.corrupt && reloaded.resumeMission()?.id === final.id && reloaded.resumeMission()?.game.mission.arena?.threatened.length === final.game.mission.arena?.threatened.length, 'BOSS initial snapshot persists enemies and announced wave')
}
for (const wipe of [false, true]) {
  const { storage, progress } = atCombatCount(20)
  const ids = progress.units.map(unit => unit.id)
  const attempt = progress.startMission(bossSource, ids)
  const won = finish(attempt.game)
  if (wipe) ids.forEach(id => kill(won, id))
  progress.completeMission(attempt.id, won)
  assert(Reflect.get(progress, 'campaignWon') === true && !progress.hasGame && !progress.gameOver && !progress.hasActiveMission, 'BOSS victory terminates campaign even with no survivors')
  assert(progress.coins === 0 && progress.completedCombats === 21, 'final result counts once without inventing economic rewards')
  const reloaded = new PlayerProgress(storage)
  assert(Reflect.get(reloaded, 'campaignWon') === true && !reloaded.corrupt && reloaded.units.length === (wipe ? 0 : 3), 'won save reloads with or without survivors')
  const after = storage.getItem(PLAYER_SAVE_KEY)
  reloaded.completeMission(attempt.id, won)
  throws(() => reloaded.startMission(bossSource, ids), 'won campaign cannot start another combat')
  assert(storage.getItem(PLAYER_SAVE_KEY) === after, 'won campaign result cannot be applied twice')
  reloaded.reset(() => 0)
  assert(reloaded.hasGame && !Reflect.get(reloaded, 'campaignWon') && reloaded.completedCombats === 0, 'new game clears final victory and combat progression')
}
for (const reserves of [false, true]) {
  const { storage, progress } = atCombatCount(20)
  const ids = progress.units.map(unit => unit.id)
  const selected = reserves ? ids.slice(0, 2) : ids
  const attempt = progress.startMission(bossSource, selected)
  const lost = finish(attempt.game, 1)
  selected.forEach(id => kill(lost, id))
  progress.completeMission(attempt.id, lost)
  const reloaded = new PlayerProgress(storage)
  assert(reloaded.completedCombats === 21 && reloaded.hasGame === reserves && reloaded.gameOver === !reserves, 'BOSS defeat continues only with reserves, without resetting count')
  if (reserves) assert(reloaded.startMission(bossSource, [ids[2]]).game.mission.objective === 'boss', 'remaining reserve can retry only final combat')
}
for (const winner of [0, 1] as const) {
  const { storage, progress } = atCombatCount(12)
  const practice = finish(bossSource, winner)
  const before = storage.getItem(PLAYER_SAVE_KEY)
  progress.completePracticeCombat(practice)
  progress.completePracticeCombat(practice)
  assert(storage.getItem(PLAYER_SAVE_KEY) === before && progress.completedCombats === 12 && !Reflect.get(progress, 'campaignWon'), 'BOSS practice win and loss never write saved campaign state')
}
console.log('✓ final campaign boundary, once-only completion, snapshot reload, win priority, retry, terminal loss, reset and practice isolation')
