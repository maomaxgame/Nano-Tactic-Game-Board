import { describeCell, type Cell } from './map.js'

export function selectionPreview(cell: Cell | null): { classes: string, label: string, team: string } {
  if (!cell) return { classes: '', label: 'Aucune sélection', team: 'neutral' }
  const classes = cell.unit
    ? `tile-piece piece-unit-${cell.unit.unitID} piece-team-${cell.unit.teamID}`
    : cell.buildingID === 3 ? 'tile-piece preview-bridge'
      : cell.buildingID !== 0 ? `tile-piece piece-building-${cell.buildingID}`
        : cell.groundTypeID !== 0 ? `tile--ground-${cell.groundTypeID}` : ''
  return { classes, label: describeCell(cell), team: cell.unit ? String(cell.unit.teamID) : 'neutral' }
}
