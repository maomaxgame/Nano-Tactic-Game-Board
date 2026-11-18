export type GroundTypeID = 0 | 1 | 2 | 3 | 4
export type BuildingID = 0 | 1 | 2 | 3
export type UnitID = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10
export type TeamID = 0 | 1

export type Cell = {
  groundTypeID: GroundTypeID
  buildingID: BuildingID
  unit: { unitID: UnitID, teamID: TeamID } | null
}

export const MAX_DIMENSION = 100
export const EXAMPLE_MAP_SIZE = { rows: 10, columns: 12 }

export function describeCell(cell: Cell): string {
  const grounds = ['Terrain vide', 'Eau', 'Sol', 'Forêt', 'Montagne']
  const buildings = ['', 'maison', 'forteresse', 'pont']
  const units = ['Cutter', 'Rifle', 'Grenade', 'Pusher', 'Medic', 'Civil', 'Civil-escorte', 'Mini-boss Cutter', 'Mini-boss Rifle', 'Mini-boss Grenade', 'BOSS']
  const teams = ['allié', 'ennemi']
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
    [3, 2, 0, 0], [5, 2, 1, 0], [6, 3, 2, 0], [6, 4, 3, 0], [8, 1, 4, 0],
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

export function createScenario(rows = EXAMPLE_MAP_SIZE.rows, columns = EXAMPLE_MAP_SIZE.columns, previous: Cell[][] | null = null, random: () => number = Math.random, layout: 'river' | 'open' = 'river'): Cell[][] {
  if (!isValidDimensions(rows, columns)) throw new RangeError('Invalid map dimensions')

  const deploymentWidth = Math.ceil(columns / 4)
  const baseEnemyCount = 2 + Math.floor(random() * 4)
  const survival = random() < .5
  const enemyCount = baseEnemyCount + (survival ? 0 : 2)
  const positions = Array.from({ length: rows * columns }, (_, index) => ({ row: Math.floor(index / columns), column: index % columns }))
  const map: Cell[][] = Array.from({ length: rows }, () =>
    Array.from({ length: columns }, () => ({ groundTypeID: 2, buildingID: 0, unit: null })),
  )
  const take = (pool: typeof positions) => pool.splice(Math.floor(random() * pool.length), 1)[0]
  const key = ({ row, column }: typeof positions[number]) => row * columns + column
  const neighbors = ({ row, column }: typeof positions[number]) => [
    { row: row - 1, column }, { row: row + 1, column }, { row, column: column - 1 }, { row, column: column + 1 },
  ].filter((position) => position.row >= 0 && position.row < rows && position.column >= 0 && position.column < columns)

  const crossingRows = new Set<number>()
  if (layout === 'river') {
    const riverWidth = 1 + Math.floor(random() * 2)
    const riverMin = 2
    const riverMax = columns - riverWidth - 2
    let riverColumn = riverMin + Math.floor(random() * (riverMax - riverMin + 1))
    for (let row = 0; row < rows; row++) {
      const previousColumn = riverColumn
      if (row > 0 && row % 2 === 0) riverColumn = Math.max(riverMin, Math.min(riverMax, riverColumn + Math.floor(random() * 3) - 1))
      // Fill the bend as well as the channel so successive rows share an orthogonal water edge.
      for (let column = Math.min(previousColumn, riverColumn); column < Math.max(previousColumn, riverColumn) + riverWidth; column++) map[row][column].groundTypeID = 1
    }
    const half = Math.floor(rows / 2)
    crossingRows.add(1 + Math.floor(random() * (half - 1)))
    crossingRows.add(half + Math.floor(random() * (rows - half - 1)))
    for (const row of crossingRows) for (const cell of map[row]) if (cell.groundTypeID === 1) cell.buildingID = 3
  } else {
    // Keep routes open when mountains grow from both edges.
    crossingRows.add(Math.floor(rows / 3))
    crossingRows.add(Math.floor(rows * 2 / 3))
  }

  function growPatch(terrain: 3 | 4, size: number) {
    // Keep two grass columns so nearby objectives do not cut off a narrow riverbank.
    const eligible = ({ row, column }: typeof positions[number]) => map[row][column].groundTypeID === 2 && column > 1
      && (terrain === 3 || column < columns - 1 && !crossingRows.has(row))
    const seeds = positions.filter((position) => eligible(position) && (terrain === 3 || position.row === 0 || position.row === rows - 1 || position.column === columns - 2))
    while (seeds.length) {
      const frontier = [take(seeds)]
      const queued = new Set([key(frontier[0])])
      const painted: typeof positions = []
      while (frontier.length && painted.length < size) {
        const position = take(frontier)
        map[position.row][position.column].groundTypeID = terrain
        painted.push(position)
        for (const next of neighbors(position)) if (eligible(next) && !queued.has(key(next))) {
          queued.add(key(next))
          frontier.push(next)
        }
      }
      if (painted.length >= 2) return
      for (const position of painted) map[position.row][position.column].groundTypeID = 2
    }
  }
  // Bridge rows and both banks retain routes; terrain grows in regions rather than isolated rolls.
  for (let index = 0; index < 2; index++) growPatch(4, Math.max(4, Math.floor(rows * columns * (.025 + random() * .025))))
  for (let index = 0; index < 3; index++) growPatch(3, Math.max(5, Math.floor(rows * columns * (.04 + random() * .04))))

  const traversable = ({ row, column }: typeof positions[number]) => {
    const cell = map[row][column]
    return cell.groundTypeID !== 4 && (cell.groundTypeID !== 1 || cell.buildingID === 3) && (cell.buildingID === 0 || cell.buildingID === 3)
  }
  const reachable = (start: typeof positions[number]) => {
    const queue = [start]
    const seen = new Set([key(start)])
    for (let index = 0; index < queue.length; index++) for (const next of neighbors(queue[index])) {
      if (!traversable(next) || seen.has(key(next))) continue
      seen.add(key(next))
      queue.push(next)
    }
    return seen
  }
  let connected = reachable({ row: 0, column: 0 })
  const friendly = positions.filter((position) => position.column < deploymentWidth && connected.has(key(position)))
  const allies: typeof positions = []
  for (const unitID of [0, 1, 2, 3, 4] as const) {
    const position = take(friendly)
    map[position.row][position.column].unit = { unitID, teamID: 0 }
    allies.push(position)
  }
  const objectives = positions.filter((position) => connected.has(key(position)) && map[position.row][position.column].unit === null
    && map[position.row][position.column].groundTypeID === 2
    && allies.some((ally) => Math.abs(ally.row - position.row) + Math.abs(ally.column - position.column) <= 3))
  const protectedPositions: typeof positions = []
  for (const buildingID of [1, 1, survival ? 2 : 1] as const) {
    let placed = false
    while (objectives.length) {
      const position = take(objectives)
      const cell = map[position.row][position.column]
      cell.buildingID = buildingID
      const next = reachable(allies[0])
      if (next.size === connected.size - 1 && [...protectedPositions, position].every((objective) => neighbors(objective).some((neighbor) => next.has(key(neighbor))))) {
        protectedPositions.push(position)
        connected = next
        placed = true
        break
      }
      cell.buildingID = 0
    }
    if (!placed) throw new Error('Unable to place accessible defense objectives')
  }
  const enemies = positions.filter((position) => position.column >= deploymentWidth && connected.has(key(position)))
  for (let index = 0; index < enemyCount; index++) {
    const { row, column } = take(enemies)
    map[row][column].unit = { unitID: Math.floor(random() * 5) as UnitID, teamID: 1 }
  }
  if (previous && JSON.stringify(map) === JSON.stringify(previous)) {
    const from = positions.find(({ row, column }) => map[row][column].unit?.teamID === 1)!
    const to = enemies[0]
    map[to.row][to.column].unit = map[from.row][from.column].unit
    map[from.row][from.column].unit = null
  }
  return map
}

export function resizeMap(map: Cell[][], rows: number, columns: number): Cell[][] {
  if (!isValidDimensions(rows, columns)) throw new RangeError('Invalid map dimensions')

  return Array.from({ length: rows }, (_, row) =>
    Array.from({ length: columns }, (_, column) => map[row]?.[column] ?? emptyCell()),
  )
}
