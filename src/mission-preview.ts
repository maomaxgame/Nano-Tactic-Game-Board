import { deploymentCells, type Game, type Position } from './game'
import { BOARD_DEPTH, SPRITE_HEADROOM, boardExtent, projectCell } from './isometric'

const terrainNames = ['Terrain vide', 'Eau', 'Sol', 'Forêt', 'Montagne'] as const
const objectives = {
  'protect-building': { label: 'Bâtiment à protéger', symbol: '◆' },
  assault: { label: 'Bâtiment à détruire', symbol: '×' },
  civilian: { label: 'Civil à protéger', symbol: '●' },
  escort: { label: 'Départ de l’escorte', symbol: '●' },
  extraction: { label: 'Extraction', symbol: '⚑' },
  boss: { label: 'Boss', symbol: '×' },
} as const
type Marker = keyof typeof objectives

const key = ({ row, column }: Position) => `${row},${column}`
const marker = (id: Marker) => `<span data-preview-objective="${id}">${objectives[id].symbol}</span>`

export function missionTerrainPreview(game: Game): string {
  const rows = game.map.length, columns = game.map[0].length
  const extent = boardExtent(rows, columns, 1)
  const width = extent.width, height = extent.height - SPRITE_HEADROOM - BOARD_DEPTH
  const deployment = new Set(deploymentCells(game).map(key))
  const route = new Set(game.mission.escortRoute?.map(key))
  const target = game.mission.targetBuilding && key(game.mission.targetBuilding)
  const extraction = game.mission.extraction && key(game.mission.extraction)
  const terrain = new Set<number>()
  const placedMarkers = new Set<Marker>()
  let bridges = 0
  let buildings = 0
  const tiles = game.map.map((cells, row) => cells.map((cell, column) => {
    const position = { row, column }
    const id = key(position)
    const { x, y } = projectCell(position, rows, 1, 0, columns)
    const markers: Marker[] = []
    if (id === target) markers.push(game.mission.objective === 'destroy-building' ? 'assault' : 'protect-building')
    if (id === extraction) markers.push('extraction')
    if (cell.unit?.teamID === 0 && cell.unit.unitID === 5) markers.push('civilian')
    if (cell.unit?.teamID === 0 && cell.unit.unitID === 6) markers.push('escort')
    if (cell.unit?.teamID === 1 && (game.mission.objective === 'boss' ? cell.unit.unitID === 10 : game.mission.objective === 'mini-boss' && cell.unit.unitID >= 7)) markers.push('boss')
    for (const item of markers) placedMarkers.add(item)
    terrain.add(cell.groundTypeID)
    if (cell.buildingID === 3) bridges++
    else if (cell.buildingID !== 0) buildings++
    return `<span class="mission-preview-tile" data-preview-position="${id}" data-ground="${cell.groundTypeID}" data-building="${cell.buildingID}"${deployment.has(id) ? ' data-deployment' : ''}${route.has(id) ? ' data-escort-route' : ''} style="left:${x / width * 100}%;top:${(y - SPRITE_HEADROOM) / height * 100}%">${markers.map(marker).join('')}</span>`
  }).join('')).join('')
  const terrainLegend = terrainNames.map((name, id) => terrain.has(id) ? `<span><i data-ground="${id}"></i>${name}</span>` : '').join('')
  const markerLegend = Array.from(placedMarkers, id => `<span>${marker(id)}${objectives[id].label}</span>`)
  const description = [`Carte isométrique ${rows} par ${columns}`, `${deployment.size} cases de déploiement`, `${bridges} pont${bridges === 1 ? '' : 's'}`,
    ...(buildings ? [`${buildings} bâtiment${buildings === 1 ? '' : 's'}`] : []),
    ...(route.size ? ['Trajet de l’escorte'] : []), ...Array.from(placedMarkers, id => objectives[id].label)].join(' · ')
  return `<figure class="mission-preview">
    <div class="mission-preview-board" role="img" aria-label="${description}" style="aspect-ratio:${width} / ${height};--tile-width:${100 / width}%;--tile-height:${75 / height}%">${tiles}</div>
    <figcaption class="mission-preview-legend">
      <span><i data-ground="2" data-deployment></i>Déploiement</span>
      ${bridges ? '<span><i data-building="3"></i>Pont</span>' : ''}
      ${buildings ? '<span><i data-building="1"></i>Bâtiment</span>' : ''}
      ${terrainLegend}
      ${route.size ? '<span><i data-escort-route></i>Trajet de l’escorte</span>' : ''}
      ${markerLegend.join('')}
    </figcaption>
  </figure>`
}
