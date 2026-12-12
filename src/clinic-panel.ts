import './clinic-panel.css'
import { UNIT_STATS, unitMaxHealth } from './game'
import type { ClinicOffer, PlayerProgress, RosterUnit } from './player-progress'

export function createClinicPanel(host: HTMLElement, getProgress: () => PlayerProgress | undefined, changed: () => void, backLabel = 'Retour à la carte', idPrefix = 'clinic') {
  const dialog = document.createElement('dialog')
  dialog.id = `${idPrefix}-dialog`
  dialog.className = 'clinic-dialog'
  dialog.lang = 'fr'
  dialog.setAttribute('aria-labelledby', `${idPrefix}-title`)
  dialog.innerHTML = `
    <header class="clinic-header"><h2 id="${idPrefix}-title"><span class="clinic-symbol" aria-hidden="true"></span>Clinique</h2><button id="${idPrefix}-close" class="clinic-close" type="button" aria-label="Fermer la clinique" autofocus>×</button></header>
    <dl class="clinic-summary clinic-summary--instant"><div><dt>Solde</dt><dd id="${idPrefix}-coins" class="service-coins"></dd></div></dl>
    <div class="clinic-body" tabindex="0" role="region" aria-label="Unités blessées">
      <p class="clinic-rules">Soins immédiats à moitié prix : 2,5 pièces par PV manquant.<br>Le total est arrondi à la pièce supérieure. Unité disponible dès confirmation.</p>
      <p id="${idPrefix}-save-warning" class="clinic-warning" role="alert" hidden>Sauvegarde indisponible : votre progression sera perdue à la fermeture de cette page.</p>
      <p id="${idPrefix}-status" class="clinic-status" role="status" aria-live="polite" aria-atomic="true"></p>
      <section aria-labelledby="${idPrefix}-wounded-title"><h3 id="${idPrefix}-wounded-title">Unités blessées</h3><div id="${idPrefix}-wounded" class="clinic-list"></div></section>
    </div>
    <footer class="clinic-footer"><p>Aucune attente après les soins.</p><button id="${idPrefix}-back" class="button button--secondary" type="button"></button></footer>`
  const confirmation = document.createElement('dialog')
  confirmation.id = `${idPrefix}-confirm-dialog`
  confirmation.className = 'clinic-dialog clinic-confirm-dialog'
  confirmation.lang = 'fr'
  confirmation.setAttribute('aria-labelledby', `${idPrefix}-confirm-title`)
  confirmation.setAttribute('aria-describedby', `${idPrefix}-confirm-message`)
  confirmation.innerHTML = `<header class="clinic-header"><h2 id="${idPrefix}-confirm-title">Confirmer les soins</h2><button id="${idPrefix}-confirm-close" class="clinic-close" type="button" aria-label="Fermer la confirmation">×</button></header><p id="${idPrefix}-confirm-message"></p><div class="clinic-confirm-actions"><button id="${idPrefix}-confirm-cancel" class="button button--secondary" type="button" autofocus>Annuler</button><button id="${idPrefix}-confirm-accept" class="button button--primary" type="button">Confirmer les soins</button></div>`
  host.append(dialog, confirmation)
  dialog.querySelector(`#${idPrefix}-back`)!.textContent = backLabel
  const closeButton = dialog.querySelector<HTMLButtonElement>(`#${idPrefix}-close`)!
  const status = dialog.querySelector<HTMLElement>(`#${idPrefix}-status`)!
  const accept = confirmation.querySelector<HTMLButtonElement>(`#${idPrefix}-confirm-accept`)!
  let trigger: HTMLElement | null = null
  let confirmTrigger: HTMLButtonElement | null = null
  let pending: { id: string, name: string, offer: ClinicOffer } | null = null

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

  function row(unit: RosterUnit, index: number) {
    const progress = getProgress()!
    const stats = UNIT_STATS[unit.unitID]
    const name = `${stats.name} #${index + 1}`
    const maximum = unitMaxHealth(unit)
    const item = document.createElement('div')
    item.className = 'clinic-unit'
    item.innerHTML = `<span class="tile-piece army-piece team-portrait clinic-portrait piece-unit-${unit.unitID} piece-team-0" aria-hidden="true"></span>
      <div class="clinic-vitals"><strong>${name}</strong><span class="roster-health" role="meter" aria-label="${name} : points de vie" aria-valuemin="0" aria-valuemax="${maximum}" aria-valuenow="${unit.health}" aria-valuetext="${unit.health}/${maximum} PV" style="--health-fill: ${unit.health / maximum * 100}%">${unit.health} / ${maximum} PV</span><small>${maximum - unit.health} PV à récupérer</small></div>`
    const action = document.createElement('div')
    action.className = 'clinic-action'
    const offer = progress.clinicOffer(unit.id)
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'button button--primary'
    button.dataset.clinicUnit = unit.id
    button.textContent = `Soigner pour ${offer.cost} pièces`
    button.setAttribute('aria-haspopup', 'dialog')
    button.setAttribute('aria-controls', confirmation.id)
    button.setAttribute('aria-label', `Soigner ${name} pour ${offer.cost} pièces`)
    button.disabled = Boolean(offer.error)
    action.append(button)
    if (offer.error) {
      const reason = document.createElement('small')
      reason.id = `${idPrefix}-reason-${index}`
      reason.textContent = offer.error
      button.setAttribute('aria-describedby', reason.id)
      action.append(reason)
    }
    button.addEventListener('click', () => {
      if (!button.isConnected || confirmation.open) return
      pending = { id: unit.id, name, offer }
      confirmTrigger = button
      confirmation.querySelector(`#${idPrefix}-confirm-message`)!.textContent = `Soigner ${name} pour ${offer.cost} pièces ? Ses PV passeront de ${unit.health}/${maximum} à ${maximum}/${maximum}. L’unité sera disponible immédiatement.`
      accept.disabled = false
      confirmation.showModal()
      confirmation.querySelector<HTMLButtonElement>(`#${idPrefix}-confirm-cancel`)!.focus()
    })
    item.append(action)
    return item
  }

  function render() {
    const progress = getProgress()
    const units = progress?.units ?? []
    dialog.querySelector(`#${idPrefix}-coins`)!.textContent = `${(progress?.coins ?? 0).toLocaleString('fr')} pièces`
    dialog.querySelector<HTMLElement>(`#${idPrefix}-save-warning`)!.hidden = !progress || progress.persistent
    status.textContent = progress?.hasGame ? '' : 'Commencez une partie pour utiliser la clinique.'
    const list = dialog.querySelector<HTMLElement>(`#${idPrefix}-wounded`)!
    list.replaceChildren(...units.flatMap((unit, index) => unit.health < unitMaxHealth(unit) ? [row(unit, index)] : []))
    if (!list.childElementCount) list.textContent = 'Aucune unité blessée.'
  }

  accept.addEventListener('click', () => {
    if (!pending || !confirmation.open) return
    const treatment = pending
    accept.disabled = true
    cancelConfirmation(false)
    const error = getProgress()?.admitToClinic(treatment.id, treatment.offer) ?? null
    render()
    status.textContent = error ?? `${treatment.name} soigné : ${treatment.offer.maximum} / ${treatment.offer.maximum} PV. ${treatment.offer.cost} pièces payées. Unité disponible immédiatement.`
    changed()
    const next = dialog.querySelector<HTMLButtonElement>('[data-clinic-unit]:not(:disabled)')
    const focusTarget = next ?? closeButton
    focusTarget.focus({ preventScroll: true })
  })
  confirmation.querySelector(`#${idPrefix}-confirm-cancel`)!.addEventListener('click', () => cancelConfirmation())
  confirmation.querySelector(`#${idPrefix}-confirm-close`)!.addEventListener('click', () => cancelConfirmation())
  confirmation.addEventListener('cancel', event => { event.preventDefault(); event.stopPropagation(); cancelConfirmation() })
  confirmation.addEventListener('contextmenu', event => { event.preventDefault(); event.stopPropagation(); cancelConfirmation() })
  closeButton.addEventListener('click', () => close())
  dialog.querySelector(`#${idPrefix}-back`)!.addEventListener('click', () => close())
  dialog.addEventListener('cancel', event => { event.preventDefault(); event.stopPropagation(); close() })
  dialog.addEventListener('contextmenu', event => { event.preventDefault(); event.stopPropagation(); close() })
  return {
    open(source: HTMLElement) {
      const progress = getProgress()
      progress?.refresh()
      if (!progress?.servicesUnlocked) return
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
