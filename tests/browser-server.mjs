import { readFile } from 'node:fs/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createServer } from 'vite'

const root = fileURLToPath(new URL('../', import.meta.url))
const fixturePrefix = `${root}tests/`
export const createBrowserServer = ({ port = 5174, watch = { ignored: ['**/.superpowers/**'] } } = {}) => createServer({
  root,
  optimizeDeps: { noDiscovery: true },
  server: { host: '127.0.0.1', port, strictPort: true, watch },
  plugins: [{
    name: 'browser-test-fixtures',
    resolveId(id) {
      if (/^\/tests\/(game-main|map-fixture|game-fixture|world-main|slow-world-map|economy-main)\.ts(?:\?|$)/.test(id)) return `${root}${id.slice(1)}`
    },
    async load(id) {
      if (!id.startsWith(fixturePrefix)) return
      const [path, query] = id.split('?')
      const mode = new URLSearchParams(query).get('fixture') ?? 'authored'
      if (path.endsWith('/economy-main.ts')) {
        this.addWatchFile(`${root}src/main.ts`)
        return (await readFile(`${root}src/main.ts`, 'utf8'))
          .replaceAll("from './", "from '/src/")
          .replaceAll("import('./", "import('/src/")
          .replace("import './style.css'", "import '/src/style.css'") + `
            window.economyFixture = {
              get game() { return game }, get zoom() { return zoom }, get offers() { return worldMissions },
              render() { renderMap() },
              finish(winner) { game.winner = winner; renderMap() },
              async showOffers(offers) { worldMissions = offers; await openWorldMap() },
            }
          `
      }
      if (path.endsWith('/slow-world-map.ts')) return `
        await new Promise(resolve => setTimeout(resolve, 600))
        export { createWorldMapScreen } from '/src/world-map-screen.ts'
      `
      if (path.endsWith('/world-main.ts')) {
        this.addWatchFile(`${root}src/main.ts`)
        return (await readFile(`${root}src/main.ts`, 'utf8'))
          .replaceAll("from './", "from '/src/")
          .replace("import './style.css'", "import '/src/style.css'")
          .replaceAll("import('./world-map-screen')", "import('/tests/slow-world-map.ts')")
      }
      if (path.endsWith('/game-main.ts')) {
        this.addWatchFile(`${root}src/main.ts`)
        const source = await readFile(`${root}src/main.ts`, 'utf8') + `
          window.fixtureRender = () => renderMap()
          if (!${JSON.stringify(mode)}.startsWith('objectives')) {
            // Existing combat fixtures keep their authored startup; objective fixtures test the real picker.
            objectiveDialog.close()
            mainMenu.hidden = true
            appShell.hidden = false
            openObjectivePicker = () => startMatch(createScenario(EXAMPLE_MAP_SIZE.rows, EXAMPLE_MAP_SIZE.columns, setupMap), 'Nouvelle mission. Consultez son objectif en haut à gauche.')
            renderMap()
            centerMap()
            void presentArrivals().catch(console.error)
          } else {
            menuTest.click()
          }
          if (new URLSearchParams(location.search).has('profile')) {
            window.fixtureRenderTimes = []
            const originalRender = renderMap
            renderMap = (...args) => {
              const start = performance.now()
              try { return originalRender(...args) }
              finally { window.fixtureRenderTimes.push(performance.now() - start) }
            }
          }
        `
        return source.replaceAll("from './", "from '/src/")
          .replaceAll("import('./", "import('/src/")
          .replace("import './style.css'", "import '/src/style.css'")
          .replace("from '/src/map'", `from '/tests/map-fixture.ts?fixture=${encodeURIComponent(mode)}'`)
          .replace("from '/src/game'", `from '/tests/game-fixture.ts?fixture=${encodeURIComponent(mode)}'`)
      }
      if (path.endsWith('/game-fixture.ts')) return `
        export * from '/src/game.ts'
        import { createGame as realCreate, enemyTurnActions as realActions } from '/src/game.ts'
        const mode = ${JSON.stringify(mode)}
        export function createGame(map, random, deployment = false, objective, difficulty) {
          let first = true
          // Authored combat checks start in battle; the tactical-flow fixture exercises real deployment.
          const game = realCreate(map, () => { if (first && mode === 'mission-25') { first = false; return .999999 }; return mode === 'objectives-rifle' ? .5 : mode === 'objectives-grenade' ? .999999 : 0 }, (mode === 'tactical-flow' || mode.startsWith('objectives')) && deployment, mode.startsWith('objectives') ? objective : undefined, difficulty)
          if (mode === 'objectives-grenade' && objective === 'escort') {
            for (const position of game.mission.escortRoute.slice(0, 4)) game.map[position.row][position.column].groundTypeID = 3
            const extraction = game.mission.extraction
            game.map[extraction.row][extraction.column].groundTypeID = 3
            game.map[1][7].groundTypeID = 3
          }
          if (mode === 'mission-bonus') { game.secondaryObjective.id = 'perfect-units'; game.map[1][2].unit.health = 5 }
          if (mode === 'mission-clear') game.map[2][1].unit.health = 4
          if (mode === 'mission-lethal') for (const row of game.map) for (const cell of row) if (cell.unit?.teamID === 0) cell.unit.health = 1
          if (mode === 'pusher-shield') {
            const rifle = game.enemyIntents.find(({ attacker }) => attacker === game.map[4][7].unit)
            rifle.offset = { row: 0, column: -6 }
          }
          if (mode.startsWith('medic')) {
            if (mode !== 'medic-full') { game.map[4][1].unit.health = 2; game.map[4][2].unit.health = 3; game.map[4][4].unit.health = 4 }
            if (mode === 'medic-empty') game.map[4][1].unit.darts = 0
            if (mode === 'medic-enemy') { game.map[3][7].unit.health = 2; game.map[3][8].unit.health = 3 }
            if (mode === 'medic-showcase') {
              Object.assign(game.map[4][5].unit, { poisonDamage: 1, poisonTurns: 2 })
              Object.assign(game.map[4][2].unit, { poisonDamage: 2, poisonTurns: 3 })
            }
          }
          if (mode === 'elimination') game.map[2][2].unit.health = 7
          if (mode === 'pusher-building') game.enemyIntents[0].offset = { row: 0, column: -1 }
          if (mode === 'sequential-allied-push') for (const intent of game.enemyIntents) {
            intent.offset = intent.attacker === game.map[1][1].unit ? { row: 0, column: 1 }
              : intent.attacker === game.map[2][3].unit ? { row: -1, column: 0 } : null
          }
          // Presentation scenarios keep authored shots independent of AI target ranking.
          if (mode === 'ranged') for (const column of [7, 10, 11]) {
            const intent = game.enemyIntents.find(({ attacker }) => attacker === game.map[1][column].unit)
            intent.offset = { row: 0, column: 9 - column }
          }
          window.fixtureGame = game
          if (mode === 'unit-sizing') {
            for (let row = 0; row < 8; row++) for (const column of [4, 5]) game.map[row][column].buildingHealth = 0
            game.map[8][2].buildingHealth = 0
            window.fixtureGame = game
          }
          return game
        }
        export function enemyTurnActions(game) {
          let first = true
          const announce = game.mission.nextWaveTurn === game.playerTurn + 2
          // Mission fixtures isolate objectives and reinforcement playback from tactical repositioning.
          if (mode.startsWith('mission-') || mode === 'pusher-shield') for (const row of game.map) for (const cell of row) if (cell.unit?.teamID === 1) cell.unit.moved = true
          return realActions(game, () => { if (first && announce && mode.startsWith('mission-')) { first = false; return .999999 }; return 0 })
        }
      `
      if (path.endsWith('/map-fixture.ts')) return `
        export * from '/src/map.ts'
        import { createExampleMap, resizeMap, createScenario as randomScenario } from '/src/map.ts'
        let generated = 0
        export function createScenario(rows = 10, columns = 12, previous = null, random = Math.random) {
          const mode = ${JSON.stringify(mode)}
          if (mode === 'random') return randomScenario(rows, columns, previous, random)
          if (mode === 'authored') return resizeMap(createExampleMap(), rows, columns)
          if (generated++ > 0 && !mode.startsWith('mission-') && !mode.startsWith('objectives') && mode !== 'enemy-hover' && mode !== 'ranged' && mode !== 'enemy-ai' && mode !== 'movement' && mode !== 'forest-fire' && mode !== 'tactical-flow' && mode !== 'pusher-shield') return randomScenario(rows, columns, previous, random)
          const map = Array.from({ length: rows }, () => Array.from({ length: columns }, () => ({ groundTypeID: 2, buildingID: 0, unit: null })))
          const unit = (row, column, unitID, teamID) => { map[row][column].unit = { unitID, teamID } }
          if (mode === 'pusher-shield') {
            unit(3, 2, 3, 0)
            unit(4, 7, 1, 1)
            unit(8, 10, 3, 1)
            map[4][0].buildingID = 1
            return map
          }
          if (mode.startsWith('objectives')) {
            for (const [index, id] of [0, 1, 2, 3, 4].entries()) unit(index * 2 + 1, 0, id, 0)
            map[1][2].buildingID = 1
            map[8][9].buildingID = 2
            if (mode === 'objectives-grenade') map[5][9].buildingID = 1
            unit(9, 11, 3, 1)
            map[8][11].groundTypeID = 4
            map[9][10].groundTypeID = 4
            return map
          }
          if (mode.startsWith('medic')) {
            unit(4, 1, 4, 0); unit(4, 2, 0, 0); unit(4, 4, 1, 0)
            unit(4, 5, mode === 'medic-showcase' ? 1 : 3, 1); unit(9, 11, 4, 1)
            if (mode === 'medic-empty') unit(3, 1, 3, 1)
            if (mode === 'medic-enemy') { unit(3, 7, 4, 1); unit(3, 8, 0, 1) }
            for (const column of [1, 4, 5]) map[4][column].buildingID = 1
            return map
          }
          if (mode === 'readability') {
            unit(2, 1, 2, 0); unit(2, 2, 0, 0); unit(3, 2, 1, 0); unit(4, 1, 3, 0)
            unit(2, 6, 1, 1); unit(4, 6, 1, 1)
            map[9][0].buildingID = 2
            map[1][1].groundTypeID = 3
            map[2][3].groundTypeID = 1
            map[3][1].groundTypeID = 4
            return map
          }
          if (mode === 'tactical-flow') {
            unit(2, 0, 0, 0); unit(4, 0, 1, 0); unit(6, 0, 2, 0); unit(8, 0, 3, 0)
            unit(4, 10, 1, 1); unit(0, 10, 3, 1)
            map[9][0].buildingID = 2
            map[2][2].groundTypeID = 4
            map[3][1].groundTypeID = 1
            map[5][1].groundTypeID = 3
            map[7][1].groundTypeID = 1
            map[7][1].buildingID = 3
            map[9][1].groundTypeID = 1
            for (const [row, column] of [[8, 2], [8, 3], [9, 4]]) map[row][column].groundTypeID = 4
            map[6][4].groundTypeID = 3
            return map
          }
          if (mode.startsWith('mission-') || mode === 'victory') {
            for (const row of map) for (const cell of row) cell.groundTypeID = 4
            map[0][11] = { groundTypeID: 2, buildingID: mode === 'mission-elimination' ? 1 : 2, unit: null }
            map[1][1].groundTypeID = 2
            unit(1, 1, 0, 0)
            map[9][11].groundTypeID = 2
            unit(9, 11, 3, 1)
            if (mode !== 'victory' && mode !== 'mission-25') {
              for (const [r, c] of [[0, 0], [0, 1], [0, 2], [1, 0], [1, 2], [2, 0], [2, 1], [2, 2]]) map[r][c].groundTypeID = 2

            }
          } else if (mode === 'elimination') {
            map[9][11].buildingID = 1
            unit(2, 2, 3, 0)
            unit(1, 2, 1, 1)
            unit(2, 3, 1, 1)
            unit(3, 2, 1, 1)
          } else {
            for (const [index, id] of [0, 1, 2, 3].entries()) unit(index + 1, 1, id, 0)
            map[2][8].buildingID = 2
            if (mode === 'buildings') unit(2, 9, 0, 1)
            if (mode === 'pusher-building') unit(2, 9, 3, 1)
          }
          if (mode === 'mission-order') {
            for (const row of map) for (const cell of row) { cell.groundTypeID = 2; cell.buildingID = 0; cell.unit = null }
            map[9][11].buildingID = 2
            unit(2, 1, 0, 1); unit(3, 2, 0, 1)
            unit(2, 2, 0, 0); unit(4, 2, 0, 0); unit(1, 2, 0, 0)
          }
          if (mode === 'mission-clear') { map[9][11].unit = null; unit(2, 1, 0, 1) }
          if (mode === 'mission-bonus') {
            map[1][3].groundTypeID = 2
            unit(1, 2, 0, 1)
            unit(1, 3, 1, 0)
          }
          if (mode === 'unit-sizing') {
            for (const row of map) for (const cell of row) { cell.buildingID = 0; cell.unit = null }
            for (let row = 0; row < 8; row++) {
              for (const [index, buildingID] of [0, 1, 2, 1, 2, 3].entries()) {
                const column = index + 1
                map[row][column].buildingID = buildingID
                unit(row, column, row % 4, Math.floor(row / 4))
              }
            }
            unit(8, 1, 0, 0)
            map[8][2].buildingID = 1
            map[8][4].buildingID = 2
          }
          if (mode.startsWith('allied-') || mode === 'protective-push' || mode === 'ongoing-enemies' || mode === 'sequential-allied-push') {
            for (const row of map) for (const cell of row) { cell.groundTypeID = 2; cell.buildingID = 0; cell.unit = null }
            if (mode.startsWith('allied-')) {
              map[0][11].buildingID = 2
              unit(3, 2, 3, 0); unit(3, 3, 1, 0); unit(9, 11, 3, 1)
              if (mode === 'allied-water' || mode === 'allied-bridge') map[3][4].groundTypeID = 1
              if (mode === 'allied-bridge') map[3][4].buildingID = 3
              if (mode === 'allied-collision') map[3][4].groundTypeID = 4
            } else if (mode === 'protective-push') {
              map[0][11].buildingID = 2
              unit(3, 2, 3, 1); unit(3, 3, 1, 1); unit(2, 3, 0, 0); unit(3, 7, 0, 0); unit(6, 8, 0, 0)
              map[4][3].groundTypeID = 1
            } else if (mode === 'sequential-allied-push') {
              map[5][6].buildingID = 2
              unit(1, 1, 3, 1); unit(1, 2, 0, 1); unit(2, 3, 3, 1); unit(5, 5, 0, 0)
            } else {
              map[1][4].buildingID = 1
              for (const row of [1, 3, 5]) unit(row, 1, 0, 1)
              for (const row of [3, 5]) unit(row, 4, 0, 0)
            }
          }
          if (mode.startsWith('terrain-edges')) {
            for (let row = 0; row < 10; row++) for (let column = 0; column < 12; column++) {
              const edge = row === 0 || row === 9 || column === 0 || column === 11
              map[row][column] = { groundTypeID: edge ? 3 + (row + column + Number(mode.endsWith('swapped'))) % 2 : 2, buildingID: 0, unit: null }
            }
            for (const [row, column, ground] of [[4, 4, 3], [4, 5, 3], [5, 4, 4], [5, 5, 4], [0, 4, 3], [3, 0, 3], [5, 11, 3]]) map[row][column].groundTypeID = ground
            map[0][4].buildingID = 2
            unit(0, 4, 1, 0); unit(3, 0, 0, 0); unit(5, 11, 1, 1)
          }
          if (mode === 'ranged') {
            for (const row of map) for (const cell of row) { cell.buildingID = 0; cell.unit = null }
            map[9][11].buildingID = 2
            map[1][9].buildingID = 1
            map[4][4].buildingID = 1
            unit(5, 1, 2, 0); unit(5, 3, 0, 0); unit(4, 4, 0, 0)
            unit(5, 4, 1, 1); unit(5, 5, 0, 1); unit(4, 5, 0, 1)
            unit(2, 1, 1, 0); unit(2, 2, 0, 0); unit(2, 3, 0, 1); unit(2, 4, 0, 1)
            unit(1, 7, 2, 1); unit(1, 10, 0, 1); unit(1, 11, 1, 1); unit(0, 9, 0, 0)
          }
          if (mode === 'enemy-hover') {
            for (const row of map) for (const cell of row) { cell.buildingID = 0; cell.unit = null }
            map[9][11].buildingID = 2
            unit(2, 1, 0, 1); unit(3, 3, 1, 1); unit(9, 0, 0, 1)
            unit(2, 2, 3, 0); unit(4, 2, 1, 0)
          }
          if (mode === 'enemy-ai') {
            for (const row of map) for (const cell of row) { cell.buildingID = 0; cell.unit = null }
            map[9][11].buildingID = 2
            for (const id of [0, 1, 2, 3]) unit(id + 1, 1, id, 0)
            unit(1, 7, 1, 1); unit(1, 8, 0, 0)
            unit(3, 7, 0, 1); unit(3, 8, 0, 0)
            unit(5, 7, 3, 1); unit(5, 8, 0, 0); map[5][9].groundTypeID = 4
            unit(7, 7, 2, 1); unit(7, 8, 0, 0); unit(8, 8, 0, 0); map[8][9].buildingID = 1
          }
          if (mode === 'forest-fire') {
            for (const row of map) for (const cell of row) { cell.buildingID = 0; cell.unit = null }
            map[9][11].buildingID = 2
            for (const [row, column] of [[4, 4], [4, 3], [3, 4], [5, 4], [4, 5], [3, 5]]) map[row][column].groundTypeID = 3
            map[4][5].buildingID = 1
            unit(4, 1, 2, 0); unit(4, 3, 1, 0); unit(6, 3, 0, 0)
            unit(4, 4, 3, 1); unit(9, 10, 3, 1)
          }
          if (mode === 'movement') {
            map[1][2].buildingID = 1
            map[2][8].buildingID = 0
            map[9][11].buildingID = 2
            map[6][4].groundTypeID = 1
            map[6][5].groundTypeID = 1
            map[6][5].buildingID = 3
            map[7][4].groundTypeID = 3
            map[8][4].groundTypeID = 4
            unit(0, 2, 0, 1)
            unit(2, 4, 0, 1)
            unit(9, 10, 3, 1)
          }
          return map
        }
      `
    },
  }],
})
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const server = await createBrowserServer()
  await server.listen()
  server.printUrls()
  console.log('Browser checks: /tests/browser-checks.html')
}
