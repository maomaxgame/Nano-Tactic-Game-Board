import { createGame, type Game } from './game.js'
import { createScenario } from './map.js'
import { BOSS_UNLOCK_COMBATS, OBJECTIVES, type Difficulty } from './objectives.js'

export const WORLD_REGIONS = [
  { id: 'aster', name: 'Aster', x: 22, y: 32 },
  { id: 'cendre', name: 'Val-Cendre', x: 28, y: 64 },
  { id: 'nacre', name: 'Nacre', x: 51, y: 23 },
  { id: 'oree', name: 'Orée', x: 56, y: 62 },
  { id: 'helion', name: 'Hélion', x: 78, y: 31 },
  { id: 'vesper', name: 'Vesper', x: 81, y: 71 },
] as const

export type WorldMission = { region: typeof WORLD_REGIONS[number], game: Game }

export function missionDifficulty(completedCombats: number, roll: number): Difficulty {
  if (completedCombats < 3) return roll < .75 ? 1 : 2
  if (completedCombats < 8) return roll < .2 ? 1 : roll < .7 ? 2 : 3
  return roll < .25 ? 2 : 3
}

export function createWorldMissions(random: () => number = Math.random, completedCombats = 0): WorldMission[] {
  const regions = [...WORLD_REGIONS], objectives = OBJECTIVES.filter(objective => objective.id !== 'boss')
  if (completedCombats >= BOSS_UNLOCK_COMBATS) {
    const region = regions[Math.floor(random() * regions.length)]
    const map = createScenario(undefined, undefined, null, random)
    return [{ region, game: createGame(map, random, true, 'boss', 1) }]
  }
  const take = <T>(items: T[]) => items.splice(Math.floor(random() * items.length), 1)[0]
  const count = completedCombats < 5 ? 3 : completedCombats < 10 ? 4 : completedCombats <= 15 ? 5 : 6
  return Array.from({ length: count }, () => {
    const region = take(regions), objective = take(objectives)
    const difficulty = missionDifficulty(completedCombats, random())
    const layout = region.id === 'aster' ? 'open' : 'river'
    const map = createScenario(undefined, undefined, null, random, layout)
    return { region, game: createGame(map, random, true, objective.id, difficulty) }
  })
}
