import { attackForecast, createGame as createBalancedGame, endTurn, enemyAttackPreviews as importGamePreviews } from './game.js'
import type { Game, GameUnit, Position } from './game.js'
import type { Cell } from './map.js'
import * as interactionExports from './interaction.js'
import type { RosterUnit } from './player-progress.js'

test('unit effects retain burning and poison together and clear expired burn text', () => {
  const unit: GameUnit = { unitID: 3, teamID: 1, health: 7, moved: false, attacked: false, burnUntilRound: 3, poisonTurns: 2, poisonDamage: 1 }
  const text = interactionExports.unitEffectsText(unit)
  assert(text.includes('Brûlure') && text.includes('1 PV') && text.includes('Poison'), 'existing burning damage and poison must both be described')
  delete unit.burnUntilRound
  assert(!interactionExports.unitEffectsText(unit).includes('Brûlure') && interactionExports.unitEffectsText(unit).includes('Poison'), 'clearing burn must remove only its own effect text')
})

test('combat damage text uses actual bonuses and current boss weapons', () => {
  const cases: [GameUnit, string][] = [
    [{ unitID: 1, teamID: 0, health: 7, moved: false, attacked: false, rosterId: 'rifle', upgrades: ['power', 'power'] }, '5 DMG (+2)'],
    [{ unitID: 1, teamID: 1, health: 7, moved: false, attacked: false, upgrades: ['power', 'power'] }, '3 DMG'],
    [{ unitID: 3, teamID: 1, health: 10, moved: false, attacked: false }, '0 DMG · Poussée · Collision : 1 DMG (2 DMG si allié contre ennemi)'],
    [{ unitID: 10, teamID: 1, health: 50, moved: false, attacked: false, bossAttack: 9 }, '3 DMG au centre · 2 DMG en zone'],
    [{ unitID: 10, teamID: 1, health: 50, moved: false, attacked: false, bossAttack: 7 }, '5 DMG · Poussée'],
  ]
  for (const [unit, expected] of cases) {
    assert(interactionExports.unitDamageText(unit) === expected, `combat damage must match ${expected}`)
  }
})

test('team statistics show equipped totals without counting free inventory or healing wounds', () => {
  const examples: [RosterUnit, string, string, string][] = [
    [{ id: 'plain', unitID: 1, health: 7 }, '7 / 7 PV', '3 DMG', '3 MOV'],
    [{ id: 'power', unitID: 1, health: 6, upgrades: ['power', 'power'] }, '6 / 7 PV', '5 DMG (+2)', '3 MOV'],
    [{ id: 'health', unitID: 0, health: 4, upgrades: ['protection', 'protection'] }, '4 / 7 PV (+2)', '4 DMG · Poussée', '5 MOV'],
    [{ id: 'movement', unitID: 1, health: 7, upgrades: ['movement', 'movement'] }, '7 / 7 PV', '3 DMG', '5 MOV (+2)'],
    [{ id: 'mixed', unitID: 2, health: 5, upgrades: ['power', 'movement'] }, '5 / 6 PV', '3 DMG (+1) au centre · 2 DMG (+1) en zone', '3 MOV (+1)'],
  ]
  for (const [unit, health, damage, movement] of examples) {
    const actual = interactionExports.teamUnitStatistics(unit)
    assert(actual.health === health, `${unit.id}: health must keep wounds and sum equipped protection`)
    assert(actual.damage === damage, `${unit.id}: damage must match combat, including splash and equipped power`)
    assert(actual.movement === movement, `${unit.id}: movement includes only equipped movement bonuses`)
  }
})

test('team statistics distinguish direct damage from conditional collisions, poison and healing', () => {
  const pusher = interactionExports.teamUnitStatistics({ id: 'pusher', unitID: 3, health: 10 })
  assert(pusher.damage === '0 DMG · Poussée · Collision : 1 DMG (2 DMG si ennemi contre allié)', 'collision damage is conditional: one normally, two on an enemy pushed against an ally')
  const medic = interactionExports.teamUnitStatistics({ id: 'medic', unitID: 4, health: 3 })
  assert(medic.damage === '0 DMG · Soin +2 PV · Poison +1 PV/t pendant 3 tours', 'medic distinguishes direct damage, healing and poison over time')
})

test('French tactical feedback preserves exact health transitions and damage details', () => {
  const game = match(6)
  game.map[0][0].unit!.moved = true
  const preview = interactionExports.attackPreview(game, { row: 0, column: 0 }, { row: 0, column: 6 })!
  assert(preview.text.includes('PV 12 → 9'), 'French forecast must preserve the exact target health transition')
  assert(preview.text.includes('3 dégâts directs') && preview.text.includes('3 dégâts au total'), 'direct and total damage stay explicit in French')
  assert(preview.marks[0].text === '−3 PV', 'board damage label must use PV')
  const announcement = interactionExports.describeStrike(0, { row: 0, column: 0 }, { row: 0, column: 6 }, preview.outcome)
  assert(announcement.includes('Allié') && announcement.includes('attaque') && !announcement.includes('HP'), 'accessible attack announcement must be French')
})

// These combat scenarios use authored health to isolate their original damage assertions.
function createGame(...args: Parameters<typeof createBalancedGame>): ReturnType<typeof createBalancedGame> {
  const game = createBalancedGame(...args)
  for (const row of game.map) for (const cell of row) {
    if (cell.unit) cell.unit.health = [12, 10, 8, 12, 4][cell.unit.unitID]
  }
  return game
}

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

function test(name: string, run: () => void) {
  try {
    run()
    console.log(`✓ ${name}`)
  } catch (error) {
    console.error(`✗ ${name}`)
    throw error
  }
}

test('fatal fire push previews show KO while water deaths still show SINK for both factions', () => {
  for (const teamID of [0, 1] as const) for (const cause of ['fire', 'water']) {
    const map: Cell[][] = Array.from({ length: 2 }, () => Array.from({ length: 7 }, () => ({ groundTypeID: 2, buildingID: 0, unit: null })))
    map[1][6].buildingID = 1
    map[0][0].unit = { unitID: 3, teamID }
    map[0][1].unit = { unitID: 0, teamID: teamID === 0 ? 1 : 0 }
    map[0][2].groundTypeID = cause === 'water' ? 1 : 3
    const game = createGame(map, () => 0)
    game.turn = teamID
    game.map[0][1].unit!.health = 1
    if (cause === 'fire') game.map[0][2].fireUntilRound = 3
    const outcome = attackForecast(game, { row: 0, column: 0 }, { row: 0, column: 1 })!
    const destination = interactionExports.attackPreviewMarks(outcome, { row: 0, column: 1 }).find(mark => mark.position.column === 2)!
    assert(outcome.defeated && destination.kind === 'death', 'lethal landing must remain marked as a death')
    assert(destination.text === (cause === 'water' ? 'NOYADE' : 'KO'), 'death label must use the actual damage cause')
  }
})

type Effect = { kind: 'attack', damage: number, defeated: boolean } | { kind: 'failure', reason: string } | { kind: 'move', from: Position, to: Position, path: Position[] }
type Result = { selected: Position | null, message: string, effect: Effect | null }
const choose = (interactionExports as unknown as { chooseCell?: (game: Game, selected: Position | null, to: Position, attackIntent?: boolean, deselectEnemy?: boolean) => Result }).chooseCell

function alliedPushMatch() {
  const game = match(6)
  game.map[0][0].unit!.unitID = 3
  game.map[0][0].unit!.moved = true // Allied-push fixture starts after movement.
  game.map[0][1].unit = { unitID: 0, teamID: 0, health: 12, moved: false, attacked: false }
  return game
}

