import './style.css'
import { createExampleMap, describeCell, isValidDimensions, MAX_DIMENSION, resizeMap, type Cell } from './map'
import { attack, attackableCells, createGame, endTurn, moveUnit, reachableCells, runEnemyTurn, UNIT_STATS, type GameCell, type Position } from './game'
import { nextCell } from './navigation'

const app = document.querySelector<HTMLDivElement>('#app')!

app.innerHTML = `
  <div class="app-shell">
    <header class="topbar">
      <div class="brand" aria-label="Nano Tactic">
        <span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
        <span class="brand-wordmark">NANO<span>TACTIC</span><small>TACTICAL BOARD GAME</small></span>
      </div>
      <div class="topbar-status"><span class="status-dot"></span> MATCH SYSTEM <span class="status-divider">/</span> <strong>READY</strong></div>
    </header>

    <main class="page">
      <div class="page-heading">
        <div>
          <p class="eyebrow"><span>FIELD OPERATIONS</span><span class="eyebrow-line"></span> MAP / 01</p>
          <h1>Tactical <span>map</span><span class="heading-period">.</span></h1>
          <p class="page-description">Lead your squad across the field and outmaneuver the enemy.</p>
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
          <div class="match-panel">
            <div class="match-heading">
              <div><p class="match-label">MATCH STATUS</p><strong id="turn-status">Your turn</strong><span id="unit-count"></span></div>
              <div class="match-actions"><button class="button button--secondary" id="new-match" type="button">New match</button><button class="button button--primary" id="end-turn" type="button">End turn <span aria-hidden="true">↗</span></button></div>
            </div>
            <p class="selection-status" id="selection-status">Select a friendly unit to see its actions.</p>
            <p class="action-feedback" id="action-feedback" role="status" aria-live="polite">Select a blue unit to begin.</p>
          </div>
          <div class="board-body">
            <div class="map-scroll" role="region" aria-label="Tactical map. Use arrow keys to navigate cells and Enter or Space to choose. Scroll to see the whole board." tabindex="0">
              <table class="map" id="map-table"></table>
            </div>
          </div>
          <div class="board-footer"><span><span class="footer-plus">+</span> SCROLL TO EXPLORE</span><span>SELECT UNIT <span class="footer-divider">/</span> MOVE OR ATTACK</span></div>
        </section>

        <aside class="sidebar" aria-label="Map legend">
          <div class="sidebar-heading"><div><p class="eyebrow">FIELD GUIDE <span class="heading-period">/</span> 01</p><h2>Map legend</h2></div><span class="legend-cross" aria-hidden="true">✳</span></div>
          <p class="sidebar-intro">Select a blue unit, then a highlighted cell to move or attack. Use arrow keys to navigate cells and Enter or Space to choose.</p>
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
            <div class="unit-types"><span>Close <b>12 HP · 4 DMG · 1 RNG</b></span><span>Medium <b>10 HP · 3 DMG · 3 RNG</b></span><span>Long <b>8 HP · 2 DMG · 5 RNG</b></span></div>
            <div class="team-legend"><span><i class="team-dot team-dot--player"></i>Player</span><span><i class="team-dot team-dot--enemy"></i>Enemy AI</span></div>
            <p class="rules-hint">Move up to 3 cells and attack once per turn. Distance counts orthogonal steps; attacks ignore terrain. Mountains and unbridged water block movement.</p>
          </div>
          <div class="sidebar-footer"><span>FIELD GUIDE</span><strong><span class="status-dot"></span> READY</strong></div>
        </aside>
      </div>
      <footer class="page-footer"><span>NANO TACTIC <span class="footer-divider">/</span> TACTICAL MATCH</span><span>BUILT FOR THE FIELD <span class="footer-plus">✳</span></span></footer>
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
      <div class="size-warning"><span aria-hidden="true">!</span><p>Resizing restarts the match. Reducing the map removes cells outside the new dimensions. New match restores the full 20 × 20 map.</p></div>
      <div class="dialog-actions"><button class="button button--secondary" id="cancel-size" type="button">Cancel</button><button class="button button--primary" type="submit">Apply changes <span aria-hidden="true">↗</span></button></div>
    </form>
  </dialog>
`

