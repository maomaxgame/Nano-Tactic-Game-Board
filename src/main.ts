import './style.css'
import { createScenario, EXAMPLE_MAP_SIZE, describeCell, isValidDimensions, MAX_DIMENSION, type Cell } from './map'
import { BUILDING_HEALTH, COLLISION_DAMAGE, createGame, DEFENSE_ROUNDS, endTurn, enemyAttackPreviews, enemyTurnActions, hasAvailableActions, previewUnit, unitStatus, UNIT_STATS, type EnemyAction, type EnemyAttackPreview, type GameCell, type Position } from './game'
import { attackPreview as forecastPreview, attackPreviewTarget, battleResult, chooseCell, describeStrike, enemyIntentText, liveFeedback, matchStatus, missionText, type CombatEffect } from './interaction'
import { nextCell } from './navigation'
import { fitTileSize, startPan, wheelZoom, zoomScrollOffset } from './panning'
import { selectionPreview } from './selection'
import { ActionPlayback, displayedIntents, intentConnections, strikeFeedback, strikeSequence, type StrikeStage } from './combat-animation'
import { SoundEffects } from './sfx'

const app = document.querySelector<HTMLDivElement>('#app')!

app.innerHTML = `
  <div class="app-shell">
    <header class="hud">
      <div class="selection-portrait" id="selection-portrait" role="img" aria-label="No selection" data-team="neutral">
        <span class="portrait-placeholder" aria-hidden="true">✛</span>
        <span id="selection-image" aria-hidden="true"></span>
        <span class="portrait-caption" aria-hidden="true">SELECTION</span>
      </div>
      <div class="hud-copy">
        <div class="hud-status" role="region" aria-label="Match information" tabindex="0">
          <div class="match-heading"><span class="brand">NANO<span>TACTIC</span></span><strong id="turn-status">Your turn</strong><span id="unit-count"></span></div>
          <p class="mission-status" id="mission-status" role="status" aria-live="polite"></p>
          <details class="combat-details" open>
            <summary>Enemy threats · always visible · attack order</summary>
            <p class="threat-legend">Ring: attacker · dashed arrow: enemy threat · brackets: target · solid trace: current action. Select an attacker or target to follow its threat.</p>
            <ol id="enemy-intents" aria-label="Locked enemy attacks"></ol>
          </details>
          <details class="combat-details">
            <summary>Defense and push rules</summary>
            <p>Keep at least one building standing for ${DEFENSE_ROUNDS} full rounds. Buildings have ${BUILDING_HEALTH} HP. Losing all buildings or all blue units ends the mission. Eliminating enemies does not end defense early.</p>
            <p>Ranged units deal damage without pushing, even at close range. Close combat damages and pushes survivors. Pusher deals 0 direct damage and only pushes, using its normal attack action. Hover or focus an enemy to preview damage and displacement.</p>
            <p>Pushes move a survivor one cell away along the dominant axis (horizontal on ties). Units, live buildings, mountains and map edges block pushes: ${COLLISION_DAMAGE} collision damage to the pushed unit and blocking unit or building. No chain pushes. Water destroys units; bridges are safe. Ruins are walkable.</p>
            <p>Enemy targets are locked relative to their attacker: pushing a shooter shifts its target. Empty cells miss, off-map shots cancel, and dead enemies cannot fire. Attacks resolve first; enemies reposition afterward, before your next turn.</p>
          </details>
          <p class="selection-status" id="selection-status">Select a friendly unit or inspect an enemy.</p>
          <p class="friendly-status" id="friendly-status" aria-label="Friendly unit action status"></p>
          <p class="action-feedback" id="action-feedback" role="status" aria-live="polite">Select a blue unit to begin.</p>
        </div>
        <p class="attack-preview" id="attack-preview" tabindex="0" role="status" aria-live="polite" hidden></p>
      </div>
      <div class="hud-actions">
        <button class="button button--primary" id="end-turn" type="button">End turn <span aria-hidden="true">↗</span></button>
        <details class="settings">
          <summary aria-label="Map settings" title="Map settings">⚙</summary>
          <div class="settings-menu">
            <button id="open-size" type="button">Adjust map size</button>
            <button id="restart-match" type="button">Restart match</button>
          </div>
        </details>
      </div>
    </header>
    <main class="map-area">
      <div class="map-scroll" role="region" aria-label="Tactical map. Drag to move the view. Scroll to zoom between 50% and 200%. Right-click to cancel. Use arrow keys to navigate cells and Enter or Space to choose. Press A to attempt an attack. Press P to read attack consequences, Escape to return." tabindex="0">
        <div class="map-stage"><div class="board"><table class="map" id="map-table"></table><svg class="intent-paths" id="intent-paths" aria-hidden="true"></svg></div></div>
      </div>
      <div class="end-prompt" id="end-prompt" hidden><button class="button button--primary end-prompt-button" id="end-turn-center" type="button">No actions available · End turn ↗</button></div>
      <section class="battle-result" id="battle-result" role="region" aria-labelledby="result-label" hidden>
        <div class="battle-result-panel">
          <span class="result-index">TACTICAL COMMAND / MISSION REPORT</span>
          <div role="status" aria-live="polite" aria-atomic="true"><h1 id="result-label"></h1><p id="result-detail"></p></div>
          <button class="button button--primary" id="new-match" type="button">New battle <span aria-hidden="true">↗</span></button>
        </div>
      </section>
    </main>
  </div>

  <dialog class="size-dialog" id="size-dialog" aria-labelledby="dialog-title" aria-describedby="dialog-description">
    <form id="size-form" novalidate>
      <div class="dialog-heading"><span class="dialog-index">MAP SETTINGS / 01</span><button class="dialog-close" id="close-size" type="button" aria-label="Close map size dialog">×</button></div>
      <h2 id="dialog-title">Adjust map size<span class="heading-period">.</span></h2>
      <p id="dialog-description">Choose the number of rows and columns for your board.</p>
      <div class="size-fields">
        <label for="rows">Rows <input id="rows" name="rows" type="number" min="${EXAMPLE_MAP_SIZE.rows}" max="${MAX_DIMENSION}" step="1" inputmode="numeric" required aria-describedby="size-hint size-error"></label>
        <label for="columns">Columns <input id="columns" name="columns" type="number" min="${EXAMPLE_MAP_SIZE.columns}" max="${MAX_DIMENSION}" step="1" inputmode="numeric" required aria-describedby="size-hint size-error"></label>
      </div>
      <p class="size-hint" id="size-hint">Whole numbers only: rows ${EXAMPLE_MAP_SIZE.rows}–${MAX_DIMENSION}, columns ${EXAMPLE_MAP_SIZE.columns}–${MAX_DIMENSION}.</p>
      <p class="size-error" id="size-error" role="alert" hidden></p>
      <div class="size-warning"><span aria-hidden="true">!</span><p>Applying changes generates a new combat scenario at the chosen size. New battle and Restart match generate another scenario at the default ${EXAMPLE_MAP_SIZE.columns} × ${EXAMPLE_MAP_SIZE.rows} size. Blue units deploy on the left; 2–5 enemies deploy outside their starting zone.</p></div>
      <div class="dialog-actions"><button class="button button--secondary" id="cancel-size" type="button">Cancel</button><button class="button button--primary" type="submit">Apply changes <span aria-hidden="true">↗</span></button></div>
    </form>
  </dialog>
`