test('normal allied click while Pusher selected pushes instead of selecting the ally', () => {
  assert(typeof choose === 'function', 'chooseCell must handle allied pushing')
  for (const explicit of [false, true]) {
    const game = alliedPushMatch()
    const selected = choose(game, null, { row: 0, column: 0 }).selected
    const ally = game.map[0][1].unit!
    const result = choose(game, selected, { row: 0, column: 1 }, explicit)
    assert(result.effect?.kind === 'attack' && result.selected?.column === 0, 'normal click and explicit keyboard attack must push while retaining Pusher selection')
    assert(game.map[0][1].unit === null && game.map[0][2].unit === ally && ally.health === 12, 'allied click must execute the actual safe push')
  }
})

test('deselecting Pusher first permits normal ally selection without spending actions', () => {
  assert(typeof choose === 'function', 'chooseCell must preserve selection controls')
  const game = alliedPushMatch()
  game.map[0][4].unit = { unitID: 1, teamID: 0, health: 10, moved: false, attacked: false }
  const before = JSON.stringify(game)
  const deselected = choose(game, { row: 0, column: 0 }, { row: 0, column: 0 })
  assert(deselected.selected === null && deselected.effect === null, 'choosing selected Pusher must deselect it')
  const ally = choose(game, deselected.selected, { row: 0, column: 1 })
  assert(ally.selected?.column === 1 && ally.effect === null, 'ally must be normally selectable after deselection')
  const distant = choose(game, { row: 0, column: 0 }, { row: 0, column: 4 })
  assert(distant.selected?.column === 4 && distant.effect === null, 'out-of-range ally selection must remain available')
  assert(JSON.stringify(game) === before, 'selection and deselection must not spend actions or move units')
})

test('allied water push exposes SINK before a normal click commits the risk', () => {
  assert(typeof choose === 'function', 'chooseCell must handle allied water pushes')
  const game = alliedPushMatch()
  game.map[0][2].groundTypeID = 1
  const before = JSON.stringify(game)
  const outcome = attackForecast(game, { row: 0, column: 0 }, { row: 0, column: 1 })
  assert(outcome !== null, 'allied target must have a readable danger forecast')
  const marks = interactionExports.attackPreviewMarks(outcome, { row: 0, column: 1 })
  assert(marks.some(({ position, text }) => position.column === 2 && text === 'NOYADE'), 'water destination must visibly announce allied drowning')
  assert(JSON.stringify(game) === before, 'danger preview must not commit the push')
  const result = choose(game, { row: 0, column: 0 }, { row: 0, column: 1 })
  assert(result.effect?.kind === 'attack' && result.effect.defeated && game.map[0][1].unit === null && game.map[0][2].unit === null, 'normal click must apply the announced allied drowning')
})

function match(distance: number): Game {
  const map: Cell[][] = Array.from({ length: 2 }, () => Array.from({ length: 7 }, () => ({ groundTypeID: 2, buildingID: 0, unit: null })))
  map[1][6].buildingID = 2
  map[0][0].unit = { unitID: 1, teamID: 0 }
  map[0][distance].unit = { unitID: 0, teamID: 1 }
  const game = createGame(map, () => 0)
  return game
}

function enemyHoverMatch(): Game {
  const map: Cell[][] = Array.from({ length: 5 }, () => Array.from({ length: 7 }, () => ({ groundTypeID: 2, buildingID: 0, unit: null })))
  map[4][6].buildingID = 2
  map[1][1].unit = { unitID: 0, teamID: 1 }
  map[1][2].unit = { unitID: 0, teamID: 0 }
  map[3][4].unit = { unitID: 1, teamID: 0 }
  return createGame(map, () => 0)
}

function hoverModel(game: Game, position: Position | null = { row: 1, column: 1 }) {
  const preview = (interactionExports as unknown as { enemyHoverPreview?: (game: Game, position: Position | null) => { text: string, summary: string } | null }).enemyHoverPreview
  assert(typeof preview === 'function', 'enemyHoverPreview must expose the hovered enemy outgoing forecast without friendly selection')
  return preview(game, position)
}

function enemyHover(game: Game, position: Position | null = { row: 1, column: 1 }): string {
  return hoverModel(game, position)?.text ?? ''
}

test('compact forecasts show damage, push, blocked collisions and KO without paragraphs', () => {
  const compact = (interactionExports as unknown as { compactAttackText?: (outcome: import('./game.js').AttackForecast) => string }).compactAttackText
  assert(typeof compact === 'function', 'compactAttackText must provide short forecast badges')
  const game = match(1), from = { row: 0, column: 0 }, to = { row: 0, column: 1 }
  game.map[0][0].unit!.unitID = 0
  assert(compact(boardPreview(game, from, to)!.outcome) === '−4 PV ↦', 'melee badge must show actual damage and push')
  game.map[0][0].unit!.unitID = 3
  assert(compact(boardPreview(game, from, to)!.outcome) === '0 PV ↦', 'pure push must not imply a damaging hit')
  game.map[0][2].buildingID = 1
  game.map[0][2].buildingHealth = 4
  assert(compact(boardPreview(game, from, to)!.outcome) === '−1 PV ↦× ✹+1', 'blocked push must expose collateral damage separately')
  game.map[0][0].unit!.unitID = 1
  game.map[0][1].unit!.health = 2
  assert(compact(boardPreview(game, from, to)!.outcome) === '−2 PV KO', 'lethal badge must use actual health loss, not base damage')
})

test('enemy compact summaries distinguish attack, miss, wait and cancellation', () => {
  const game = enemyHoverMatch()
  assert(hoverModel(game)?.summary === 'Cutter −4 PV ↦', 'enemy badge must name its target instead of its attacker')
  game.map[1][2].unit = null
  assert(hoverModel(game)?.summary === 'Raté', 'miss must have a short visible label')
  game.enemyIntents[0].offset = null
  assert(hoverModel(game)?.summary === 'Attente', 'waiting must not imply an attack')
  game.enemyIntents[0].offset = { row: -2, column: 0 }
  assert(hoverModel(game)?.summary === 'Hors carte', 'off-map attack must have a short visible label')
  game.enemyIntents = []
  assert(hoverModel(game)?.summary === 'Sans attaque', 'missing intentions must not retain stale damage')
})

test('enemy badge names building targets and a pure-push target introduced by an earlier attack', () => {
  const game = enemyHoverMatch()
  game.map[1][2].unit = null
  game.map[1][2].buildingID = 1
  game.map[1][2].buildingHealth = 4
  assert(hoverModel(game)?.summary === 'Maison −4 PV KO', 'house target must be named with actual damage')
  game.map[1][2].buildingID = 2
  assert(hoverModel(game)?.summary === 'Forteresse −4 PV KO', 'fortress target must be distinguished from a house')
  const pushed = enemyHoverMatch()
  const later = { unitID: 3 as const, teamID: 1 as const, health: 12, moved: false, attacked: false, shieldCharges: 0 }
  pushed.map[0][3].unit = later
  pushed.enemyIntents.push({ attacker: later, offset: { row: 1, column: 0 }, order: 2, resolved: false })
  assert(hoverModel(pushed, { row: 0, column: 3 })?.summary === 'Cutter 0 PV ↦', 'target name must come from the ordered forecast even when the planned cell is currently empty')
})

test('enemy preview names a house objective as the fortress shown on the map', () => {
  const game = enemyHoverMatch()
  game.map[1][2].unit = null
  game.map[1][2].buildingID = 1
  game.map[1][2].buildingHealth = 10
  game.mission.objective = 'defend-building-unlimited'
  game.mission.targetBuilding = { row: 1, column: 2 }
  const before = JSON.stringify(game)
  assert(hoverModel(game)?.summary === 'Forteresse −4 PV', 'objective target must match its fortress appearance')
  assert(JSON.stringify(game) === before, 'preview must not change the underlying building')
  game.mission.targetBuilding = { row: 4, column: 6 }
  assert(hoverModel(game)?.summary === 'Maison −4 PV', 'ordinary houses keep their own name')
  game.mission.targetBuilding = { row: 1, column: 2 }
  game.map[1][1].unit!.unitID = 1
  game.enemyIntents[0].offset = { row: 0, column: 4 }
  assert(hoverModel(game)?.summary === 'Forteresse −3 PV', 'intercepted shot names the actual objective hit')
})

