export const OBJECTIVES = [
  { id: 'defend-building-timed', title: 'Défendre le bâtiment', mode: 'Durée limitée', description: 'Protégez le bâtiment jusqu’au dernier tour ou éliminez tous les ennemis. Cliquez sur la vignette pour changer la difficulté.' },
  { id: 'defend-building-unlimited', title: 'Défendre le bâtiment', mode: 'Sans limite', description: 'Protégez le bâtiment et éliminez tous les ennemis. Aucun renfort. Cliquez sur la vignette pour changer la difficulté.' },
  { id: 'defend-civilians-timed', title: 'Protéger les civils', mode: 'Durée limitée', description: 'Sauvez au moins un civil jusqu’au dernier tour ou éliminez tous les ennemis. Cliquez sur la vignette pour changer la difficulté.' },
  { id: 'defend-civilians-unlimited', title: 'Protéger les civils', mode: 'Sans limite', description: 'Sauvez au moins un civil et éliminez tous les ennemis. Aucun renfort. Cliquez sur la vignette pour changer la difficulté.' },
  { id: 'mini-boss', title: 'Détruire le mini-boss', mode: 'Cible prioritaire', description: 'Détruisez le mini-boss pour gagner, même si ses gardes survivent. Sans limite de tours. Cliquez sur la vignette pour changer la difficulté.' },
  { id: 'destroy-building', title: 'Détruire le bâtiment', mode: 'Assaut', description: 'Détruisez le bâtiment ennemi rouge dans la zone ennemie pour gagner. Sans limite de tours. Cliquez sur la vignette pour changer la difficulté.' },
  { id: 'escort', title: 'Escorter la cible', mode: 'Extraction', description: 'Parlez au civil, puis protégez-le sur son trajet fixe jusqu’à l’extraction. Gardez au moins un soldat vivant. Sans limite de tours. Cliquez sur la vignette pour changer la difficulté.' },
  { id: 'boss', title: 'BOSS', mode: 'Combat final', description: 'Détruisez le BOSS de 50 PV, escorté des trois mini-boss. L’arène perd 1 à 3 cases dès le tour 2, puis tous les 2 tours. Une seule difficulté. La mort du BOSS donne toujours la victoire.' },
] as const

export type ObjectiveID = typeof OBJECTIVES[number]['id']
export const BOSS_UNLOCK_COMBATS = 20

export const BUILDING_DEFENSE_DIFFICULTIES = [
  { id: 1, label: 'Facile', health: [10, 15], rounds: [10, 15], enemies: [2, 4], waveSize: [1, 3], waveTurns: [4, 8, 12] },
  { id: 2, label: 'Moyen', health: [10, 10], rounds: [15, 20], enemies: [3, 5], waveSize: [2, 4], waveTurns: [4, 8, 12, 16] },
  { id: 3, label: 'Difficile', health: [5, 10], rounds: [20, 25], enemies: [4, 6], waveSize: [3, 5], waveTurns: [4, 8, 12, 16, 20, 24] },
] as const

export const UNLIMITED_BUILDING_DEFENSE_DIFFICULTIES = [
  { id: 1, label: 'Facile', health: [10, 10], enemies: [3, 5] },
  { id: 2, label: 'Moyen', health: [6, 8], enemies: [4, 6] },
  { id: 3, label: 'Difficile', health: [4, 6], enemies: [6, 8] },
] as const

export const CIVILIAN_DEFENSE_DIFFICULTIES = [
  { id: 1, label: 'Facile', civilians: 3, rounds: 15, enemies: [3, 4], waveSize: [1, 3], waveTurns: [4, 8, 12] },
  { id: 2, label: 'Moyen', civilians: 2, rounds: 20, enemies: [4, 5], waveSize: [2, 4], waveTurns: [4, 8, 12, 16] },
  { id: 3, label: 'Difficile', civilians: 1, rounds: 25, enemies: [5, 7], waveSize: [3, 5], waveTurns: [4, 8, 12, 16, 20, 24] },
] as const

export const UNLIMITED_CIVILIAN_DEFENSE_DIFFICULTIES = [
  { id: 1, label: 'Facile', civilians: 3, enemies: [3, 5] },
  { id: 2, label: 'Moyen', civilians: 2, enemies: [5, 7] },
  { id: 3, label: 'Difficile', civilians: 1, enemies: [7, 9] },
] as const

export type Difficulty = typeof BUILDING_DEFENSE_DIFFICULTIES[number]['id']

export const MINI_BOSS_DIFFICULTIES = [
  { id: 1, label: 'Facile', health: 10, guards: [3, 6] },
  { id: 2, label: 'Moyen', health: 15, guards: [4, 7] },
  { id: 3, label: 'Difficile', health: 20, guards: [5, 7] },
] as const

export const DESTROY_BUILDING_DIFFICULTIES = [
  { id: 1, label: 'Facile', health: 10, enemies: [3, 5], waveSize: [2, 3], waveInterval: 5 },
  { id: 2, label: 'Moyen', health: 15, enemies: [4, 6], waveSize: [3, 4], waveInterval: 4 },
  { id: 3, label: 'Difficile', health: 20, enemies: [5, 7], waveSize: [4, 5], waveInterval: 4 },
] as const

export const ESCORT_DIFFICULTIES = [
  { id: 1, label: 'Facile', health: 10, enemies: [3, 4], waveSize: [2, 3], waveInterval: 5 },
  { id: 2, label: 'Moyen', health: 7, enemies: [4, 5], waveSize: [3, 4], waveInterval: 5 },
  { id: 3, label: 'Difficile', health: 5, enemies: [6, 8], waveSize: [4, 5], waveInterval: 4 },
] as const
