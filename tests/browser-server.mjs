import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const root = fileURLToPath(new URL('../', import.meta.url))
const fixturePrefix = `${root}tests/`
const server = await createServer({
  root,
  server: { host: '127.0.0.1', port: 5174, strictPort: true },
  plugins: [{
    name: 'browser-test-fixtures',
    resolveId(id) {
      if (/^\/tests\/(game-main|map-fixture)\.ts(?:\?|$)/.test(id)) return `${root}${id.slice(1)}`
    },
    async load(id) {
      if (!id.startsWith(fixturePrefix)) return
      const [path, query] = id.split('?')
      const mode = new URLSearchParams(query).get('fixture') ?? 'authored'
      if (path.endsWith('/game-main.ts')) {
        this.addWatchFile(`${root}src/main.ts`)
        const source = await readFile(`${root}src/main.ts`, 'utf8')
        return source.replaceAll("from './", "from '/src/")
          .replace("import './style.css'", "import '/src/style.css'")
          .replace("from '/src/map'", `from '/tests/map-fixture.ts?fixture=${encodeURIComponent(mode)}'`)
      }
      if (path.endsWith('/map-fixture.ts')) return `
        export * from '/src/map.ts'
        import { createExampleMap, resizeMap, createScenario as randomScenario } from '/src/map.ts'
        let generated = 0
        export function createScenario(rows = 10, columns = 12, previous = null, random = Math.random) {
          const mode = ${JSON.stringify(mode)}
          if (mode === 'random') return randomScenario(rows, columns, previous, random)
          if (mode === 'authored') return resizeMap(createExampleMap(), rows, columns)
          if (generated++ > 0) return randomScenario(rows, columns, previous, random)
          const map = Array.from({ length: rows }, () => Array.from({ length: columns }, () => ({ groundTypeID: 2, buildingID: 0, unit: null })))
          const unit = (row, column, unitID, teamID) => { map[row][column].unit = { unitID, teamID } }
          if (mode === 'elimination') {
            map[9][11].buildingID = 1
            unit(2, 2, 2, 0)
            unit(1, 2, 1, 1)
            unit(2, 3, 1, 1)
            unit(3, 2, 1, 1)
          } else {
            for (const [index, id] of [0, 1, 2, 3].entries()) unit(index + 1, 1, id, 0)
            map[2][8].buildingID = 1
            if (mode === 'buildings') unit(2, 9, 0, 1)
            if (mode === 'pusher-building') unit(2, 9, 3, 1)
          }
          return map
        }
      `
    },
  }],
})
await server.listen()
server.printUrls()
console.log('Browser checks: /tests/map-combat.html, /tests/combat-preview.html, /tests/battle-feedback.html')
