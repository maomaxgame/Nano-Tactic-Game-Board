export const UPGRADE_PRICE = 25
export const UPGRADES = {
  protection: { name: 'Protection', effect: '+1 PV', description: '+1 PV actuel et maximum. Retrait impossible à 1 PV.' },
  power: { name: 'Puissance', effect: '+1 dégât', description: '+1 dégât direct par cible. Cutter, Rifle et Grenade uniquement. Collisions inchangées.' },
} as const

export type UpgradeID = keyof typeof UPGRADES
export type UpgradeInventory = Record<UpgradeID, number>

export function isUpgradeID(value: unknown): value is UpgradeID {
  return value === 'protection' || value === 'power'
}

export function canEquipUpgrade(unitID: number, upgrade: UpgradeID): boolean {
  return Number.isInteger(unitID) && unitID >= 0 && unitID <= (upgrade === 'protection' ? 4 : 2)
}
