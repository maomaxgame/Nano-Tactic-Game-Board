import './world-map.css'
import worldMapUrl from './assets/world-map.webp'
import { WORLD_REGIONS, type WorldMission } from './world-map'
import { BUILDING_DEFENSE_DIFFICULTIES, OBJECTIVES } from './objectives'
import { SECONDARY_OBJECTIVES } from './game'
import { missionObjective } from './interaction'
import { startPan } from './panning'

export function createWorldMapScreen(host: HTMLElement, choose: (mission: WorldMission) => void, back: () => void) {
  host.innerHTML = `
    <main class="world-screen" id="world-map-screen" lang="fr" aria-labelledby="world-title">
      <header class="world-header">
        <div><p class="world-eyebrow">COMMANDEMENT / RECONNAISSANCE</p><h1 id="world-title">Élyra<span> / Carte du monde</span></h1></div>
        <button class="button button--secondary" id="world-back" type="button">← Menu principal</button>
      </header>
      <p class="world-instructions" id="world-instructions">Clic gauche maintenu : déplacer la carte. Survolez ou sélectionnez une capitale illuminée pour consulter sa mission.</p>
      <div class="world-viewport" id="world-map-viewport" tabindex="0" aria-label="Carte du monde déplaçable. Glissez pour déplacer la vue. Flèches : déplacer la vue au clavier." aria-describedby="world-instructions">
        <div class="world-stage" aria-label="Régions d’Élyra">
          <img id="world-map-image" class="world-image" src="${worldMapUrl}" width="1280" height="800" alt="Six régions insulaires du monde imaginaire d’Élyra, séparées par un océan." decoding="async" draggable="false">
          ${WORLD_REGIONS.map(region => `<button class="world-capital" type="button" data-region="${region.id}" data-mission="false" style="left:${region.x}%;top:${region.y}%" disabled><span class="world-dot" aria-hidden="true"></span><span class="world-region-name">${region.name}</span></button>`).join('')}
        </div>
      </div>
      <p class="world-image-error" role="status" hidden>Le fond de carte n’a pas pu être chargé. Les capitales et les missions restent accessibles.</p>
      <footer class="world-legend"><span><i aria-hidden="true"></i> Capitale régionale</span><span><i class="world-legend-active" aria-hidden="true"></i> Mission disponible</span><span>3 missions · Choix aléatoire</span></footer>
      <section class="world-card" id="world-mission-card" aria-labelledby="world-card-title" hidden>
        <div class="world-card-top"><p class="world-eyebrow" id="world-card-region"></p><button id="world-card-close" type="button" aria-label="Fermer la fiche de mission">×</button></div>
        <h2 id="world-card-title"></h2>
        <p class="world-difficulty" id="world-difficulty"></p>
        <dl><dt>Objectif principal</dt><dd id="world-primary"></dd><dt>Objectif secondaire</dt><dd id="world-secondary"></dd></dl>
        <button class="button button--primary" id="world-launch" type="button">Choisir cette mission →</button>
        <p class="world-card-hint">Composez ensuite votre équipe de 4 classes.</p>
      </section>
    </main>`
  const screen = host.querySelector<HTMLElement>('#world-map-screen')!
  const card = host.querySelector<HTMLElement>('#world-mission-card')!
  const points = Array.from(host.querySelectorAll<HTMLButtonElement>('.world-capital'))
  const image = host.querySelector<HTMLImageElement>('#world-map-image')!
  const viewport = host.querySelector<HTMLElement>('#world-map-viewport')!
  let missions: WorldMission[] = []
  let selected: WorldMission | null = null
  let anchor: HTMLButtonElement | null = null
  let pan: ReturnType<typeof startPan> | null = null
  let panPointer: number | null = null
  let dragged = false
  const text = (id: string, value: string) => { host.querySelector<HTMLElement>(id)!.textContent = value }

  function positionCard() {
    if (card.hidden || !anchor) return
    const bounds = anchor.getBoundingClientRect()
    const width = card.offsetWidth, height = card.offsetHeight
    const right = bounds.right + 12
    const left = right + width <= innerWidth - 12 ? right : bounds.left - width - 12
    const top = innerWidth <= 600 ? innerHeight - height - 12 : bounds.top - 24
    card.style.left = `${Math.max(12, Math.min(left, innerWidth - width - 12))}px`
    card.style.top = `${Math.max(12, Math.min(top, innerHeight - height - 12))}px`
  }

  function closeCard(restoreFocus = false) {
    if (restoreFocus) anchor?.focus({ preventScroll: true })
    card.hidden = true
    points.forEach(point => point.setAttribute('aria-expanded', 'false'))
  }

  function showCard(point: HTMLButtonElement) {
    if (pan && dragged) return
    const mission = missions.find(item => item.region.id === point.dataset.region)
    if (!mission) return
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
    text('#world-difficulty', `Difficulté ${difficulty.id} / 3 · ${difficulty.label} · ${objective.mode}`)
    text('#world-primary', missionObjective(game))
    text('#world-secondary', SECONDARY_OBJECTIVES.find(item => item.id === game.secondaryObjective.id)!.label)
    points.forEach(item => item.setAttribute('aria-expanded', String(item === point)))
    card.hidden = false
    positionCard()
  }

  for (const point of points) {
    point.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') showCard(point) })
    point.addEventListener('focus', () => {
      point.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      showCard(point)
    })
    point.addEventListener('click', () => showCard(point))
    point.addEventListener('keydown', event => {
      if (event.key !== 'ArrowDown' && (event.key !== 'Tab' || event.shiftKey)) return
      event.preventDefault()
      showCard(point)
      host.querySelector<HTMLButtonElement>(event.key === 'Tab' ? '#world-card-close' : '#world-launch')!.focus()
    })
  }
  host.querySelector('#world-card-close')!.addEventListener('click', () => closeCard(true))
  host.querySelector('#world-launch')!.addEventListener('click', () => { if (selected) choose(selected) })
  host.querySelector('#world-back')!.addEventListener('click', back)
  screen.addEventListener('keydown', event => {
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
          host.querySelector<HTMLButtonElement>('#world-back')!.focus()
        }
      }
    }
    if (event.key !== 'Escape') return
    event.preventDefault()
    event.stopPropagation()
    if (!card.hidden) closeCard(true)
    else back()
  })
  image.addEventListener('load', positionCard)
  image.addEventListener('error', () => { host.querySelector<HTMLElement>('.world-image-error')!.hidden = false })
  window.addEventListener('resize', positionCard)
  window.addEventListener('scroll', positionCard, true)

  viewport.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return
    dragged = false
    pan = startPan(event.clientX, event.clientY, viewport.scrollLeft, viewport.scrollTop)
    panPointer = event.pointerId
    const target = event.target as Element
    target.setPointerCapture(event.pointerId)
  })
  window.addEventListener('pointermove', event => {
    if (!pan || event.pointerId !== panPointer) return
    const offset = pan(event.clientX, event.clientY)
    if (!offset) return
    if (!dragged) {
      dragged = true
      viewport.classList.add('world-viewport--dragging')
      closeCard()
    }
    viewport.scrollLeft = offset.left
    viewport.scrollTop = offset.top
  })
  function finishPan(event?: PointerEvent) {
    if (event && event.pointerId !== panPointer) return
    pan = null
    panPointer = null
    viewport.classList.remove('world-viewport--dragging')
  }
  window.addEventListener('pointerup', finishPan)
  window.addEventListener('pointercancel', finishPan)
  window.addEventListener('lostpointercapture', finishPan)
  window.addEventListener('blur', () => finishPan())
  viewport.addEventListener('dragstart', event => event.preventDefault())
  viewport.addEventListener('click', event => {
    if (!dragged || event.detail === 0) return
    dragged = false
    event.preventDefault()
    event.stopPropagation()
  }, true)

  return {
    open(offers: WorldMission[]) {
      dragged = false
      missions = offers
      host.hidden = false
      for (const point of points) {
        const mission = missions.find(item => item.region.id === point.dataset.region)
        point.disabled = !mission
        point.dataset.mission = String(Boolean(mission))
        point.setAttribute('aria-label', `${WORLD_REGIONS.find(region => region.id === point.dataset.region)!.name} · ${mission ? 'Mission disponible' : 'Aucune mission disponible'}`)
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
      finishPan()
      host.hidden = true
    },
  }
}
