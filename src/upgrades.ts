export const UPGRADE_IDS = ['protection', 'power', 'movement'] as const
export const UPGRADES = {
  protection: { name: 'Protection', badge: 'PV+', price: 25, effect: '+1 PV', description: '+1 PV actuel et maximum. Toutes les unités du joueur. Installation définitive.' },
  power: { name: 'Dégâts', badge: 'D+', price: 30, effect: '+1 dégât', description: '+1 dégât direct par cible. Cutter, Rifle et Grenade uniquement. Collisions inchangées. Installation définitive.' },
  movement: { name: 'Mouvement', badge: 'M+', price: 20, effect: '+1 case', description: '+1 case de déplacement, sans action supplémentaire. Toutes les unités du joueur. Installation définitive.' },
} as const

export type UpgradeID = typeof UPGRADE_IDS[number]
export type UpgradeInventory = Record<UpgradeID, number>
export type UpgradeSlots = [UpgradeID | null, UpgradeID | null]
export type UpgradeLoadout = { unitID: number, upgrades?: UpgradeSlots }

export function isUpgradeID(value: unknown): value is UpgradeID {
  return UPGRADE_IDS.some(id => id === value)
}

export function canEquipUpgrade(unitID: number, upgrade: UpgradeID): boolean {
  return isUpgradeID(upgrade) && Number.isInteger(unitID) && unitID >= 0 && unitID <= (upgrade === 'power' ? 2 : 4)
}

export function validUpgradeSlots(unit: UpgradeLoadout): boolean {
  return unit.upgrades === undefined || Array.isArray(unit.upgrades) && unit.upgrades.length === 2
    && unit.upgrades.every(upgrade => upgrade === null || isUpgradeID(upgrade) && canEquipUpgrade(unit.unitID, upgrade))
}

export function upgradeCount(unit: UpgradeLoadout, upgrade: UpgradeID): number {
  return canEquipUpgrade(unit.unitID, upgrade) ? unit.upgrades?.filter(item => item === upgrade).length ?? 0 : 0
}
