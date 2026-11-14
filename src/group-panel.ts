import './clinic-panel.css'
import './upgrades-panel.css'
import { UNIT_STATS, unitMaxHealth, unitMovement } from './game'
import { isUpgradeID, UPGRADES, UPGRADE_IDS, type UpgradeID } from './upgrades'
import { upgradeBadge } from './upgrade-badges'
import type { PlayerProgress, RosterUnit } from './player-progress'

const INVENTORY_PAGE_SIZE = 2
const DRAG_TYPE = 'application/x-nano-upgrade'

export function createGroupPanel(host: HTMLElement, getProgress: () => PlayerProgress | undefined, changed: () => void) {
  const dialog = document.createElement('dialog')
  dialog.id = 'group-dialog'
  dialog.className = 'clinic-dialog group-dialog'
  dialog.lang = 'fr'
  dialog.setAttribute('aria-labelledby', 'group-title')
  dialog.innerHTML = `<header class="clinic-header"><h2 id="group-title">Groupe</h2><button id="group-close" class="clinic-close" type="button" aria-label="Fermer le groupe" autofocus>×</button></header>
    <div class="clinic-body" tabindex="0" role="region" aria-label="Unités et améliorations du groupe">
      <p id="group-save-warning" class="clinic-warning" role="alert" hidden>Sauvegarde indisponible : votre progression sera perdue à la fermeture de cette page.</p>
      <p id="group-status" class="clinic-status" role="status" aria-live="polite" aria-atomic="true"></p>
      <section aria-labelledby="group-units-title"><h3 id="group-units-title">Unités · 2 emplacements</h3><div id="group-units" class="group-units" tabindex="0" role="region" aria-label="Unités du joueur, défilement horizontal"></div></section>
      <section aria-labelledby="group-inventory-title"><h3 id="group-inventory-title">Inventaire</h3><p id="group-install-help" class="clinic-rules">Glissez une amélioration sur une case vide, ou sélectionnez-la puis choisissez la case. Les bonus se cumulent.</p>
        <div id="group-inventory" class="group-inventory"></div>
        <nav class="inventory-pagination" aria-label="Pages de l’inventaire"><button id="group-inventory-prev" class="button button--secondary" type="button" aria-label="Page précédente de l’inventaire">←</button><span id="group-inventory-page" role="status" aria-live="polite"></span><button id="group-inventory-next" class="button button--secondary" type="button" aria-label="Page suivante de l’inventaire">→</button></nav>
      </section>
      <details class="upgrade-help"><summary>Effets et compatibilité</summary>${UPGRADE_IDS.map(upgrade => `<p><strong>${UPGRADES[upgrade].name}</strong> : ${UPGRADES[upgrade].description}</p>`).join('')}</details>
    </div><footer class="clinic-footer"><p>Installation définitive · Améliorations perdues à la mort de l’unité.</p><button id="group-back" class="button button--secondary" type="button">Retour à la carte</button></footer>`
  const confirmation = document.createElement('dialog')
  confirmation.id = 'upgrade-confirm-dialog'
  confirmation.className = 'clinic-dialog upgrade-confirm-dialog'
  confirmation.lang = 'fr'
  confirmation.setAttribute('aria-labelledby', 'upgrade-confirm-title')
  confirmation.setAttribute('aria-describedby', 'upgrade-confirm-message')
  confirmation.innerHTML = `<header class="clinic-header"><h2 id="upgrade-confirm-title">Installer ?</h2><button id="upgrade-confirm-close" class="clinic-close" type="button" aria-label="Fermer la confirmation">×</button></header><p id="upgrade-confirm-message"></p><div class="upgrade-confirm-actions"><button id="upgrade-confirm-cancel" class="button button--secondary" type="button" autofocus>Annuler</button><button id="upgrade-confirm-accept" class="button button--primary" type="button">Confirmer</button></div>`
  host.append(dialog, confirmation)
  const closeButton = dialog.querySelector<HTMLButtonElement>('#group-close')!
  const status = dialog.querySelector<HTMLElement>('#group-status')!
  const accept = confirmation.querySelector<HTMLButtonElement>('#upgrade-confirm-accept')!
  const previous = dialog.querySelector<HTMLButtonElement>('#group-inventory-prev')!
  const next = dialog.querySelector<HTMLButtonElement>('#group-inventory-next')!
  let trigger: HTMLElement | null = null
  let confirmTrigger: HTMLElement | null = null
  let selectedUpgrade: UpgradeID | null = null
  let page = 0
  let pending: { id: string, upgrade: UpgradeID, slot: 0 | 1 } | null = null

  function cancelConfirmation(restoreFocus = true) {
    pending = null
    if (confirmation.open) confirmation.close()
    if (restoreFocus && confirmTrigger?.isConnected) confirmTrigger.focus({ preventScroll: true })
  }

  function close(restoreFocus = true) {
    cancelConfirmation(false)
    if (!dialog.open) return
    dialog.close()
    if (restoreFocus) trigger?.focus({ preventScroll: true })
  }

  function focusSlot(id: string, slot: 0 | 1) {
    const card = Array.from(dialog.querySelectorAll<HTMLElement>('[data-group-unit]')).find(card => card.dataset.groupUnit === id)
    const button = card?.querySelector<HTMLButtonElement>(`[data-upgrade-slot="${slot}"]`)
    const focusTarget = button && !button.disabled ? button : closeButton
    focusTarget.focus({ preventScroll: true })
  }

  function requestInstall(id: string, upgrade: UpgradeID, slot: 0 | 1, source: HTMLElement) {
    if (confirmation.open) return
    const progress = getProgress()
    progress?.refresh()
    if (!progress) return
    const error = progress.installationError(id, upgrade, slot)
    if (error) { status.textContent = error; return }
    const index = progress.units.findIndex(unit => unit.id === id)
    const unit = progress.units[index]
    pending = { id, upgrade, slot }
    confirmTrigger = source
    confirmation.querySelector('#upgrade-confirm-message')!.textContent = `Attention : cette amélioration ne pourra plus être retirée ni transférée. Voulez-vous vraiment installer « ${UPGRADES[upgrade].name} » sur l’unité « ${UNIT_STATS[unit.unitID].name} #${index + 1} » ?`
    accept.disabled = false
    confirmation.showModal()
    confirmation.querySelector<HTMLButtonElement>('#upgrade-confirm-cancel')!.focus()
  }

  function row(unit: RosterUnit, index: number) {
    const progress = getProgress()!
    const maximum = unitMaxHealth(unit)
    const name = `${UNIT_STATS[unit.unitID].name} #${index + 1}`
    const element = document.createElement('div')
    element.className = 'clinic-unit group-unit'
    element.dataset.groupUnit = unit.id
    element.innerHTML = `<span class="tile-piece army-piece team-portrait clinic-portrait piece-unit-${unit.unitID} piece-team-0" aria-hidden="true"></span><div class="clinic-vitals"><strong>${name}</strong><span class="roster-health" role="meter" aria-label="${name} : points de vie" aria-valuemin="0" aria-valuemax="${maximum}" aria-valuenow="${unit.health}" aria-valuetext="${unit.health}/${maximum} PV" style="--health-fill:${unit.health / maximum * 100}%">${unit.health} / ${maximum} PV</span><small>↗ ${unitMovement(unit)} cases${unit.inClinic ? ' · En soins' : ''}</small></div>`
    const slots = document.createElement('div')
    slots.className = 'upgrade-slots'
    slots.setAttribute('role', 'group')
    slots.setAttribute('aria-label', `Améliorations de ${name}`)
    for (const slot of [0, 1] as const) {
      const installed = unit.upgrades?.[slot]
      const button = document.createElement('button')
      button.type = 'button'
      button.className = `upgrade-slot${installed ? ' upgrade-slot--occupied' : ''}`
      button.dataset.upgradeSlot = String(slot)
      button.disabled = Boolean(installed) || progress.hasActiveMission
      const reason = selectedUpgrade ? progress.installationError(unit.id, selectedUpgrade, slot) : null
      if (reason) button.setAttribute('aria-disabled', 'true')
      const label = `${name}, emplacement ${slot + 1} : ${installed ? `${UPGRADES[installed].name}, ${UPGRADES[installed].effect}, définitive` : 'Emplacement vide'}`
      button.setAttribute('aria-label', label)
      button.title = reason ?? label
      button.setAttribute('aria-describedby', 'group-install-help')
      button.innerHTML = installed ? upgradeBadge(installed) : '<span aria-hidden="true">+</span><span class="sr-only">Emplacement vide</span>'
      button.addEventListener('click', () => {
        if (selectedUpgrade) requestInstall(unit.id, selectedUpgrade, slot, button)
        else status.textContent = 'Sélectionnez une amélioration dans l’inventaire, puis une case vide.'
      })
      button.addEventListener('dragover', event => {
        if (event.dataTransfer?.types.includes(DRAG_TYPE)) { event.preventDefault(); event.dataTransfer.dropEffect = button.disabled ? 'none' : 'copy' }
      })
      button.addEventListener('drop', event => {
        event.preventDefault()
        const upgrade = event.dataTransfer?.getData(DRAG_TYPE)
        if (isUpgradeID(upgrade)) requestInstall(unit.id, upgrade, slot, button)
      })
      slots.append(button)
    }
    element.append(slots)
    return element
  }

  function inventoryItem(upgrade: UpgradeID) {
    const progress = getProgress()!
    const definition = UPGRADES[upgrade]
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'inventory-upgrade'
    button.dataset.inventoryUpgrade = upgrade
    button.disabled = progress.hasActiveMission
    button.draggable = !button.disabled
    button.setAttribute('aria-pressed', String(selectedUpgrade === upgrade))
    button.setAttribute('aria-label', `${definition.name}, ${definition.effect}, ${progress.upgradeInventory[upgrade]} disponible(s). ${definition.description}`)
    button.title = definition.description
    button.innerHTML = `${upgradeBadge(upgrade)}<span><strong>${definition.name}</strong><small>${definition.effect}</small></span><span class="inventory-quantity" aria-label="Quantité">×${progress.upgradeInventory[upgrade]}</span>`
    button.addEventListener('click', () => {
      selectedUpgrade = selectedUpgrade === upgrade ? null : upgrade
      render()
      status.textContent = selectedUpgrade ? `${definition.name} : choisissez une case vide compatible.` : 'Sélection annulée.'
      dialog.querySelector<HTMLButtonElement>(`[data-inventory-upgrade="${upgrade}"]`)?.focus({ preventScroll: true })
    })
    button.addEventListener('dragstart', event => {
      if (progress.hasActiveMission) { event.preventDefault(); return }
      event.dataTransfer?.setData(DRAG_TYPE, upgrade)
      if (event.dataTransfer) event.dataTransfer.effectAllowed = 'copy'
    })
    return button
  }

  function render() {
    const progress = getProgress()!
    const inventory = progress.upgradeInventory
    if (selectedUpgrade && !inventory[selectedUpgrade]) selectedUpgrade = null
    dialog.querySelector<HTMLElement>('#group-save-warning')!.hidden = progress.persistent
    status.textContent = progress.hasActiveMission ? 'Terminez votre mission en cours pour modifier les améliorations.' : ''
    const units = dialog.querySelector('#group-units')!
    const scrollLeft = units.scrollLeft
    units.replaceChildren(...progress.units.map(row))
    units.scrollLeft = scrollLeft
    const types = UPGRADE_IDS.filter(upgrade => inventory[upgrade] > 0)
    const pages = Math.max(1, Math.ceil(types.length / INVENTORY_PAGE_SIZE))
    page = Math.min(page, pages - 1)
    const items = types.slice(page * INVENTORY_PAGE_SIZE, (page + 1) * INVENTORY_PAGE_SIZE).map(inventoryItem)
    const container = dialog.querySelector('#group-inventory')!
    container.replaceChildren(...items)
    if (!items.length) container.textContent = 'Inventaire vide.'
    previous.disabled = page === 0
    next.disabled = page === pages - 1
    dialog.querySelector('#group-inventory-page')!.textContent = `${page + 1} / ${pages}`
  }

  accept.addEventListener('click', () => {
    const installation = pending
    if (!installation || !confirmation.open) return
    pending = null
    accept.disabled = true
    confirmation.close()
    const progress = getProgress()
    const error = progress ? progress.equipUpgrade(installation.id, installation.upgrade, installation.slot) : 'Groupe indisponible.'
    render()
    status.textContent = error ?? `${UPGRADES[installation.upgrade].name} installée définitivement.`
    changed()
    focusSlot(installation.id, installation.slot)
  })
  confirmation.querySelector('#upgrade-confirm-cancel')!.addEventListener('click', () => cancelConfirmation())
  confirmation.querySelector('#upgrade-confirm-close')!.addEventListener('click', () => cancelConfirmation())
  confirmation.addEventListener('cancel', event => { event.preventDefault(); event.stopPropagation(); cancelConfirmation() })
  confirmation.addEventListener('contextmenu', event => { event.preventDefault(); event.stopPropagation(); cancelConfirmation() })
  confirmation.addEventListener('close', () => { if (!confirmation.open) pending = null })
  previous.addEventListener('click', () => { page--; render(); (previous.disabled ? next : previous).focus() })
  next.addEventListener('click', () => { page++; render(); (next.disabled ? previous : next).focus() })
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
      selectedUpgrade = null
      page = 0
      changed()
      render()
      if (!dialog.open) dialog.showModal()
      closeButton.focus()
    },
    close,
    get isOpen() { return dialog.open },
  }
}
