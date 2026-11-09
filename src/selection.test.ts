import { selectionPreview } from './selection.js'
import type { Cell } from './map.js'

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message)
}
const cell: Cell = { groundTypeID: 2, buildingID: 1, unit: { unitID: 0, teamID: 0 } }
for (const teamID of [0, 1] as const) {
  for (const unitID of [0, 1, 2, 3, 4] as const) {
    cell.unit = { unitID, teamID }
    const preview = selectionPreview(cell)
    assert(preview.classes.includes(`piece-unit-${unitID}`), 'unit art must match type')
    assert(preview.classes.includes(`piece-team-${teamID}`), 'unit art must match team')
    assert(preview.team === String(teamID), 'frame must match team')
    assert(preview.label.includes(teamID === 0 ? 'allié' : 'ennemi'), 'accessible label must identify team')
  }
}
cell.unit = null
assert(selectionPreview(cell).classes.includes('piece-building-1'), 'unoccupied building uses its image')
cell.buildingID = 3
assert(selectionPreview(cell).classes.includes('preview-bridge'), 'bridge uses existing bridge art')
cell.buildingID = 0
assert(selectionPreview(cell).classes.includes('tile--ground-2'), 'terrain uses its image')
cell.groundTypeID = 0
assert(selectionPreview(cell).classes === '', 'missing terrain art must use neutral fallback')
const empty = selectionPreview(null)
assert(empty.classes === '' && empty.team === 'neutral', 'clearing selection must clear art and team')
assert(empty.label === 'Aucune sélection', 'empty selection must have meaningful accessible text')
console.log('✓ selection preview matches unit, team, building or terrain and clears without stale art')
