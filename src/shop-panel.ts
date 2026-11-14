import './clinic-panel.css'
import './upgrades-panel.css'
import shopMarkerUrl from './assets/shop-marker.svg'
import { UPGRADES, UPGRADE_IDS, upgradeCount, type UpgradeID } from './upgrades'
import { upgradeBadge } from './upgrade-badges'
import type { PlayerProgress } from './player-progress'

export function createShopPanel(host: HTMLElement, getProgress: () => PlayerProgress | undefined, changed: () => void) {
  const dialog = document.createElement('dialog')
  dialog.id = 'shop-dialog'
  dialog.className = 'clinic-dialog shop-dialog'
  dialog.lang = 'fr'
  dialog.setAttribute('aria-labelledby', 'shop-title')
  dialog.innerHTML = `<header class="clinic-header"><h2 id="shop-title"><img class="shop-symbol" src="${shopMarkerUrl}" alt="">Boutique</h2><button id="shop-close" class="clinic-close" type="button" aria-label="Fermer la boutique" autofocus>×</button></header>
    <dl class="clinic-summary"><div><dt>Solde</dt><dd id="shop-coins" class="service-coins"></dd></div><div><dt>Offre</dt><dd>Stock illimité</dd></div></dl>
    <div class="clinic-body" tabindex="0" role="region" aria-label="Améliorations proposées">
      <p class="clinic-rules">Prix identique à l’achat et à la vente. Seuls les exemplaires libres de l’inventaire peuvent être vendus.</p>
      <p id="shop-save-warning" class="clinic-warning" role="alert" hidden>Sauvegarde indisponible : votre progression sera perdue à la fermeture de cette page.</p>
      <p id="shop-status" class="clinic-status" role="status" aria-live="polite" aria-atomic="true"></p><div id="shop-stock" class="clinic-list"></div>
    </div><footer class="clinic-footer"><p>Deux emplacements par unité · Installation définitive depuis le groupe.</p><button id="shop-back" class="button button--secondary" type="button">Retour à la carte</button></footer>`
  host.append(dialog)
  const closeButton = dialog.querySelector<HTMLButtonElement>('#shop-close')!
  const status = dialog.querySelector<HTMLElement>('#shop-status')!
  let trigger: HTMLElement | null = null

  function close(restoreFocus = true) {
    if (!dialog.open) return
    dialog.close()
    if (restoreFocus) trigger?.focus({ preventScroll: true })
  }

  function row(upgrade: UpgradeID) {
    const progress = getProgress()!
    const definition = UPGRADES[upgrade]
    const equipped = progress.units.reduce((count, unit) => count + upgradeCount(unit, upgrade), 0)
    const element = document.createElement('div')
    element.className = 'clinic-unit upgrade-stock'
    element.innerHTML = `${upgradeBadge(upgrade)}<div class="clinic-vitals"><strong>${definition.name} <span class="upgrade-bonus">${definition.effect}</span></strong><span>${progress.upgradeInventory[upgrade]} disponible(s) · ${equipped} équipé(s)</span><p class="upgrade-description">${definition.description}</p></div>`
    const actions = document.createElement('div')
    actions.className = 'clinic-action'
    for (const action of ['buy', 'sell'] as const) {
      const offer = progress.upgradeOffer(upgrade, action)
      const button = document.createElement('button')
      const verb = action === 'buy' ? 'Acheter' : 'Vendre'
      button.type = 'button'
      button.className = `button button--${action === 'buy' ? 'primary' : 'secondary'}`
      button.dataset[action === 'buy' ? 'buyUpgrade' : 'sellUpgrade'] = upgrade
      button.textContent = `${verb} · ${offer.cost} ◉`
      button.setAttribute('aria-label', `${verb} ${definition.name} pour ${offer.cost} pièces`)
      button.disabled = Boolean(offer.error)
      actions.append(button)
      if (offer.error) {
        const reason = document.createElement('small')
        reason.id = `shop-${action}-${upgrade}-reason`
        reason.textContent = offer.error
        button.setAttribute('aria-describedby', reason.id)
        actions.append(reason)
      }
      button.addEventListener('click', () => {
        const current = getProgress()!
        const error = action === 'buy' ? current.buyUpgrade(upgrade) : current.sellUpgrade(upgrade)
        render()
        status.textContent = error ?? `${definition.name} ${action === 'buy' ? 'achetée' : 'vendue'} pour ${offer.cost} pièces.`
        changed()
        const next = dialog.querySelector<HTMLButtonElement>(`[data-${action}-upgrade="${upgrade}"]:not(:disabled), [data-buy-upgrade="${upgrade}"]:not(:disabled)`)
        const focusTarget = next ?? closeButton
        focusTarget.focus({ preventScroll: true })
      })
    }
    element.append(actions)
    return element
  }

  function render() {
    const progress = getProgress()
    dialog.querySelector('#shop-coins')!.textContent = `${(progress?.coins ?? 0).toLocaleString('fr')} pièces`
    dialog.querySelector<HTMLElement>('#shop-save-warning')!.hidden = !progress || progress.persistent
    status.textContent = ''
    dialog.querySelector('#shop-stock')!.replaceChildren(...UPGRADE_IDS.map(row))
  }

  closeButton.addEventListener('click', () => close())
  dialog.querySelector('#shop-back')!.addEventListener('click', () => close())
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
