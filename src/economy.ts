import type { Game } from './game.js'
import type { Difficulty, ObjectiveID } from './objectives.js'

// primary, secondary, per surviving building; source: documents/my_request/economical_system/economical_mission.md
const missionRewards = {
  'defend-building-timed': [[25, 20, 4], [35, 25, 5], [45, 35, 7]],
  'defend-building-unlimited': [[20, 20, 4], [30, 25, 5], [40, 35, 7]],
  'defend-civilians-timed': [[25, 20, 4], [35, 25, 5], [45, 35, 7]],
  'defend-civilians-unlimited': [[20, 20, 4], [30, 25, 5], [40, 35, 7]],
  'mini-boss': [[30, 25, 4], [40, 30, 5], [50, 40, 7]],
  'destroy-building': [[20, 20, 4], [30, 25, 5], [40, 35, 7]],
  escort: [[25, 20, 4], [35, 25, 5], [45, 35, 7]],
  boss: [[0, 0, 0], [0, 0, 0], [0, 0, 0]],
} as const

export function getMissionRewards(objective: ObjectiveID, difficulty: Difficulty) {
  const [primary, secondary, building] = missionRewards[objective][difficulty - 1]
  return { primary, secondary, building }
}

export function squadBonus(difficulty: Difficulty, count: number): number {
  if (!Number.isInteger(count) || count < 1 || count > 4) return 0
  return [[20, 0, 0, 0], [40, 25, 0, 0], [70, 40, 0, 0]][difficulty - 1][count - 1]
}

export function missionEarnings(game: Game, initialUnitCount = 0) {
  const { objective, difficulty, targetBuilding } = game.mission
  if (game.winner !== 0 || !objective || objective === 'boss') return { primary: 0, secondary: 0, buildings: 0, savedBuildings: 0, squad: 0, total: 0 }
  const rewards = getMissionRewards(objective, difficulty ?? 1)
  let savedBuildings = 0
  for (const [row, cells] of game.map.entries()) for (const [column, cell] of cells.entries()) {
    // The assault target is the only hostile building in the current map model.
    const excludedTarget = (objective.startsWith('defend-building') || objective === 'destroy-building')
      && targetBuilding?.row === row && targetBuilding.column === column
    if ((cell.buildingID === 1 || cell.buildingID === 2) && cell.buildingHealth !== null && cell.buildingHealth > 0 && !excludedTarget) savedBuildings++
  }
  const secondary = game.secondaryObjective.failed ? 0 : rewards.secondary
  const buildings = savedBuildings * rewards.building
  const squad = squadBonus(difficulty ?? 1, initialUnitCount)
  return { primary: rewards.primary, secondary, buildings, savedBuildings, squad, total: rewards.primary + secondary + buildings + squad }
}