const portrait = document.querySelector<HTMLElement>('#selection-portrait')!
const selectionImage = document.querySelector<HTMLElement>('#selection-image')!
const table = document.querySelector<HTMLTableElement>('#map-table')!
const intentPaths = document.querySelector<SVGSVGElement>('#intent-paths')!
const mapScroll = document.querySelector<HTMLElement>('.map-scroll')!
const board = document.querySelector<HTMLElement>('.board')!
const endTurnButton = document.querySelector<HTMLButtonElement>('#end-turn')!
const centerEndTurnButton = document.querySelector<HTMLButtonElement>('#end-turn-center')!
const endPrompt = document.querySelector<HTMLElement>('#end-prompt')!
const newMatchButton = document.querySelector<HTMLButtonElement>('#new-match')!
const resultPanel = document.querySelector<HTMLElement>('#battle-result')!
const resultLabel = document.querySelector<HTMLElement>('#result-label')!
const resultDetail = document.querySelector<HTMLElement>('#result-detail')!
const settings = document.querySelector<HTMLDetailsElement>('.settings')!
const turnStatus = document.querySelector<HTMLElement>('#turn-status')!
const missionStatus = document.querySelector<HTMLElement>('#mission-status')!
const attackPreview = document.querySelector<HTMLElement>('#attack-preview')!
const enemyIntents = document.querySelector<HTMLOListElement>('#enemy-intents')!
const unitCount = document.querySelector<HTMLElement>('#unit-count')!
const selectionStatus = document.querySelector<HTMLElement>('#selection-status')!
const friendlyStatus = document.querySelector<HTMLElement>('#friendly-status')!
const actionFeedback = document.querySelector<HTMLElement>('#action-feedback')!
const dialog = document.querySelector<HTMLDialogElement>('#size-dialog')!
const form = document.querySelector<HTMLFormElement>('#size-form')!
const rowsInput = document.querySelector<HTMLInputElement>('#rows')!
const columnsInput = document.querySelector<HTMLInputElement>('#columns')!
const errorMessage = document.querySelector<HTMLElement>('#size-error')!
let setupMap = createScenario()
let game = createGame(setupMap)
let selected: Position | null = null
let hoveredCell: Position | null = null
let previewedTarget: Position | null = null
let activeCell = firstFriendlyCell(game.map)
let feedback = 'Select a blue unit to begin.'
let visual: CombatEffect | Extract<EnemyAction, { kind: 'move' }> | null = null
let strikeStage: StrikeStage | null = null
let impact: 'projectile' | 'melee' | null = null
let viewMap: GameCell[][] | null = null
let viewPlans: EnemyAttackPreview[] | null = null
const playback = new ActionPlayback()
const sounds = new SoundEffects()
document.addEventListener('pointerdown', () => sounds.unlock(), { capture: true })
document.addEventListener('keydown', () => sounds.unlock(), { capture: true })
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
let zoom = 1
let targetZoom = 1
let zoomFrame = 0
let zoomTime = 0
let zoomPointer = { x: 0, y: 0 }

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

function directionSymbol(from: Position, to: Position): string {
  const dr = to.row - from.row, dc = to.column - from.column
  return dr === 0 ? (dc > 0 ? '→' : '←') : dc === 0 ? (dr > 0 ? '↓' : '↑') : dr > 0 ? (dc > 0 ? '↘' : '↙') : (dc > 0 ? '↗' : '↖')
}