test('enemy hover shows outgoing damage, target health and push without changing game state', () => {
  const game = enemyHoverMatch(), before = JSON.stringify(game)
  const text = enemyHover(game)
  assert(text.includes('Ennemi 2,2') && text.includes('vise 2,3'), 'hover must describe enemy attacker and its planned target')
  assert(text.includes('4 dégâts directs') && text.includes('PV 12 → 8') && text.includes('Poussée vers 2,4'), 'outgoing forecast must show direct damage, target HP and displacement')
  assert(JSON.stringify(game) === before, 'enemy hover must not mutate health, intentions, objectives or turn state')
  game.map[1][2].unit!.health = 5
  assert(enemyHover(game).includes('PV 5 → 1'), 'preview must refresh from the current board')
})

test('enemy hover distinguishes collision damage, building destruction and pure push', () => {
  const game = enemyHoverMatch()
  game.map[1][3].buildingID = 1
  game.map[1][3].buildingHealth = 1
  const blocked = enemyHover(game)
  assert(blocked.includes('4 dégâts directs') && blocked.includes('5 dégâts sur la cible') && blocked.includes('PV 12 → 7'), 'blocked melee includes direct plus collision target damage')
  assert(blocked.includes('collision : bâtiment en 2,4') && blocked.includes('PV 1 → 0') && blocked.includes('Défaite'), 'collateral building loss must be explicit')
  game.map[1][1].unit!.unitID = 3
  game.map[1][3].buildingID = 0
  game.map[1][3].buildingHealth = null
  const push = enemyHover(game)
  assert(push.includes('0 dégâts directs') && push.includes('0 dégâts sur la cible') && push.includes('PV 12 → 12') && push.includes('Poussée vers 2,4'), 'pure pushes must show unchanged HP without inventing damage')
  game.map[1][3].groundTypeID = 1
  assert(enemyHover(game).includes('noyade :') && enemyHover(game).includes('PV 12 → 0'), 'water death must be forecast as indirect damage')
})

test('enemy hover explains waiting, missing intentions, misses and off-map targets', () => {
  const game = enemyHoverMatch()
  game.enemyIntents[0].offset = null
  assert(enemyHover(game).includes('aucune attaque ce tour'), 'waiting enemies need an explanation')
  game.enemyIntents[0].offset = { row: 0, column: 1 }
  game.map[1][2].unit = null
  assert(enemyHover(game).includes('Raté') && !enemyHover(game).includes('PV 0 → 0'), 'empty targets must report a miss without fabricated health')
  game.enemyIntents[0].offset = { row: -2, column: 0 }
  assert(enemyHover(game).includes('hors carte'), 'off-map targets must be explained')
  game.enemyIntents = []
  assert(enemyHover(game).includes('aucune attaque prévue'), 'enemies without intentions must not retain old damage')
})

test('enemy hover preserves sequential damage and follows a later attacker moved by an earlier attack', () => {
  const game = enemyHoverMatch()
  const first = game.map[1][1].unit!
  first.unitID = 2
  const second = { unitID: 1 as const, teamID: 1 as const, health: 10, moved: false, attacked: false }
  game.map[0][2].unit = second
  game.enemyIntents.push({ attacker: second, offset: { row: 1, column: 0 }, order: 2, resolved: false })
  const before = JSON.stringify(game)
  assert(enemyHover(game, { row: 0, column: 2 }).includes('PV 10 → 7'), 'later attack must use health after the earlier 2-damage strike')
  assert(JSON.stringify(game) === before, 'sequential hover simulations must remain read-only')
  first.unitID = 0
  game.map[0][2].unit = null
  game.map[1][2].unit = second
  game.enemyIntents[1].offset = { row: 0, column: 1 }
  game.map[1][4].buildingID = 1
  game.map[1][4].buildingHealth = 4
  const moved = enemyHover(game, { row: 1, column: 2 })
  assert(moved.includes('#2 Ennemi 2,4 vise 2,5') && moved.includes('PV 4 → 1'), 'hover must match intent identity after an earlier strike moves the attacker')
  assert(moved.includes('Ennemi 2,3 actuellement') && moved.includes('attaque depuis 2,4 après les actions précédentes'), 'moved forecast must identify the hovered current cell and explain the future attack origin')
  second.health = 4
  assert(enemyHover(game, { row: 1, column: 2 }).includes('aucune attaque'), 'an enemy killed before its turn must not show a surviving attack')
})

test('enemy hover clears outside valid player-turn enemy inspection', () => {
  const game = enemyHoverMatch()
  for (const position of [null, { row: 0, column: 0 }, { row: 1, column: 2 }, { row: -1, column: 20 }]) {
    assert(enemyHover(game, position) === '', 'missing, empty, friendly and invalid cells clear enemy preview')
  }
  game.turn = 1
  assert(enemyHover(game) === '', 'enemy turn hides outgoing inspection')
  game.turn = 0
  game.winner = 0
  assert(enemyHover(game) === '', 'terminal games hide outgoing inspection')
})

test('battle result waits for playback and distinguishes victory and both defeats', () => {
  const battleResult = (interactionExports as unknown as { battleResult?: (game: Game, busy: boolean) => { label: string, detail: string } | null }).battleResult
  assert(typeof battleResult === 'function', 'battleResult must present terminal outcomes only after playback')
  const game = match(2)
  assert(battleResult(game, false) === null && battleResult(game, true) === null, 'active battles must hide the result panel')
  for (const [winner, reason, label, detail] of [[0, 'defense', 'Victoire', 'défendus'], [1, 'buildings', 'Défaite', 'bâtiments détruits'], [1, 'elimination', 'Défaite', 'unités alliées perdues']] as const) {
    game.winner = winner
    game.resultReason = reason
    assert(battleResult(game, true) === null, 'terminal combat must finish presentation before the result is shown')
    const result = battleResult(game, false)
    assert(result?.label === label && result.detail.includes(detail), 'result label and explanation must match the resolved outcome')
  }
})

type Preview = { label: string, text: string, outcome: import('./game.js').AttackForecast, marks: { position: Position, kind: string, text: string }[] }
function boardPreview(game: Game, selected: Position | null, target: Position | null): Preview | null {
  const preview = (interactionExports as unknown as { attackPreview?: (game: Game, selected: Position | null, target: Position | null) => Preview | null }).attackPreview
  assert(typeof preview === 'function', 'board preview must expose a shared forecast-derived model')
  return preview(game, selected, target)
}

test('board preview distinguishes damage, damage-and-push and push-only without mutation', () => {
  for (const [unitID, label, damage] of [[0, 'Dégâts + poussée', 4], [1, 'Dégâts seuls', 3], [2, 'Explosion de grenade', 2], [3, 'Poussée seule', 0]] as const) {
    const game = match(1)
    game.map[0][0].unit!.unitID = unitID
    const before = JSON.stringify(game)
    const preview = boardPreview(game, { row: 0, column: 0 }, { row: 0, column: 1 })!
    assert(preview.label === label && preview.text.includes(`${damage} dégâts ${unitID === 2 ? 'au centre' : 'directs'}`), 'unit capability must determine understandable outcome and damage type')
    assert(preview.marks[0].position.column === 1, 'target mark must stay on the hovered enemy')
    const destination = preview.marks.find(({ kind }) => kind === 'destination')
    assert((unitID === 0 || unitID === 3) ? destination?.position.column === 2 : !destination && !preview.outcome.push, 'only displacing actions can promise a landing cell')
    assert(JSON.stringify(game) === before, 'render model must not change any game state')
  }
})

