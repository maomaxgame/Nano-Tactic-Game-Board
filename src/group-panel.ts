import './clinic-panel.css'
import './upgrades-panel.css'
import { UNIT_STATS, unitMaxHealth } from './game'
import { canEquipUpgrade, UPGRADES, type UpgradeID } from './upgrades'
import type { PlayerProgress, RosterUnit } from './player-progress'

export function createGroupPanel(host: HTMLElement, getProgress: () => PlayerProgress | undefined, changed: () => void) {
  const dialog = document.createElement('dialog')
  dialog.id = 'group-dialog'
  dialog.className = 'clinic-dialog group-dialog'
  dialog.lang = 'fr'
  dialog.setAttribute('aria-labelledby', 'group-title')
  dialog.innerHTML = `<header class="clinic-header"><h2 id="group-title">Groupe</h2><button id="group-close" class="clinic-close" type="button" aria-label="Fermer le groupe" autofocus>×</button></header>
    <div class="clinic-body" tabindex="0" role="region" aria-label="Unités et équipements du groupe">
      <p class="clinic-rules">Un équipement par unité · Gestion gratuite hors combat.</p><p id="group-inventory" class="upgrade-inventory"></p>
      <details class="upgrade-help"><summary>Effets et compatibilité</summary><p>Protection : ${UPGRADES.protection.description}</p><p>Puissance : ${UPGRADES.power.description}</p></details>
      <p id="group-save-warning" class="clinic-warning" role="alert" hidden>Sauvegarde indisponible : votre progression sera perdue à la fermeture de cette page.</p>
      <p id="group-status" class="clinic-status" role="status" aria-live="polite" aria-atomic="true"></p><div id="group-units" class="clinic-list"></div>
    </div><footer class="clinic-footer"><p>Les équipements remplacés ou retirés retournent dans l’inventaire.</p><button id="group-back" class="button button--secondary" type="button">Retour à la carte</button></footer>`
  host.append(dialog)
  const closeButton = dialog.querySelector<HTMLButtonElement>('#group-close')!
  const status = dialog.querySelector<HTMLElement>('#group-status')!
  let trigger: HTMLElement | null = null

  function close(restoreFocus = true) {
    if (!dialog.open) return
    dialog.close()
    if (restoreFocus) trigger?.focus({ preventScroll: true })
  }

  function act(action: () => string | null, message: string, index: number) {
    const error = action()
    render()
    status.textContent = error ?? message
    changed()
    const next = dialog.querySelector<HTMLSelectElement>(`[data-group-index="${index}"] select:not(:disabled)`)
    const focusTarget = next ?? closeButton
    focusTarget.focus({ preventScroll: true })
  }

  function row(unit: RosterUnit, index: number, units: RosterUnit[]) {
    const progress = getProgress()!
    const maximum = unitMaxHealth(unit)
    const name = `${UNIT_STATS[unit.unitID].name} #${index + 1}`
    const element = document.createElement('div')
    element.className = 'clinic-unit group-unit'
    element.dataset.groupUnit = unit.id
    element.dataset.groupIndex = String(index)
    element.innerHTML = `<span class="tile-piece army-piece team-portrait clinic-portrait piece-unit-${unit.unitID} piece-team-0" aria-hidden="true"></span><div class="clinic-vitals"><strong>${name}</strong><span class="roster-health" role="meter" aria-label="${name} : points de vie" aria-valuemin="0" aria-valuemax="${maximum}" aria-valuenow="${unit.health}" aria-valuetext="${unit.health}/${maximum} PV" style="--health-fill:${unit.health / maximum * 100}%">${unit.health} / ${maximum} PV</span><span class="upgrade-slot">${unit.upgrade ? `${UPGRADES[unit.upgrade].name} · ${UPGRADES[unit.upgrade].effect}` : 'Emplacement vide'}</span>${unit.inClinic ? '<small>En soins</small>' : ''}</div>`
    const controls = document.createElement('fieldset')
    controls.className = 'equipment-controls'
    controls.disabled = progress.hasActiveMission
    controls.innerHTML = `<legend class="sr-only">Équipement de ${name}</legend><label for="group-equip-${index}">Depuis l’inventaire</label><div class="equipment-action"><select id="group-equip-${index}" data-equip-select><option value="">Choisir une amélioration</option></select><button class="button button--primary" type="button" data-equip>${unit.upgrade ? 'Remplacer' : 'Équiper'}</button></div><button class="button button--secondary" type="button" data-remove>Retirer</button><label for="group-transfer-${index}">Vers une autre unité</label><div class="equipment-action"><select id="group-transfer-${index}" data-transfer-select><option value="">Choisir le destinataire</option></select><button class="button button--secondary" type="button" data-transfer>Transférer</button></div>`
    const equipSelect = controls.querySelector<HTMLSelectElement>('[data-equip-select]')!
    const equipButton = controls.querySelector<HTMLButtonElement>('[data-equip]')!
    for (const upgrade of ['protection', 'power'] as const) {
      const compatible = canEquipUpgrade(unit.unitID, upgrade)
      const option = new Option(`${UPGRADES[upgrade].name} · ${progress.upgradeInventory[upgrade]} disponible(s)${!compatible ? ' · incompatible' : unit.upgrade === upgrade ? ' · déjà équipée' : ''}`, upgrade)
      option.disabled = !compatible || progress.upgradeInventory[upgrade] === 0 || unit.upgrade === upgrade
      equipSelect.add(option)
    }
    equipButton.disabled = true
    equipSelect.addEventListener('change', () => { equipButton.disabled = !equipSelect.value })
    equipButton.setAttribute('aria-label', `${unit.upgrade ? 'Remplacer l’équipement de' : 'Équiper'} ${name}`)
    equipButton.addEventListener('click', () => act(() => getProgress()!.equipUpgrade(unit.id, equipSelect.value as UpgradeID), `${name} équipé.`, index))
    const removeButton = controls.querySelector<HTMLButtonElement>('[data-remove]')!
    const critical = unit.upgrade === 'protection' && unit.health === 1
    removeButton.disabled = !unit.upgrade || critical
    removeButton.setAttribute('aria-label', `Retirer l’équipement de ${name}`)
    removeButton.addEventListener('click', () => act(() => getProgress()!.removeUpgrade(unit.id), `Équipement de ${name} remis dans l’inventaire.`, index))
    const transferSelect = controls.querySelector<HTMLSelectElement>('[data-transfer-select]')!
    const transferButton = controls.querySelector<HTMLButtonElement>('[data-transfer]')!
    units.forEach((target, targetIndex) => {
      if (target.id === unit.id) return
      const compatible = unit.upgrade && canEquipUpgrade(target.unitID, unit.upgrade)
      const option = new Option(`${UNIT_STATS[target.unitID].name} #${targetIndex + 1}${target.upgrade ? ` · remplace ${UPGRADES[target.upgrade].name}` : ' · vide'}${!compatible ? ' · incompatible' : ''}`, target.id)
      option.disabled = !compatible
      transferSelect.add(option)
    })
    transferSelect.disabled = !unit.upgrade
    transferButton.disabled = true
    transferSelect.addEventListener('change', () => { transferButton.disabled = !transferSelect.value || critical })
    transferButton.setAttribute('aria-label', `Transférer l’équipement de ${name}`)
    transferButton.addEventListener('click', () => act(() => getProgress()!.transferUpgrade(unit.id, transferSelect.value), `Équipement de ${name} transféré.`, index))
    if (critical) {
      const reason = document.createElement('small')
      reason.id = `group-reason-${index}`
      reason.textContent = "Retrait impossible : l'unité doit avoir au moins 2 PV."
      for (const button of [removeButton, transferButton]) button.setAttribute('aria-describedby', reason.id)
      controls.append(reason)
    }
    element.append(controls)
    return element
  }

  function render() {
    const progress = getProgress()!
    const inventory = progress.upgradeInventory
    dialog.querySelector('#group-inventory')!.textContent = `Inventaire libre : Protection ×${inventory.protection} · Puissance ×${inventory.power}`
    dialog.querySelector<HTMLElement>('#group-save-warning')!.hidden = progress.persistent
    status.textContent = progress.hasActiveMission ? 'Terminez votre mission en cours pour modifier les équipements.' : ''
    const units = progress.units
    dialog.querySelector('#group-units')!.replaceChildren(...units.map((unit, index) => row(unit, index, units)))
  }

  closeButton.addEventListener('click', () => close())
  dialog.querySelector('#group-back')!.addEventListener('click', () => close())
  dialog.addEventListener('cancel', event => { event.preventDefault(); event.stopPropagation(); close() })
  dialog.addEventListener('contextmenu', event => { event.preventDefault(); event.stopPropagation(); close() })
  return {
    open(source: HTMLElement) {
      const progress = getProgress()
      progress?.refresh()
      if (!progress?.hasGame) return
      trigger = source
      changed()
      render()
      if (!dialog.open) dialog.showModal()
      closeButton.focus()
    },
    close,
    get isOpen() { return dialog.open },
  }
}
