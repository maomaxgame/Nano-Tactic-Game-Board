import type { Cell, TeamID } from './map.js'

export const UNIT_STATS = [
  { name: 'Close combat', health: 12, damage: 4, range: 1 },
  { name: 'Medium range', health: 10, damage: 3, range: 3 },
  { name: 'Long range', health: 8, damage: 2, range: 5 },
] as const

export const PLAYER_TURN_LIMIT = 8

export type Position = { row: number, column: number }
export type GameUnit = NonNullable<Cell['unit']> & { health: number, moved: boolean, attacked: boolean }
export type GameCell = Omit<Cell, 'unit'> & { unit: GameUnit | null }
export type Game = {
  map: GameCell[][]
  turn: TeamID
  winner: TeamID | 'draw' | null
  playerTurn: number
  resultReason: 'capture' | 'elimination' | 'deadline' | null
}

function matchResult(map: GameCell[][]): Game['winner'] {
  const units = map.flatMap((row) => row.flatMap((cell) => cell.unit === null ? [] : [cell.unit]))
  const player = units.some((unit) => unit.teamID === 0)
  const enemy = units.some((unit) => unit.teamID === 1)
  return player && enemy ? null : player ? 0 : enemy ? 1 : 'draw'
}

export function createGame(map: Cell[][]): Game {
  const gameMap = map.map((row) => row.map((cell): GameCell => ({
    ...cell,
    unit: cell.unit === null ? null : {
      ...cell.unit,
      health: UNIT_STATS[cell.unit.unitID].health,
      moved: false,
      attacked: false,
    },
  })))
  const winner = matchResult(gameMap)
  return { map: gameMap, turn: 0, winner, playerTurn: 1, resultReason: winner === null ? null : 'elimination' }
}

function neighbors({ row, column }: Position): Position[] {
  return [
    { row: row - 1, column }, { row, column: column - 1 },
    { row, column: column + 1 }, { row: row + 1, column },
  ]
}

function canTraverse(game: Game, { row, column }: Position, teamID: TeamID): boolean {
  const cell = game.map[row]?.[column]
  return cell !== undefined && (cell.unit === null || cell.unit.teamID === teamID) && cell.groundTypeID !== 4
    && (cell.groundTypeID !== 1 || cell.buildingID === 3)
}

function movementOptions(game: Game, from: Position): { position: Position, path: Position[] }[] {
  const unit = game.map[from.row]?.[from.column]?.unit
  if (!unit || unit.moved || unit.teamID !== game.turn || game.winner !== null) return []

  const visited = new Set([`${from.row},${from.column}`])
  const queue: { position: Position, path: Position[] }[] = [{ position: from, path: [] }]
  const reachable: { position: Position, path: Position[] }[] = []
  for (let index = 0; index < queue.length; index++) {
    const { position, path } = queue[index]
    if (path.length === 3) continue
    for (const next of neighbors(position)) {
      const key = `${next.row},${next.column}`
      if (visited.has(key) || !canTraverse(game, next, unit.teamID)) continue
      visited.add(key)
      const step = { position: next, path: [...path, next] }
      if (game.map[next.row][next.column].unit === null) reachable.push(step)
      queue.push(step)
    }
  }
  return reachable
}

export function reachableCells(game: Game, from: Position): Position[] {
  return movementOptions(game, from).map(({ position }) => position)
}

export function movementPath(game: Game, from: Position, to: Position): Position[] {
  return movementOptions(game, from).find(({ position }) => position.row === to.row && position.column === to.column)?.path ?? []
}

export function moveUnit(game: Game, from: Position, to: Position): boolean {
  if (!reachableCells(game, from).some((cell) => cell.row === to.row && cell.column === to.column)) return false
  const unit = game.map[from.row][from.column].unit!
  game.map[from.row][from.column].unit = null
  game.map[to.row][to.column].unit = unit
  unit.moved = true
  if (unit.teamID === 0 && game.map[to.row][to.column].buildingID === 2) {
    game.winner = 0
    game.resultReason = 'capture'
  }
  return true
}

function distance(a: Position, b: Position): number {
  return Math.abs(a.row - b.row) + Math.abs(a.column - b.column)
}

export function attackRange(game: Game, from: Position): Position[] {
  const unit = game.map[from.row]?.[from.column]?.unit
  if (!unit || unit.attacked || unit.teamID !== game.turn || game.winner !== null) return []
  const range = UNIT_STATS[unit.unitID].range
  const positions: Position[] = []
  for (let row = Math.max(0, from.row - range); row <= Math.min(game.map.length - 1, from.row + range); row++) {
    for (let column = Math.max(0, from.column - range); column <= Math.min(game.map[row].length - 1, from.column + range); column++) {
      const position = { row, column }
      if (distance(from, position) > 0 && distance(from, position) <= range) positions.push(position)
    }
  }
  return positions
}

export function attackableCells(game: Game, from: Position): Position[] {
  const unit = game.map[from.row]?.[from.column]?.unit
  return attackRange(game, from).filter(({ row, column }) => {
    const target = game.map[row][column].unit
    return target !== null && target.teamID !== unit!.teamID
  })
}

export function attackForecast(game: Game, from: Position, to: Position): { damage: number, remainingHealth: number, defeated: boolean } | null {
  if (!attackableCells(game, from).some((cell) => cell.row === to.row && cell.column === to.column)) return null
  const attacker = game.map[from.row][from.column].unit!
  const defender = game.map[to.row][to.column].unit!
  const damage = Math.min(defender.health, UNIT_STATS[attacker.unitID].damage)
  const remainingHealth = defender.health - damage
  return { damage, remainingHealth, defeated: remainingHealth === 0 }
}