test('board preview marks blocked collisions and lethal outcomes without a false landing cell', () => {
  const game = match(1)
  game.map[0][0].unit!.unitID = 3
  game.map[0][2].buildingID = 1
  game.map[0][2].buildingHealth = 1
  let preview = boardPreview(game, { row: 0, column: 0 }, { row: 0, column: 1 })!
  assert(preview.marks[0].kind === 'blocked' && preview.marks[0].position.column === 1, 'blocked enemy stays on its original cell')
  assert(!preview.marks.some(({ kind }) => kind === 'destination'), 'blocked destination must not be presented as a landing cell')
  assert(preview.marks.some(({ kind, position, text }) => kind === 'death' && position.column === 2 && text.includes('RUINE')), 'collateral building destruction must be marked')
  game.map[0][2].buildingID = 0
  game.map[0][2].buildingHealth = null
  game.map[0][2].groundTypeID = 1
  preview = boardPreview(game, { row: 0, column: 0 }, { row: 0, column: 1 })!
  assert(preview.marks.some(({ kind, position, text }) => kind === 'death' && position.column === 2 && text.includes('NOYADE')), 'water destination must show destruction')
  assert(!preview.marks.some(({ kind }) => kind === 'destination'), 'water death must never promise a surviving unit')
  game.map[0][0].unit!.unitID = 0
  game.map[0][1].unit!.health = 1
  preview = boardPreview(game, { row: 0, column: 0 }, { row: 0, column: 1 })!
  assert(preview.outcome.push === null && preview.marks.length === 1 && preview.marks[0].kind === 'death', 'direct lethal hit must not mark a push or destination')
})

test('board preview clears for absent selection, invalid targets, spent actions and finished matches', () => {
  const game = match(1), from = { row: 0, column: 0 }, to = { row: 0, column: 1 }
  assert(boardPreview(game, null, to) === null && boardPreview(game, from, null) === null, 'missing selection or target clears marks')
  assert(boardPreview(game, from, from) === null && boardPreview(game, to, from) === null, 'allied targets and enemy inspection have no attack preview')
  game.map[0][0].unit!.attacked = true
  assert(boardPreview(game, from, to) === null, 'spent action clears marks')
  game.map[0][0].unit!.attacked = false
  game.turn = 1
  assert(boardPreview(game, from, to) === null, 'enemy turn clears marks')
  game.turn = 0
  game.winner = 0
  assert(boardPreview(game, from, to) === null, 'finished match clears marks')
})

test('Pusher feedback names the push without a fake hit or miss', () => {
  const game = match(1)
  game.map[0][0].unit!.moved = true // Exercise this combat check in phase 2.
  game.map[0][0].unit!.unitID = 3
  const result = choose!(game, { row: 0, column: 0 }, { row: 0, column: 1 })
  assert(result.message.includes('pousse') && !result.message.includes('Raté') && !result.message.includes('impact :'), 'zero-damage push must be described as an effective push')
})

test('forecast text explains damage, remaining HP and defeat without changing selection or actions', () => {
  const preview = (interactionExports as unknown as { attackPreviewText?: (game: Game, selected: Position | null, target: Position | null) => string }).attackPreviewText
  assert(typeof preview === 'function', 'attackPreviewText must describe legal attack consequences')
  const game = match(3)
  game.map[0][0].unit!.moved = true // Exercise this combat check in phase 2.
  const selected = { row: 0, column: 0 }
  const target = { row: 0, column: 3 }
  const before = JSON.stringify(game)
  const text = preview(game, selected, target)
  assert(text.includes('3 dégâts') && text.includes('12 → 9'), 'forecast must report damage and current/resulting health')
  assert(JSON.stringify(game) === before && selected.column === 0, 'preview must not spend actions or alter selection')
  game.map[0][3].unit!.health = 2
  const lethal = preview(game, selected, target)
  assert(lethal.includes('2 dégâts') && lethal.includes('2 → 0') && lethal.includes('Défaite'), 'lethal preview must clamp health and identify defeat')
  assert(typeof choose === 'function', 'chooseCell must handle the forecasted attack')
  const hit = choose(game, selected, target)
  assert(hit.effect?.kind === 'attack' && hit.effect.damage === 2 && hit.effect.defeated, 'committed feedback must match forecasted damage and defeat')
  assert(preview(game, selected, target) === '', 'finished attacks must clear forecasts')
})

test('forecast text clears for invalid targets, deselection, used attacks and turn changes', () => {
  const preview = (interactionExports as unknown as { attackPreviewText?: (game: Game, selected: Position | null, target: Position | null) => string }).attackPreviewText
  assert(typeof preview === 'function', 'attackPreviewText must describe legal attack consequences')
  const game = match(3)
  const selected = { row: 0, column: 0 }
  const target = { row: 0, column: 3 }
  assert(preview(game, null, target) === '' && preview(game, selected, null) === '', 'missing selection or target must clear the text')
  assert(preview(game, target, selected) === '' && preview(game, selected, selected) === '' && preview(game, selected, { row: 0, column: 99 }) === '', 'enemy selection, friendly or empty targets must clear the text')
  game.map[0][0].unit!.attacked = true
  assert(preview(game, selected, target) === '', 'spent attack must clear the text')
  game.map[0][0].unit!.attacked = false
  assert(endTurn(game) && preview(game, selected, target) === '', 'enemy turn must clear the forecast')
  game.turn = 0
  game.winner = 1
  assert(preview(game, selected, target) === '', 'terminal result must clear the forecast')
})

test('mission feedback identifies defense victory, building loss and squad loss', () => {
  for (const [winner, reason, text] of [[0, 'defense', 'bâtiments défendus'], [1, 'buildings', 'bâtiments détruits'], [1, 'elimination', 'unités alliées perdues']] as const) {
    const game = match(3)
    game.winner = winner
    game.resultReason = reason
    const feedback = interactionExports.liveFeedback(game, '')
    assert(feedback.includes(text) && feedback.includes('nouvelle partie'), 'result must explain defense outcome and restart')
  }
})

test('player movement animation crosses an ally without moving or selecting it', () => {
  assert(typeof choose === 'function', 'chooseCell must handle player interaction')
  const game = match(6)
  game.map[0][1].unit = { unitID: 0, teamID: 0, health: 12, moved: true, attacked: true }
  const ally = game.map[0][1].unit
  const result = choose(game, { row: 0, column: 0 }, { row: 0, column: 2 })
  assert(result.effect?.kind === 'move', 'move beyond an ally must produce animation')
  assert(JSON.stringify(result.effect.path) === JSON.stringify([{ row: 0, column: 1 }, { row: 0, column: 2 }]), 'animation must include crossed ally cell')
  assert(result.selected?.column === 2 && game.map[0][2].unit?.moved === true, 'selection must follow moving unit')
  assert(game.map[0][1].unit === ally && ally.moved && ally.attacked, 'animation must preserve crossed ally')
})

test('selecting a legal enemy attacks once and reports actual damage and defeat', () => {
  assert(typeof choose === 'function', 'chooseCell must handle player interaction')
  const game = match(3)
  game.map[0][0].unit!.moved = true // Exercise this combat check in phase 2.
  game.map[0][3].unit!.health = 2
  const result = choose(game, { row: 0, column: 0 }, { row: 0, column: 3 })
  assert(result.effect?.kind === 'attack' && result.effect.damage === 2 && result.effect.defeated, 'attack effect must report damage and defeat')
  assert(game.map[0][3].unit === null && game.winner === 0, 'final enemy death should immediately win survival')
  assert(result.selected?.column === 0 && game.map[0][0].unit?.attacked === true, 'attacker stays selected and spends its attack')
})