function renderCell(cell: GameCell, row: number, column: number, moves: Set<string>, range: Set<string>, targets: Set<string>, inspectingEnemy: boolean, plans: EnemyAttackPreview[]): string {
  const key = positionKey({ row, column })
  const incoming = plans.filter((plan) => plan.to && plan.status !== 'off-map' && positionKey(plan.to) === key)
  const outgoing = plans.filter((plan) => positionKey(plan.from) === key)
  const isRuin = cell.buildingHealth === 0
  const isSelected = selected !== null && positionKey(selected) === key
  const strike = visual?.kind === 'attack' ? visual : null
  const impactOnTarget = impact && strike && positionKey(strike.position) === key
  const effects = strikeStage?.effects.filter(({ position }) => positionKey(position) === key) ?? []
  const moving = visual?.kind === 'move' && positionKey(visual.to) === key
    || strikeStage?.kind === 'push' && strike?.outcome.push && positionKey(strike.outcome.push.to) === key
  const source = strikeStage && ['aim', 'travel', 'hit', 'contact'].includes(strikeStage.kind) && strike && positionKey(strike.from) === key
  const blocked = strikeStage?.kind === 'collision' && strike?.outcome.push && [strike.outcome.push.from, strike.outcome.push.to].some((position) => positionKey(position) === key)
  let effectLabel = ''
  if (visual?.kind === 'move' && moving) effectLabel = `MOVE ${directionSymbol(visual.from, visual.to)}`
  if (visual?.kind === 'failure' && positionKey(visual.position) === key) effectLabel = 'INVALID'
  if (strikeStage?.kind === 'hit' && strike && positionKey(strike.position) === key) effectLabel = effects.length ? `HIT −${effects[0].damage}` : 'MISS'
  if (strikeStage?.kind === 'contact' && strike && positionKey(strike.position) === key) effectLabel = 'CONTACT'
  if (strikeStage?.kind === 'push' && moving && strike?.outcome.push) effectLabel = `PUSH ${directionSymbol(strike.outcome.push.from, strike.outcome.push.to)}`
  if (strikeStage?.kind === 'collision' && effects.length) effectLabel = `${positionKey(strike!.position) === key ? 'BLOCK' : 'COLLISION'} −${effects[0].damage}`
  if (strikeStage?.kind === 'death' && effects.length) effectLabel = effects[0].cause === 'water' ? 'SUNK' : effects[0].target === 'building' ? 'RUIN' : 'KO'
  const classes = [
    'tile', `tile--ground-${cell.groundTypeID}`,
    game.turn === 0 && game.winner === null && (cell.unit !== null || (selected !== null && !inspectingEnemy)) ? 'tile--interactive' : '',
    cell.buildingID !== 0 && cell.buildingID !== 3 && cell.unit !== null ? 'tile--stacked' : '',
    isSelected ? 'tile--selected' : '',
    moves.has(key) ? 'tile--move' : '',
    range.has(key) ? (inspectingEnemy ? 'tile--enemy-range' : 'tile--range') : '',
    targets.has(key) ? (inspectingEnemy ? 'tile--threatened' : 'tile--target') : '',
    incoming.length ? 'tile--intent' : '',
    outgoing.some((plan) => plan.status === 'attack') ? 'tile--intent-source' : '',
    isRuin ? 'tile--ruin' : '',
    moving ? 'tile--moving' : '',
    effectLabel || blocked ? 'tile--effect' : '',
    impactOnTarget ? 'tile--impact' : '',
    blocked || strikeStage?.kind === 'collision' && effects.length ? 'tile--collision' : '',
    strikeStage?.kind === 'death' && effects.length ? (effects[0].cause === 'water' ? 'tile--sinking' : 'tile--dying') : '',
    source ? 'tile--attacker' : '',
  ].filter(Boolean).join(' ')
  const building = cell.buildingID === 3
    ? '<span class="tile-bridge" aria-hidden="true"></span>'
    : cell.buildingID !== 0
      ? `<span class="tile-building-base" aria-hidden="true"></span><span class="tile-piece tile-building piece-building-${cell.buildingID}" aria-hidden="true"></span>`
      : ''
  const unit = cell.unit !== null
    ? `<span class="unit-group" aria-hidden="true"><span class="tile-unit-base tile-unit-base--${cell.unit.teamID}"></span><span class="tile-piece tile-unit piece-unit-${cell.unit.unitID} piece-team-${cell.unit.teamID}"></span><span class="tile-health tile-health--${cell.unit.teamID}" style="--health: ${Math.max(0, cell.unit.health) / UNIT_STATS[cell.unit.unitID].health * 100}%"><span></span></span></span>`
    : ''
  const marker = targets.has(key) ? '<span class="target-marker" aria-hidden="true">✛</span>' : ''
  const objective = cell.buildingHealth !== null ? `<span class="tile-health tile-health--building" style="--health: ${Math.max(0, cell.buildingHealth) / BUILDING_HEALTH * 100}%" aria-hidden="true"><span></span></span>` : ''
  const intention = incoming.length ? '<span class="intent-target" aria-hidden="true"></span>' : ''
  const badge = effectLabel ? `<span class="effect-badge effect-badge--${visual?.kind === 'failure' ? 'failure' : strikeStage?.kind ?? 'move'}" aria-hidden="true">${effectLabel}</span>` : ''
  const unitDescription = cell.unit === null ? '' : `, ${cell.unit.health} of ${UNIT_STATS[cell.unit.unitID].health} health${cell.unit.teamID === 0 ? `, ${unitStatus(cell.unit)}` : ''}`
  const actions = [cell.buildingHealth !== null ? (isRuin ? 'destroyed building, walkable ruins' : `protected building, ${cell.buildingHealth} of ${BUILDING_HEALTH} health`) : '', isSelected ? 'selected' : '', moves.has(key) ? (inspectingEnemy ? 'enemy movement preview' : 'available move') : '', range.has(key) ? (inspectingEnemy ? 'enemy attack range' : 'available attack range') : '', targets.has(key) ? (inspectingEnemy ? 'player unit threatened' : 'attack target') : ''].filter(Boolean)
  const intentDescription = [...outgoing, ...incoming].map(enemyIntentText).join(' ')
  const description = `Row ${row + 1}, column ${column + 1}: ${describeCell(cell)}${unitDescription}${actions.length ? `, ${actions.join(', ')}` : ''}${intentDescription ? `. ${intentDescription}` : ''}`
  const attackDirection = source ? ` style="--attack-x: ${Math.sign(strike!.position.column - column) * 12}%; --attack-y: ${Math.sign(strike!.position.row - row) * 12}%"` : ''
  const hitEffect = impactOnTarget ? `<span class="combat-impact combat-impact--${impact}" style="--impact-angle: ${Math.atan2(strike!.position.row - strike!.from.row, strike!.position.column - strike!.from.column) * 180 / Math.PI}deg" aria-hidden="true"></span>` : ''
  return `<td class="${classes}"${attackDirection}><button class="tile-button" type="button" data-row="${row}" data-column="${column}" tabindex="${positionKey(activeCell) === key ? 0 : -1}" aria-label="${description}" aria-pressed="${isSelected}" title="${description}">${building}${unit}${marker}${objective}${intention}${badge}${hitEffect}</button></td>`
}