export function previewUnit(game: Game, from: Position): { moves: Position[], range: Position[], targets: Position[] } {
  const unit = game.map[from.row]?.[from.column]?.unit
  if (!unit) return { moves: [], range: [], targets: [] }
  let preview = game
  if (unit.teamID === 1) {
    const map = game.map.slice()
    map[from.row] = map[from.row].slice()
    map[from.row][from.column] = { ...map[from.row][from.column], unit: { ...unit, moved: false, attacked: false } }
    preview = { ...game, map, turn: unit.teamID }
  }
  return {
    moves: reachableCells(preview, from),
    range: attackRange(preview, from),
    targets: attackableCells(preview, from),
  }
}

export function unitStatus(unit: GameUnit): string {
  return unit.moved ? (unit.attacked ? 'Used' : 'Walked') : (unit.attacked ? 'Attack used' : 'Ready')
}

export function hasAvailableActions(game: Game): boolean {
  if (game.turn !== 0 || game.winner !== null) return false
  return game.map.some((cells, row) => cells.some((cell, column) => {
    if (cell.unit?.teamID !== 0) return false
    const position = { row, column }
    return reachableCells(game, position).length > 0 || attackableCells(game, position).length > 0
  }))
}

export function attack(game: Game, from: Position, to: Position): boolean {
  const forecast = attackForecast(game, from, to)
  if (!forecast) return false
  const attacker = game.map[from.row][from.column].unit!
  const defender = game.map[to.row][to.column].unit!
  attacker.attacked = true
  defender.health = forecast.remainingHealth
  if (forecast.defeated) {
    game.map[to.row][to.column].unit = null
    game.winner = matchResult(game.map)
    if (game.winner !== null) game.resultReason = 'elimination'
  }
  return true
}

function refreshTeam(game: Game, team: TeamID) {
  for (const row of game.map) {
    for (const cell of row) {
      if (cell.unit?.teamID === team) {
        cell.unit.moved = false
        cell.unit.attacked = false
      }
    }
  }
}

export function endTurn(game: Game): boolean {
  if (game.turn !== 0 || game.winner !== null) return false
  if (game.playerTurn >= PLAYER_TURN_LIMIT) {
    game.winner = 1
    game.resultReason = 'deadline'
    return true
  }
  game.turn = 1
  refreshTeam(game, 1)
  return true
}

function pathToEnemy(game: Game, from: Position, range: number): Position[] {
  const teamID = game.map[from.row][from.column].unit!.teamID
  const enemies: Position[] = []
  game.map.forEach((row, rowIndex) => row.forEach((cell, column) => {
    if (cell.unit?.teamID === 0) enemies.push({ row: rowIndex, column })
  }))

  const queue: { position: Position, parent: number }[] = [{ position: from, parent: -1 }]
  const visited = new Set([`${from.row},${from.column}`])
  for (let index = 0; index < queue.length; index++) {
    const { position } = queue[index]
    if ((index === 0 || game.map[position.row][position.column].unit === null)
      && enemies.some((enemy) => distance(position, enemy) <= range)) {
      const path: Position[] = []
      for (let step = index; queue[step].parent !== -1; step = queue[step].parent) path.push(queue[step].position)
      return path.reverse()
    }
    for (const next of neighbors(position)) {
      const key = `${next.row},${next.column}`
      if (visited.has(key) || !canTraverse(game, next, teamID)) continue
      visited.add(key)
      queue.push({ position: next, parent: index })
    }
  }
  return []
}

export type EnemyAction =
  | { kind: 'move', from: Position, to: Position, path: Position[] }
  | { kind: 'attack', from: Position, to: Position, damage: number, defeated: boolean }

export function* enemyTurnActions(game: Game): Generator<EnemyAction, void> {
  if (game.turn !== 1 || game.winner !== null) return
  const enemies: Position[] = []
  game.map.forEach((row, rowIndex) => row.forEach((cell, column) => {
    if (cell.unit?.teamID === 1) enemies.push({ row: rowIndex, column })
  }))

  for (let position of enemies) {
    if (game.winner !== null) break
    const unit = game.map[position.row][position.column].unit!
    let targets = attackableCells(game, position)
    if (targets.length === 0 && !unit.moved && !unit.attacked) {
      const path = pathToEnemy(game, position, UNIT_STATS[unit.unitID].range)
      if (path.length > 0) {
        const destination = path.slice(0, 3).reverse().find(({ row, column }) => game.map[row][column].unit === null)
        if (destination && moveUnit(game, position, destination)) {
          const from = position
          position = destination
          yield { kind: 'move', from, to: destination, path: path.slice(0, path.indexOf(destination) + 1) }
          if (game.turn !== 1 || game.winner !== null) return
        }
      }
      targets = attackableCells(game, position)
    }
    if (targets.length > 0) {
      const to = targets[0]
      const forecast = attackForecast(game, position, to)
      if (forecast && attack(game, position, to)) {
        yield { kind: 'attack', from: position, to, damage: forecast.damage, defeated: forecast.defeated }
        if (game.turn !== 1 || game.winner !== null) return
      }
    }
  }
  if (game.winner === null) {
    game.turn = 0
    game.playerTurn++
    refreshTeam(game, 0)
  }
}

export function runEnemyTurn(game: Game) {
  Array.from(enemyTurnActions(game))
}
