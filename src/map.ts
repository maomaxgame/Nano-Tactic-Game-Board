export type GroundTypeID = 0 | 1 | 2 | 3 | 4
export type BuildingID = 0 | 1 | 2 | 3
export type UnitID = 0 | 1 | 2
export type TeamID = 0 | 1

export type Cell = {
  groundTypeID: GroundTypeID
  buildingID: BuildingID
  unit: { unitID: UnitID, teamID: TeamID } | null
}

export const MAX_DIMENSION = 100
export const EXAMPLE_MAP_SIZE = { rows: 15, columns: 20 }

export function describeCell(cell: Cell): string {
  const grounds = ['Empty ground', 'Water', 'Land', 'Forest', 'Mountain']
  const buildings = ['', 'house', 'fortress', 'bridge']
  const units = ['close-combat soldier', 'medium-range soldier', 'long-range soldier']
  const teams = ['player', 'enemy AI']
  const description = [grounds[cell.groundTypeID]]

  if (cell.buildingID !== 0) description.push(buildings[cell.buildingID])
  if (cell.unit !== null) description.push(`${teams[cell.unit.teamID]} ${units[cell.unit.unitID]}`)

  return description.join(', ')
}

const emptyCell = (): Cell => ({ groundTypeID: 0, buildingID: 0, unit: null })

function riverColumn(row: number): number {
  return 9 + Math.round(2 * Math.sin(row / 4))
}

export function createExampleMap(): Cell[][] {
  const map: Cell[][] = Array.from({ length: EXAMPLE_MAP_SIZE.rows }, (_, row) =>
    Array.from({ length: EXAMPLE_MAP_SIZE.columns }, (_, column) => {
      let groundTypeID: GroundTypeID = 2

      if (Math.abs(column - riverColumn(row)) <= 1) {
        groundTypeID = 1
      } else if ((row < 4 && column < 5) || (row > 15 && column > 15)) {
        groundTypeID = 4
      } else if ((row < 8 && column > 14) || (row > 10 && column < 5) || (row > 14 && column > 11)) {
        groundTypeID = 3
      }

      return { groundTypeID, buildingID: 0, unit: null }
    }),
  )

  map[0][0].groundTypeID = 0

  const buildings: [number, number, BuildingID][] = [
    [4, 4, 1], [6, 13, 1], [13, 6, 1], [14, 15, 2],
    [9, riverColumn(9) - 1, 3], [9, riverColumn(9), 3], [9, riverColumn(9) + 1, 3],
  ]
  for (const [row, column, buildingID] of buildings) {
    map[row][column].buildingID = buildingID
  }

  const units: [number, number, UnitID, TeamID][] = [
    [4, 4, 0, 0], [8, 5, 1, 0], [12, 7, 2, 0],
    [5, 15, 0, 1], [10, 14, 1, 1], [13, 15, 2, 1],
  ]
  for (const [row, column, unitID, teamID] of units) {
    map[row][column].unit = { unitID, teamID }
  }

  return map
}

export function isValidDimensions(rows: number, columns: number): boolean {
  return [rows, columns].every((value) => Number.isSafeInteger(value) && value > 0 && value <= MAX_DIMENSION)
}

export function resizeMap(map: Cell[][], rows: number, columns: number): Cell[][] {
  if (!isValidDimensions(rows, columns)) throw new RangeError('Invalid map dimensions')

  return Array.from({ length: rows }, (_, row) =>
    Array.from({ length: columns }, (_, column) => map[row]?.[column] ?? emptyCell()),
  )
}