test('a normal enemy choice inspects when no legal friendly attack exists', () => {
  assert(typeof choose === 'function', 'chooseCell must handle player interaction')
  for (const scenario of ['none', 'out of range', 'spent']) {
    const game = match(scenario === 'out of range' ? 5 : 3)
    if (scenario === 'spent') game.map[0][0].unit!.attacked = true
    if (scenario === 'out of range') game.map[0][0].unit!.unitID = 0
    const selected = scenario === 'none' ? null : { row: 0, column: 0 }
    const to = { row: 0, column: scenario === 'out of range' ? 5 : 3 }
    const before = JSON.stringify(game)
    const result = choose(game, selected, to)
    assert(result.selected?.column === to.column && result.effect === null, `${scenario} should inspect without a failure effect`)
    assert(JSON.stringify(game) === before, `${scenario} inspection must not mutate state`)
  }
})

test('an ordinary click on an empty cell clears enemy inspection without changing the match', () => {
  assert(typeof choose === 'function', 'chooseCell must handle player interaction')
  const game = match(5)
  const before = JSON.stringify(game)
  for (const column of [1, 4, 6]) {
    const result = choose(game, { row: 0, column: 5 }, { row: 0, column }, false, true)
    assert(result.selected === null, `empty cell ${column} must clear enemy inspection`)
    assert(result.effect === null && JSON.stringify(game) === before, 'deselection must not change the match')
  }
})

test('enemy inspection keeps keyboard and explicit attack behavior', () => {
  assert(typeof choose === 'function', 'chooseCell must handle player interaction')
  const game = match(5)
  const enemy = { row: 0, column: 5 }
  const empty = { row: 0, column: 1 }
  const before = JSON.stringify(game)
  const keyboard = choose(game, enemy, empty)
  assert(keyboard.selected?.column === 5, 'keyboard activation must keep enemy inspection')
  const attack = choose(game, enemy, empty, true, true)
  assert(attack.selected?.column === 5 && attack.effect?.kind === 'failure', 'explicit attack must retain its prior failure behavior')
  const outside = choose(game, enemy, { row: -1, column: 1 }, false, true)
  assert(outside.selected?.column === 5, 'an out-of-bounds position must retain inspection')
  assert(JSON.stringify(game) === before, 'these interactions must not change the match')
})

test('ordinary clicks still select other units and perform valid friendly actions', () => {
  assert(typeof choose === 'function', 'chooseCell must handle player interaction')
  const game = match(3)
  let result = choose(game, { row: 0, column: 3 }, { row: 0, column: 0 }, false, true)
  assert(result.selected?.column === 0, 'a friendly unit must replace enemy inspection')
  result = choose(game, result.selected, { row: 0, column: 1 }, false, true)
  assert(result.effect?.kind === 'move' && result.selected?.column === 1, 'a legal friendly move before attacking must still work')
  result = choose(game, result.selected, { row: 0, column: 3 }, false, true)
  assert(result.effect?.kind === 'attack' && game.map[0][1].unit?.attacked === true, 'a legal attack must still take precedence after moving')

  const other = match(5)
  other.map[0][4].unit = { ...other.map[0][5].unit! }
  const replacement = choose(other, { row: 0, column: 5 }, { row: 0, column: 4 }, false, true)
  assert(replacement.selected?.column === 4 && replacement.effect === null, 'another enemy must replace the inspected unit')
})

test('an attacking friendly cannot move afterward but can select or deselect', () => {
  assert(typeof choose === 'function', 'chooseCell must handle player interaction')
  const game = match(3)
  game.map[0][0].unit!.moved = true // Exercise this combat check in phase 2.
  let result = choose(game, null, { row: 0, column: 0 })
  assert(result.selected?.column === 0, 'friendly choice must select unit')
  result = choose(game, result.selected, { row: 0, column: 3 })
  result = choose(game, result.selected, { row: 0, column: 1 })
  assert(result.effect === null && game.map[0][0].unit?.moved === true && game.map[0][1].unit === null, 'attacker cannot move after its attack')
  result = choose(game, result.selected, { row: 0, column: 0 })
  result = choose(game, result.selected, { row: 0, column: 0 })
  assert(result.selected === null, 'choosing selected friendly unit must deselect it')
})

test('ordinary clicks on invalid empty cells deselect a friendly unit without changing the match', () => {
  assert(typeof choose === 'function', 'chooseCell must handle player interaction')
  for (const scenario of ['out of range', 'blocked', 'already moved']) {
    const game = match(5)
    if (scenario === 'blocked') game.map[0][1].groundTypeID = 4
    if (scenario === 'already moved') game.map[0][0].unit!.moved = true
    const to = { row: 0, column: scenario === 'out of range' ? 4 : 1 }
    const before = JSON.stringify(game)
    const result = choose(game, { row: 0, column: 0 }, to)
    assert(result.selected === null, `${scenario} must deselect the friendly unit`)
    assert(result.effect === null && JSON.stringify(game) === before, `${scenario} must not change the match`)
  }
})

test('a player move exposes its legal route for movement animation', () => {
  assert(typeof choose === 'function', 'chooseCell must handle player interaction')
  const map: Cell[][] = Array.from({ length: 3 }, () => Array.from({ length: 5 }, () => ({ groundTypeID: 2, buildingID: 0, unit: null })))
  map[1][0].unit = { unitID: 0, teamID: 0 }
  map[1][1].groundTypeID = 4
  map[2][4].buildingID = 1
  map[1][4].unit = { unitID: 0, teamID: 1 }
  const game = createGame(map)
  const result = choose(game, { row: 1, column: 0 }, { row: 0, column: 2 })
  assert(result.effect?.kind === 'move', 'successful movement must provide an animation')
  assert(JSON.stringify(result.effect.path) === JSON.stringify([{ row: 0, column: 0 }, { row: 0, column: 1 }, { row: 0, column: 2 }]), 'animation must follow the legal path around the mountain')
  assert(game.map[0][2].unit?.moved === true && result.selected?.column === 2, 'movement and selection must update once')
})

test('an explicit invalid attack reports a reason without damage or spending an action', () => {
  assert(typeof choose === 'function', 'chooseCell must handle player interaction')
  const game = match(5)
  game.map[0][0].unit!.moved = true // Exercise this combat check in phase 2.
  game.map[0][0].unit!.unitID = 0
  const before = JSON.stringify(game)
  const result = choose(game, { row: 0, column: 0 }, { row: 0, column: 5 }, true)
  assert(result.effect?.kind === 'failure' && result.effect.reason.length > 0, 'invalid attack needs a reason and distinct effect')
  assert(JSON.stringify(game) === before, 'invalid attack must not cause damage or spend an action')
  assert(result.selected?.column === 0, 'invalid attempt should retain friendly selection')
})

test('live feedback includes match results and a way to restart', () => {
  const liveFeedback = (interactionExports as unknown as { liveFeedback?: (game: Game, message: string) => string }).liveFeedback
  assert(typeof liveFeedback === 'function', 'liveFeedback must announce match results')
  const game = match(3)
  assert(liveFeedback(game, 'Action complete.') === 'Action complete.', 'ongoing turns should retain the action message')
  for (const [winner, result] of [[0, 'Victoire'], [1, 'Défaite']] as const) {
    game.winner = winner
    const message = liveFeedback(game, 'Action complete.')
    assert(message.includes(result) && message.includes('nouvelle partie'), `${winner} result and restart must be announced`)
  }
})

