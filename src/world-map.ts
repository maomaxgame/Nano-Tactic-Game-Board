import { createGame, type Game } from './game.js'
import { createScenario } from './map.js'
import { OBJECTIVES, type Difficulty } from './objectives.js'

export const WORLD_REGIONS = [
  { id: 'aster', name: 'Aster', x: 22, y: 32 },
  { id: 'cendre', name: 'Val-Cendre', x: 28, y: 64 },
  { id: 'nacre', name: 'Nacre', x: 51, y: 23 },
  { id: 'oree', name: 'Orée', x: 56, y: 62 },
  { id: 'helion', name: 'Hélion', x: 78, y: 31 },
  { id: 'vesper', name: 'Vesper', x: 81, y: 71 },
] as const

export type WorldMission = { region: typeof WORLD_REGIONS[number], game: Game }

export function createWorldMissions(random: () => number = Math.random): WorldMission[] {
  const regions = [...WORLD_REGIONS], objectives = [...OBJECTIVES]
  const take = <T>(items: T[]) => items.splice(Math.floor(random() * items.length), 1)[0]
  return Array.from({ length: 3 }, () => {
    const region = take(regions), objective = take(objectives)
    const difficulty = (1 + Math.floor(random() * 3)) as Difficulty
    const map = createScenario(undefined, undefined, null, random)
    return { region, game: createGame(map, random, true, objective.id, difficulty) }
  })
}
