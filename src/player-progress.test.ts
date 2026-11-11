import { createGame, deployUnit, deploymentCells, endTurn, runEnemyTurn, UNIT_STATS, type Game } from './game.js'
import { createExampleMap } from './map.js'
import { PLAYER_SAVE_KEY, PlayerProgress } from './player-progress.js'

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
assert(attempt.game.pendingDeployment.length === 3 && source.pendingDeployment.length === 5, 'only selected units deploy and authored source is untouched')
assert(attempt.game.pendingDeployment.every(unit => ids.includes(unit.rosterId!)), 'combat units carry stable roster identities')
attempt.game.pendingDeployment[0].health = 1
const restart = progress.resumeMission()!
assert(restart.id === attempt.id && restart.game.pendingDeployment[0].health === UNIT_STATS[restart.game.pendingDeployment[0].unitID].health, 'restart uses immutable initial health and same mission')
const roundTrip = new PlayerProgress(storage).resumeMission()!
assert(JSON.stringify(roundTrip.game.map) === JSON.stringify(restart.game.map), 'JSON round trip restores the same map')
assert(roundTrip.game.enemyIntents.every(intent => roundTrip.game.map.flat().some(cell => cell.unit === intent.attacker)), 'hydrated enemy intent attackers reference live map units')
progress.completeMission(attempt.id, restart.game)
assert(progress.coins === 0 && progress.resumeMission() !== null, 'ongoing mission never pays or consumes snapshot')
const victory = finish(restart.game)
victory.map.flat().find(cell => cell.unit?.rosterId === ids[0])!.unit!.health = 2
progress.completeMission(attempt.id, victory)
assert(Number(progress.coins) === 24 && progress.units.find(unit => unit.id === ids[0])!.health === 2, 'victory preserves wounds and pays all existing rewards')
assert(progress.resumeMission() === null, 'completed mission clears restart snapshot')
progress.completeMission(attempt.id, victory)
const reloaded = new PlayerProgress(storage)
reloaded.completeMission(attempt.id, victory)
assert(reloaded.coins === 24, 'repeated and reloaded results never pay twice')
const next = reloaded.startMission(source, ids)
assert(next.game.pendingDeployment[0].health === 2, 'next mission starts with the actual wound')
reloaded.completeMission(next.id, finish(next.game, 1))
assert(reloaded.coins === 24 && reloaded.hasGame, 'defeat keeps surviving units and existing balance without reward')
const third = reloaded.startMission(source, ids)
reloaded.completeMission(third.id, finish(third.game))
progress.completeMission(attempt.id, victory)
assert(new PlayerProgress(storage).coins === 48, 'stale instance cannot overwrite newer progression with an old result')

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
assert(reserves.units.find(unit => unit.id === reserveIds[1])!.health === 1 && reserves.units.find(unit => unit.id === reserveIds[2])!.health === UNIT_STATS[2].health, 'wounded survivor and unused reserve keep exact health')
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

const bonusProgress = new PlayerProgress(null)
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
assert(bonusProgress.coins === 75 && bonusProgress.units.length === 2, 'hard two-unit victory with one survivor pays base 65 plus 10 and preserves reserve')

progress.reset(() => .999999)
assert(progress.units.some(unit => unit.unitID === 4), 'Medic belongs to random playable pool')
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
  assert(Number(recovered.coins) === 24, 'recovered save remains playable and writable')
}
for (const brokenStorage of [null, { getItem() { throw new Error('denied') }, setItem() { throw new Error('quota') } }, { getItem() { return null }, setItem() { throw new Error('quota') } }]) {
  const memory = new PlayerProgress(brokenStorage)
  memory.reset(() => 0)
  const local = memory.startMission(source, memory.units.map(unit => unit.id))
  memory.completeMission(local.id, finish(local.game))
  memory.completeMission(local.id, finish(local.game))
  assert(memory.coins === 24 && !memory.persistent && memory.units.length === 3, 'absent, denied or quota-limited storage retains exactly-once in-memory play')
}
storage.setItem(PLAYER_SAVE_KEY, JSON.stringify({ ...validSave, coins: Number.MAX_SAFE_INTEGER - 1 }))
const limit = new PlayerProgress(storage)
const final = limit.startMission(source, limit.units.map(unit => unit.id))
limit.completeMission(final.id, finish(final.game))
assert(limit.coins === Number.MAX_SAFE_INTEGER, 'balance stays a safe exact nonnegative integer at representation limit')
console.log('✓ campaign ownership, JSON restart, wounds/losses, reserves, game over, bonuses, stale results, reset and storage boundaries')