test('attack preview and committed feedback explain a water push', () => {
  const game = match(1)
  game.map[0][0].unit!.moved = true // Exercise this combat check in phase 2.
  game.map[0][0].unit!.unitID = 0
  game.map[0][2].groundTypeID = 1
  const text = interactionExports.attackPreviewText(game, { row: 0, column: 0 }, { row: 0, column: 1 })
  assert(text.includes('noyade') && text.includes('1,3') && text.includes('12 → 0'), 'preview must explain destination, drowning and resulting HP')
  assert(typeof choose === 'function', 'chooseCell must handle attack')
  const result = choose(game, { row: 0, column: 0 }, { row: 0, column: 1 })
  assert(result.message.includes('noyade') && result.message.includes('1,3') && result.effect?.kind === 'attack' && result.effect.defeated, 'committed feedback must include water consequence')
  const effect = result.effect as unknown as { from?: Position, outcome?: import('./game.js').AttackForecast }
  assert(effect.from?.column === 0 && effect.outcome?.effects.map(({ cause }) => cause).join(',') === 'hit,water', 'view must receive the attack origin and committed causal events')
  assert(effect.outcome?.push?.to.column === 2 && game.map[0][2].unit === null, 'visual destination must match actual resolved water push')
})

test('collateral previews identify building or same-camp enemy collision damage', () => {
  for (const building of [false, true]) {
    const game = match(1)
    game.map[0][0].unit!.unitID = 0
    if (building) {
      game.map[0][2].buildingID = 1
      game.map[0][2].buildingHealth = 2
    } else game.map[0][2].unit = { unitID: 0, teamID: 1, health: 12, moved: false, attacked: false }
    const text = interactionExports.attackPreviewText(game, { row: 0, column: 0 }, { row: 0, column: 1 })
    assert(text.includes('collision') && text.includes(building ? 'bâtiment' : 'unité ennemie') && text.includes(building ? '2 → 1' : '12 → 11'), 'preview must disclose collateral damage and identity')
  }
})

test('enemy intent and mission text explain exact targets, order and survival objective', () => {
  const helpers = interactionExports as unknown as { enemyIntentText?: (preview: import('./game.js').EnemyAttackPreview) => string, missionText?: (game: Game) => string }
  assert(typeof helpers.enemyIntentText === 'function' && typeof helpers.missionText === 'function', 'HUD text helpers must expose intent and defense rules')
  const game = match(3)
  const text = helpers.enemyIntentText({ order: 2, from: { row: 0, column: 3 }, to: { row: 0, column: 4 }, status: 'attack', target: { unitID: null, buildingID: 2 }, outcome: {
    damage: 4, remainingHealth: 2, defeated: false, push: null,
    effects: [{ position: { row: 0, column: 4 }, unit: null, target: 'building', team: null, cause: 'hit', damage: 4, remainingHealth: 2, defeated: false }],
  } })
  assert(text.includes('#2') && text.includes('1,4') && text.includes('1,5') && text.includes('bâtiment') && text.includes('4 dégâts'), 'intent must identify order, origin, destination and building damage')
  const mission = helpers.missionText(game)
  assert(mission.includes('Survie — Tour 1 / 10') && interactionExports.missionObjective(game).includes('1 bâtiment'), 'mission must show type, current turn, duration and objective')
})

test('survival countdown includes current turn, warns a full turn ahead and ends cleanly', () => {
  const helpers = interactionExports as unknown as {
    missionCountdowns?: (game: Game) => { end: string, wave: string, announcement: string, imminent: boolean, ending: boolean } | null
  }
  assert(typeof helpers.missionCountdowns === 'function', 'mission countdowns must expose permanent survival information')
  const game = match(3)
  game.playerTurn = 4
  game.completedRounds = 3
  game.mission.nextWaveTurn = 7
  let countdown = helpers.missionCountdowns(game)!
  assert(countdown.end === 'Fin de partie : 7 tours restants' && countdown.wave === 'Prochaine vague : dans 3 tours', 'countdowns must match requested turn-4 example')
  game.playerTurn = 6
  game.mission.spawns = [{ position: { row: 1, column: 2 }, unitID: 0 }, { position: { row: 1, column: 3 }, unitID: 1 }]
  countdown = helpers.missionCountdowns(game)!
  assert(countdown.imminent && countdown.wave === 'Prochaine vague : dans 1 tour' && countdown.announcement.includes('Renforts au prochain tour : 2 ennemis') && countdown.announcement.includes('1 PV'), 'imminent wave must show numeric countdown, count and blocking cost')
  game.playerTurn = 10
  game.completedRounds = 9
  game.mission.nextWaveTurn = null
  game.mission.spawns = []
  countdown = helpers.missionCountdowns(game)!
  assert(countdown.end === 'Fin de partie : 1 tour restant' && countdown.ending && countdown.wave === '', 'keep the last playable turn deadline and remove the cancelled wave countdown')
  game.winner = 0
  assert(helpers.missionCountdowns(game) === null, 'no countdown or announcement after result')
})

test('escort HUD explains the delayed first reinforcements and recurring waves without a deadline', () => {
  const game = match(6)
  game.mission = { kind: 'elimination', objective: 'escort', turnLimit: null, nextWaveTurn: null, spawns: [], escortActive: false }
  assert(interactionExports.missionCountdowns(game) === null, 'no reinforcement countdown before dialogue')
  game.mission.escortActive = true
  let countdown = interactionExports.missionCountdowns(game)
  assert(countdown !== null && countdown.wave === 'Premiers renforts : un tour après le premier déplacement', 'dialogue announces the first movement trigger and its warning turn')
  assert(!countdown.ending && !countdown.end.includes('Fin de partie'), 'escort has no survival deadline')
  game.mission.nextWaveTurn = game.playerTurn + 5
  countdown = interactionExports.missionCountdowns(game)!
  assert(countdown.wave === 'Prochaine vague : dans 5 tours', 'next wave countdown follows the real mission clock')
  game.playerTurn += 4
  game.mission.spawns = [{ position: { row: 0, column: 5 }, unitID: 2 }]
  countdown = interactionExports.missionCountdowns(game)!
  assert(countdown.imminent && countdown.announcement.includes('1 ennemi') && countdown.announcement.includes('1 PV'), 'existing count and spawn-block warning remain available')
  game.winner = 0
  assert(interactionExports.missionCountdowns(game) === null, 'terminal escort hides reinforcement countdown')
})

test('mission heading separates difficulty and complete turn values for timed and unlimited missions', () => {
  const heading = (interactionExports as unknown as { missionHeading?: (game: Game) => { title: string, difficulty: string | null, unlimited: boolean, turn: string } }).missionHeading
  assert(typeof heading === 'function', 'mission heading must expose structured fields without parsing its text')
  const game = match(3)
  Object.assign(game.mission, { objective: 'defend-civilians-unlimited', turnLimit: null })
  game.playerTurn = 103
  for (const [difficulty, label] of [[1, 'Facile'], [2, 'Moyen'], [3, 'Difficile']] as const) {
    game.mission.difficulty = difficulty
    const info = heading(game)
    assert(info.title === 'Protéger les civils' && info.difficulty === label && info.unlimited && info.turn === 'Tour 103', 'unlimited civilian mission must retain title, real difficulty and unbroken turn')
  }
  Object.assign(game.mission, { objective: 'defend-building-timed', difficulty: 1, turnLimit: 15 })
  game.playerTurn = 7
  assert(!heading(game).unlimited && heading(game).turn === 'Tour 7 / 15', 'timed mission keeps its exact turn limit')
  game.mission = { kind: 'elimination', turnLimit: null, nextWaveTurn: null, spawns: [] }
  assert(heading(game).title === 'Élimination' && heading(game).difficulty === null && heading(game).turn === 'Tour 7', 'legacy Test mission has no invented difficulty')
})

