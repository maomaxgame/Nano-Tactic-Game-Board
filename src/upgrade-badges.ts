import './upgrades-panel.css'
import { UPGRADES, type UpgradeID, type UpgradeLoadout } from './upgrades'

export function upgradeBadge(upgrade: UpgradeID): string {
  const definition = UPGRADES[upgrade]
  return `<span class="upgrade-badge upgrade-badge--${upgrade}" role="img" aria-label="${definition.name} : ${definition.effect}" title="${definition.name} : ${definition.effect}">${definition.badge}</span>`
}

export function upgradeBadges(unit: UpgradeLoadout): string {
  const badges = unit.upgrades?.flatMap(upgrade => upgrade ? [upgradeBadge(upgrade)] : []).join('')
  return badges ? `<span class="unit-upgrades" role="group" aria-label="Améliorations installées">${badges}</span>` : ''
}
