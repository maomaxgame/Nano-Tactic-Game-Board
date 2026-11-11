import './clinic-panel.css'
import './barracks-panel.css'
import barracksMarkerUrl from './assets/barracks-marker.svg'
import { UNIT_STATS } from './game'
import type { BarracksUnit, PlayerProgress } from './player-progress'

export function createBarracksPanel(host: HTMLElement, getProgress: () => PlayerProgress | undefined, changed: () => void, backLabel = 'Retour à la carte', idPrefix = 'barracks') {
  const dialog = document.createElement('dialog')
  dialog.id = `${idPrefix}-dialog`
  dialog.className = 'clinic-dialog barracks-dialog'
  dialog.lang = 'fr'
  dialog.setAttribute('aria-labelledby', `${idPrefix}-title`)
  dialog.innerHTML = `
    <header class="clinic-header barracks-header"><h2 id="${idPrefix}-title"><img class="barracks-symbol" src="${barracksMarkerUrl}" alt="" aria-hidden="true">Caserne</h2><button id="${idPrefix}-close" class="clinic-close" type="button" aria-label="Fermer la caserne" autofocus>×</button></header>
    <dl class="clinic-summary"><div><dt>Solde</dt><dd id="${idPrefix}-coins" class="service-coins"></dd></div><div><dt>Effectif total</dt><dd id="${idPrefix}-count"></dd></div></dl>
    <div class="clinic-body barracks-body" tabindex="0" role="region" aria-label="Unités proposées au recrutement">
      <p class="clinic-rules">Trois unités proposées après chaque combat terminé, victoire ou défaite.<br>Chaque unité ne peut être achetée qu’une fois dans cette offre.</p>
      <p id="${idPrefix}-save-warning" class="clinic-warning" role="alert" hidden>Sauvegarde indisponible : votre progression sera perdue à la fermeture de cette page.</p>
      <p id="${idPrefix}-status" class="clinic-status" role="status" aria-live="polite" aria-atomic="true"></p>
      <div id="${idPrefix}-stock" class="clinic-list"></div>
    </div>
    <footer class="clinic-footer"><p>Effectif sans limite · Jusqu’à 4 unités engagées par mission.</p><button id="${idPrefix}-back" class="button button--secondary" type="button"></button></footer>`
  dialog.querySelector(`#${idPrefix}-back`)!.textContent = backLabel
  host.append(dialog)
  let trigger: HTMLElement | null = null
  const closeButton = dialog.querySelector<HTMLButtonElement>(`#${idPrefix}-close`)!
  const status = dialog.querySelector<HTMLElement>(`#${idPrefix}-status`)!

  function close(restoreFocus = true) {
    if (!dialog.open) return
    dialog.close()
    if (restoreFocus) trigger?.focus({ preventScroll: true })
  }

  function row(item: BarracksUnit, index: number) {
    const stats = UNIT_STATS[item.unitID]
    const offer = getProgress()!.recruitmentOffer(item.unitID)
    const element = document.createElement('div')
    element.className = 'clinic-unit barracks-unit'
    element.innerHTML = `<span class="tile-piece army-piece team-portrait clinic-portrait piece-unit-${item.unitID} piece-team-0" aria-hidden="true"></span>
      <div class="clinic-vitals"><strong>${stats.name}</strong><span>${stats.health} / ${stats.health} PV</span><small>${offer.cost} pièces</small></div>`
    const action = document.createElement('div')
    action.className = 'clinic-action'
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'button button--primary'
    button.dataset.recruitUnit = String(item.unitID)
    button.textContent = item.sold ? 'Recrutée' : `Recruter pour ${offer.cost} pièces`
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
      const error = getProgress()!.recruit(item.unitID)
      render()
      status.textContent = error ?? `${stats.name} rejoint votre effectif.`
      changed()
      const next = dialog.querySelector<HTMLButtonElement>('[data-recruit-unit]:not(:disabled)')
      const focusTarget = next ?? closeButton
      focusTarget.focus({ preventScroll: true })
    })
    element.append(action)
    return element
  }

  function render() {
    const progress = getProgress()
    dialog.querySelector(`#${idPrefix}-coins`)!.textContent = `${(progress?.coins ?? 0).toLocaleString('fr')} pièces`
    dialog.querySelector(`#${idPrefix}-count`)!.textContent = String(progress?.units.length ?? 0)
    dialog.querySelector<HTMLElement>(`#${idPrefix}-save-warning`)!.hidden = !progress || progress.persistent
    status.textContent = ''
    dialog.querySelector(`#${idPrefix}-stock`)!.replaceChildren(...(progress?.barracksStock ?? []).map(row))
  }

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
