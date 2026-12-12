import './world-map.css'
import worldMapUrl from './assets/world-map.webp'
import barracksMarkerUrl from './assets/barracks-marker.svg'
import shopMarkerUrl from './assets/shop-marker.svg'
import { WORLD_REGIONS, type WorldMission } from './world-map'
import { BOSS_UNLOCK_COMBATS, BUILDING_DEFENSE_DIFFICULTIES, OBJECTIVES } from './objectives'
import { SECONDARY_OBJECTIVES } from './game'
import { missionObjective } from './interaction'
import { getMissionRewards } from './economy'
import { missionTerrainPreview } from './mission-preview'
import { createClinicPanel } from './clinic-panel'
import { createBarracksPanel } from './barracks-panel'
import { createShopPanel } from './shop-panel'
import { createGroupPanel } from './group-panel'
import type { PlayerProgress } from './player-progress'

const buildingEmblem = '<path d="m16 3 11 4v9c0 6-5 10-11 13C10 26 5 22 5 16V7Z"/><path d="M11 21V12h10v9m-7 0v-5h4v5"/>'
const civiliansEmblem = '<circle cx="12" cy="10" r="4"/><circle cx="24" cy="13" r="3"/><path d="M4 27v-5c0-7 16-7 16 0v5m3-8c4 0 6 2 6 6v2"/>'
const bossEmblem = '<path d="m7 10-2-6 7 3 4-5 4 5 7-3-2 6M6 13a10 10 0 0 1 20 0v7l-5 3v5H11v-5l-5-3Z"/><circle cx="12" cy="15" r="2"/><circle cx="20" cy="15" r="2"/><path d="m16 18-2 3h4Zm-2 5v5m4-5v5"/>'
const objectiveEmblems = {
  boss: bossEmblem,
  'defend-building-timed': buildingEmblem,
  'defend-building-unlimited': buildingEmblem,
  'defend-civilians-timed': civiliansEmblem,
  'defend-civilians-unlimited': civiliansEmblem,
  'mini-boss': '<path d="M6 12a10 10 0 0 1 20 0v8l-5 3v5H11v-5l-5-3Z"/><path d="m11 13 3 2m7-2-3 2m-4 8v5m4-5v5"/>',
  'destroy-building': '<path d="M6 27V6h14v21M3 27h26M10 10h3m-3 5h3m-3 5h3m8-12h7v7m0-7-9 9"/>',
  escort: '<circle cx="8" cy="8" r="3"/><path d="M2 21v-4c0-6 12-6 12 0v4M7 27h7c7 0 7-15 12-15h4m-4-4 4 4-4 4"/>',
}