const table = document.querySelector<HTMLTableElement>('#map-table')!
const mapScroll = document.querySelector<HTMLElement>('.map-scroll')!
const sizeLabel = document.querySelector<HTMLElement>('#board-size')!
const openButton = document.querySelector<HTMLButtonElement>('#open-size')!
const endTurnButton = document.querySelector<HTMLButtonElement>('#end-turn')!
const newMatchButton = document.querySelector<HTMLButtonElement>('#new-match')!
const turnStatus = document.querySelector<HTMLElement>('#turn-status')!
const unitCount = document.querySelector<HTMLElement>('#unit-count')!
const selectionStatus = document.querySelector<HTMLElement>('#selection-status')!
const actionFeedback = document.querySelector<HTMLElement>('#action-feedback')!
const dialog = document.querySelector<HTMLDialogElement>('#size-dialog')!
const form = document.querySelector<HTMLFormElement>('#size-form')!
const rowsInput = document.querySelector<HTMLInputElement>('#rows')!
const columnsInput = document.querySelector<HTMLInputElement>('#columns')!
const errorMessage = document.querySelector<HTMLElement>('#size-error')!
let setupMap = createExampleMap()
let game = createGame(setupMap)
let selected: Position | null = null
let activeCell = firstFriendlyCell(game.map)
let feedback = 'Select a blue unit to begin.'
let enemyTimer: number | undefined

function firstFriendlyCell(map: GameCell[][]): Position {
  for (let row = 0; row < map.length; row++) {
    const column = map[row].findIndex((cell) => cell.unit?.teamID === 0)
    if (column !== -1) return { row, column }
  }
  return { row: 0, column: 0 }
}

function positionKey({ row, column }: Position): string {
  return `${row},${column}`
}

function renderCell(cell: GameCell, row: number, column: number, moves: Set<string>, targets: Set<string>): string {
  const key = positionKey({ row, column })
  const isSelected = selected !== null && positionKey(selected) === key
  const stacked = cell.buildingID !== 0 && cell.buildingID !== 3 && cell.unit !== null ? ' tile--stacked' : ''
  const action = isSelected ? ' tile--selected' : moves.has(key) ? ' tile--move' : targets.has(key) ? ' tile--target' : ''
  const building = cell.buildingID === 3
    ? '<span class="tile-bridge" aria-hidden="true"></span>'
    : cell.buildingID !== 0
      ? `<span class="tile-building-base" aria-hidden="true"></span><span class="tile-piece tile-building piece-building-${cell.buildingID}" aria-hidden="true"></span>`
      : ''
  const unit = cell.unit !== null
    ? `<span class="tile-unit-base tile-unit-base--${cell.unit.teamID}" aria-hidden="true"></span><span class="tile-piece tile-unit piece-unit-${cell.unit.unitID} piece-team-${cell.unit.teamID}" aria-hidden="true"></span><span class="tile-health tile-health--${cell.unit.teamID}" aria-hidden="true">${cell.unit.health}</span>`
    : ''
  const unitDescription = cell.unit === null ? '' : `, ${cell.unit.health} of ${UNIT_STATS[cell.unit.unitID].health} health, move ${cell.unit.moved ? 'used' : 'available'}, attack ${cell.unit.attacked ? 'used' : 'available'}`
  const actionDescription = isSelected ? ', selected' : moves.has(key) ? ', available move' : targets.has(key) ? ', attack target' : ''
  const description = `Row ${row + 1}, column ${column + 1}: ${describeCell(cell)}${unitDescription}${actionDescription}`

  return `<td class="tile tile--ground-${cell.groundTypeID}${stacked}${action}"><button class="tile-button" type="button" data-row="${row}" data-column="${column}" tabindex="${positionKey(activeCell) === key ? 0 : -1}" aria-label="${description}" aria-pressed="${isSelected}" title="${description}">${building}${unit}</button></td>`
}

function renderMap(focus?: Position) {
  const scrollTop = mapScroll.scrollTop
  const scrollLeft = mapScroll.scrollLeft
  const focusCell = focus ?? (table.contains(document.activeElement) ? activeCell : undefined)
  const rowCount = game.map.length
  const columnCount = game.map[0].length
  const moves = new Set(selected ? reachableCells(game, selected).map(positionKey) : [])
  const targets = new Set(selected ? attackableCells(game, selected).map(positionKey) : [])
  const headings = Array.from({ length: columnCount }, (_, column) => `<th scope="col">${String(column + 1).padStart(2, '0')}</th>`).join('')
  const rows = game.map.map((cells, row) => `<tr><th scope="row">${String(row + 1).padStart(2, '0')}</th>${cells.map((cell, column) => renderCell(cell, row, column, moves, targets)).join('')}</tr>`).join('')

  table.innerHTML = `<caption class="sr-only">Tactical map, ${rowCount} rows by ${columnCount} columns</caption><thead><tr><th class="map-corner" aria-label="Row and column">+</th>${headings}</tr></thead><tbody>${rows}</tbody>`
  sizeLabel.textContent = `${rowCount} × ${columnCount}`
  mapScroll.scrollTop = scrollTop
  mapScroll.scrollLeft = scrollLeft
  if (focusCell) table.querySelector<HTMLButtonElement>(`[data-row="${focusCell.row}"][data-column="${focusCell.column}"]`)?.focus({ preventScroll: true })

  const units = game.map.flatMap((row) => row.flatMap((cell) => cell.unit === null ? [] : [cell.unit]))
  unitCount.textContent = `Player ${units.filter((unit) => unit.teamID === 0).length} / Enemy ${units.filter((unit) => unit.teamID === 1).length}`
  turnStatus.textContent = game.winner === 'draw' ? 'Match ended: no units' : game.winner === 0 ? 'Victory — player wins' : game.winner === 1 ? 'Defeat — enemy wins' : game.turn === 0 ? 'Your turn' : 'Enemy turn'
  endTurnButton.disabled = game.turn !== 0 || game.winner !== null
  const unit = selected ? game.map[selected.row]?.[selected.column]?.unit : null
  selectionStatus.textContent = game.winner !== null ? 'Start a new match to play again.' : game.turn === 1 ? 'Enemy is taking its turn.' : unit
    ? `${UNIT_STATS[unit.unitID].name} · ${unit.health}/${UNIT_STATS[unit.unitID].health} HP · Move ${unit.moved ? 'used' : 'ready'} · Attack ${unit.attacked ? 'used' : 'ready'}`
    : 'Select a friendly unit to see its actions.'
  actionFeedback.textContent = game.winner === null ? feedback : `${turnStatus.textContent}. ${feedback}`
}