test('elimination HUD shows unlimited objective/current turn with no survival countdowns', () => {
  const game = match(3)
  game.mission = { kind: 'elimination', turnLimit: null, nextWaveTurn: null, spawns: [] }
  game.playerTurn = 31
  const text = interactionExports.missionText(game)
  assert(text.includes('Élimination — Sans limite de tours') && text.includes('Tour 31') && interactionExports.missionObjective(game).includes('tous les ennemis'), 'unlimited mission objective and current turn must remain visible')
  const helpers = interactionExports as unknown as { missionCountdowns?: (game: Game) => unknown }
  assert(helpers.missionCountdowns?.(game) === null, 'elimination must have no survival counters')
  game.winner = 0
  game.resultReason = 'elimination'
  assert(interactionExports.matchStatus(game).includes('tous les ennemis éliminés'), 'elimination victory must describe its own objective')
})

test('keyboard preview reading retains its target until focus leaves the preview', () => {
  const target = (interactionExports as unknown as { attackPreviewTarget?: (hovered: Position | null, focused: Position | null, previous: Position | null, reading: boolean) => Position | null }).attackPreviewTarget
  assert(typeof target === 'function', 'preview target selection must support keyboard reading')
  const previous = { row: 0, column: 3 }
  assert(target(null, null, previous, true) === previous, 'moving focus from tile into consequences must preserve readable forecast')
  assert(target(null, null, previous, false) === null, 'leaving both tile and preview must clear stale forecast')
  const next = { row: 1, column: 4 }
  assert(target(null, next, previous, false) === next && target(next, previous, null, false) === next, 'normal focus and pointer navigation must still update target')
})

test('direct-fire preview and committed presentation identify the real allied blocker', () => {
  const game = match(3)
  game.map[0][0].unit!.moved = true
  game.map[0][1].unit = { unitID: 0, teamID: 0, health: 5, moved: false, attacked: false }
  const selected = { row: 0, column: 0 }, target = { row: 0, column: 3 }
  const preview = interactionExports.attackPreview(game, selected, target)!
  assert(preview.marks[0].position.column === 1 && preview.text.includes('PV 5 → 2'), 'preview must mark blocker and its actual health, not the unharmed target')
  const result = interactionExports.chooseCell(game, selected, target)
  assert(result.effect?.kind === 'attack' && result.effect.position.column === 1, 'presentation must stop at the real impact')
})

test('grenade player preview exposes the cross and all allied and building damage without mutation', () => {
  const game = match(3)
  game.map[0][0].unit!.unitID = 2
  game.map[0][2].unit = { unitID: 0, teamID: 0, health: 12, moved: false, attacked: false }
  game.map[0][2].buildingID = 1
  game.map[0][2].buildingHealth = 4
  const before = JSON.stringify(game)
  const preview = interactionExports.attackPreview(game, { row: 0, column: 0 }, { row: 0, column: 3 })!
  assert(preview.outcome.blast?.length === 4, 'board edge must clip actual preview area')
  const collateral = preview.marks.find(({ position }) => position.column === 2)
  assert(collateral !== undefined && collateral.text.includes('ALLIÉ') && collateral.text.includes('⌂'), 'preview must reveal both allied and building damage on a stacked cell')
  assert(preview.text.includes('4 dégâts au total') && preview.text.includes('1 dégât adjacent') && !preview.text.includes('dégâts directs'), 'grenade text must sum center and weaker adjacent hits without a separate direct hit')
  assert(JSON.stringify(game) === before, 'preview must not consume actions or apply damage')
  assert(interactionExports.attackPreview(game, null, { row: 0, column: 3 }) === null, 'no selected launcher means no player blast forecast')
})

test('enemy grenade text sums all blast victims without inventing direct damage', () => {
  const game = enemyHoverMatch()
  game.map[1][1].unit!.unitID = 2
  const preview = interactionExports.enemyHoverPreview(game, { row: 1, column: 1 })!
  assert(preview.text.includes('3 dégâts au total') && preview.text.includes('2 dégâts au centre') && preview.text.includes('1 dégât adjacent') && !preview.text.includes('dégâts directs'), 'enemy forecast must count full target damage and weaker nearby launcher damage')
})

test('board damage labels include the full health loss when a hit pushes a unit into water', () => {
  const game = match(1)
  game.map[0][0].unit!.unitID = 0
  game.map[0][2].groundTypeID = 1
  const before = JSON.stringify(game)
  const preview = interactionExports.attackPreview(game, { row: 0, column: 0 }, { row: 0, column: 1 })!
  assert(preview.marks[0].text.includes('−12 PV'), 'unit label must include the hit and remaining health lost to drowning')
  assert(preview.marks.some(({ position, text }) => position.column === 2 && text === 'NOYADE'), 'water destination must retain its displacement cue')
  assert(JSON.stringify(game) === before, 'complete damage labels must not apply forecast damage')
})

test('enemy attack marks show all actual blast victims including stacked units and buildings', () => {
  const marks = (interactionExports as unknown as { attackPreviewMarks?: (outcome: import('./game.js').AttackForecast, target: Position) => Preview['marks'] }).attackPreviewMarks
  assert(typeof marks === 'function', 'enemy and player previews need the shared forecast mark presentation')
  const game = enemyHoverMatch()
  game.map[1][1].unit!.unitID = 2
  game.map[1][2].buildingID = 1
  game.map[1][2].buildingHealth = 4
  const before = JSON.stringify(game)
  const plans = importGamePreviews(game)
  const preview = plans[0]
  const labels = marks(preview.outcome!, preview.to!)
  assert(labels.length === 2, 'only occupied damaged cells need labels')
  assert(labels.find(({ position }) => position.column === 1)?.text === 'ENNEMI −1', 'grenade launcher must display its own splash damage')
  assert(labels.find(({ position }) => position.column === 2)?.text === 'ALLIÉ −2\n⌂ −2', 'stacked player and building must show separate exact damage values')
  assert(JSON.stringify(game) === before, 'enemy damage presentation must not mutate the match')
})

test('interception warning model identifies only an allied unit before the intended direct-shot target', () => {
  const game = match(3), selected = { row: 0, column: 0 }, target = { row: 0, column: 3 }
  const intercept = () => (interactionExports.attackPreview(game, selected, target) as ReturnType<typeof interactionExports.attackPreview> & { interception?: Position | null })?.interception
  game.map[0][1].unit = { unitID: 0, teamID: 0, health: 5, moved: false, attacked: false }
  assert(intercept()?.column === 1, 'friendly blocker must be returned as the warning location')
  game.map[0][1].unit = null
  assert(intercept() === null, 'clear shot must have no warning')
  game.map[0][1].groundTypeID = 4
  assert(intercept() === null, 'terrain obstruction must not be described as friendly fire')
  game.map[0][1].groundTypeID = 2
  game.map[0][1].buildingID = 1
  game.map[0][1].buildingHealth = 4
  assert(intercept() === null, 'building obstruction must not be described as an allied unit')
})

test('later enemy damage stays anchored to the current unit after an earlier forecast push', () => {
  const game = enemyHoverMatch()
  const shooter = { unitID: 1 as const, teamID: 1 as const, health: 10, moved: false, attacked: false }
  game.map[0][3].unit = shooter
  game.enemyIntents.push({ attacker: shooter, offset: { row: 1, column: 0 }, order: 2, resolved: false })
  const before = JSON.stringify(game)
  const later = importGamePreviews(game)[1]
  const marks = interactionExports.attackPreviewMarks(later.outcome!, later.to!, later.unitPositions)
  assert(marks.some(({ position, text }) => position.row === 1 && position.column === 2 && text.includes('−3 PV')), 'later shot must label the ally at its current position before the predicted push')
  assert(!marks.some(({ position }) => position.row === 1 && position.column === 3), 'currently empty future impact must not receive a damage badge')
  assert(JSON.stringify(game) === before, 'tracking the current victim must not move or damage real units')
})

