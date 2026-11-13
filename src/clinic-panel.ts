import './clinic-panel.css'
import { UNIT_STATS, unitMaxHealth } from './game'
import type { PlayerProgress, RosterUnit } from './player-progress'

export function createClinicPanel(host: HTMLElement, getProgress: () => PlayerProgress | undefined, changed: () => void, backLabel = 'Retour à la carte', idPrefix = 'clinic') {
  const dialog = document.createElement('dialog')
  dialog.id = `${idPrefix}-dialog`
  dialog.className = 'clinic-dialog'
  dialog.lang = 'fr'
  dialog.setAttribute('aria-labelledby', `${idPrefix}-title`)
  dialog.innerHTML = `
    <header class="clinic-header"><h2 id="${idPrefix}-title"><span class="clinic-symbol" aria-hidden="true"></span>Clinique</h2><button id="${idPrefix}-close" class="clinic-close" type="button" aria-label="Fermer la clinique" autofocus>×</button></header>
    <dl class="clinic-summary"><div><dt>Solde</dt><dd id="${idPrefix}-coins" class="service-coins"></dd></div><div><dt>Places occupées</dt><dd id="${idPrefix}-occupancy"></dd></div></dl>
    <div class="clinic-body" tabindex="0" role="region" aria-label="Unités blessées et patients">
      <p class="clinic-rules">5 pièces par PV manquant · Paiement à l’admission<br>Guérison après 1 combat terminé, victoire ou défaite.</p>
      <p id="${idPrefix}-save-warning" class="clinic-warning" role="alert" hidden>Sauvegarde indisponible : votre progression sera perdue à la fermeture de cette page.</p>
      <p id="${idPrefix}-status" class="clinic-status" role="status" aria-live="polite" aria-atomic="true"></p>
      <section aria-labelledby="${idPrefix}-wounded-title"><h3 id="${idPrefix}-wounded-title">Unités blessées</h3><div id="${idPrefix}-wounded" class="clinic-list"></div></section>
      <section aria-labelledby="${idPrefix}-patients-title"><h3 id="${idPrefix}-patients-title">En soins</h3><div id="${idPrefix}-patients" class="clinic-list"></div></section>
    </div>
    <footer class="clinic-footer"><div><p>Gardez au moins une unité disponible pour partir en mission.</p><p>Annulation avant guérison : remboursement intégral, PV inchangés.</p></div><button id="${idPrefix}-back" class="button button--secondary" type="button">Retour à la carte</button></footer>`
  host.append(dialog)
  dialog.querySelector(`#${idPrefix}-back`)!.textContent = backLabel
  let trigger: HTMLElement | null = null
  const closeButton = dialog.querySelector<HTMLButtonElement>(`#${idPrefix}-close`)!
  const status = dialog.querySelector<HTMLElement>(`#${idPrefix}-status`)!

  function close(restoreFocus = true) {
    if (!dialog.open) return
    dialog.close()
    if (restoreFocus) trigger?.focus({ preventScroll: true })
  }

  function row(unit: RosterUnit, index: number) {
    const progress = getProgress()
    const stats = UNIT_STATS[unit.unitID]
    const maximum = unitMaxHealth(unit)
    const item = document.createElement('div')
    item.className = 'clinic-unit'
    item.innerHTML = `<span class="tile-piece army-piece team-portrait clinic-portrait piece-unit-${unit.unitID} piece-team-0" aria-hidden="true"></span>
      <div class="clinic-vitals"><strong>${stats.name}</strong><span class="roster-health" role="meter" aria-label="${stats.name} : points de vie" aria-valuemin="0" aria-valuemax="${maximum}" aria-valuenow="${unit.health}" aria-valuetext="${unit.health}/${maximum} PV" style="--health-fill: ${unit.health / maximum * 100}%">${unit.health} / ${maximum} PV</span><small>${unit.inClinic ? `Soins payés · ${(maximum - unit.health) * 5} pièces` : `${maximum - unit.health} PV à récupérer`}</small></div>`
    const action = document.createElement('div')
    action.className = 'clinic-action'
    if (unit.inClinic) {
      const refund = (maximum - unit.health) * 5
      action.innerHTML = `<span>Disponible après 1 combat</span><small>Remboursement intégral : ${refund} pièces</small>`
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'button button--secondary'
      button.dataset.clinicWithdraw = unit.id
      button.textContent = 'Retirer des soins'
      button.setAttribute('aria-label', `Retirer ${stats.name} des soins, remboursement de ${refund} pièces`)
      button.disabled = progress!.hasActiveMission
      if (button.disabled) action.append(document.createTextNode('Terminez votre mission en cours pour accéder aux soins.'))
      action.append(button)
      button.addEventListener('click', () => {
        const error = getProgress()!.withdrawFromClinic(unit.id, unit.clinicAdmissionId)
        render()
        status.textContent = error ?? `${stats.name} retiré des soins. ${refund} pièces remboursées, PV inchangés.`
        changed()
        const next = dialog.querySelector<HTMLButtonElement>('[data-clinic-unit]:not(:disabled), [data-clinic-withdraw]:not(:disabled)')
        const focusTarget = next ?? closeButton
        focusTarget.focus({ preventScroll: true })
      })
    } else {
      const offer = progress!.clinicOffer(unit.id)
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'button button--primary'
      button.dataset.clinicUnit = unit.id
      button.textContent = `Soigner pour ${offer.cost} pièces`
      button.disabled = Boolean(offer.error)
      if (offer.error) {
        const reason = document.createElement('small')
        reason.id = `${idPrefix}-reason-${index}`
        reason.textContent = offer.error
        button.setAttribute('aria-describedby', reason.id)
        action.append(button, reason)
      } else action.append(button)
      button.addEventListener('click', () => {
        const error = getProgress()!.admitToClinic(unit.id)
        render()
        status.textContent = error ?? `${stats.name} admis en soins. Disponible après 1 combat.`
        changed()
        const next = dialog.querySelector<HTMLButtonElement>('[data-clinic-unit]:not(:disabled)')
        const focusTarget = next ?? closeButton
        focusTarget.focus({ preventScroll: true })
      })
    }
    item.append(action)
    return item
  }

  function render() {
    const progress = getProgress()
    const units = progress?.units ?? []
    dialog.querySelector(`#${idPrefix}-coins`)!.textContent = `${(progress?.coins ?? 0).toLocaleString('fr')} pièces`
    dialog.querySelector(`#${idPrefix}-occupancy`)!.textContent = `${units.filter(unit => unit.inClinic).length} / 3`
    dialog.querySelector<HTMLElement>(`#${idPrefix}-save-warning`)!.hidden = !progress || progress.persistent
    status.textContent = progress?.hasGame ? '' : 'Commencez une partie pour utiliser la clinique.'
    for (const [selector, entries, empty] of [
      [`#${idPrefix}-wounded`, units.filter(unit => !unit.inClinic && unit.health < unitMaxHealth(unit)), 'Aucune unité blessée.'],
      [`#${idPrefix}-patients`, units.filter(unit => unit.inClinic), 'Aucune unité en soins.'],
    ] as const) {
      const list = dialog.querySelector<HTMLElement>(selector)!
      list.replaceChildren(...entries.map(row))
      if (!entries.length) list.textContent = empty
    }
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
