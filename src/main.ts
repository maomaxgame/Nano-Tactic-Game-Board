import './style.css'
import { createExampleMap, describeCell, isValidDimensions, MAX_DIMENSION, resizeMap, type Cell } from './map'

const app = document.querySelector<HTMLDivElement>('#app')!

app.innerHTML = `
  <div class="app-shell">
    <header class="topbar">
      <div class="brand" aria-label="Nano Tactic">
        <span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
        <span class="brand-wordmark">NANO<span>TACTIC</span><small>TACTICAL MAP VIEWER</small></span>
      </div>
      <div class="topbar-status"><span class="status-dot"></span> MAP SYSTEM <span class="status-divider">/</span> <strong>READY</strong></div>
    </header>

    <main class="page">
      <div class="page-heading">
        <div>
          <p class="eyebrow"><span>FIELD OPERATIONS</span><span class="eyebrow-line"></span> MAP / 01</p>
          <h1>Tactical <span>map</span><span class="heading-period">.</span></h1>
          <p class="page-description">A clear view of the terrain, structures and units on the field.</p>
        </div>
        <button class="button button--primary" id="open-size" type="button">
          <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4" stroke="currentColor" stroke-width="1.6" stroke-linecap="square"/></svg>
          Adjust map size
        </button>
      </div>

      <div class="workspace">
        <section class="board-panel" aria-labelledby="board-title">
          <div class="panel-heading">
            <div class="panel-heading-title"><span class="panel-index">01</span><div><p>ACTIVE BOARD</p><h2 id="board-title">Field view</h2></div></div>
            <div class="board-dimensions"><span class="status-dot"></span><span id="board-size">20 × 20</span><span class="dimension-label">GRID</span></div>
          </div>
          <div class="board-body">
            <div class="map-scroll" role="region" aria-label="Tactical map, scroll to see the whole board" tabindex="0">
              <table class="map" id="map-table"></table>
            </div>
          </div>
          <div class="board-footer"><span><span class="footer-plus">+</span> SCROLL TO EXPLORE</span><span>DISPLAY ONLY <span class="footer-divider">/</span> NO EDITING</span></div>
        </section>

        <aside class="sidebar" aria-label="Map legend">
          <div class="sidebar-heading"><div><p class="eyebrow">FIELD GUIDE <span class="heading-period">/</span> 01</p><h2>Map legend</h2></div><span class="legend-cross" aria-hidden="true">✳</span></div>
          <p class="sidebar-intro">Identify the terrain and pieces on your board.</p>
          <div class="legend-section">
            <div class="legend-title"><h3>Terrain</h3><span>00 — 04</span></div>
            <ul class="legend-list">
              <li><span class="terrain-swatch terrain-swatch--empty"></span><span>Empty</span><span class="legend-id">00</span></li>
              <li><span class="terrain-swatch terrain-swatch--water"></span><span>Water</span><span class="legend-id">01</span></li>
              <li><span class="terrain-swatch terrain-swatch--land"></span><span>Land</span><span class="legend-id">02</span></li>
              <li><span class="terrain-swatch terrain-swatch--forest"></span><span>Forest</span><span class="legend-id">03</span></li>
              <li><span class="terrain-swatch terrain-swatch--mountain"></span><span>Mountain</span><span class="legend-id">04</span></li>
            </ul>
          </div>
          <div class="legend-section">
            <div class="legend-title"><h3>Structures</h3><span>01 — 03</span></div>
            <ul class="legend-list legend-list--pieces">
              <li><span class="legend-piece piece-building-1"></span><span>House</span><span class="legend-id">01</span></li>
              <li><span class="legend-piece piece-building-2"></span><span>Fortress</span><span class="legend-id">02</span></li>
              <li><span class="legend-piece piece-building-3"></span><span>Bridge</span><span class="legend-id">03</span></li>
            </ul>
          </div>
          <div class="legend-section legend-section--units">
            <div class="legend-title"><h3>Units</h3><span>03 TYPES</span></div>
            <div class="unit-types"><span>Close combat</span><span>Medium range</span><span>Long range</span></div>
            <div class="team-legend"><span><i class="team-dot team-dot--player"></i>Player</span><span><i class="team-dot team-dot--enemy"></i>Enemy AI</span></div>
          </div>
          <div class="sidebar-footer"><span>BOARD STATUS</span><strong><span class="status-dot"></span> READY TO VIEW</strong></div>
        </aside>
      </div>
      <footer class="page-footer"><span>NANO TACTIC <span class="footer-divider">/</span> MAP VIEWER</span><span>BUILT FOR THE FIELD <span class="footer-plus">✳</span></span></footer>
    </main>
  </div>

  <dialog class="size-dialog" id="size-dialog" aria-labelledby="dialog-title" aria-describedby="dialog-description">
    <form id="size-form" novalidate>
      <div class="dialog-heading"><span class="dialog-index">MAP SETTINGS / 01</span><button class="dialog-close" id="close-size" type="button" aria-label="Close map size dialog">×</button></div>
      <h2 id="dialog-title">Adjust map size<span class="heading-period">.</span></h2>
      <p id="dialog-description">Choose the number of rows and columns for your board.</p>
      <div class="size-fields">
        <label for="rows">Rows <input id="rows" name="rows" type="number" min="1" max="${MAX_DIMENSION}" step="1" inputmode="numeric" required aria-describedby="size-hint size-error"></label>
        <label for="columns">Columns <input id="columns" name="columns" type="number" min="1" max="${MAX_DIMENSION}" step="1" inputmode="numeric" required aria-describedby="size-hint size-error"></label>
      </div>
      <p class="size-hint" id="size-hint">Enter whole numbers from 1 to ${MAX_DIMENSION}.</p>
      <p class="size-error" id="size-error" role="alert" hidden></p>
      <div class="size-warning"><span aria-hidden="true">!</span><p>Reducing the map removes cells outside the new dimensions.</p></div>
      <div class="dialog-actions"><button class="button button--secondary" id="cancel-size" type="button">Cancel</button><button class="button button--primary" type="submit">Apply changes <span aria-hidden="true">↗</span></button></div>
    </form>
  </dialog>
`