export function createWorldMapScreen(host: HTMLElement, choose: (mission: WorldMission) => void, back: () => void, progress?: PlayerProgress, playSound: (cue: 'confirm' | 'back') => void = () => {}) {
  let currentProgress = progress
  host.innerHTML = `
    <main class="world-screen" id="world-map-screen" lang="fr" aria-labelledby="world-title">
      <header class="world-header">
        <div><p class="world-eyebrow">COMMANDEMENT / RECONNAISSANCE</p><h1 id="world-title">Élyra<span> / Carte du monde</span></h1></div>
        <div class="world-header-actions">
          <p class="world-wallet" role="status" aria-live="polite" aria-atomic="true"><span class="sr-only">Solde : </span><span id="world-coins">0</span><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9"/><path d="M14.5 8.5h-3a2 2 0 0 0 0 4h1a2 2 0 0 1 0 4h-3M12 6v12"/></svg><span class="sr-only"> pièces</span></p>
          <div class="world-header-buttons"><button class="button button--secondary" id="world-group" type="button" aria-haspopup="dialog" aria-controls="group-dialog">Groupe</button><button class="button button--secondary" id="world-back" type="button">← Menu principal</button></div>
        </div>
      </header>
      <div class="world-boss-progress" id="world-boss-progress" role="img" aria-label="0 / 20 combats avant le BOSS">
        <div class="world-progress-track" aria-hidden="true">${Array.from({ length: BOSS_UNLOCK_COMBATS }, () => '<i class="world-progress-step"></i>').join('')}<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" focusable="false">${bossEmblem}</svg></div>
        <span id="world-boss-count" aria-hidden="true">0 / 20 combats avant le BOSS</span>
      </div>
      <p class="world-save-warning" id="world-save-warning" role="alert" hidden>Sauvegarde indisponible : votre progression sera perdue à la fermeture de cette page.</p>
      <div class="world-guidance">
        <p class="world-instructions" id="world-instructions"></p>
        <p class="world-service-notice sr-only" id="world-service-status" role="status" aria-live="polite" aria-atomic="true"></p>
      </div>
      <div class="world-viewport" id="world-map-viewport" role="region" aria-label="Carte du monde d’Élyra" aria-describedby="world-instructions">
        <div class="world-map-frame">
          <div class="world-stage" aria-label="Régions d’Élyra">
            <img id="world-map-image" class="world-image" src="${worldMapUrl}" width="1280" height="800" alt="Six régions insulaires du monde imaginaire d’Élyra, séparées par un océan." decoding="async" draggable="false">
            ${WORLD_REGIONS.map(region => `<button class="world-capital" type="button" data-region="${region.id}" data-mission="false" style="left:${region.x}%;top:${region.y}%" disabled><span class="world-dot" aria-hidden="true"></span><span class="world-region-name">${region.name}</span></button>`).join('')}
            <button class="world-barracks" id="world-barracks" type="button" style="left:15%;top:16%" aria-label="Caserne" aria-haspopup="dialog" aria-controls="barracks-dialog" hidden><img class="barracks-symbol" src="${barracksMarkerUrl}" alt="" aria-hidden="true"><span class="world-region-name">Caserne</span></button>
            <button class="world-clinic" id="world-clinic" type="button" style="left:13%;top:31%" aria-label="Clinique" aria-haspopup="dialog" aria-controls="clinic-dialog" hidden><span class="clinic-symbol" aria-hidden="true"></span><span class="world-region-name">Clinique</span></button>
            <button class="world-shop" id="world-shop" type="button" style="left:69%;top:25.5%" aria-label="Boutique" aria-haspopup="dialog" aria-controls="shop-dialog" hidden><img class="shop-symbol" src="${shopMarkerUrl}" alt="" aria-hidden="true"><span class="world-region-name">Boutique</span></button>
          </div>
        </div>
      </div>
      <p class="world-image-error" role="status" hidden>Le fond de carte n’a pas pu être chargé. Les capitales et les missions restent accessibles.</p>
      <footer class="world-legend"><span><i aria-hidden="true"></i> Capitale régionale</span><span><i class="world-legend-active" aria-hidden="true"></i> Mission disponible</span><span id="world-barracks-legend" hidden><img class="barracks-symbol" src="${barracksMarkerUrl}" alt="" aria-hidden="true"> Caserne</span><span id="world-clinic-legend" hidden><b class="clinic-symbol" aria-hidden="true"></b> Clinique</span><span id="world-mission-count"></span></footer>
      <section class="world-card" id="world-mission-card" aria-labelledby="world-card-title" hidden>
        <div class="world-card-top">
          <div><p class="world-transmission"><span class="world-signal" aria-hidden="true"><i></i><i></i><i></i></span>QG / TRANSMISSION</p><p class="world-card-region" id="world-card-region"></p></div>
          <button id="world-card-close" type="button" aria-label="Fermer la fiche de mission">×</button>
        </div>
        <div class="world-card-heading"><span class="world-objective-emblem" id="world-objective-emblem" aria-hidden="true"></span><div><p class="world-eyebrow" id="world-objective-mode"></p><h2 id="world-card-title"></h2></div></div>
        <p class="world-difficulty" id="world-difficulty"></p>
        <div class="world-card-body" tabindex="0" role="region" aria-label="Objectifs, terrain et gains possibles">
          <dl><div class="world-brief world-brief--primary"><dt>Objectif principal</dt><dd id="world-primary"></dd></div><div class="world-brief"><dt>Objectif secondaire</dt><dd id="world-secondary"></dd></div></dl>
          <details id="world-terrain-preview" class="world-terrain-preview">
            <summary>Aperçu du terrain</summary>
            <div class="world-terrain-content"></div>
          </details>
          <section class="world-rewards" aria-labelledby="world-rewards-title">
            <h3 id="world-rewards-title">Gains possibles · en cas de victoire</h3>
            <dl><div><dt>Objectif principal</dt><dd id="world-reward-primary"></dd></div><div><dt>Bonus secondaire</dt><dd id="world-reward-secondary"></dd></div><div><dt>Bâtiment sauvé</dt><dd id="world-reward-building"></dd></div></dl>
          </section>
        </div>
        <button class="button button--primary" id="world-launch" type="button">Choisir cette mission →</button>
        <p class="world-card-hint">Choisissez ensuite les unités à engager dans la mission.</p>
      </section>
    </main>`
  const screen = host.querySelector<HTMLElement>('#world-map-screen')!
  const card = host.querySelector<HTMLElement>('#world-mission-card')!
  const preview = card.querySelector<HTMLDetailsElement>('#world-terrain-preview')!
  const previewContent = preview.querySelector<HTMLElement>('.world-terrain-content')!
  const points = Array.from(host.querySelectorAll<HTMLButtonElement>('.world-capital'))
  const image = host.querySelector<HTMLImageElement>('#world-map-image')!
  const clinicButton = host.querySelector<HTMLButtonElement>('#world-clinic')!
  const barracksButton = host.querySelector<HTMLButtonElement>('#world-barracks')!
  const shopButton = host.querySelector<HTMLButtonElement>('#world-shop')!
  const groupButton = host.querySelector<HTMLButtonElement>('#world-group')!
  const clinicLegend = host.querySelector<HTMLElement>('#world-clinic-legend')!
  const barracksLegend = host.querySelector<HTMLElement>('#world-barracks-legend')!
  const shopLegend = document.createElement('span')
  shopLegend.id = 'world-shop-legend'
  shopLegend.hidden = true
  shopLegend.innerHTML = `<img class="shop-symbol" src="${shopMarkerUrl}" alt="" aria-hidden="true"> Boutique`
  host.querySelector('#world-mission-count')!.before(shopLegend)
  const stage = host.querySelector<HTMLElement>('.world-stage')!
  const frame = host.querySelector<HTMLElement>('.world-map-frame')!
  let missions: WorldMission[] = []
  let selected: WorldMission | null = null
  let anchor: HTMLButtonElement | null = null
  const text = (id: string, value: string) => { host.querySelector<HTMLElement>(id)!.textContent = value }
  function renderProgress() {
    const completed = Math.min(BOSS_UNLOCK_COMBATS, Math.max(0, currentProgress?.completedCombats ?? 0))
    const label = `${completed} / ${BOSS_UNLOCK_COMBATS} combats avant le BOSS`
    text('#world-boss-count', label)
    host.querySelector('#world-boss-progress')!.setAttribute('aria-label', label)
    host.querySelectorAll('.world-progress-step').forEach((step, index) => step.classList.toggle('world-progress-step--complete', index < completed))
  }
  const changed = () => {
    renderProgress()
    groupButton.hidden = !currentProgress?.hasGame
    text('#world-coins', (currentProgress?.coins ?? 0).toLocaleString('fr'))
    host.querySelector<HTMLElement>('#world-save-warning')!.hidden = !currentProgress || currentProgress.persistent
    positionMarkers()
  }
  const clinic = createClinicPanel(screen, () => currentProgress, changed)
  const barracks = createBarracksPanel(screen, () => currentProgress, changed)
  const shop = createShopPanel(screen, () => currentProgress, changed)
  const group = createGroupPanel(screen, () => currentProgress, changed)
  const panels = [clinic, barracks, shop, group]
  const closePanels = () => panels.forEach(panel => panel.close(false))
  let revealSerial = 0
  let revealAnimations: Animation[] = []
  let revealTimer: ReturnType<typeof setTimeout> | undefined
  const serviceStatus = host.querySelector<HTMLElement>('#world-service-status')!

  function stopServiceReveal() {
    revealSerial++
    clearTimeout(revealTimer)
    revealTimer = undefined
    revealAnimations.forEach(animation => animation.cancel())
    revealAnimations = []
    barracksButton.classList.remove('world-service-revealing')
    clinicButton.classList.remove('world-service-revealing')
    shopButton.classList.remove('world-service-revealing')
    serviceStatus.classList.add('sr-only')
    serviceStatus.textContent = ''
    const locked = !currentProgress?.servicesUnlocked
    barracksButton.hidden = clinicButton.hidden = shopButton.hidden = barracksLegend.hidden = clinicLegend.hidden = shopLegend.hidden = locked
    positionMarkers()
  }

  function showServiceNotice(message: string) {
    serviceStatus.classList.remove('sr-only')
    serviceStatus.textContent = message
  }

  async function revealServices() {
    stopServiceReveal()
    const unlocked = Boolean(currentProgress?.servicesUnlocked)
    barracksButton.hidden = clinicButton.hidden = shopButton.hidden = barracksLegend.hidden = clinicLegend.hidden = shopLegend.hidden = !unlocked
    text('#world-service-status', '')
    if (!unlocked || currentProgress!.servicesRevealed) return
    currentProgress!.markServicesRevealed()
    const serial = revealSerial
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      showServiceNotice('Caserne, clinique et boutique disponibles sur la carte.')
      revealTimer = setTimeout(() => { if (serial === revealSerial) stopServiceReveal() }, 4800)
      return
    }
    clinicButton.hidden = clinicLegend.hidden = true
    shopButton.hidden = shopLegend.hidden = true
    const frames = [
      { opacity: 0, transform: 'translate(-50%, -50%) scale(.75)', offset: 0 },
      { opacity: 1, transform: 'translate(-50%, -50%) scale(1.08)', offset: .18 },
      { opacity: 1, transform: 'translate(-50%, -50%) scale(1)', offset: .4 },
      { opacity: 1, transform: 'translate(-50%, -50%) scale(1.08)', offset: .65 },
      { opacity: 1, transform: 'translate(-50%, -50%) scale(1)', offset: 1 },
    ]
    const reveal = async (button: HTMLButtonElement, message: string) => {
      button.classList.add('world-service-revealing')
      showServiceNotice(message)
      const animation = button.animate(frames, { duration: 1600, easing: 'ease-out' })
      revealAnimations.push(animation)
      await animation.finished
      button.classList.remove('world-service-revealing')
    }
    try {
      positionMarkers()
      await reveal(barracksButton, 'Caserne découverte — recrutez de nouvelles unités.')
      if (serial !== revealSerial || host.hidden) return
      clinicButton.hidden = clinicLegend.hidden = false
      positionMarkers()
      await reveal(clinicButton, 'Clinique découverte — soignez vos unités blessées.')
      if (serial !== revealSerial || host.hidden) return
      shopButton.hidden = shopLegend.hidden = false
      positionMarkers()
      await reveal(shopButton, 'Boutique découverte — améliorez vos unités.')
      if (serial !== revealSerial || host.hidden) return
      showServiceNotice('Caserne, clinique et boutique disponibles sur la carte.')
      const summary = serviceStatus.animate([{ opacity: 1 }, { opacity: 1 }], { duration: 1600 })
      revealAnimations.push(summary)
      await summary.finished
    } catch { /* Closing the map cancels an introduction without replaying it. */ }
    finally { if (serial === revealSerial) stopServiceReveal() }
  }

  function positionMarkers() {
    const markers = [...points, barracksButton, clinicButton, shopButton].filter(point => !point.hidden)
    const bounds = stage.getBoundingClientRect()
    if (!bounds.width) return
    const centers = markers.map(point => ({ x: bounds.left + bounds.width * parseFloat(point.style.left) / 100, y: bounds.top + bounds.height * parseFloat(point.style.top) / 100 }))
    let distance = Infinity
    for (const [index, point] of centers.entries()) for (const other of centers.slice(index + 1)) distance = Math.min(distance, Math.hypot(point.x - other.x, point.y - other.y))
    const radius = Math.min(14, distance / 3 - .5)
    const hitSize = Math.max(24, Math.min(44, distance - 2))
    for (const point of markers) {
      point.style.setProperty('--point-radius', `${radius}px`)
      point.style.width = point.style.height = `${hitSize}px`
    }
    const obstacles = centers.map(({ x, y }) => ({ left: x - radius, right: x + radius, top: y - radius, bottom: y + radius }))
    for (const [index, point] of markers.entries()) {
      const label = point.querySelector<HTMLElement>('.world-region-name')!
      // Keep the shop caption inland and above Hélion's mission ring on compact maps.
      if (point === shopButton) label.style.left = `calc(50% + ${Math.min(bounds.width * .1, radius + 6 + label.offsetWidth / 2)}px)`
      const labelBounds = label.getBoundingClientRect()
      const center = centers[index]
      let top = point === barracksButton ? center.y - labelBounds.height / 2 : center.y + radius + 8
      if (point === shopButton) top = center.y - bounds.height * .02 - labelBounds.height / 2
      for (const obstacle of [...obstacles].sort((a, b) => a.top - b.top)) {
        if (labelBounds.left < obstacle.right && labelBounds.right > obstacle.left && top < obstacle.bottom && top + labelBounds.height > obstacle.top) top = obstacle.bottom + 6
      }
      label.style.top = `${top - center.y + hitSize / 2}px`
      obstacles.push({ left: labelBounds.left, right: labelBounds.right, top, bottom: top + labelBounds.height })
    }
  }

  function positionCard() {
    if (card.hidden || !anchor) return
    const bounds = anchor.getBoundingClientRect()
    const width = card.offsetWidth, height = card.offsetHeight
    const right = bounds.right + 12
    const left = right + width <= innerWidth - 12 ? right : bounds.left - width - 12
    const top = innerWidth <= 600 ? innerHeight - height - 12 : bounds.top - 24
    card.style.left = `${Math.max(12, Math.min(left, innerWidth - width - 12))}px`
    card.style.top = `${Math.max(12, Math.min(top, innerHeight - height - 12))}px`
    if (!serviceStatus.classList.contains('sr-only')) {
      const notice = serviceStatus.getBoundingClientRect(), panel = card.getBoundingClientRect()
      if (notice.left < panel.right && notice.right > panel.left && notice.top < panel.bottom && notice.bottom > panel.top) stopServiceReveal()
    }
  }

  function closeCard(restoreFocus = false) {
    if (restoreFocus) anchor?.focus({ preventScroll: true })
    card.hidden = true
    preview.open = false
    points.forEach(point => point.setAttribute('aria-expanded', 'false'))
  }

  function closeOutsideCard(event: MouseEvent) {
    if (host.hidden || card.hidden || panels.some(panel => panel.isOpen) || !(event.target instanceof Node) || card.contains(event.target)) return false
    closeCard()
    return true
  }

  function clickedButton(event: Event) {
    const button = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('button') : null
    return button && screen.contains(button) && !button.disabled && !button.closest('[hidden], dialog:not([open])') ? button : null
  }

  document.addEventListener('click', event => {
    if (closeOutsideCard(event) && !clickedButton(event)) playSound('back')
  }, true)
  document.addEventListener('contextmenu', event => {
    if (host.hidden || panels.some(panel => panel.isOpen)) return
    event.preventDefault()
    event.stopPropagation()
    if (!closeOutsideCard(event)) return
    const button = clickedButton(event)
    if (button && button.id !== 'world-back') button.click()
    else playSound('back')
  }, true)

  // Panel actions can replace or disable their button before the event bubbles.
  screen.addEventListener('click', event => {
    if (host.hidden) return
    const button = clickedButton(event)
    if (!button || button.getAttribute('aria-disabled') === 'true' || button.matches('#world-launch, #world-back')) return
    playSound(button.matches('#world-card-close, .clinic-close, [id$="-back"], #upgrade-confirm-cancel, [id$="-confirm-cancel"]') ? 'back' : 'confirm')
  }, true)
  for (const type of ['cancel', 'contextmenu']) screen.addEventListener(type, event => {
    const dialog = event.target instanceof Element ? event.target.closest('dialog') : null
    if (dialog?.open && !host.hidden) playSound('back')
  }, true)

  function showCard(point: HTMLButtonElement) {
    const mission = missions.find(item => item.region.id === point.dataset.region)
    if (!mission) return
    if (selected !== mission) {
      preview.open = false
      previewContent.replaceChildren()
    }
    selected = mission
    anchor = point
    const { game, region } = mission
    const objective = OBJECTIVES.find(item => item.id === game.mission.objective)!
    const difficulty = BUILDING_DEFENSE_DIFFICULTIES[game.mission.difficulty! - 1]
    card.dataset.region = region.id
    card.dataset.objective = objective.id
    card.dataset.difficulty = String(difficulty.id)
    text('#world-card-region', `RÉGION ${region.name.toLocaleUpperCase('fr')}`)
    text('#world-card-title', objective.title)
    text('#world-objective-mode', objective.mode)
    host.querySelector<HTMLElement>('#world-objective-emblem')!.innerHTML = `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square" stroke-linejoin="round" focusable="false">${objectiveEmblems[objective.id]}</svg>`
    text('#world-difficulty', objective.id === 'boss' ? 'Difficulté unique · Combat final' : `Difficulté ${difficulty.id} / 3 · ${difficulty.label}`)
    text('#world-primary', missionObjective(game))
    text('#world-secondary', SECONDARY_OBJECTIVES.find(item => item.id === game.secondaryObjective.id)!.label)
    const rewards = getMissionRewards(objective.id, difficulty.id)
    text('#world-reward-primary', `${rewards.primary} pièces`)
    text('#world-reward-secondary', `+${rewards.secondary} pièces`)
    text('#world-reward-building', `+${rewards.building} pièces / bâtiment`)
    host.querySelector<HTMLElement>('.world-card-body')!.scrollTop = 0
    points.forEach(item => item.setAttribute('aria-expanded', String(item === point)))
    card.hidden = false
    positionCard()
  }

  for (const point of points) {
    point.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') showCard(point) })
    point.addEventListener('focus', () => { stopServiceReveal(); showCard(point) })
    point.addEventListener('click', () => { stopServiceReveal(); showCard(point) })
    point.addEventListener('keydown', event => {
      if (event.key !== 'ArrowDown' && (event.key !== 'Tab' || event.shiftKey)) return
      event.preventDefault()
      showCard(point)
      host.querySelector<HTMLButtonElement>(event.key === 'Tab' ? '#world-card-close' : '#world-launch')!.focus()
    })
  }
  preview.addEventListener('toggle', () => {
    if (preview.open && selected && !previewContent.firstElementChild) previewContent.innerHTML = missionTerrainPreview(selected.game)
    positionCard()
  })
  host.querySelector('#world-card-close')!.addEventListener('click', () => closeCard(true))
  host.querySelector('#world-launch')!.addEventListener('click', () => { if (selected) choose(selected) })
  host.querySelector('#world-back')!.addEventListener('click', back)
  for (const [button, panel] of [[barracksButton, barracks], [clinicButton, clinic], [shopButton, shop], [groupButton, group]] as const) {
    button.addEventListener('click', () => {
      if (button.hidden) return
      stopServiceReveal()
      closeCard()
      closePanels()
      panel.open(button)
    })
  }
  screen.addEventListener('keydown', event => {
    if (panels.some(panel => panel.isOpen)) return
    if (event.key === 'Tab' && anchor) {
      if (event.shiftKey && event.target === host.querySelector('#world-card-close')) {
        event.preventDefault()
        anchor.focus()
      } else if (!event.shiftKey && event.target === host.querySelector('#world-launch')) {
        event.preventDefault()
        const next = points.slice(points.indexOf(anchor) + 1).find(point => !point.disabled)
        if (next) {
          next.focus()
          showCard(next)
        } else {
          closeCard()
          const nextService = !barracksButton.hidden ? barracksButton : !clinicButton.hidden ? clinicButton : !shopButton.hidden ? shopButton : host.querySelector<HTMLButtonElement>('#world-back')!
          nextService.focus()
        }
      }
    }
    if (event.key !== 'Escape') return
    event.preventDefault()
    event.stopPropagation()
    if (!card.hidden) { closeCard(true); playSound('back') }
    else back()
  })
  const position = () => { positionMarkers(); positionCard() }
  image.addEventListener('load', position)
  image.addEventListener('error', () => { host.querySelector<HTMLElement>('.world-image-error')!.hidden = false })
  window.addEventListener('resize', position)
  window.addEventListener('scroll', positionCard, true)
  new ResizeObserver(position).observe(frame)

  return {
    open(offers: WorldMission[], coins = 0, persistent = true, nextProgress = progress) {
      closePanels()
      currentProgress = nextProgress
      currentProgress?.refresh()
      groupButton.hidden = !currentProgress?.hasGame
      missions = offers
      renderProgress()
      const final = missions.length === 1 && missions[0].game.mission.objective === 'boss'
      text('#world-mission-count', final ? 'BOSS · Combat final' : `${missions.length} missions · Choix aléatoire`)
      text('#world-instructions', final ? 'BOSS disponible. Sélectionnez la capitale illuminée pour préparer le combat final.' : `${missions.length} missions disponibles. Survolez ou sélectionnez une capitale illuminée pour consulter sa mission.`)
      text('#world-coins', (currentProgress?.coins ?? coins).toLocaleString('fr'))
      host.querySelector<HTMLElement>('#world-save-warning')!.hidden = currentProgress?.persistent ?? persistent
      host.hidden = false
      void revealServices()
      positionMarkers()
      for (const point of points) {
        const mission = missions.find(item => item.region.id === point.dataset.region)
        point.disabled = !mission
        point.dataset.mission = String(Boolean(mission))
        point.setAttribute('aria-label', `${WORLD_REGIONS.find(region => region.id === point.dataset.region)!.name} · ${mission?.game.mission.objective === 'boss' ? 'BOSS · Combat final disponible' : mission ? 'Mission disponible' : 'Aucune mission disponible'}`)
        if (mission) {
          point.setAttribute('aria-controls', 'world-mission-card')
          point.setAttribute('aria-expanded', 'false')
        } else {
          point.removeAttribute('aria-controls')
          point.removeAttribute('aria-expanded')
        }
      }
      if (selected && missions.includes(selected) && anchor) {
        anchor.focus({ preventScroll: true })
        showCard(anchor)
      } else {
        selected = null
        anchor = null
        closeCard()
        host.querySelector<HTMLButtonElement>('#world-back')!.focus({ preventScroll: true })
      }
    },
    close() {
      stopServiceReveal()
      closePanels()
      host.hidden = true
      preview.open = false
    },
  }
}