function renderAttackPreview() {
  const focused = table.contains(document.activeElement) ? (document.activeElement as Element).closest<HTMLButtonElement>('.tile-button') : null
  previewedTarget = attackPreviewTarget(hoveredCell, focused ? { row: Number(focused.dataset.row), column: Number(focused.dataset.column) } : null, previewedTarget, document.activeElement === attackPreview)
  const preview = playback.busy || mapScroll.classList.contains('map-scroll--dragging') ? null : forecastPreview(game, selected, previewedTarget)
  attackPreview.textContent = preview?.text ?? ''
  attackPreview.hidden = preview === null
  for (const badge of table.querySelectorAll('.preview-badge')) badge.remove()
  for (const tile of table.querySelectorAll<HTMLElement>('[data-preview]')) delete tile.dataset.preview
  const layer = intentPaths.querySelector<SVGGElement>('#preview-layer')!
  layer.replaceChildren()
  if (!preview) return
  for (const mark of preview.marks) {
    const button = table.querySelector<HTMLButtonElement>(`[data-row="${mark.position.row}"][data-column="${mark.position.column}"]`)!
    button.parentElement!.dataset.preview = mark.kind
    const badge = document.createElement('span')
    badge.className = 'preview-badge'
    badge.setAttribute('aria-hidden', 'true')
    badge.textContent = mark.text
    button.append(badge)
  }
  const push = preview.outcome.push
  if (push) {
    const x = push.from.column * 100 + 50, y = push.from.row * 100 + 50
    const scale = push.blocked ? 40 : 100
    const endX = x + (push.to.column - push.from.column) * scale
    const endY = y + (push.to.row - push.from.row) * scale
    layer.innerHTML = `<path class="path-backing" d="M ${x} ${y} L ${endX} ${endY}"/><path class="preview-line${push.blocked ? ' preview-line--blocked' : ''}" d="M ${x} ${y} L ${endX} ${endY}"${push.blocked ? '' : ' marker-end="url(#action-arrow)"'}/>${push.blocked ? `<path class="preview-block" d="M ${endX - 9} ${endY - 9} l 18 18 M ${endX + 9} ${endY - 9} l -18 18"/>` : ''}`
  }
}

function renderConnections(plans: EnemyAttackPreview[]) {
  intentPaths.setAttribute('viewBox', `0 0 ${game.map[0].length * 100} ${game.map.length * 100}`)
  intentPaths.setAttribute('preserveAspectRatio', 'none')
  const warnings = intentConnections(plans)
  const selection = selected
  const paths = warnings.map((line) => {
    const focused = selection && [line.from, line.to].some((point) => point.x === selection.column * 100 + 50 && point.y === selection.row * 100 + 50)
    const dash = ['7 7', '12 5', '3 5'][line.order % 3]
    return `<g class="warning-connection${focused ? ' warning-connection--focused' : ''}" data-order="${line.order}" style="--threat-dash: ${dash}"><circle class="warning-source" cx="${line.from.x}" cy="${line.from.y}" r="38"/><path class="path-backing" d="${line.path}"/><path class="warning-line" d="${line.path}" marker-end="url(#warning-arrow)"/></g>`
  }).join('')
  let actionPath = ''
  if (visual?.kind === 'move' || visual?.kind === 'attack' && strikeStage?.kind === 'push') {
    const movement = visual.kind === 'move' ? visual : { from: visual.outcome.push!.from, path: [visual.outcome.push!.to] }
    actionPath = [movement.from, ...movement.path].map((position, index) => `${index ? 'L' : 'M'} ${position.column * 100 + 50} ${position.row * 100 + 50}`).join(' ')
  } else if (visual?.kind === 'attack' && strikeStage && ['aim', 'travel', 'hit', 'contact'].includes(strikeStage.kind)) {
    actionPath = intentConnections([{ order: 1, from: visual.from, to: visual.position, status: 'attack', outcome: visual.outcome }])[0]?.path ?? ''
  }
  intentPaths.innerHTML = `<defs><marker id="warning-arrow" viewBox="0 0 24 24" refX="21" refY="12" markerWidth="28" markerHeight="28" markerUnits="userSpaceOnUse" orient="auto"><path d="M 3 3 L 21 12 L 3 21 L 7 12 Z" fill="#ffcc86" stroke="#231f19" stroke-width="3"/></marker><marker id="action-arrow" viewBox="0 0 24 24" refX="21" refY="12" markerWidth="28" markerHeight="28" markerUnits="userSpaceOnUse" orient="auto"><path d="M 3 3 L 21 12 L 3 21 L 7 12 Z" fill="#efffff" stroke="#16333c" stroke-width="3"/></marker></defs>${paths}${actionPath ? `<g class="action-connection action-connection--${strikeStage?.kind ?? 'move'}"><path class="path-backing" d="${actionPath}"/><path class="action-line" pathLength="100" d="${actionPath}" marker-end="url(#action-arrow)"/></g>` : ''}<g id="preview-layer"></g>`
}

