import { attackForecast, attackOutcome, createGame, unitMaxHealth, UNIT_STATS, type Game } from './game.js'
import { attackPreview, unitEffectsText } from './interaction.js'
import type { Cell } from './map.js'

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

function battle(unitID: 0 | 1 | 2 | 4 = 0): Game {
  const map: Cell[][] = Array.from({ length: 7 }, () => Array.from({ length: 9 }, () => ({ groundTypeID: 2, buildingID: 0, unit: null })))
  map[0][8].buildingID = 2
  map[3][1].unit = { unitID, teamID: 0 }
  map[3][2].unit = { unitID: 0, teamID: 1 }
  const game = createGame(map, () => 0)
  Object.assign(game.map[3][1].unit!, { rosterId: 'attacker', upgrade: 'power', moved: true })
  Object.assign(game.map[3][2].unit!, { health: 20, maxHealth: 20 })
  return game
}

const baseStats = JSON.stringify(UNIT_STATS)
for (const [unitID, direct] of [[0, 5], [1, 4]] as const) {
  const game = battle(unitID)
  game.map[3][3].groundTypeID = 4
  const before = JSON.stringify(game)
  const forecast = attackForecast(game, { row: 3, column: 1 }, { row: 3, column: 2 })!
  assert(forecast.effects.find(effect => effect.cause === 'hit')?.damage === direct, `Puissance adds one direct damage for ${UNIT_STATS[unitID].name}`)
  assert(forecast.effects.filter(effect => effect.cause === 'collision').every(effect => effect.damage === 1), 'Puissance leaves collisions unchanged')
  assert(JSON.stringify(game) === before, 'upgraded forecast never mutates live game')
  const committed = attackOutcome(game, { row: 3, column: 1 }, { row: 3, column: 2 })!
  assert(JSON.stringify(committed) === JSON.stringify(forecast), 'upgraded forecast equals committed effects')
}

const grenade = battle(2)
grenade.map[3][4].unit = grenade.map[3][2].unit
grenade.map[3][2].unit = null
grenade.map[2][4].unit = { unitID: 1, teamID: 0, health: 7, moved: false, attacked: false }
grenade.map[3][4].buildingID = 1
grenade.map[3][4].buildingHealth = 4
const blast = attackForecast(grenade, { row: 3, column: 1 }, { row: 3, column: 4 })!
assert(blast.effects.filter(effect => effect.position.row === 3 && effect.position.column === 4).every(effect => effect.damage === 3), 'Grenade power hits center unit and building once for 3')
assert(blast.effects.filter(effect => effect.position.row === 3 && effect.position.column === 4).length === 2, 'stacked center unit/building each receive one direct hit')
assert(blast.effects.find(effect => effect.position.row === 2)?.damage === 2, 'Grenade power adds one to allied splash damage')
assert(attackPreview(grenade, { row: 3, column: 1 }, { row: 3, column: 4 })!.text.includes('3 dégâts au centre · 2 dégâts adjacent'), 'grenade description includes effective center and splash damage')
assert(JSON.stringify(attackOutcome(grenade, { row: 3, column: 1 }, { row: 3, column: 4 })) === JSON.stringify(blast), 'Grenade power forecast matches committed unit and building effects')

const protectedGame = battle(4)
const medic = protectedGame.map[3][1].unit!
Object.assign(medic, { upgrade: 'protection', health: 4, darts: 3 })
assert(unitMaxHealth(medic) === 5, 'Protection gives Medic an individual effective maximum')
assert(unitEffectsText(medic).includes('Protection'), 'combat details expose equipped Protection')
const healing = attackOutcome(protectedGame, { row: 3, column: 1 }, { row: 3, column: 1 })!
assert(healing.effects[0].healing === 1 && medic.health === 5, 'Medic self-heal caps at protected maximum')
assert(unitMaxHealth(Object.assign({ ...medic }, { unitID: 6 as const, upgrade: undefined, maxHealth: 12 })) === 12, 'escort instance maximum remains intact')
assert(unitMaxHealth(Object.assign({ ...medic }, { unitID: 10 as const, upgrade: undefined, maxHealth: 50 })) === 50, 'boss instance maximum remains intact')
assert(JSON.stringify(UNIT_STATS) === baseStats, 'equipment does not mutate shared base statistics')
console.log('Unit upgrade combat assertions passed')