test('sequential zero-damage pushes keep badges on the current recipient for both factions', () => {
  for (const teamID of [0, 1] as const) {
    const map: Cell[][] = Array.from({ length: 6 }, () => Array.from({ length: 7 }, () => ({ groundTypeID: 2, buildingID: 0, unit: null })))
    map[5][6].buildingID = 2
    map[1][1].unit = { unitID: 3, teamID: 1 }
    map[2][3].unit = { unitID: 3, teamID: 1 }
    map[1][2].unit = { unitID: 0, teamID }
    map[5][5].unit = { unitID: 0, teamID: 0 }
    const game = createGame(map, () => 0)
    if (teamID === 1) for (const intent of game.enemyIntents) {
      intent.offset = intent.attacker === game.map[1][1].unit ? { row: 0, column: 1 }
        : intent.attacker === game.map[2][3].unit ? { row: -1, column: 0 } : null
    }
    const before = JSON.stringify(game)
    const later = importGamePreviews(game).find(({ from }) => from.row === 2 && from.column === 3)!
    assert(later.outcome?.effects.length === 0 && later.outcome.push?.to.row === 0, 'fixture must exercise a second safe push with no damage effects')
    const marks = interactionExports.attackPreviewMarks(later.outcome, later.to!, later.unitPositions, later.targetPosition)
    assert(marks.some(({ position, kind }) => position.row === 1 && position.column === 2 && kind === 'target'), 'second PUSH badge must identify the recipient still visible at its current origin')
    assert(!marks.some(({ position, kind }) => position.row === 1 && position.column === 3 && kind === 'target'), 'future empty impact must not receive the second target badge')
    assert(marks.some(({ position, kind }) => position.row === 0 && position.column === 3 && kind === 'destination'), 'projected landing must retain its actual future coordinate')
    assert(JSON.stringify(game) === before, 'identity tracking must leave live state unchanged')
  }
})

function movePreview(game: Game, selected: Position | null, destination: Position | null) {
  const preview = (interactionExports as unknown as { movementPreview?: (game: Game, selected: Position | null, destination: Position | null) => { from: Position, to: Position, path: Position[] } | null }).movementPreview
  assert(typeof preview === 'function', 'movementPreview must expose a read-only player destination preview')
  return preview(game, selected, destination)
}

test('movement preview returns the selected unit route without changing gameplay', () => {
  for (const unitID of [0, 1, 2, 3, 4] as const) {
    const game = match(6), from = { row: 0, column: 0 }, to = { row: 0, column: 2 }
    game.map[0][0].unit!.unitID = unitID
    const before = JSON.stringify(game)
    const preview = movePreview(game, from, to)
    assert(preview?.from.column === 0 && preview.to.column === 2 && preview.path.length === 2, 'every player unit needs its real origin and valid route')
    assert(JSON.stringify(game) === before, 'preview must not move units, spend movement, or change undo history')
    assert(movePreview(game, from, { row: 1, column: 0 })?.to.row === 1, 'changing candidate must update the returned destination')
    assert(movePreview(game, from, null) === null, 'cancelling the candidate must remove the preview')
  }
})

test('movement preview rejects unavailable units and invalid destinations', () => {
  const game = match(6), from = { row: 0, column: 0 }, to = { row: 0, column: 1 }
  assert(movePreview(game, null, to) === null, 'no selection means no ghost')
  assert(movePreview(game, { row: 0, column: 6 }, to) === null, 'enemy inspection must not create a player ghost')
  assert(movePreview(game, from, from) === null, 'the actual cell is not a destination preview')
  assert(movePreview(game, from, { row: 0, column: 5 }) === null, 'out-of-range cells must not look valid')
  game.map[0][0].unit!.moved = true
  assert(movePreview(game, from, to) === null, 'already moved unit cannot preview another move')
  game.map[0][0].unit!.attacked = true
  assert(movePreview(game, from, to) === null, 'acted unit cannot preview another move')
  game.map[0][0].unit!.attacked = false
  game.turn = 1
  assert(movePreview(game, from, to) === null, 'enemy turn must suppress player movement previews')
  game.turn = 0
  game.winner = 0
  assert(movePreview(game, from, to) === null, 'finished battle must suppress movement previews')
})

test('movement preview permits an intact building destination without moving its contents', () => {
  const game = match(6), from = { row: 0, column: 0 }, to = { row: 0, column: 1 }
  game.map[0][1].buildingID = 1
  game.map[0][1].buildingHealth = 4
  const before = JSON.stringify(game)
  assert(movePreview(game, from, to)?.to.column === 1, 'player can preview entering an intact grass building')
  assert(JSON.stringify(game) === before, 'building health and unit placement remain unchanged')
  game.map[0][1].unit = { unitID: 0, teamID: 0, health: 12, moved: false, attacked: false }
  assert(movePreview(game, from, to) === null, 'occupied building cannot be a preview destination')
})

test('final BOSS announces arena timing, collision rule and terminal victory', () => {
  const game = createBalancedGame(match(6).map, () => 0, true, 'boss')
  assert(interactionExports.missionObjective(game).includes('50/50 PV'), 'BOSS objective exposes actual health')
  assert(interactionExports.missionHeading(game).difficulty === null, 'final BOSS has no selectable difficulty')
  const countdown = interactionExports.missionCountdowns(game)
  assert(countdown !== null && countdown.end.includes('2') && countdown.wave.includes('1 PV'), 'arena countdown shows first collapse and destroyed-cell push collision damage')
  game.mission.arena!.threatened = [{ row: 0, column: 0 }]
  assert(interactionExports.missionCountdowns(game)!.announcement.includes('1 case'), 'announced endangered cells remain explicit')
  game.winner = 0
  game.resultReason = 'objective'
  assert(interactionExports.matchStatus(game) === 'Victoire — BOSS détruit · campagne terminée', 'final victory names the BOSS and ends the campaign')
})

test('BOSS intent names the selected reused mini-boss weapon and destroyed cells remain inspectable', () => {
  const game = createBalancedGame(match(6).map, () => 0, true, 'boss')
  const boss = game.map.flat().find(cell => cell.unit?.unitID === 10)!.unit!
  for (const [attack, name] of [[7, 'Cutter'], [8, 'Rifle'], [9, 'Grenade']] as const) {
    boss.bossAttack = attack
    assert(interactionExports.unitEffectsText(boss).includes(name), 'BOSS status identifies its current weapon')
    const text = interactionExports.enemyIntentText({ order: 1, from: { row: 0, column: 4 }, to: null, status: 'wait', outcome: null, target: null }, boss)
    assert(text.includes(`BOSS · attaque ${name}`), 'accessible intentions identify the reused weapon even while waiting')
  }
  game.map[0][1].destroyed = true
  const before = JSON.stringify(game)
  const choice = interactionExports.chooseCell(game, { row: 0, column: 0 }, { row: 0, column: 1 })
  assert(choice.message.includes('Case détruite') && choice.message.includes('1 PV'), 'inspecting a destroyed tile explains the blocked push and damage')
  assert(choice.effect === null && JSON.stringify(game) === before, 'inspection does not spend an action or enter destroyed terrain')
})

test('a legal grenade forecast targeting destroyed terrain remains executable through player interaction', () => {
  const game = match(6)
  const from = { row: 0, column: 0 }, target = { row: 0, column: 1 }
  const player = game.map[0][0].unit!
  player.unitID = 2
  game.map[0][1].destroyed = true
  game.map[0][1].groundTypeID = 0
  game.map[0][2].unit = game.map[0][6].unit
  game.map[0][6].unit = null
  const enemy = game.map[0][2].unit!
  const health = enemy.health
  assert(interactionExports.chooseCell(game, from, target).effect === null && !player.moved, 'movement into the void stays blocked')
  player.moved = true
  assert(attackForecast(game, from, target) !== null, 'grenade preview permits an explosion centered on the void')
  const choice = interactionExports.chooseCell(game, from, target, true)
  assert(choice.effect?.kind === 'attack' && player.attacked && enemy.health === health - 1, 'the same legal explosion executes and hits adjacent enemies')
})