function renderMap(focus?: Position) {
  hoveredCell = null
  fitMap()
  const scrollTop = mapScroll.scrollTop
  const scrollLeft = mapScroll.scrollLeft
  const focusCell = focus ?? (table.contains(document.activeElement) ? activeCell : undefined)
  const rowCount = game.map.length
  const columnCount = game.map[0].length
  const displayedMap = viewMap ?? game.map
  const displayedGame = { ...game, map: displayedMap, winner: playback.busy ? null : game.winner }
  const selectedUnit = selected ? displayedMap[selected.row]?.[selected.column]?.unit : null
  const inspectingEnemy = selectedUnit?.teamID === 1
  const preview = selected && !playback.busy && game.turn === 0 && game.winner === null ? previewUnit(game, selected) : { moves: [], range: [], targets: [] }
  const moves = new Set(preview.moves.map(positionKey))
  const range = new Set(preview.range.map(positionKey))
  const targets = new Set(preview.targets.map(positionKey))
  const plans = displayedIntents(enemyAttackPreviews(game), viewPlans, strikeStage)
  const rows = displayedMap.map((cells, row) => `<tr>${cells.map((cell, column) => renderCell(cell, row, column, moves, range, targets, inspectingEnemy, plans)).join('')}</tr>`).join('')

  table.innerHTML = `<caption class="sr-only">Tactical map, ${rowCount} rows by ${columnCount} columns</caption><tbody>${rows}</tbody>`
  table.dataset.stage = strikeStage?.kind ?? visual?.kind ?? 'planning'
  table.setAttribute('aria-busy', String(playback.busy))
  renderConnections(plans)
  mapScroll.scrollTop = scrollTop
  mapScroll.scrollLeft = scrollLeft
  if (focusCell) table.querySelector<HTMLButtonElement>(`[data-row="${focusCell.row}"][data-column="${focusCell.column}"]`)?.focus({ preventScroll: true })

  const units = displayedMap.flatMap((cells, row) => cells.flatMap((cell, column) => cell.unit === null || cell.unit.health <= 0 ? [] : [{ unit: cell.unit, row, column }]))
  unitCount.textContent = `Player ${units.filter(({ unit }) => unit.teamID === 0).length} / Enemy ${units.filter(({ unit }) => unit.teamID === 1).length}`
  turnStatus.textContent = matchStatus(displayedGame)
  missionStatus.textContent = missionText(displayedGame)
  enemyIntents.replaceChildren(...plans.map((plan) => {
    const item = document.createElement('li')
    item.textContent = enemyIntentText(plan)
    return item
  }))
  if (plans.length === 0) {
    const item = document.createElement('li')
    item.textContent = game.winner === null ? 'No enemy attacks. Keep defending until the round counter reaches zero.' : 'Mission ended.'
    enemyIntents.append(item)
  }
  endTurnButton.disabled = playback.busy || game.turn !== 0 || game.winner !== null
  endTurnButton.hidden = displayedGame.winner !== null
  const outcome = battleResult(game, playback.busy)
  const enteringResult = resultPanel.hidden && outcome !== null
  resultPanel.hidden = outcome === null
  mapScroll.inert = outcome !== null
  if (enteringResult) {
    resultPanel.dataset.outcome = outcome.label.toLowerCase()
    resultLabel.textContent = outcome.label
    resultDetail.textContent = outcome.detail
    newMatchButton.focus({ preventScroll: true })
  }
  endPrompt.hidden = playback.busy || game.winner !== null || game.turn !== 0 || hasAvailableActions(game)
  selectionStatus.textContent = displayedGame.winner !== null ? 'Start a new match to play again.' : game.turn === 1 ? 'Resolving locked attacks, then enemy repositioning.' : selectedUnit
    ? `${inspectingEnemy ? 'Enemy preview' : 'Selected'}: ${UNIT_STATS[selectedUnit.unitID].name} · ${selectedUnit.health}/${UNIT_STATS[selectedUnit.unitID].health} HP${inspectingEnemy ? ' · fresh turn' : ` · ${unitStatus(selectedUnit)}`}`
    : 'Select a friendly unit or inspect an enemy.'
  friendlyStatus.textContent = units.filter(({ unit }) => unit.teamID === 0).map(({ unit, row, column }) => `${UNIT_STATS[unit.unitID].name} ${row + 1},${column + 1}: ${unitStatus(unit)}`).join('  •  ')
  const stageMessage = visual?.kind === 'attack' && strikeStage
    ? `${{ aim: 'Preparing attack', travel: 'Attack in flight', hit: 'Impact', contact: 'Contact', push: 'Push', collision: 'Collision', death: 'Destruction' }[strikeStage.kind]}: ${visual.from.row + 1},${visual.from.column + 1} → ${visual.position.row + 1},${visual.position.column + 1}. ${strikeStage.effects.map((effect) => `${effect.target} at ${effect.position.row + 1},${effect.position.column + 1}: ${effect.damage} damage, ${effect.remainingHealth} health remaining.`).join(' ')}`
    : feedback
  actionFeedback.textContent = liveFeedback(displayedGame, stageMessage)
  const previewImage = selectionPreview(selected ? game.map[selected.row]?.[selected.column] ?? null : null)
  selectionImage.className = previewImage.classes
  selectionImage.hidden = previewImage.classes === ''
  portrait.dataset.team = previewImage.team
  portrait.setAttribute('aria-label', previewImage.label)
  portrait.querySelector<HTMLElement>('.portrait-placeholder')!.hidden = previewImage.classes !== ''
  renderAttackPreview()
}