const table = document.querySelector<HTMLTableElement>('#map-table')!
const sizeLabel = document.querySelector<HTMLElement>('#board-size')!
const openButton = document.querySelector<HTMLButtonElement>('#open-size')!
const dialog = document.querySelector<HTMLDialogElement>('#size-dialog')!
const form = document.querySelector<HTMLFormElement>('#size-form')!
const rowsInput = document.querySelector<HTMLInputElement>('#rows')!
const columnsInput = document.querySelector<HTMLInputElement>('#columns')!
const errorMessage = document.querySelector<HTMLElement>('#size-error')!
let map = createExampleMap()

function renderCell(cell: Cell, row: number, column: number): string {
  const stacked = cell.buildingID !== 0 && cell.unit !== null ? ' tile--stacked' : ''
  const building = cell.buildingID !== 0
    ? `<span class="tile-piece tile-building piece-building-${cell.buildingID}" aria-hidden="true"></span>`
    : ''
  const unit = cell.unit !== null
    ? `<span class="tile-piece tile-unit piece-unit-${cell.unit.unitID} piece-team-${cell.unit.teamID}" aria-hidden="true"></span><span class="tile-team tile-team--${cell.unit.teamID}" aria-hidden="true"></span>`
    : ''
  const description = `Row ${row + 1}, column ${column + 1}: ${describeCell(cell)}`

  return `<td class="tile tile--ground-${cell.groundTypeID}${stacked}" aria-label="${description}" title="${description}">${building}${unit}</td>`
}

function renderMap() {
  const rowCount = map.length
  const columnCount = map[0].length
  const headings = Array.from({ length: columnCount }, (_, column) => `<th scope="col">${String(column + 1).padStart(2, '0')}</th>`).join('')
  const rows = map.map((cells, row) => `<tr><th scope="row">${String(row + 1).padStart(2, '0')}</th>${cells.map((cell, column) => renderCell(cell, row, column)).join('')}</tr>`).join('')

  table.innerHTML = `<caption class="sr-only">Tactical map, ${rowCount} rows by ${columnCount} columns</caption><thead><tr><th class="map-corner" aria-label="Row and column">+</th>${headings}</tr></thead><tbody>${rows}</tbody>`
  sizeLabel.textContent = `${rowCount} × ${columnCount}`
}

function clearError() {
  errorMessage.hidden = true
  errorMessage.textContent = ''
  rowsInput.removeAttribute('aria-invalid')
  columnsInput.removeAttribute('aria-invalid')
}

openButton.addEventListener('click', () => {
  rowsInput.value = String(map.length)
  columnsInput.value = String(map[0].length)
  clearError()
  dialog.showModal()
  rowsInput.focus()
})

document.querySelector<HTMLButtonElement>('#close-size')!.addEventListener('click', () => dialog.close())
document.querySelector<HTMLButtonElement>('#cancel-size')!.addEventListener('click', () => dialog.close())
rowsInput.addEventListener('input', clearError)
columnsInput.addEventListener('input', clearError)

form.addEventListener('submit', (event) => {
  event.preventDefault()
  const rows = rowsInput.valueAsNumber
  const columns = columnsInput.valueAsNumber

  if (!isValidDimensions(rows, columns)) {
    const invalidRows = !isValidDimensions(rows, 1)
    rowsInput.setAttribute('aria-invalid', String(invalidRows))
    columnsInput.setAttribute('aria-invalid', String(!isValidDimensions(1, columns)))
    errorMessage.textContent = `Enter whole numbers from 1 to ${MAX_DIMENSION} for both dimensions.`
    errorMessage.hidden = false
    const invalidInput = invalidRows ? rowsInput : columnsInput
    invalidInput.focus()
    return
  }

  map = resizeMap(map, rows, columns)
  renderMap()
  dialog.close()
})

renderMap()
