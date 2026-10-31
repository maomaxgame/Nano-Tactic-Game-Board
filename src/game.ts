import type { Cell, TeamID } from './map.js'

export const UNIT_STATS = [
  { name: 'Close combat', health: 12, damage: 4, range: 1 },
  { name: 'Medium range', health: 10, damage: 3, range: 3 },
  { name: 'Long range', health: 8, damage: 2, range: 5 },
] as const

export type Position = { row: number, column: number }
export type GameUnit = NonNullable<Cell['unit']> & { health: number, moved: boolean, attacked: boolean }
export type GameCell = Omit<Cell, 'unit'> & { unit: GameUnit | null }
export type Game = { map: GameCell[][], turn: TeamID, winner: TeamID | 'draw' | null }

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
  return { map: gameMap, turn: 0, winner: matchResult(gameMap) }
}

function neighbors({ row, column }: Position): Position[] {
  return [
    { row: row - 1, column }, { row, column: column - 1 },
    { row, column: column + 1 }, { row: row + 1, column },
  ]
}

function openCell(game: Game, { row, column }: Position): boolean {
  const cell = game.map[row]?.[column]
  return cell !== undefined && cell.unit === null && cell.groundTypeID !== 4
    && (cell.groundTypeID !== 1 || cell.buildingID === 3)
}

export function reachableCells(game: Game, from: Position): Position[] {
  const unit = game.map[from.row]?.[from.column]?.unit
  if (!unit || unit.moved || unit.teamID !== game.turn || game.winner !== null) return []

  const visited = new Set([`${from.row},${from.column}`])
  const queue = [{ position: from, distance: 0 }]
  const reachable: Position[] = []
  for (let index = 0; index < queue.length; index++) {
    const { position, distance } = queue[index]
    if (distance === 3) continue
    for (const next of neighbors(position)) {
      const key = `${next.row},${next.column}`
      if (visited.has(key) || !openCell(game, next)) continue
      visited.add(key)
      reachable.push(next)
      queue.push({ position: next, distance: distance + 1 })
    }
  }
  return reachable
}

export function moveUnit(game: Game, from: Position, to: Position): boolean {
  if (!reachableCells(game, from).some((cell) => cell.row === to.row && cell.column === to.column)) return false
  const unit = game.map[from.row][from.column].unit!
  game.map[from.row][from.column].unit = null
  game.map[to.row][to.column].unit = unit
  unit.moved = true
  return true
}

function distance(a: Position, b: Position): number {
  return Math.abs(a.row - b.row) + Math.abs(a.column - b.column)
}

export function attackableCells(game: Game, from: Position): Position[] {
  const unit = game.map[from.row]?.[from.column]?.unit
  if (!unit || unit.attacked || unit.teamID !== game.turn || game.winner !== null) return []
  const targets: Position[] = []
  game.map.forEach((row, rowIndex) => row.forEach((cell, column) => {
    const position = { row: rowIndex, column }
    if (cell.unit && cell.unit.teamID !== unit.teamID && distance(from, position) <= UNIT_STATS[unit.unitID].range) {
      targets.push(position)
    }
  }))
  return targets
}

export function attack(game: Game, from: Position, to: Position): boolean {
  if (!attackableCells(game, from).some((cell) => cell.row === to.row && cell.column === to.column)) return false
  const attacker = game.map[from.row][from.column].unit!
  const defender = game.map[to.row][to.column].unit!
  attacker.attacked = true
  defender.health -= UNIT_STATS[attacker.unitID].damage
  if (defender.health <= 0) {
    game.map[to.row][to.column].unit = null
    game.winner = matchResult(game.map)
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
  game.turn = 1
  refreshTeam(game, 1)
  return true
}

function pathToEnemy(game: Game, from: Position, range: number): Position[] {
  const enemies: Position[] = []
  game.map.forEach((row, rowIndex) => row.forEach((cell, column) => {
    if (cell.unit?.teamID === 0) enemies.push({ row: rowIndex, column })
  }))

  const queue: { position: Position, parent: number }[] = [{ position: from, parent: -1 }]
  const visited = new Set([`${from.row},${from.column}`])
  for (let index = 0; index < queue.length; index++) {
    const { position } = queue[index]
    if (enemies.some((enemy) => distance(position, enemy) <= range)) {
      const path: Position[] = []
      for (let step = index; queue[step].parent !== -1; step = queue[step].parent) path.push(queue[step].position)
      return path.reverse()
    }
    for (const next of neighbors(position)) {
      const key = `${next.row},${next.column}`
      if (visited.has(key) || !openCell(game, next)) continue
      visited.add(key)
      queue.push({ position: next, parent: index })
    }
  }
  return []
}

export function runEnemyTurn(game: Game) {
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
        const destination = path[Math.min(path.length, 3) - 1]
        if (moveUnit(game, position, destination)) position = destination
      }
      targets = attackableCells(game, position)
    }
    if (targets.length > 0) attack(game, position, targets[0])
  }
  if (game.winner === null) {
    game.turn = 0
    refreshTeam(game, 0)
  }
}