function clearTimers() {
  cancelAnimationFrame(zoomFrame)
  zoomFrame = 0
  targetZoom = zoom
  playback.cancel()
  sounds.clear()
  for (const animation of table.getAnimations({ subtree: true })) animation.cancel()
  viewMap = null
  viewPlans = null
  strikeStage = null
  impact = null
  visual = null
}

function animateMovement(action: Extract<EnemyAction, { kind: 'move' }>, duration: number) {
  if (reducedMotion.matches) return
  const destination = table.querySelector<HTMLButtonElement>(`[data-row="${action.to.row}"][data-column="${action.to.column}"]`)
  const frames = [action.from, ...action.path].map((position) => ({
    transform: `translate(calc(${position.column - action.to.column} * var(--tile-size)), calc(${position.row - action.to.row} * var(--tile-size)))`,
  }))
  destination?.querySelector('.unit-group')?.animate(frames, { duration, easing: 'cubic-bezier(.25, .1, .25, 1)' })
}

async function presentAction(effect: NonNullable<typeof visual>, before: GameCell[][], beforePlans: EnemyAttackPreview[], focus?: Position): Promise<boolean> {
  viewMap = before
  viewPlans = beforePlans
  visual = effect
  const currentGame = game
  const steps: { duration: number, show: () => void }[] = []
  if (effect.kind === 'attack') {
    const unitID = before[effect.from.row][effect.from.column].unit!.unitID
    const target = before[effect.position.row]?.[effect.position.column]
    const targetPresent = Boolean(target?.unit) || (target?.buildingHealth ?? 0) > 0
    for (const stage of strikeSequence(effect.outcome, targetPresent)) {
      const duration = reducedMotion.matches ? (stage.kind === 'death' ? 450 : 250)
        : { aim: 180, travel: 280, hit: 400, contact: 220, push: 360, collision: 420, death: 650 }[stage.kind]
      steps.push({ duration, show: () => {
        strikeStage = stage
        const feedback = strikeFeedback(unitID, stage)
        impact = feedback.impact
        if (feedback.cue) sounds.play(feedback.cue)
        for (const event of stage.effects) {
          const cell = viewMap![event.position.row][event.position.column]
          if (event.unit) cell.unit = { ...event.unit, health: event.remainingHealth }
          else cell.buildingHealth = event.remainingHealth
        }
        const push = effect.outcome.push
        if (stage.kind === 'push' && push) {
          viewMap![push.to.row][push.to.column].unit = viewMap![push.from.row][push.from.column].unit
          viewMap![push.from.row][push.from.column].unit = null
        }
        renderMap(focus)
        if (stage.kind === 'push' && push) animateMovement({ kind: 'move', from: push.from, to: push.to, path: [push.to] }, duration)
      } })
    }
  } else {
    const duration = effect.kind === 'move' ? (reducedMotion.matches ? 350 : Math.max(360, effect.path.length * 200)) : 650
    steps.push({ duration, show: () => {
      if (effect.kind === 'move') {
        sounds.play('move')
        viewMap![effect.to.row][effect.to.column].unit = game.map[effect.to.row][effect.to.column].unit
        viewMap![effect.from.row][effect.from.column].unit = null
      }
      renderMap(focus)
      if (effect.kind === 'move') animateMovement(effect, duration)
    } })
  }
  const completed = await playback.play(steps)
  if (!completed || game !== currentGame) return false
  visual = null
  strikeStage = null
  impact = null
  viewMap = null
  viewPlans = null
  renderMap()
  return true
}

function startMatch(map: Cell[][], message: string) {
  clearTimers()
  finishPan()
  dragged = false
  setupMap = map
  game = createGame(setupMap)
  selected = null
  hoveredCell = null
  previewedTarget = null
  resultPanel.hidden = true
  activeCell = firstFriendlyCell(game.map)
  visual = null
  feedback = message
  settings.open = false
  renderMap()
  centerMap()
  mapScroll.focus({ preventScroll: true })
  sounds.play('confirm')
}

function clearError() {
  errorMessage.hidden = true
  errorMessage.textContent = ''
  rowsInput.removeAttribute('aria-invalid')
  columnsInput.removeAttribute('aria-invalid')
}

document.querySelector<HTMLButtonElement>('#open-size')!.addEventListener('click', () => {
  rowsInput.value = String(setupMap.length)
  columnsInput.value = String(setupMap[0].length)
  settings.open = false
  clearError()
  dialog.showModal()
  rowsInput.focus()
  sounds.play('confirm')
})

function closeSize() {
  dialog.close()
  sounds.play('back')
}
document.querySelector<HTMLButtonElement>('#close-size')!.addEventListener('click', closeSize)
document.querySelector<HTMLButtonElement>('#cancel-size')!.addEventListener('click', closeSize)
dialog.addEventListener('cancel', () => sounds.play('back'))
settings.querySelector('summary')!.addEventListener('click', () => sounds.play(settings.open ? 'back' : 'confirm'))
rowsInput.addEventListener('input', clearError)
columnsInput.addEventListener('input', clearError)

