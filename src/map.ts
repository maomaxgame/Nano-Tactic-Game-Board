export type GroundTypeID = 0 | 1 | 2 | 3 | 4
export type BuildingID = 0 | 1 | 2 | 3
export type UnitID = 0 | 1 | 2 | 3
export type TeamID = 0 | 1

export type Cell = {
  groundTypeID: GroundTypeID
  buildingID: BuildingID
  unit: { unitID: UnitID, teamID: TeamID } | null
}

export const MAX_DIMENSION = 100
export const EXAMPLE_MAP_SIZE = { rows: 10, columns: 12 }

export function describeCell(cell: Cell): string {
  const grounds = ['Empty ground', 'Water', 'Land', 'Forest', 'Mountain']
  const buildings = ['', 'house', 'fortress', 'bridge']
  const units = ['close-combat soldier', 'medium-range soldier', 'long-range soldier', 'Pusher']
  const teams = ['player', 'enemy AI']
  const description = [grounds[cell.groundTypeID]]

  if (cell.buildingID !== 0) description.push(buildings[cell.buildingID])
  if (cell.unit !== null) description.push(`${teams[cell.unit.teamID]} ${units[cell.unit.unitID]}`)

  return description.join(', ')
}

const emptyCell = (): Cell => ({ groundTypeID: 0, buildingID: 0, unit: null })

export function createExampleMap(): Cell[][] {
  const map: Cell[][] = Array.from({ length: EXAMPLE_MAP_SIZE.rows }, (_, row) =>
    Array.from({ length: EXAMPLE_MAP_SIZE.columns }, (_, column) => {
      let groundTypeID: GroundTypeID = 2

      if (column === 5 || column === 6) {
        groundTypeID = 1
      } else if (row < 2 && column < 2) {
        groundTypeID = 4
      } else if ((row >= 1 && row <= 3 && column >= 9) || (row >= 7 && column <= 2)) {
        groundTypeID = 3
      }

      return { groundTypeID, buildingID: 0, unit: null }
    }),
  )

  map[0][0].groundTypeID = 0

  const buildings: [number, number, BuildingID][] = [
    [4, 2, 1], [8, 9, 1], [4, 10, 2],
    [2, 5, 3], [2, 6, 3], [7, 5, 3], [7, 6, 3],
  ]
  for (const [row, column, buildingID] of buildings) {
    map[row][column].buildingID = buildingID
  }

  const units: [number, number, UnitID, TeamID][] = [
    [3, 2, 0, 0], [5, 2, 1, 0], [6, 3, 2, 0], [6, 4, 3, 0],
    [3, 3, 0, 1], [5, 4, 1, 1], [4, 9, 2, 1],
  ]
  for (const [row, column, unitID, teamID] of units) {
    map[row][column].unit = { unitID, teamID }
  }

  return map
}

export function isValidDimensions(rows: number, columns: number): boolean {
  return Number.isSafeInteger(rows) && Number.isSafeInteger(columns)
    && rows >= EXAMPLE_MAP_SIZE.rows && columns >= EXAMPLE_MAP_SIZE.columns
    && rows <= MAX_DIMENSION && columns <= MAX_DIMENSION
}

export function resizeMap(map: Cell[][], rows: number, columns: number): Cell[][] {
  if (!isValidDimensions(rows, columns)) throw new RangeError('Invalid map dimensions')

  return Array.from({ length: rows }, (_, row) =>
    Array.from({ length: columns }, (_, column) => map[row]?.[column] ?? emptyCell()),
  )
}