function startMatch(map: Cell[][], message: string) {
  if (enemyTimer !== undefined) window.clearTimeout(enemyTimer)
  enemyTimer = undefined
  setupMap = map
  game = createGame(setupMap)
  selected = null
  activeCell = firstFriendlyCell(game.map)
  feedback = message
  renderMap()
}

function clearError() {
  errorMessage.hidden = true
  errorMessage.textContent = ''
  rowsInput.removeAttribute('aria-invalid')
  columnsInput.removeAttribute('aria-invalid')
}

openButton.addEventListener('click', () => {
  rowsInput.value = String(setupMap.length)
  columnsInput.value = String(setupMap[0].length)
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

  startMatch(resizeMap(setupMap, rows, columns), 'Map resized and match restarted. New match restores the full map.')
  dialog.close()
})

table.addEventListener('focusin', (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>('.tile-button')
  if (!button) return
  table.querySelector<HTMLButtonElement>('.tile-button[tabindex="0"]')?.setAttribute('tabindex', '-1')
  button.tabIndex = 0
  activeCell = { row: Number(button.dataset.row), column: Number(button.dataset.column) }
})

table.addEventListener('keydown', (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>('.tile-button')
  if (!button) return
  const position = nextCell(event.key, activeCell, game.map.length, game.map[0].length)
  if (!position) return
  event.preventDefault()
  table.querySelector<HTMLButtonElement>(`[data-row="${position.row}"][data-column="${position.column}"]`)?.focus()
})

table.addEventListener('click', (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>('.tile-button')
  if (!button || game.turn !== 0 || game.winner !== null) return
  const position = { row: Number(button.dataset.row), column: Number(button.dataset.column) }
  activeCell = position
  const cell = game.map[position.row][position.column]

  if (cell.unit?.teamID === 0) {
    selected = selected && positionKey(selected) === positionKey(position) ? null : position
    feedback = selected ? 'Choose a highlighted cell to move or attack.' : 'Unit deselected.'
  } else if (selected === null) {
    feedback = 'Select a friendly blue unit first.'
  } else if (cell.unit?.teamID === 1) {
    const attacker = game.map[selected.row][selected.column].unit!
    if (attack(game, selected, position)) {
      feedback = cell.unit ? `Attack dealt ${UNIT_STATS[attacker.unitID].damage} damage.` : 'Enemy unit defeated.'
    } else {
      feedback = attacker.attacked ? 'This unit has already attacked this turn.' : 'Enemy is out of attack range.'
    }
  } else {
    const unit = game.map[selected.row][selected.column].unit!
    if (moveUnit(game, selected, position)) {
      selected = position
      feedback = 'Unit moved. You can still attack if you have not already.'
    } else {
      feedback = unit.moved ? 'This unit has already moved this turn.' : 'Cannot move there: check distance, terrain, and occupied cells.'
    }
  }
  renderMap(position)
})

endTurnButton.addEventListener('click', () => {
  if (!endTurn(game)) return
  selected = null
  feedback = 'Enemy is taking its turn.'
  renderMap()
  const currentGame = game
  enemyTimer = window.setTimeout(() => {
    if (game !== currentGame) return
    enemyTimer = undefined
    runEnemyTurn(game)
    feedback = game.winner === null ? 'Enemy turn complete. Select a unit.' : 'Enemy turn complete.'
    renderMap()
  }, 350)
})

newMatchButton.addEventListener('click', () => startMatch(createExampleMap(), 'New match started on the full example map.'))

renderMap()