let pan: ReturnType<typeof startPan> | null = null
let panPointer: number | null = null
let dragged = false

app.addEventListener('pointerdown', (event) => {
  if (event.button === 0) dragged = false
}, true)

mapScroll.addEventListener('pointerdown', (event) => {
  if (event.pointerType !== 'mouse' || event.button !== 0) return
  const bounds = mapScroll.getBoundingClientRect()
  if (event.clientX >= bounds.left + mapScroll.clientWidth || event.clientY >= bounds.top + mapScroll.clientHeight) return
  if (zoomFrame) {
    cancelAnimationFrame(zoomFrame)
    zoomFrame = 0
    applyZoom(targetZoom)
  }
  pan = startPan(event.clientX, event.clientY, mapScroll.scrollLeft, mapScroll.scrollTop)
  panPointer = event.pointerId
  const target = event.target as Element
  target.setPointerCapture(event.pointerId)
})

window.addEventListener('pointermove', (event) => {
  if (!pan || event.pointerId !== panPointer) return
  const offset = pan(event.clientX, event.clientY)
  if (!offset) return
  if (!dragged) {
    dragged = true
    mapScroll.classList.add('map-scroll--dragging')
    hoveredCell = null
    renderAttackPreview()
  }
  mapScroll.scrollLeft = offset.left
  mapScroll.scrollTop = offset.top
})

function finishPan(event?: PointerEvent) {
  if (event && event.pointerId !== panPointer) return
  pan = null
  panPointer = null
  mapScroll.classList.remove('map-scroll--dragging')
}

window.addEventListener('pointerup', finishPan)
window.addEventListener('pointercancel', finishPan)
window.addEventListener('lostpointercapture', finishPan)
window.addEventListener('blur', () => finishPan())
mapScroll.addEventListener('dragstart', (event) => event.preventDefault())
app.addEventListener('click', (event) => {
  if (!dragged || event.detail === 0) return
  dragged = false
  event.preventDefault()
  event.stopPropagation()
}, true)

app.addEventListener('contextmenu', (event) => {
  event.preventDefault()
  if (dialog.open) closeSize()
  else if (settings.open) {
    settings.open = false
    sounds.play('back')
  }
  else if (selected && !playback.busy) {
    selected = null
    feedback = 'Unit deselected.'
    sounds.play('back')
    renderMap()
  }
})

function isSimpleLeftClick(event: MouseEvent): boolean {
  return event.button === 0 && event.detail > 0 && !event.shiftKey && !event.ctrlKey && !event.altKey && !event.metaKey
}

app.addEventListener('click', (event) => {
  const target = event.target as Element
  if (playback.busy || target.closest('button, summary, input, label, select, textarea, dialog, a') || !selected) return
  const team = game.map[selected.row]?.[selected.column]?.unit?.teamID
  if (team !== 0 && (team !== 1 || !isSimpleLeftClick(event) || target.closest('details'))) return
  selected = null
  feedback = 'Unit deselected.'
  sounds.play('back')
  renderMap()
})

form.addEventListener('submit', (event) => {
  event.preventDefault()
  const rows = rowsInput.valueAsNumber
  const columns = columnsInput.valueAsNumber
  if (!isValidDimensions(rows, columns)) {
    const invalidRows = !isValidDimensions(rows, EXAMPLE_MAP_SIZE.columns)
    rowsInput.setAttribute('aria-invalid', String(invalidRows))
    columnsInput.setAttribute('aria-invalid', String(!isValidDimensions(EXAMPLE_MAP_SIZE.rows, columns)))
    errorMessage.textContent = `Enter whole numbers: rows ${EXAMPLE_MAP_SIZE.rows}–${MAX_DIMENSION}, columns ${EXAMPLE_MAP_SIZE.columns}–${MAX_DIMENSION}.`
    errorMessage.hidden = false
    const invalidInput = invalidRows ? rowsInput : columnsInput
    invalidInput.focus()
    return
  }
  startMatch(createScenario(rows, columns, setupMap), 'New scenario generated at the chosen size. Restart restores the default board dimensions.')
  dialog.close()
})

table.addEventListener('focusin', (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>('.tile-button')
  if (!button) return
  hoveredCell = null
  table.querySelector<HTMLButtonElement>('.tile-button[tabindex="0"]')?.setAttribute('tabindex', '-1')
  button.tabIndex = 0
  activeCell = { row: Number(button.dataset.row), column: Number(button.dataset.column) }
  renderAttackPreview()
})

table.addEventListener('focusout', (event) => {
  hoveredCell = null
  if (event.relatedTarget !== attackPreview) renderAttackPreview()
})
attackPreview.addEventListener('focus', renderAttackPreview)
attackPreview.addEventListener('focusout', () => {
  previewedTarget = null
  renderAttackPreview()
})
attackPreview.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    event.preventDefault()
    sounds.play('back')
    table.querySelector<HTMLButtonElement>(`[data-row="${activeCell.row}"][data-column="${activeCell.column}"]`)?.focus()
  }
})
table.addEventListener('pointerover', (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>('.tile-button')
  if (!button) return
  hoveredCell = { row: Number(button.dataset.row), column: Number(button.dataset.column) }
  renderAttackPreview()
})
table.addEventListener('pointerout', (event) => {
  const button = (event.target as Element).closest('.tile-button')
  if (event.relatedTarget instanceof Node && button?.contains(event.relatedTarget)) return
  hoveredCell = null
  renderAttackPreview()
})

