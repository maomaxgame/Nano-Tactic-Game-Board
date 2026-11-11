import { createGame } from './game.js'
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

const victory = createGame(createExampleMap(), () => 0)
victory.mission.objective = 'defend-building-timed'
victory.mission.difficulty = 1
victory.mission.targetBuilding = { row: 4, column: 10 }
victory.winner = 0
const ongoing = structuredClone(victory)
ongoing.winner = null
const defeat = structuredClone(victory)
defeat.winner = 1

const storage = new MemoryStorage()
const progress = new PlayerProgress(storage)
assert(progress.coins === 0, 'new player starts with zero coins')
const interrupted = progress.startMission()
progress.completeMission(interrupted, ongoing)
assert(progress.coins === 0, 'ongoing mission does not pay')
const attempt = progress.startMission()
progress.completeMission(interrupted, victory)
assert(progress.coins === 0, 'interrupted or superseded attempt cannot pay')
progress.completeMission(attempt, victory)
assert(Number(progress.coins) === 24, 'winning the restarted attempt adds primary, secondary and two building bonuses')
progress.completeMission(attempt, victory)
assert(Number(progress.coins) === 24, 'repeated result does not pay twice')
const reloaded = new PlayerProgress(storage)
reloaded.completeMission(attempt, victory)
assert(reloaded.coins === 24, 'reloaded save keeps balance and consumed result token')
const lost = reloaded.startMission()
reloaded.completeMission(lost, defeat)
assert(reloaded.coins === 24, 'loss neither rewards nor removes existing coins')
const next = reloaded.startMission()
reloaded.completeMission(next, victory)
assert(Number(reloaded.coins) === 48, 'new completed mission adds its own reward')
progress.completeMission(attempt, victory)
assert(new PlayerProgress(storage).coins === 48, 'stale instance cannot overwrite newer progress with an old result')

storage.setItem('another-app', 'keep')
storage.setItem('nano-tactic:preferences', 'keep settings')
const withFutureData = JSON.parse(storage.getItem(PLAYER_SAVE_KEY)!) as Record<string, unknown>
storage.setItem(PLAYER_SAVE_KEY, JSON.stringify({ ...withFutureData, inventory: ['future item'], wounds: [1] }))
reloaded.reset()
assert(new PlayerProgress(storage).coins === 0, 'new game persists zero coins')
assert(!('inventory' in JSON.parse(storage.getItem(PLAYER_SAVE_KEY)!)) && !('wounds' in JSON.parse(storage.getItem(PLAYER_SAVE_KEY)!)), 'reset discards all fields in the player record, including future progression')
assert(storage.getItem('another-app') === 'keep' && storage.getItem('nano-tactic:preferences') === 'keep settings', 'reset preserves unrelated storage and preferences')
reloaded.completeMission(next, victory)
assert(Number(reloaded.coins) === 0, 'pre-reset mission cannot reward a new game')

for (const raw of ['{', 'null', '[]', '{}', ...[-1, .5, '20', null, 1e100].map(coins => JSON.stringify({ version: 1, coins, activeMission: null })), '{"version":2,"coins":20,"activeMission":null}', '{"version":1,"coins":20,"activeMission":5}']) {
  storage.setItem(PLAYER_SAVE_KEY, raw)
  const recovered = new PlayerProgress(storage)
  assert(recovered.coins === 0, `invalid save is recovered without unsafe balance: ${raw}`)
  recovered.completeMission(recovered.startMission(), victory)
  assert(Number(recovered.coins) === 24, 'recovered save remains playable and writable')
}

const denied = new PlayerProgress({ getItem() { throw new Error('denied') }, setItem() { throw new Error('quota') } })
assert(!denied.persistent && denied.coins === 0, 'unavailable storage is reported safely')
const localAttempt = denied.startMission()
denied.completeMission(localAttempt, victory)
denied.completeMission(localAttempt, victory)
assert(Number(denied.coins) === 24 && !denied.persistent, 'storage failure retains exactly-once in-memory progression')
const quota = new PlayerProgress({ getItem() { return null }, setItem() { throw new Error('quota') } })
quota.completeMission(quota.startMission(), victory)
assert(quota.coins === 24 && !quota.persistent, 'write failure does not lose in-memory mission credit')
const memory = new PlayerProgress(null)
memory.completeMission(memory.startMission(), victory)
assert(memory.coins === 24 && !memory.persistent, 'absent storage does not block play')
storage.setItem(PLAYER_SAVE_KEY, JSON.stringify({ version: 1, coins: Number.MAX_SAFE_INTEGER - 1, activeMission: null }))
const limit = new PlayerProgress(storage)
limit.completeMission(limit.startMission(), victory)
assert(limit.coins === Number.MAX_SAFE_INTEGER, 'balance remains an exact nonnegative safe integer at its representation limit')
console.log('✓ persisted coins, exactly-once results, stale attempts, restart, reset, invalid saves and storage failures')