function choose(position: Position, attackIntent = false, deselectEnemy = false) {
  if (playback.busy || game.turn !== 0 || game.winner !== null) return
  activeCell = position
  const before = structuredClone(game.map)
  const beforePlans = enemyAttackPreviews(game)
  const result = chooseCell(game, selected, position, attackIntent, deselectEnemy)
  selected = result.selected
  feedback = result.message
  if (result.effect) void presentAction(result.effect, before, beforePlans, position)
  else renderMap(position)
}

table.addEventListener('keydown', (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>('.tile-button')
  if (!button) return
  if (event.key.toLowerCase() === 'p' && !attackPreview.hidden) {
    event.preventDefault()
    attackPreview.focus()
    return
  }
  if (event.key.toLowerCase() === 'a') {
    event.preventDefault()
    choose(activeCell, true)
    return
  }
  const position = nextCell(event.key, activeCell, game.map.length, game.map[0].length)
  if (!position) return
  event.preventDefault()
  table.querySelector<HTMLButtonElement>(`[data-row="${position.row}"][data-column="${position.column}"]`)?.focus()
})

table.addEventListener('click', (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>('.tile-button')
  if (!button) return
  choose({ row: Number(button.dataset.row), column: Number(button.dataset.column) }, event.shiftKey, isSimpleLeftClick(event))
})

async function beginEnemyTurn() {
  if (playback.busy || !endTurn(game)) return
  sounds.play('confirm')
  selected = null
  feedback = 'Resolving locked attacks, then enemy repositioning.'
  const currentGame = game
  if (!await playback.play([{ duration: 350, show: () => renderMap() }])) return
  const actions = enemyTurnActions(currentGame)
  while (game === currentGame) {
    const before = structuredClone(game.map)
    const beforePlans = enemyAttackPreviews(game)
    const next = actions.next()
    if (next.done) break
    const action = next.value
    const effect = action.kind === 'move' ? action : {
      kind: 'attack' as const, from: action.from, position: action.to,
      damage: action.damage, defeated: action.defeated, attacker: 1 as const, outcome: action.outcome,
    }
    feedback = action.kind === 'move'
      ? `Enemy moved from ${action.from.row + 1},${action.from.column + 1} to ${action.to.row + 1},${action.to.column + 1}.`
      : describeStrike(1, action.from, action.to, action.outcome)
    table.querySelector<HTMLButtonElement>(`[data-row="${action.to.row}"][data-column="${action.to.column}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    if (!await presentAction(effect, before, beforePlans)) return
  }
  if (game !== currentGame) return
  feedback = game.winner === null ? 'Enemy intentions ready. Select a unit and plan your response.' : 'Defense resolved.'
  renderMap()
}

endTurnButton.addEventListener('click', beginEnemyTurn)
centerEndTurnButton.addEventListener('click', () => {
  mapScroll.focus({ preventScroll: true })
  beginEnemyTurn()
})
function newBattle() {
  startMatch(createScenario(EXAMPLE_MAP_SIZE.rows, EXAMPLE_MAP_SIZE.columns, setupMap), `New scenario generated. Defend at least one building for ${DEFENSE_ROUNDS} rounds.`)
}
newMatchButton.addEventListener('click', newBattle)
document.querySelector<HTMLButtonElement>('#restart-match')!.addEventListener('click', newBattle)

function fitMap() {
  const size = fitTileSize(mapScroll.clientWidth, mapScroll.clientHeight, game.map.length, game.map[0].length)
  mapScroll.style.setProperty('--tile-size', `${size * zoom}px`)
}

function applyZoom(next: number) {
  const before = board.getBoundingClientRect()
  zoom = next
  fitMap()
  const offset = zoomScrollOffset(before, board.getBoundingClientRect(), zoomPointer.x, zoomPointer.y)
  mapScroll.scrollLeft += offset.left
  mapScroll.scrollTop += offset.top
  const button = document.elementFromPoint(zoomPointer.x, zoomPointer.y)?.closest<HTMLButtonElement>('.tile-button')
  hoveredCell = button ? { row: Number(button.dataset.row), column: Number(button.dataset.column) } : null
  renderAttackPreview()
}

function animateZoom(now: number) {
  const blend = 1 - Math.exp(-Math.min(64, now - zoomTime) / 65)
  zoomTime = now
  const next = zoom + (targetZoom - zoom) * blend
  const settled = Math.abs(targetZoom - next) < .0005
  applyZoom(settled ? targetZoom : next)
  zoomFrame = settled ? 0 : requestAnimationFrame(animateZoom)
}

mapScroll.addEventListener('wheel', (event) => {
  if (event.deltaY === 0) return
  event.preventDefault()
  finishPan()
  zoomPointer = { x: event.clientX, y: event.clientY }
  targetZoom = wheelZoom(targetZoom, event.deltaY, event.deltaMode, mapScroll.clientHeight)
  if (reducedMotion.matches) {
    cancelAnimationFrame(zoomFrame)
    zoomFrame = 0
    applyZoom(targetZoom)
  } else if (!zoomFrame && targetZoom !== zoom) {
    zoomTime = performance.now()
    zoomFrame = requestAnimationFrame(animateZoom)
  }
}, { passive: false })

function centerMap() {
  mapScroll.scrollLeft = (mapScroll.scrollWidth - mapScroll.clientWidth) / 2
  mapScroll.scrollTop = (mapScroll.scrollHeight - mapScroll.clientHeight) / 2
}

new ResizeObserver(() => fitMap()).observe(mapScroll)
window.addEventListener('resize', () => {
  fitMap()
  centerMap()
})
renderMap()
centerMap()
