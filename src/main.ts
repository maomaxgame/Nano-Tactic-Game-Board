import { upgradeBadges } from './upgrade-badges'
import './style.css'
import { createScenario, EXAMPLE_MAP_SIZE, describeCell, isValidDimensions, MAX_DIMENSION, type Cell, type UnitID } from './map'
import { BUILDING_HEALTH, attackUnitID, createGame, deploymentCells, deployUnit, canStartBattle, canUnitStillAct, canPlantShield, canTalkToEscort, isPendingEscort, shieldCharges, MAX_SHIELD_CHARGES, startBattle, SPAWN_BLOCK_DAMAGE, endTurn, enemyAttackPreviews, enemyTurnActions, enemyTurnOrder, previewUnit, unitStatus, unitMaxHealth, unitMovement, UNIT_STATS, canUndoMovement, undoLastMovement, type EnemyAction, type EnemyAttackPreview, type GameCell, type Position } from './game'
import { attackPreview as forecastPreview, attackPreviewMarks, attackPreviewTarget, battleResult, chooseCell, compactAttackText, describeStrike, enemyHoverPreview, enemyIntentText, liveFeedback, movementPreview, missionHeading, missionObjective, missionCountdowns, secondaryObjectiveInfo, teamUnitStatistics, unitDamageText, unitEffectsText, type CombatEffect } from './interaction'
import { nextCell } from './navigation'
import { fitTileSize, startPan, wheelZoom, zoomScrollOffset } from './panning'
import { ActionPlayback, displayedIntents, displayedEnemyOrder, intentConnections, previewBadgePositions, strikeFeedback, strikeSequence, type StrikeStage } from './combat-animation'
import { SoundEffects } from './sfx'
import { BattleMusic } from './music'
import { boardExtent, projectCell, projectVector, rotateCell, SPRITE_HEADROOM, BOARD_DEPTH } from './isometric'
import { unitAnimationState, unitFacing, unitSpriteGeometry, type UnitAnimationState } from './unit-animation'
import unitArtworkUrl from './assets/unit-animations.webp'
import medicArtworkUrl from './assets/medic-animations.png'
import medicSelfHealUrl from './assets/medic-self-heal.png'
import civilArtworkUrl from './assets/civil-animations.webp'
import bossCutterArtworkUrl from './assets/mini-boss-cutter-animations.webp'
import bossRifleArtworkUrl from './assets/mini-boss-riffle-animations.webp'
import bossGrenadeArtworkUrl from './assets/mini-boss-grenade-animations.webp'
import finalBossArtworkUrl from './assets/final-boss-animations.webp'
import piecesArtworkUrl from './assets/pieces-atlas.webp'
import terrainArtworkUrl from './assets/terrain-atlas.webp'
import pusherArtworkUrl from './assets/pusher-sprites.png'
import shieldArtworkUrl from './assets/pusher-shield-sprites.png'
import fireArtworkUrl from './assets/fire-frames.svg'
import { BUILDING_DEFENSE_DIFFICULTIES, CIVILIAN_DEFENSE_DIFFICULTIES, DESTROY_BUILDING_DIFFICULTIES, ESCORT_DIFFICULTIES, MINI_BOSS_DIFFICULTIES, UNLIMITED_BUILDING_DEFENSE_DIFFICULTIES, UNLIMITED_CIVILIAN_DEFENSE_DIFFICULTIES, OBJECTIVES, type Difficulty, type ObjectiveID } from './objectives'
import { escortMovementPreview } from './game'
import { createWorldMissions, type WorldMission } from './world-map'
import { missionEarnings, squadBonus } from './economy'
import { PlayerProgress } from './player-progress'
import { createServiceTestProgress } from './service-test-progress'
import { createClinicPanel } from './clinic-panel'
import { createBarracksPanel } from './barracks-panel'

const app = document.querySelector<HTMLDivElement>('#app')!
const TEAM_SIZE = 4

app.innerHTML = `
  <main class="main-menu" id="main-menu" lang="fr">
    <section class="main-menu-panel" aria-labelledby="main-menu-title">
      <p class="dialog-index">NANO TACTIC / COMMANDEMENT</p>
      <h1 id="main-menu-title">Nano Tactic</h1>
      <nav id="main-menu-nav" aria-label="Menu principal">
        <button class="button button--primary" id="menu-continue" type="button" hidden>Continuer</button>
        <button class="button button--primary" id="menu-new" type="button">Nouvelle partie</button>
        <button class="button button--secondary" id="menu-options" type="button">Options</button>
        <button class="button button--secondary" id="menu-test" type="button">Test</button>
        <button class="button button--secondary" id="menu-world-map" type="button">test map-monde</button>
      </nav>
      <p class="main-menu-message" id="new-unavailable" role="status" aria-live="polite"></p>
    </section>
  </main>
  <div id="world-map-host" hidden></div>
  <div class="app-shell" hidden>
    <section class="mission-panel" aria-label="Mission" lang="fr">
      <p class="mission-status" id="mission-status"></p>
      <div class="mission-goal mission-goal--primary">
        <span class="objective-icon" aria-hidden="true">⚑</span>
        <div><span class="objective-label">Principal</span><p class="mission-objective" id="mission-objective"></p></div>
      </div>
      <div class="mission-goal mission-goal--secondary">
        <span class="objective-icon" aria-hidden="true">◇</span>
        <div><span class="objective-label">Secondaire</span><p class="mission-secondary" id="secondary-objective" role="status" aria-live="polite" aria-label="Objectif secondaire"></p></div>
      </div>
      <div class="mission-countdowns" id="mission-countdowns" role="status" aria-live="polite" aria-atomic="true" hidden>
        <span id="mission-end"></span><span id="mission-wave"></span><span id="mission-calendar" hidden></span>
      </div>
      <p class="wave-announcement" id="wave-announcement" role="status" aria-live="polite" hidden></p>
    </section>
    <nav class="unit-roster" aria-label="Unités du joueur" lang="fr">
      <p class="army-heading" id="army-status">Vos unités</p>
      <details class="unit-overflow" id="unit-overflow" lang="fr" hidden>
        <summary>Unités superposées</summary>
        <div id="unit-overflow-list"></div>
      </details>
      <ol id="unit-roster"></ol>
    </nav>
    <section class="selected-unit" id="selected-unit" aria-label="Unité sélectionnée" lang="fr" hidden>
      <div id="selected-unit-detail"></div>
      <p class="aim-hint" id="aim-hint"></p>
    </section>
    <section class="deployment-panel" id="deployment-panel" aria-label="Placement initial" lang="fr" hidden>
      <p id="deployment-info" role="status" aria-live="polite"></p>
      <button class="button button--primary" id="start-battle" type="button" aria-describedby="deployment-info">Confirmer le déploiement</button>
    </section>
    <div class="game-controls">
      <button class="button button--secondary" id="undo-move" type="button" lang="fr" disabled>annuler dernier deplacement</button>
      <button class="button button--primary" id="end-turn" type="button">Fin du tour <span aria-hidden="true">↗</span></button>
      <details class="settings">
        <summary aria-label="Réglages du jeu" title="Réglages du jeu">⚙</summary>
        <div class="settings-menu">
          <button id="resume-game" type="button">Retour au jeu</button>
          <button id="restart-match" type="button">Recommencer la mission</button>
          <button id="open-game-options" type="button">Option</button>
          <button id="quit-match" type="button">Quitter</button>
        </div>
      </details>
    </div>
    <nav class="enemy-order" aria-label="Ordre de jeu des ennemis" hidden><ol id="enemy-order"></ol></nav>
    <p class="attack-preview sr-only" id="attack-preview" tabindex="0" role="status" aria-live="polite" hidden><span class="preview-value" aria-hidden="true"></span><span class="sr-only"></span></p>
    <p class="attack-preview enemy-attack-preview sr-only" id="enemy-attack-preview" tabindex="0" role="status" aria-live="polite" hidden><span class="preview-value" aria-hidden="true"></span><span class="sr-only"></span></p>
    <div class="hover-preview" id="hover-preview" hidden>
      <p class="attack-preview building-preview" id="building-preview" tabindex="0" role="status" aria-live="polite" hidden><span class="preview-value" aria-hidden="true"></span><span class="sr-only"></span></p>
    </div>
    <div class="context-feedback">
      <p class="action-feedback sr-only" id="action-feedback" role="status" aria-live="polite"></p>
      <p class="sr-only" id="movement-preview-status" role="status" aria-live="polite" lang="fr"></p>
      <p class="sr-only" id="deployment-preview-status" role="status" aria-live="polite" lang="fr"></p>
    </div>
    <nav class="board-controls" aria-label="Orientation du plateau" lang="fr">
      <button class="button button--secondary" id="rotate-left" type="button" aria-label="Tourner le plateau de 90° vers la gauche" title="Tourner de 90° vers la gauche"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.5 9a7.5 7.5 0 0 1-15 0"/><path d="m4.5 5.5-3.1 4.8h6.2z" fill="currentColor" stroke="none"/></svg></button>
      <button class="button button--secondary" id="rotate-right" type="button" aria-label="Tourner le plateau de 90° vers la droite" title="Tourner de 90° vers la droite"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 9a7.5 7.5 0 0 0 15 0"/><path d="m19.5 5.5-3.1 4.8h6.2z" fill="currentColor" stroke="none"/></svg></button>
      <span class="sr-only" id="board-orientation" role="status" aria-live="polite"></span>
    </nav>
    <main class="map-area">
      <div class="map-scroll" role="region" aria-label="Carte tactique. Glissez pour déplacer la vue. Molette : zoom de 50 % à 200 %. Clic droit : annuler. Flèches : parcourir les cases. Entrée ou Espace : choisir. A : agir. P : lire les conséquences. Échap : revenir." tabindex="0">
        <div class="map-stage"><div class="board"><table class="map" id="map-table"></table><svg class="intent-paths" id="intent-paths" aria-hidden="true"></svg></div></div>
      </div>
      <section class="battle-result" id="battle-result" role="region" aria-labelledby="result-label" hidden>
        <div class="battle-result-panel">
          <span class="result-index">COMMANDEMENT / RAPPORT DE MISSION</span>
          <div role="status" aria-live="polite" aria-atomic="true"><h1 id="result-label"></h1><p id="result-detail"></p></div>
          <div id="result-rewards" lang="fr">
            <div class="result-gains" id="result-gains"></div>
            <div id="result-secondary" lang="fr"></div>
            <p class="result-wallet" id="result-wallet" hidden><span>Solde total</span><strong id="result-balance"></strong></p>
          </div>
          <p id="result-save-warning" role="alert" hidden>Sauvegarde indisponible : votre progression sera perdue à la fermeture de cette page.</p>
          <button class="button button--primary" id="new-match" type="button">Continuer <span aria-hidden="true">↗</span></button>
        </div>
      </section>
    </main>
  </div>

  <dialog class="options-dialog new-game-dialog" id="new-game-dialog" aria-labelledby="new-game-title" aria-describedby="new-game-warning" lang="fr">
    <h2 id="new-game-title">Commencer une nouvelle partie</h2>
    <p id="new-game-warning">Attention, vous allez perdre votre partie en cours. Êtes-vous sûr de vouloir commencer une nouvelle partie ?</p>
    <div class="dialog-actions"><button class="button button--secondary" id="cancel-new-game" type="button" autofocus>Annuler</button><button class="button button--primary" id="confirm-new-game" type="button">Commencer une nouvelle partie</button></div>
  </dialog>
  <dialog class="options-dialog" id="options-dialog" aria-labelledby="options-title" lang="fr">
    <p class="dialog-index">RÉGLAGES</p>
    <h2 id="options-title">Options</h2>
    <div class="options-controls">
      <div class="settings-volume">
        <label for="audio-volume">Volume global</label><output id="audio-volume-value" for="audio-volume" aria-hidden="true">100%</output>
        <input id="audio-volume" type="range" min="0" max="100" step="1" value="100" aria-valuetext="100 %">
      </div>
      <button class="option-control" id="music-toggle" type="button" aria-pressed="true">Musique : activée</button>
      <button class="option-control" id="sfx-toggle" type="button" aria-pressed="true">Bruitages : activés</button>
    </div>
    <section id="game-settings" aria-label="Réglages de partie" hidden>
      <button class="option-control" id="open-size" type="button">Taille de la carte</button>
      <details class="wave-report" id="wave-report" hidden>
        <summary>Historique des renforts</summary>
        <p id="wave-report-detail"></p>
      </details>
    </section>
    <div class="dialog-actions"><button class="button button--secondary" id="options-back" type="button">Retour</button></div>
  </dialog>
  <dialog class="size-dialog" id="size-dialog" aria-labelledby="dialog-title" aria-describedby="dialog-description">
    <form id="size-form" novalidate>
      <div class="dialog-heading"><span class="dialog-index">RÉGLAGES DE CARTE / 01</span><button class="dialog-close" id="close-size" type="button" aria-label="Fermer les réglages de carte">×</button></div>
      <h2 id="dialog-title">Taille de la carte<span class="heading-period">.</span></h2>
      <p id="dialog-description">Choisissez le nombre de lignes et de colonnes du plateau.</p>
      <div class="size-fields">
        <label for="rows">Lignes <input id="rows" name="rows" type="number" min="${EXAMPLE_MAP_SIZE.rows}" max="${MAX_DIMENSION}" step="1" inputmode="numeric" required aria-describedby="size-hint size-error"></label>
        <label for="columns">Colonnes <input id="columns" name="columns" type="number" min="${EXAMPLE_MAP_SIZE.columns}" max="${MAX_DIMENSION}" step="1" inputmode="numeric" required aria-describedby="size-hint size-error"></label>
      </div>
      <p class="size-hint" id="size-hint">Nombres entiers : lignes ${EXAMPLE_MAP_SIZE.rows}–${MAX_DIMENSION}, colonnes ${EXAMPLE_MAP_SIZE.columns}–${MAX_DIMENSION}.</p>
      <p class="size-error" id="size-error" role="alert" hidden></p>
      <div class="size-warning"><span aria-hidden="true">!</span><p>Appliquer génère une nouvelle carte à la taille choisie. Recommencer la mission génère une carte de ${EXAMPLE_MAP_SIZE.columns} × ${EXAMPLE_MAP_SIZE.rows} cases. Les soldats se déploient à gauche. Les missions de défense, d’assaut, de mini-boss et d’escorte adaptent leurs effectifs à la difficulté ; les autres groupes standards comptent 2 à 7 ennemis. Changer la taille conserve l’objectif, la difficulté et l’équipe choisis.</p></div>
      <div class="dialog-actions"><button class="button button--secondary" id="cancel-size" type="button">Annuler</button><button class="button button--primary" type="submit">Appliquer <span aria-hidden="true">↗</span></button></div>
    </form>
  </dialog>
  <dialog class="objective-dialog" id="objective-dialog" aria-labelledby="objective-title" aria-describedby="objective-description" lang="fr">
    <p class="dialog-index">CHOIX DE MISSION</p>
    <h2 id="objective-title">Votre prochain objectif</h2>
    <p id="objective-description">Parcourez les cartes, puis choisissez votre mission. Flèches gauche et droite pour changer de carte.</p>
    <section class="test-services" aria-labelledby="test-services-title">
      <div><h3 id="test-services-title">Services de test</h3><p id="test-service-coins" role="status" aria-live="polite" aria-atomic="true"></p><p>300 pièces au départ · Sans effet sur votre campagne.</p></div>
      <div class="test-service-actions"><button class="button button--secondary" id="test-open-clinic" type="button" aria-haspopup="dialog" aria-controls="test-clinic-dialog">Clinique</button><button class="button button--secondary" id="test-open-barracks" type="button" aria-haspopup="dialog" aria-controls="test-barracks-dialog">Caserne</button></div>
    </section>
    <section aria-label="Cartes d’objectifs" aria-roledescription="carrousel">
      <ol class="objective-cards" id="objective-cards">${OBJECTIVES.map((objective, index) => `<li><button class="objective-card" type="button" data-objective="${objective.id}" aria-pressed="${index === 0}" tabindex="${index === 0 ? 0 : -1}"><span class="objective-card-index">0${index + 1} / ${OBJECTIVES.length}</span><strong>${objective.title}</strong><span class="objective-card-mode">${objective.mode}</span><span class="objective-card-difficulty" aria-live="polite"></span><p>${objective.description}</p></button></li>`).join('')}</ol>
    </section>
    <div class="objective-navigation"><button class="button button--secondary" id="objective-prev" type="button" aria-label="Objectif précédent">←</button><p id="objective-position" role="status" aria-live="polite">Objectif 1 / ${OBJECTIVES.length}</p><button class="button button--secondary" id="objective-next" type="button" aria-label="Objectif suivant">→</button></div>
    <div class="dialog-actions"><button class="button button--secondary" id="objective-back" type="button">Retour</button><button class="button button--primary" id="choose-objective" type="button">Choisir l’équipe</button></div>
  </dialog>
  <dialog class="team-dialog" id="team-dialog" aria-labelledby="team-title" aria-describedby="team-description" lang="fr">
    <p class="dialog-index">COMPOSITION DE L’ÉQUIPE</p>
    <h2 id="team-title">Choisissez votre équipe</h2>
    <p class="sr-only" id="team-description">Sélectionnez quatre classes différentes pour cette mission.</p>
    <div class="team-choices" aria-label="Unités disponibles"></div>
    <p class="sr-only" id="team-count" role="status" aria-live="polite">0 / ${TEAM_SIZE} classes sélectionnées</p>
    <div class="team-bonus" id="team-bonus" role="status" aria-live="polite" aria-atomic="true" hidden>
      <span class="team-bonus-emblem" aria-hidden="true">✦</span>
      <div class="team-bonus-copy"><span class="team-bonus-label">Bonus optionnel</span><strong class="team-bonus-value">+0 pièces</strong><span class="team-bonus-detail">Groupe réduit · en cas de victoire</span></div>
    </div>
    <div class="dialog-actions"><button class="button button--secondary" id="team-back" type="button">Retour</button><button class="button button--primary" id="start-mission" type="button" disabled>Commencer la mission</button></div>
  </dialog>
`

const mainMenu = document.querySelector<HTMLElement>('#main-menu')!
const menuContinue = document.querySelector<HTMLButtonElement>('#menu-continue')!
const menuNew = document.querySelector<HTMLButtonElement>('#menu-new')!
const newGameDialog = document.querySelector<HTMLDialogElement>('#new-game-dialog')!
const appShell = document.querySelector<HTMLElement>('.app-shell')!
const menuTest = document.querySelector<HTMLButtonElement>('#menu-test')!
const menuWorldMap = document.querySelector<HTMLButtonElement>('#menu-world-map')!
const worldMapHost = document.querySelector<HTMLElement>('#world-map-host')!
const menuOptions = document.querySelector<HTMLButtonElement>('#menu-options')!
const table = document.querySelector<HTMLTableElement>('#map-table')!
const intentPaths = document.querySelector<SVGSVGElement>('#intent-paths')!
intentPaths.innerHTML = `<defs><marker id="warning-arrow" viewBox="0 0 24 24" refX="21" refY="12" markerWidth="22" markerHeight="22" markerUnits="userSpaceOnUse" orient="auto"><path d="M 3 3 L 21 12 L 3 21 L 7 12 Z" stroke="#321e19" stroke-width="2"/></marker><marker id="action-arrow" viewBox="0 0 24 24" refX="21" refY="12" markerWidth="28" markerHeight="28" markerUnits="userSpaceOnUse" orient="auto"><path d="M 3 3 L 21 12 L 3 21 L 7 12 Z" stroke="#16333c" stroke-width="3"/></marker></defs><g id="warning-layer"></g><g id="action-layer"></g><g id="preview-layer"></g>`
const warningLayer = intentPaths.querySelector<SVGGElement>('#warning-layer')!
const playerLayer = document.createElementNS('http://www.w3.org/2000/svg', 'g')
playerLayer.id = 'player-layer'
warningLayer.after(playerLayer)
intentPaths.querySelector('defs')!.insertAdjacentHTML('beforeend', '<marker id="player-arrow" viewBox="0 0 24 24" refX="21" refY="12" markerWidth="22" markerHeight="22" markerUnits="userSpaceOnUse" orient="auto"><path d="M 3 3 L 21 12 L 3 21 L 7 12 Z" stroke="#19354c" stroke-width="2"/></marker>')
const actionLayer = intentPaths.querySelector<SVGGElement>('#action-layer')!
const badgeLayer = document.createElementNS('http://www.w3.org/2000/svg', 'g')
badgeLayer.id = 'badge-layer'
actionLayer.after(badgeLayer)
const mapScroll = document.querySelector<HTMLElement>('.map-scroll')!
const board = document.querySelector<HTMLElement>('.board')!
const indicatorLayer = document.createElement('div')
indicatorLayer.className = 'unit-indicator-layer'
board.append(indicatorLayer)
const indicatorSources = new WeakMap<HTMLElement, HTMLElement>()
const indicatorOverflow = document.querySelector<HTMLDetailsElement>('#unit-overflow')!
const indicatorOverflowList = document.querySelector<HTMLElement>('#unit-overflow-list')!
const rotateLeft = document.querySelector<HTMLButtonElement>('#rotate-left')!
const rotateRight = document.querySelector<HTMLButtonElement>('#rotate-right')!
const endTurnButton = document.querySelector<HTMLButtonElement>('#end-turn')!
const undoMoveButton = document.querySelector<HTMLButtonElement>('#undo-move')!
const unitRoster = document.querySelector<HTMLOListElement>('#unit-roster')!
const missionPanel = document.querySelector<HTMLElement>('.mission-panel')!
const selectedPanel = document.querySelector<HTMLElement>('#selected-unit')!
function updateHudLayout() {
  app.style.setProperty('--roster-top', `${missionPanel.offsetTop + missionPanel.offsetHeight + 10}px`)
  app.style.setProperty('--selected-height', `${selectedPanel.offsetHeight}px`)
}
// Defer layout writes so one panel cannot resize another during observer delivery.
const hudLayoutObserver = new ResizeObserver(() => requestAnimationFrame(updateHudLayout))
hudLayoutObserver.observe(missionPanel)
hudLayoutObserver.observe(selectedPanel)
const startBattleButton = document.querySelector<HTMLButtonElement>('#start-battle')!
const deploymentPanel = document.querySelector<HTMLElement>('#deployment-panel')!
const movementPreviewStatus = document.querySelector<HTMLElement>('#movement-preview-status')!
const newMatchButton = document.querySelector<HTMLButtonElement>('#new-match')!
const resultPanel = document.querySelector<HTMLElement>('#battle-result')!
const resultLabel = document.querySelector<HTMLElement>('#result-label')!
const resultDetail = document.querySelector<HTMLElement>('#result-detail')!
const settings = document.querySelector<HTMLDetailsElement>('.settings')!
const optionsDialog = document.querySelector<HTMLDialogElement>('#options-dialog')!
const gameSettings = document.querySelector<HTMLElement>('#game-settings')!
const gameOptionsButton = document.querySelector<HTMLButtonElement>('#open-game-options')!
const missionStatus = document.querySelector<HTMLElement>('#mission-status')!
const countdowns = document.querySelector<HTMLElement>('#mission-countdowns')!
const missionEnd = document.querySelector<HTMLElement>('#mission-end')!
const missionWave = document.querySelector<HTMLElement>('#mission-wave')!
const missionCalendar = document.querySelector<HTMLElement>('#mission-calendar')!
const waveAnnouncement = document.querySelector<HTMLElement>('#wave-announcement')!
const waveReport = document.querySelector<HTMLElement>('#wave-report')!
const attackPreview = document.querySelector<HTMLElement>('#attack-preview')!
const enemyAttackPreview = document.querySelector<HTMLElement>('#enemy-attack-preview')!
const buildingPreview = document.querySelector<HTMLElement>('#building-preview')!
const previewPanels = [attackPreview, enemyAttackPreview, buildingPreview]
const hoverPreview = document.querySelector<HTMLElement>('#hover-preview')!
const enemyOrder = document.querySelector<HTMLOListElement>('#enemy-order')!
const actionFeedback = document.querySelector<HTMLElement>('#action-feedback')!
const dialog = document.querySelector<HTMLDialogElement>('#size-dialog')!
const form = document.querySelector<HTMLFormElement>('#size-form')!
const rowsInput = document.querySelector<HTMLInputElement>('#rows')!
const columnsInput = document.querySelector<HTMLInputElement>('#columns')!
const errorMessage = document.querySelector<HTMLElement>('#size-error')!
const objectiveDialog = document.querySelector<HTMLDialogElement>('#objective-dialog')!
const objectiveCards = Array.from(document.querySelectorAll<HTMLButtonElement>('.objective-card'))
const teamDialog = document.querySelector<HTMLDialogElement>('#team-dialog')!
const teamChoices = document.querySelector<HTMLElement>('.team-choices')!
let teamButtons: HTMLButtonElement[] = []
const startMissionButton = document.querySelector<HTMLButtonElement>('#start-mission')!
let selectedObjective: ObjectiveID | undefined
let selectedDifficulty: Difficulty = 1
let pickerDifficulty: Difficulty = 1
let selectedTeam: string[] = []
let missionTeam: UnitID[] = []
let objectiveFromMainMenu = false
let optionsFromGame = false
let sizeFromOptions = false
let objectiveIndex = 0
let worldScreen: ReturnType<typeof import('./world-map-screen').createWorldMapScreen> | null = null
let worldMissions: WorldMission[] | null = null
let worldMissionMode: boolean | null = null
let worldMissionCombatCount: number | null = null
let selectedWorldMission: WorldMission | null = null
let missionFromWorld = false
let campaignMode = false
let worldScreenLoading = false
let worldOpenRequested = false
const playerProgress = new PlayerProgress()
let serviceTestProgress: PlayerProgress | null = null
function getServiceTestProgress() {
  return serviceTestProgress ??= createServiceTestProgress()
}
function updateTestWallet() {
  document.querySelector('#test-service-coins')!.textContent = `Solde de test : ${getServiceTestProgress().coins.toLocaleString('fr')} pièces`
}
let testClinic: ReturnType<typeof createClinicPanel> | null = null
let testBarracks: ReturnType<typeof createBarracksPanel> | null = null
document.querySelector<HTMLButtonElement>('#test-open-clinic')!.addEventListener('click', event => {
  testClinic ??= createClinicPanel(app, getServiceTestProgress, updateTestWallet, 'Retour aux tests', 'test-clinic')
  testClinic.open(event.currentTarget as HTMLElement)
})
document.querySelector<HTMLButtonElement>('#test-open-barracks')!.addEventListener('click', event => {
  testBarracks ??= createBarracksPanel(app, getServiceTestProgress, updateTestWallet, 'Retour aux tests', 'test-barracks')
  testBarracks.open(event.currentTarget as HTMLElement)
})
let activeMissionId: string | null = null
let activeMissionRun: string | undefined
let setupMap = createScenario()
let game = createGame(setupMap, Math.random, true)
let selected: Position | null = null
let aiming = false
let touchAttack: { timer: number, pointer: number, x: number, y: number } | null = null
let touchAttackConsumed = false
let highlightedEnemyOrder: number | null = null
let hoveredCell: Position | null = null
let previewedTarget: Position | null = null
let touchDestination: Position | null = null
let activeCell = deploymentCells(game)[0] ?? firstFriendlyCell(game.map)
let feedback = 'Placez vos unités dans la zone de départ, puis confirmez le déploiement.'
let visual: CombatEffect | Extract<EnemyAction, { kind: 'move' }> | null = null
let plantingPose: UnitAnimationState = 'shield-ready'
let arrivingTeam: 0 | 1 | null = null
let strikeStage: StrikeStage | null = null
let impact: ReturnType<typeof strikeFeedback>['impact'] = null
let viewMap: GameCell[][] | null = null
let viewSecondary: typeof game.secondaryObjective | null = null
let viewEnemyOrder: ReturnType<typeof enemyTurnOrder> | null = null
let viewPlans: EnemyAttackPreview[] | null = null
let renderedCells: string[][] = []
let connectionPlans: EnemyAttackPreview[] = []
const playback = new ActionPlayback()
const sounds = new SoundEffects()
const music = new BattleMusic()
sounds.preload()
void music.preload()
function unlockAudio(event: Event) {
  sounds.unlock()
  if (event.isTrusted) music.unlock()
}
document.addEventListener('pointerdown', unlockAudio, { capture: true })
document.addEventListener('keydown', unlockAudio, { capture: true })
function syncMusic() {
  const track = !mainMenu.hidden ? null
    : !worldMapHost.hidden || (teamDialog.open && selectedWorldMission !== null) ? 'world-map'
    : !appShell.hidden && resultPanel.hidden ? game.mission.objective === 'boss' || game.mission.objective === 'mini-boss' ? 'boss' : 'battle' : null
  music.setPlaying(track !== null && !document.hidden, track ?? 'battle')
}
document.addEventListener('visibilitychange', syncMusic)
window.addEventListener('pageshow', syncMusic)
window.addEventListener('pagehide', () => music.setPlaying(false))
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
const artworkReady = Promise.all([unitArtworkUrl, medicArtworkUrl, medicSelfHealUrl, civilArtworkUrl, bossCutterArtworkUrl, bossRifleArtworkUrl, bossGrenadeArtworkUrl, finalBossArtworkUrl, piecesArtworkUrl, terrainArtworkUrl, pusherArtworkUrl, shieldArtworkUrl, fireArtworkUrl].map((url) => {
  const artwork = new Image()
  artwork.src = url
  return artwork.decode().catch(() => {})
}))
let rotation = 0
let zoom = 1
let targetZoom = 1
let zoomFrame = 0
let zoomTime = 0
let zoomPointer = { x: 0, y: 0 }
let zoomAnchor: DOMRect | null = null

function firstFriendlyCell(map: GameCell[][]): Position {
  for (let row = 0; row < map.length; row++) {
    const column = map[row].findIndex((cell) => cell.unit?.teamID === 0)
    if (column !== -1) return { row, column }
  }
  return { row: 0, column: 0 }
}

function positionKey({ row, column }: Position): string {
  return `${row},${column}`
}

function highlightEnemy(order: number | null) {
  highlightedEnemyOrder = order
  for (const tile of table.querySelectorAll('.tile--order-focus')) tile.classList.remove('tile--order-focus')
  for (const button of enemyOrder.querySelectorAll<HTMLElement>('[data-enemy-order]')) {
    const active = Number(button.dataset.enemyOrder) === order
    button.classList.toggle('enemy-turn-button--focused', active)
    if (!active) continue
    table.querySelector<HTMLElement>(`[data-row="${button.dataset.enemyRow}"][data-column="${button.dataset.enemyColumn}"]`)?.parentElement?.classList.add('tile--order-focus')
  }
}

function renderEnemyOrder() {
  const order = displayedEnemyOrder(enemyTurnOrder(game), viewEnemyOrder, viewMap, strikeStage)
  const focused = enemyOrder.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.enemyOrder : null
  enemyOrder.parentElement!.hidden = order.length === 0
  enemyOrder.innerHTML = order.map((enemy) => {
    const activePosition = visual?.kind === 'move' ? visual.to : visual?.kind === 'attack' && visual.attacker === 1 ? visual.from : null
    const active = activePosition && positionKey(activePosition) === positionKey(enemy.position)
    const label = `Ennemi ${enemy.order} · ${UNIT_STATS[enemy.unitID].name} · case ${enemy.position.row + 1},${enemy.position.column + 1}${active ? ' · joue' : enemy.resolved ? ' · attaque résolue' : ''}`
    return `<li><button class="enemy-turn-button${active ? ' enemy-turn-button--active' : enemy.resolved ? ' enemy-turn-button--resolved' : ''}" type="button" data-enemy-order="${enemy.order}" data-enemy-row="${enemy.position.row}" data-enemy-column="${enemy.position.column}" aria-label="${label}" title="${label}"><span class="enemy-turn-number" aria-hidden="true">${enemy.order}</span><span class="tile-piece enemy-order-piece piece-unit-${enemy.unitID} piece-team-1" aria-hidden="true"></span></button></li>`
  }).join('')
  if (focused) enemyOrder.querySelector<HTMLButtonElement>(`[data-enemy-order="${focused}"]`)?.focus({ preventScroll: true })
  if (!order.some((enemy) => enemy.order === highlightedEnemyOrder)) highlightedEnemyOrder = null
  highlightEnemy(highlightedEnemyOrder)
}

enemyOrder.addEventListener('pointerover', (event) => {
  const button = (event.target as Element).closest<HTMLElement>('[data-enemy-order]')
  if (button) highlightEnemy(Number(button.dataset.enemyOrder))
})
enemyOrder.addEventListener('pointerleave', () => {
  highlightEnemy(enemyOrder.contains(document.activeElement) ? Number((document.activeElement as HTMLElement).dataset.enemyOrder) : null)
})
enemyOrder.addEventListener('focusin', (event) => {
  const button = (event.target as Element).closest<HTMLElement>('[data-enemy-order]')
  if (button) highlightEnemy(Number(button.dataset.enemyOrder))
})
enemyOrder.addEventListener('focusout', () => highlightEnemy(null))

function directionSymbol(from: Position, to: Position): string {
  const { x, y } = projectVector(from, to, 100, rotation)
  return y === 0 ? (x > 0 ? '→' : '←') : x === 0 ? (y > 0 ? '↓' : '↑') : y > 0 ? (x > 0 ? '↘' : '↙') : (x > 0 ? '↗' : '↖')
}

function renderFriendlyUnits(map: GameCell[][], preview: ReturnType<typeof previewUnit>) {
  const focused = unitRoster.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset : null
  const units = [...game.pendingDeployment.map(unit => ({ unit, position: null as Position | null })),
    ...map.flatMap((cells, row) => cells.flatMap((cell, column) => cell.unit?.teamID === 0 ? [{ unit: cell.unit, position: { row, column } }] : []))]
    .sort((a, b) => a.unit.unitID - b.unit.unitID)
  const canSelect = !playback.busy && game.turn === 0 && game.winner === null
  const current = game.pendingDeployment[0] ?? (selected && map[selected.row]?.[selected.column]?.unit)
  const friendly = current?.teamID === 0 ? current : null
  const selectedCanAct = Boolean(canSelect && selected && friendly && canUnitStillAct(game, selected))
  const movementIcon = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 2h8v9l3 3 4 1v7H3v-8l3-3Z" fill="#080b0d" stroke="#c6d0cf" stroke-width="1.4" stroke-linejoin="round"/><path d="M10 5h4m-4 3h4m-4 3h4M3 19h18" fill="none" stroke="#c6d0cf" stroke-width="1.4"/></svg>'
  const actionIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="#ff7b75" stroke-width="2" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2" fill="#ff7b75"/></svg>'
  const status = (unit: NonNullable<GameCell['unit']>) => unit.unitID === 6 ? '<span class="unit-actions">Escorte automatique</span>' : game.phase === 'deployment' && unit.unitID === 5 ? '<span class="unit-actions">Civil à protéger</span>' : game.phase === 'deployment'
    ? `<span class="unit-actions">${game.pendingDeployment.includes(unit) ? unit === current ? 'À placer maintenant' : 'En attente de placement' : 'Déployée'}</span>`
    : `<span class="unit-actions"><span data-movement="${unit.moved ? 'used' : 'ready'}" role="img" aria-label="${unit.moved ? 'Déplacement utilisé' : 'Déplacement non utilisé'}" title="${unit.moved ? 'Déplacement utilisé' : 'Déplacement non utilisé'}">${movementIcon}${unit.moved ? '<span aria-hidden="true">✓</span>' : ''}<span class="sr-only">${unit.moved ? 'Déplacement utilisé' : 'Déplacement non utilisé'}</span></span><span data-action="${unit.attacked ? 'used' : 'ready'}" role="img" aria-label="${unit.attacked ? 'Action utilisée' : 'Action non utilisée'}" title="${unit.attacked ? 'Action utilisée' : 'Action non utilisée'}">${actionIcon}${unit.attacked ? '<span aria-hidden="true">✓</span>' : ''}<span class="sr-only">${unit.attacked ? 'Action utilisée' : 'Action non utilisée'}</span></span></span>`
  unitRoster.innerHTML = units.map(({ unit, position }) => {
    const stats = UNIT_STATS[unit.unitID]
    const maximum = unitMaxHealth(unit)
    const selectable = canSelect && unit.unitID !== 6 && (game.phase !== 'deployment' || unit.unitID <= 4) && (!game.pendingDeployment.length || unit === current)
    const available = selectable && position !== null && (unit === friendly ? selectedCanAct : canUnitStillAct(game, position))
    const phase = game.phase === 'deployment' ? 'deployment' : !unit.moved ? 'movement' : unit.attacked ? 'done' : 'action'
    return `<li><button class="roster-unit" type="button" data-phase="${phase}" data-available="${available}" data-unit-id="${unit.unitID}" data-army-row="${position?.row ?? ''}" data-army-column="${position?.column ?? ''}" aria-pressed="${unit === friendly}"${selectable ? '' : ' disabled'}>
      <span class="tile-piece army-piece piece-unit-${unit.unitID} piece-team-0" aria-hidden="true"></span>
      <span class="roster-info"><span class="roster-summary">
        <span class="roster-vitals"><strong>${stats.name}</strong><span class="roster-health" role="meter" aria-label="${stats.name} : points de vie" aria-valuemin="0" aria-valuemax="${maximum}" aria-valuenow="${unit.health}" aria-valuetext="${unit.health}/${maximum} PV" style="--health-fill: ${unit.health / maximum * 100}%">${unit.health}/${maximum}</span></span>
        ${phase === 'done' ? '<span class="roster-complete" role="img" aria-label="Deux phases terminées">✓</span>'
          : available ? '<span class="roster-availability" role="img" aria-label="Peut agir" title="Peut agir">▶</span>' : ''}
      </span>${status(unit)}${upgradeBadges(unit)}${unitEffectsText(unit) ? `<span class="unit-effects${unit.poisonTurns ? ' unit-effects--poison' : ''}" title="${unitEffectsText(unit)}"><span aria-hidden="true">${unit.unitID === 4 ? `↗ ${unit.darts ?? 0}/3` : unit.unitID === 3 ? `Bouclier · ${shieldCharges(unit)}/${MAX_SHIELD_CHARGES}` : ''}${unit.poisonTurns ? ` ☠ −${unit.poisonDamage} ×${unit.poisonTurns}` : ''}</span><span class="sr-only">${unitEffectsText(unit)}</span></span>` : ''}</span>
    </button></li>`
  }).join('')
  if (focused && canSelect) unitRoster.querySelector<HTMLButtonElement>(`[data-unit-id="${focused.unitId}"][data-army-row="${focused.armyRow}"][data-army-column="${focused.armyColumn}"]`)?.focus({ preventScroll: true })
  document.querySelector<HTMLElement>('#army-status')!.textContent = game.phase === 'deployment' ? 'Placement des unités' : game.turn === 1 ? 'Tour ennemi' : unitRoster.querySelector('.roster-availability') ? 'Vos unités · ▶ Peut agir' : 'Vos unités'
  selectedPanel.hidden = !current || game.winner !== null
  selectedPanel.dataset.team = String(current?.teamID ?? '')
  if (!playback.busy && (!friendly || !friendly.moved || friendly.attacked)) aiming = false
  document.querySelector<HTMLElement>('#selected-unit-detail')!.innerHTML = current
    ? `<span class="tile-piece army-piece army-piece--selected piece-unit-${current.unitID} piece-team-${current.teamID}" aria-hidden="true"></span><span class="unit-team">${current.teamID === 0 ? 'Allié' : 'Ennemi'}</span><strong>${UNIT_STATS[current.unitID].name}</strong>${current.teamID === 1 ? `<span class="unit-vitals">${current.health} / ${unitMaxHealth(current)} PV</span>` : ''}<span class="unit-mobility">↗ ${unitMovement(current)} cases${current.unitID === 4 ? ' · Portée 4' : ''}</span><span class="unit-damage">Dégâts : ${unitDamageText(current)}</span><p class="unit-description">${['Contact : dégâts et poussée.', 'Tir en ligne. Premier obstacle touché.', 'Explosion en croix. Attention aux alliés.', 'Pousse d’une case. Collision : dégâts.', 'Soin +2 PV. Poison pendant 3 tours.', 'Déplacement : 1 case. Action : pousse une unité au contact.', 'Déplacement automatique : 1 case avant les ennemis. Protégez la cible jusqu’à l’extraction.', 'Contact : 5 dégâts et poussée.', 'Tir en ligne : 4 dégâts.', 'Grenade : 3 dégâts au centre, 2 dans un rayon de 2 cases.'][attackUnitID(current)]}</p>${current.teamID === 0 ? upgradeBadges(current) : ''}${unitEffectsText(current) ? `<span class="unit-effects${current.poisonTurns ? ' unit-effects--poison' : ''}">${unitEffectsText(current)}</span>` : ''}` : ''
  const defaultHint = current?.teamID === 1 ? 'Inspection uniquement · Déplacements en pointillés, portée en rouge.'
    : game.phase === 'deployment' ? 'Case libre : placer. Allié : échanger.'
    : friendly?.unitID === 6 ? 'Cible alliée automatique. Prochain mouvement indiqué sur la carte.'
      : friendly?.attacked ? ''
      : friendly && !friendly.moved ? 'Choisissez une destination. Votre case : rester.'
        : friendly?.unitID === 4 ? 'Allié : soigner. Ennemi : empoisonner. Contact : sans fléchette. Échap : annuler.'
          : friendly?.unitID === 1 || friendly?.unitID === 2 ? 'Choisissez une cible. Allié : appui long, Maj-clic ou A. Échap : annuler.'
            : 'Choisissez une cible. Échap : annuler.'
  let hint = defaultHint
  if (canSelect && game.phase === 'battle' && friendly && friendly.unitID !== 6 && !friendly.attacked) {
    if (selected && canPlantShield(game, selected)) hint = 'Votre case : planter le bouclier. Unité voisine : pousser.'
    else if (friendly.unitID === 3 && friendly.shieldMoved && shieldCharges(friendly) === 0) hint = 'Bouclier épuisé pour ce combat. Vous pouvez encore pousser une cible à portée.'
    else if (!selectedCanAct) hint = friendly.moved ? 'Aucune cible à portée. Choisissez un autre allié.' : 'Aucune destination ni action. Choisissez un autre allié.'
    else if (!friendly.moved && !preview.moves.length) hint = 'Aucune destination. Validez votre case pour agir.'
    else if (friendly.moved && !preview.targets.length) hint = 'Validez la cible d’escorte adjacente pour lui parler.'
  }
  const aimHint = document.querySelector<HTMLElement>('#aim-hint')!
  aimHint.textContent = hint
  aimHint.toggleAttribute('data-priority', hint !== defaultHint)
}

unitRoster.addEventListener('click', (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>('.roster-unit')
  if (!button || button.disabled) return
  if (game.pendingDeployment.length) {
    visual = null
    renderMap(activeCell)
    return
  }
  const position = { row: Number(button.dataset.armyRow), column: Number(button.dataset.armyColumn) }
  if (game.map[position.row]?.[position.column]?.unit?.teamID !== 0) return
  aiming = false
  visual = null
  touchDestination = null
  selected = selected && positionKey(selected) === positionKey(position) ? null : position
  const unit = selected && game.map[selected.row][selected.column].unit
  aiming = game.phase === 'battle' && Boolean(unit?.moved && !unit.attacked)
  activeCell = position
  feedback = selected ? 'Unité sélectionnée.' : 'Unité désélectionnée.'
  renderMap(position)
})
function unitSprite(unit: NonNullable<GameCell['unit']>, state: UnitAnimationState, row: number, column: number): string {
  const sprite = unitSpriteGeometry(unit.unitID, unit.teamID, state)
  return `<span class="tile-piece tile-unit piece-unit-${unit.unitID} piece-team-${unit.teamID}" data-animation="${state}" style="--unit-row: ${sprite.row}%; --unit-anchor: ${sprite.anchor}%; --unit-scale: ${sprite.scale}; --pose-a: ${sprite.poseA}%; --pose-b: ${sprite.poseB}%; --idle-phase: ${-((row * .17 + column * .11) % 1.2)}s"></span>`
}

function renderCell(cell: GameCell, row: number, column: number, moves: Set<string>, range: Set<string>, targets: Set<string>, inspectingEnemy: boolean, plans: EnemyAttackPreview[], deployment: Set<string>, escortStep: Position | null, escortRoute: Set<string>): string {
  const view = rotateCell({ row, column }, game.map.length, game.map[0].length, rotation)
  const viewRows = rotation % 2 ? game.map[0].length : game.map.length
  const viewColumns = rotation % 2 ? game.map.length : game.map[0].length
  const key = positionKey({ row, column })
  const arenaThreat = !cell.destroyed && game.mission.arena?.threatened.some(position => positionKey(position) === key)
  const primaryBuilding = game.mission.targetBuilding && positionKey(game.mission.targetBuilding) === key
  const displayBuildingID = primaryBuilding ? 2 : cell.buildingID
  const buildingMaximum = primaryBuilding ? game.mission.targetBuildingMaxHealth ?? 10 : BUILDING_HEALTH
  const extraction = game.mission.extraction && positionKey(game.mission.extraction) === key
  const escortDestination = escortStep && positionKey(escortStep) === key
  const onEscortRoute = escortRoute.has(key)
  const spawn = game.winner === null && game.mission.spawns.some(({ position }) => positionKey(position) === key)
  const incoming = plans.filter((plan) => plan.to && plan.status !== 'off-map' && positionKey(plan.to) === key)
  const enemyBlast = plans.some((plan) => plan.outcome?.blast?.some((position) => positionKey(position) === key))
  const outgoing = plans.filter((plan) => positionKey(plan.from) === key)
  const isRuin = cell.buildingHealth === 0
  const protectedBuilding = primaryBuilding && game.mission.objective?.startsWith('defend-building') && !isRuin
  const protectedCivilian = game.mission.objective?.startsWith('defend-civilians') && cell.unit?.unitID === 5 && cell.unit.teamID === 0 && cell.unit.health > 0
  const isStacked = cell.buildingID !== 0 && cell.buildingID !== 3 && !isRuin && cell.unit !== null
  const isSelected = selected !== null && positionKey(selected) === key
  const strike = visual?.kind === 'attack' ? visual : null
  const spawnBlock = strike?.outcome.effects.some(({ cause }) => cause === 'reinforcement')
  const impactOnTarget = impact && strike && (impact === 'grenade'
    ? strike.outcome.blast?.some((position) => positionKey(position) === key)
    : positionKey(strike.position) === key)
  const effects = strikeStage?.effects.filter(({ position }) => positionKey(position) === key) ?? []
  const moving = visual?.kind === 'move' && positionKey(visual.to) === key
    || strikeStage?.kind === 'push' && strike?.outcome.push && positionKey(strike.outcome.push.to) === key
  const source = !spawnBlock && strikeStage && ['aim', 'travel', 'hit', 'contact'].includes(strikeStage.kind) && strike && positionKey(strike.from) === key
  const blocked = strikeStage?.kind === 'collision' && strike?.outcome.push && [strike.outcome.push.from, strike.outcome.push.to].some((position) => positionKey(position) === key)
  const planting = visual?.kind === 'shield' && positionKey(visual.position) === key
  let effectLabel = ''
  if (visual?.kind === 'move' && moving) effectLabel = `DÉPLACEMENT ${directionSymbol(visual.from, visual.to)}`
  if (visual?.kind === 'failure' && positionKey(visual.position) === key) effectLabel = 'INVALIDE'
  if (strikeStage?.kind === 'hit' && strike && (effects.length || positionKey(strike.position) === key)) effectLabel = effects.length
    ? `${spawnBlock ? 'BLOCAGE' : 'IMPACT'} ${effects.map((effect) => `${effect.target === 'building' ? '⌂ ' : ''}−${effect.damage}`).join(' / ')}` : 'RATÉ'
  if (strikeStage?.kind === 'contact' && strike && positionKey(strike.position) === key) effectLabel = 'CONTACT'
  if (strikeStage?.kind === 'hit' && effects.some(({ cause }) => cause === 'heal')) effectLabel = `SOIN +${effects[0].healing}`
  if (strikeStage?.kind === 'hit' && effects.some(({ cause }) => cause === 'poison-apply')) effectLabel = `POISON −${effects[0].poisonDamage} PV/t · 3 tours`
  if (strikeStage?.kind === 'poison' && effects.length) effectLabel = `POISON −${effects[0].damage} PV`
  if (strikeStage?.kind === 'collapse' && effects.length) effectLabel = 'EFFONDREMENT'
  if (strikeStage?.kind === 'burn' && effects.length) effectLabel = `FEU −${effects[0].damage}`
  if (strikeStage?.kind === 'push' && moving && strike?.outcome.push) effectLabel = `POUSSÉE ${directionSymbol(strike.outcome.push.from, strike.outcome.push.to)}`
  if (strikeStage?.kind === 'collision' && effects.length) effectLabel = `${positionKey(strike!.position) === key ? 'BLOCAGE' : 'COLLISION'} −${effects[0].damage}`
  if (effects.some(({ blockedByShield }) => blockedByShield)) effectLabel = `BOUCLIER 0 PV${effects.some(({ damage }) => damage > 0) ? ` · −${effects.reduce((total, effect) => total + effect.damage, 0)}` : ''}`
  if (planting && plantingPose === 'shield-planted') effectLabel = 'MODE TANK'
  if (strikeStage?.kind === 'death' && effects.length) effectLabel = effects[0].cause === 'water' ? 'NOYADE' : effects[0].cause === 'collapse' ? 'PERTE DANS LE VIDE' : effects[0].target === 'building' ? 'RUINE' : 'KO'
  const classes = [
    'tile', `tile--ground-${cell.groundTypeID}`,
    cell.destroyed ? 'tile--destroyed' : '',
    arenaThreat ? 'tile--arena-threat' : '',
    !cell.destroyed && game.turn === 0 && game.winner === null && (game.pendingDeployment.length || cell.unit !== null || (selected !== null && !inspectingEnemy)) ? 'tile--interactive' : '',
    isStacked ? 'tile--stacked' : '',
    isStacked && cell.unit?.teamID === 0 ? 'tile--player-building' : '',
    isSelected ? 'tile--selected' : '',
    deployment.has(key) ? 'tile--deployment' : '',
    primaryBuilding ? 'tile--primary-building' : '',
    primaryBuilding && game.mission.objective === 'destroy-building' ? 'tile--assault-building' : '',
    extraction ? 'tile--extraction' : '',
    onEscortRoute ? 'tile--escort-route' : '',
    moves.has(key) ? 'tile--move' : '',
    range.has(key) ? (inspectingEnemy ? 'tile--enemy-range' : 'tile--range') : '',
    targets.has(key) ? (inspectingEnemy ? 'tile--threatened' : 'tile--target') : '',
    incoming.length ? 'tile--intent' : '',
    enemyBlast ? 'tile--enemy-blast' : '',
    outgoing.some((plan) => plan.status === 'attack') ? 'tile--intent-source' : '',
    isRuin ? 'tile--ruin' : '',
    cell.fireUntilRound !== undefined ? 'tile--burning' : '',
    strikeStage?.kind === 'burn' && effects.length ? 'tile--burn-hit' : '',
    moving ? 'tile--moving' : '',
    effectLabel || blocked ? 'tile--effect' : '',
    impactOnTarget ? 'tile--impact' : '',
    blocked || strikeStage?.kind === 'collision' && effects.length ? 'tile--collision' : '',
    strikeStage?.kind === 'death' && effects.length ? (effects[0].cause === 'water' ? 'tile--sinking' : 'tile--dying') : '',
    strikeStage?.kind === 'death' && effects.some((effect) => effect.target === 'unit' && effect.defeated) ? 'tile--unit-death' : '',
    strikeStage?.kind === 'death' && effects.some((effect) => effect.target === 'building' && effect.defeated) ? 'tile--building-death' : '',
    source ? 'tile--attacker' : '',
  ].filter(Boolean).join(' ')
  const building = cell.buildingID === 3
    ? '<span class="tile-bridge" aria-hidden="true"></span>'
    : cell.buildingID !== 0
      ? `<span class="tile-piece tile-building piece-building-${displayBuildingID}${protectedBuilding ? ' piece-building--protected' : ''}" aria-hidden="true">${protectedBuilding ? '<span class="protection-marker">◆</span>' : ''}</span>`
      : ''
  const attackDelta = source ? projectVector(strike!.from, strike!.position, 100, rotation) : { x: 0, y: 0 }
  const movement = visual?.kind === 'move' && moving ? visual : null
  const facingFrom = movement ? (reducedMotion.matches ? movement.path.at(-2) ?? movement.from : movement.from) : { row, column }
  const facingTarget = movement ? (reducedMotion.matches ? movement.to : movement.path[0] ?? movement.to)
    : source ? strike!.position : outgoing.find((plan) => plan.to)?.to
  const facing = cell.unit ? unitFacing(cell.unit.teamID, facingFrom, facingTarget, rotation) : 1
  const state = planting ? plantingPose : cell.unit?.shieldActive ? 'shield-planted' : unitAnimationState({ alive: (cell.unit?.health ?? 0) > 0, moving: Boolean(moving), attacking: Boolean(source),
    selfHealing: Boolean(source && strike && positionKey(strike.from) === positionKey(strike.position) && strike.outcome.effects.some(({ cause }) => cause === 'heal')),
    effects: strikeStage && ['hit', 'collision', 'burn', 'poison', 'collapse'].includes(strikeStage.kind) ? effects : [] })
  const unitBurn = cell.unit?.burnUntilRound !== undefined || effects.some(effect => effect.cause === 'fire')
  const unit = cell.unit !== null
    ? `<span class="unit-group${protectedCivilian ? ' unit-group--protected' : ''}" data-unit-row="${row}" data-unit-column="${column}" aria-hidden="true">${unitSprite(cell.unit, state, row, column)}${protectedCivilian ? '<span class="protection-marker">◆</span>' : ''}${unitBurn ? '<span class="unit-burn" aria-hidden="true"></span>' : ''}${cell.unit.poisonTurns ? '<span class="poison-motes"><i></i><i></i><i></i></span>' : ''}<span class="unit-status">${cell.unit.poisonTurns ? `<span class="unit-poison"><span class="poison-icon">☠</span><b>−${cell.unit.poisonDamage}</b><span class="poison-duration">${cell.unit.poisonTurns} t</span></span>` : ''}${cell.unit.teamID === 0 ? upgradeBadges(cell.unit) : ''}<span class="tile-health tile-health--${cell.unit.teamID}" style="--health: ${Math.max(0, cell.unit.health) / unitMaxHealth(cell.unit) * 100}%"><span></span>${cell.unit.teamID === 1 ? `<b>${cell.unit.health} / ${unitMaxHealth(cell.unit)} PV</b>` : ''}</span></span></span>`
    : ''
  const marker = targets.has(key) ? '<span class="target-marker" aria-hidden="true">✛</span>' : ''
  const objective = cell.buildingHealth !== null && !isRuin ? `<span class="tile-health tile-health--building" style="--health: ${Math.max(0, cell.buildingHealth) / buildingMaximum * 100}%" aria-hidden="true"><span></span></span>` : ''
  const badgeKind = effects.some(({ cause }) => cause === 'poison-apply') ? 'poison' : effects.some(({ cause }) => cause === 'heal') ? 'heal' : strikeStage?.kind
  const badge = effectLabel ? `<span class="effect-badge effect-badge--${visual?.kind === 'failure' ? 'failure' : badgeKind ?? 'move'}" aria-hidden="true">${effectLabel}</span>` : ''
  const unitDescription = cell.unit === null ? '' : `, ${cell.unit.health}/${unitMaxHealth(cell.unit)} PV${cell.unit.teamID === 0 ? `, ${unitStatus(cell.unit)}` : ''}${unitEffectsText(cell.unit) ? `, ${unitEffectsText(cell.unit)}` : ''}${unitBurn ? ', burning unit, 1 PV fire damage per round, burn persists after leaving fire' : ''}`
  const selectedActor = selected ? game.map[selected.row]?.[selected.column]?.unit : null
  const healingTarget = selectedActor?.unitID === 4 && cell.unit?.teamID === selectedActor.teamID
  const buildingRole = primaryBuilding ? game.mission.objective === 'destroy-building' ? 'bâtiment ennemi cible à détruire' : 'bâtiment cible à protéger'
    : game.mission.objective?.startsWith('defend-building') ? 'bâtiment' : 'bâtiment protégé'
  const actions = [cell.buildingHealth !== null ? (isRuin ? 'bâtiment détruit, ruines praticables' : `${buildingRole}, ${cell.buildingHealth}/${buildingMaximum} PV`) : '', protectedCivilian ? 'civil à protéger' : '', extraction ? 'zone d’extraction' : '', onEscortRoute ? 'trajet fixe de l’escorte' : '', escortDestination ? 'prochain déplacement allié de l’escorte' : '', isSelected ? 'sélectionnée' : '', deployment.has(key) ? 'zone de départ, placement disponible' : '', moves.has(key) ? (inspectingEnemy ? 'déplacements possibles de l’ennemi' : 'déplacement possible') : '', range.has(key) ? (inspectingEnemy ? 'portée de l’ennemi' : 'portée d’action') : '', targets.has(key) ? (healingTarget ? 'cible du soin' : inspectingEnemy ? 'unité alliée menacée' : selectedActor?.unitID === 4 ? 'cible du poison' : 'cible de l’attaque') : ''].filter(Boolean)
  const intentDescription = [...outgoing, ...incoming].map(plan => enemyIntentText(plan, game.enemyIntents.find(intent => intent.order === plan.order)?.attacker)).join(' ')
  const spawnDescription = spawn ? ` Renfort au prochain tour. Occuper cette case annule ce renfort et inflige ${SPAWN_BLOCK_DAMAGE} dégâts à votre unité.` : ''
  const forestDescription = cell.groundTypeID === 3 ? cell.fireUntilRound !== undefined
    ? ', burning forest, walkable, contact causes 1 PV now and 1 PV next round' : ', forêt praticable' : ''
  const arenaDescription = cell.destroyed ? ', case détruite, vide infranchissable, déplacement et placement impossibles, poussée bloquée : 1 PV de dégât' : arenaThreat ? `, case menacée, effondrement au tour ${game.mission.arena!.nextDestructionTurn}, ${cell.unit?.shieldActive ? 'case protégée par le bouclier' : 'toute unité présente sera perdue'}` : ''
  const description = `Ligne ${row + 1}, colonne ${column + 1} : ${describeCell({ ...cell, buildingID: displayBuildingID })}${forestDescription}${unitDescription}${arenaDescription}${enemyBlast ? ', zone d’effet ennemie annoncée' : ''}${actions.length ? `, ${actions.join(', ')}` : ''}${intentDescription ? `. ${intentDescription}` : ''}${spawnDescription}`
  const unitHead = cell.unit ? unitSpriteGeometry(cell.unit.unitID, cell.unit.teamID, state).head : 0
  const originalBuildingHead = displayBuildingID === 1 ? 1 / 3 : .1770334928
  const buildingHead = primaryBuilding ? .9 + (originalBuildingHead - .9) * 1.2 : originalBuildingHead
  const attackDirection = ` style="--depth: ${(view.row + view.column) * 2}; --unit-head: ${unitHead}; --building-head: ${buildingHead}; --unit-facing: ${facing}; --attack-x: ${Math.sign(attackDelta.x) * 12}%; --attack-y: ${Math.sign(attackDelta.y) * 12}%"`
  const impactDelta = strike ? projectVector(strike.from, strike.position, 100, rotation) : { x: 0, y: 0 }
  const hitEffect = impactOnTarget ? `<span class="combat-impact combat-impact--${impact}" style="--impact-angle: ${Math.atan2(impactDelta.y, impactDelta.x) * 180 / Math.PI}deg" aria-hidden="true"></span>` : ''
  const readiness = outgoing.some((plan) => plan.status === 'attack' || plan.status === 'miss') ? '<span class="readiness-marker" aria-hidden="true"></span>' : ''
  const terrain = cell.groundTypeID === 3 || cell.groundTypeID === 4 ? `<span class="tile-piece tile-terrain piece-ground-${cell.groundTypeID}${view.row === viewRows - 1 ? ' tile-terrain--last-row' : ''}${view.column === viewColumns - 1 ? ' tile-terrain--last-column' : ''}" aria-hidden="true"></span>` : ''
  const routeForest = onEscortRoute && cell.groundTypeID === 3
  const fire = cell.fireUntilRound !== undefined ? '<span class="cell-fire" aria-hidden="true"></span>' : ''
  return `<td class="${classes}"${attackDirection}><button class="tile-button" type="button" data-row="${row}" data-column="${column}" tabindex="${positionKey(activeCell) === key ? 0 : -1}" aria-label="${description}" aria-pressed="${isSelected}"${cell.destroyed ? ' aria-disabled="true"' : ''}>${arenaThreat ? '<span class="arena-warning" aria-hidden="true">!</span>' : ''}${cell.buildingID === 3 ? building : ''}${onEscortRoute ? '<span class="escort-route" aria-hidden="true"></span>' : ''}${extraction ? '<span class="extraction-marker" aria-hidden="true">⇥</span>' : ''}${escortDestination ? '<span class="escort-intent" aria-hidden="true"></span>' : ''}<span class="tile-content">${routeForest ? '' : terrain}${cell.buildingID === 3 ? '' : building}${unit}${fire}${readiness}${marker}${objective}${spawn ? '<span class="spawn-marker" aria-hidden="true">⇣<small>+1</small></span>' : ''}${badge}${hitEffect}</span>${routeForest ? `<span class="tile-content tile-content--route-terrain">${terrain}</span>` : ''}</button></td>`
}

let indicatorFrame = 0

function positionUnitIndicators() {
  const viewport = mapScroll.getBoundingClientRect()
  const all = Array.from(table.querySelectorAll<HTMLElement>('.unit-group:not(.movement-preview-unit) > .unit-status'))
  const sprites = Array.from(table.querySelectorAll<HTMLElement>('.unit-group:not(.movement-preview-unit):has(.tile-health)')).map((group) => {
    const sprite = group.querySelector('.tile-unit')!.getBoundingClientRect()
    return { group, left: sprite.left, right: sprite.right, top: group.querySelector('.unit-status')!.getBoundingClientRect().bottom + 2, bottom: sprite.bottom }
  })
  const visible = (box: DOMRect | { left: number, right: number, top: number, bottom: number }) => box.right > viewport.left && box.left < viewport.right && box.bottom > viewport.top && box.top < viewport.bottom
  // Read geometry and styles together before placing any labels.
  const indicators = all.map((indicator) => {
    const group = indicator.parentElement!
    const sprite = sprites.find((sprite) => sprite.group === group)!
    const tile = indicator.closest('.tile')!.getBoundingClientRect()
    return { indicator, group, sprite, tile, box: indicator.getBoundingClientRect(), opacity: getComputedStyle(group).opacity }
  }).filter(({ tile, sprite }) => visible(tile) || visible(sprite))
  const obstacles: { left: number, right: number, top: number, bottom: number }[] = Array.from(document.querySelectorAll<HTMLElement>('.mission-panel, .unit-roster, .selected-unit:not([hidden]), .deployment-panel:not([hidden]), .game-controls, .board-controls, .enemy-order:not([hidden]), .tile-health--building, .protection-marker, .preview-badge'), (element) => element.getBoundingClientRect()).filter(visible)
  const boardBounds = board.getBoundingClientRect()
  const extent = boardExtent(game.map.length, game.map[0].length)
  const point = (x: number, y: number) => `${(x - boardBounds.left) / boardBounds.width * extent.width} ${(y - boardBounds.top) / boardBounds.height * extent.height}`
  const existing = new Map([...indicatorLayer.querySelectorAll<HTMLElement>('.unit-indicator-overlay'), ...indicatorOverflowList.querySelectorAll<HTMLElement>('.unit-indicator-overlay')].map((host) => [host.dataset.anchor!, host]))
  const tileSize = mapScroll.style.getPropertyValue('--tile-size')
  if (indicatorOverflow.style.getPropertyValue('--tile-size') !== tileSize) indicatorOverflow.style.setProperty('--tile-size', tileSize)
  let restoreFocus: HTMLButtonElement | null = null
  for (const { indicator, group, tile, box, opacity } of indicators) {
    const row = group.dataset.unitRow!, column = group.dataset.unitColumn!, key = `${row}:${column}`
    const unit = (viewMap ?? game.map)[Number(row)]?.[Number(column)]?.unit
    if (!unit) continue
    const reach = Math.max(box.width, tile.height / 2)
    // Enemy health is foreground information; neighboring sprites must not displace it.
    const [position] = previewBadgePositions([box], {
      left: Math.max(viewport.left + 4, box.left - reach), top: Math.max(viewport.top + 4, box.top - reach),
      right: Math.min(viewport.right - 4, box.right + reach), bottom: Math.min(viewport.bottom - 4, box.bottom + reach),
    }, unit.teamID === 1 ? obstacles : [...sprites, ...obstacles])
    if (unit.teamID === 1) position.overflow = false
    if (!position.overflow) obstacles.push({ left: position.left, top: position.top, right: position.left + box.width, bottom: position.top + box.height })
    const tag = position.overflow ? 'button' : 'div'
    const previous = existing.get(key)
    const host = previous?.tagName.toLowerCase() === tag ? previous : document.createElement(tag)
    const button = table.querySelector<HTMLButtonElement>(`[data-row="${row}"][data-column="${column}"]`)
    if (previous && previous !== host) {
      if (previous === document.activeElement) restoreFocus = button
      previous.remove()
    }
    existing.delete(key)
    host.className = 'unit-indicator-overlay'
    host.dataset.unitRow = row
    host.dataset.unitColumn = column
    host.dataset.anchor = key
    if (host instanceof HTMLButtonElement) {
      host.type = 'button'
      host.disabled = playback.busy || game.turn !== 0 || game.winner !== null
    } else host.setAttribute('role', 'img')
    const description = button?.getAttribute('aria-label') ?? ''
    if (host.getAttribute('aria-label') !== description) host.setAttribute('aria-label', description)
    for (const [property, value] of Object.entries({ position: position.overflow ? 'relative' : 'absolute', left: position.overflow ? '' : `${position.left - boardBounds.left}px`, top: position.overflow ? '' : `${position.top - boardBounds.top}px`, width: position.overflow ? '100%' : `${box.width}px`, height: position.overflow ? 'auto' : `${box.height}px`, opacity })) {
      if (host.style.getPropertyValue(property) !== value) host.style.setProperty(property, value)
    }
    const container = position.overflow ? indicatorOverflowList : indicatorLayer
    if (host.parentElement !== container) indicatorSources.delete(host)
    if (indicatorSources.get(host) !== indicator) {
      const wrapper = document.createElement('div')
      wrapper.className = 'unit-indicator-group'
      if (position.overflow) wrapper.style.cssText = `position: relative; width: ${box.width}px; height: ${box.height}px; flex-shrink: 0`
      const copy = indicator.cloneNode(true) as HTMLElement
      copy.style.cssText = `position: relative; inset: auto; transform: none; translate: none; visibility: visible; width: ${box.width}px; height: ${box.height}px`
      wrapper.append(copy)
      host.replaceChildren(wrapper)
      if (position.overflow) {
        const name = document.createElement('span')
        name.className = 'unit-indicator-name'
        name.textContent = `${unit.teamID === 0 ? 'Allié' : 'Ennemi'} ${UNIT_STATS[unit.unitID].name} · ${unit.health}/${unitMaxHealth(unit)} PV · ${Number(row) + 1},${Number(column) + 1}`
        host.prepend(name)
      }
      indicatorSources.set(host, indicator)
    } else {
      const copy = host.querySelector<HTMLElement>('.unit-status')!
      if (copy.style.width !== `${box.width}px`) copy.style.width = `${box.width}px`
      if (copy.style.height !== `${box.height}px`) copy.style.height = `${box.height}px`
      if (position.overflow) {
        const wrapper = host.querySelector<HTMLElement>('.unit-indicator-group')!
        if (wrapper.style.width !== `${box.width}px`) wrapper.style.width = `${box.width}px`
        if (wrapper.style.height !== `${box.height}px`) wrapper.style.height = `${box.height}px`
      }
    }
    if (host.parentElement !== container) container.append(host)
    const dx = position.left - box.left, dy = position.top - box.top
    if (!position.overflow && Math.abs(dx) + Math.abs(dy) > 2) {
      const tether = document.createElementNS('http://www.w3.org/2000/svg', 'path')
      tether.setAttribute('class', 'preview-tether unit-indicator-tether')
      tether.dataset.anchor = key
      tether.setAttribute('d', `M ${point(position.left + box.width / 2, position.top + box.height / 2)} L ${point(box.left + box.width / 2, box.top + box.height / 2)}`)
      badgeLayer.append(tether)
    }
  }
  for (const host of existing.values()) host.remove()
  const count = indicatorOverflowList.childElementCount
  indicatorOverflow.hidden = count === 0
  if (!count) indicatorOverflow.open = false
  const summary = indicatorOverflow.querySelector('summary')!
  const summaryText = `Unités superposées (${count})`
  if (summary.textContent !== summaryText) summary.textContent = summaryText
  if (table.querySelector('.map-movement') || arrivingTeam !== null) indicatorFrame = requestAnimationFrame(positionAttackPreview)
  restoreFocus?.focus({ preventScroll: true })
}

for (const type of ['pointerdown', 'pointerover', 'pointerout', 'click'] as const) {
  indicatorOverflowList.addEventListener(type, (event) => {
    const host = (event.target as Element).closest<HTMLButtonElement>('.unit-indicator-overlay')
    if (!host || host.disabled) return
    const button = table.querySelector<HTMLButtonElement>(`[data-row="${host.dataset.unitRow}"][data-column="${host.dataset.unitColumn}"]`)
    if (!button) return
    const related = event.relatedTarget instanceof Element ? event.relatedTarget.closest<HTMLElement>('.unit-indicator-overlay') : null
    if ((type === 'pointerover' || type === 'pointerout') && related === host) return
    const relatedTarget = related ? table.querySelector(`[data-row="${related.dataset.unitRow}"][data-column="${related.dataset.unitColumn}"]`) : event.relatedTarget
    event.stopPropagation()
    if (type === 'click') button.focus({ preventScroll: true })
    button.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: event.pointerId, pointerType: event.pointerType, isPrimary: event.isPrimary, button: event.button, buttons: event.buttons, detail: event.detail, clientX: event.clientX, clientY: event.clientY, shiftKey: event.shiftKey, ctrlKey: event.ctrlKey, altKey: event.altKey, metaKey: event.metaKey, relatedTarget }))
  })
}

indicatorOverflow.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return
  event.preventDefault()
  event.stopPropagation()
  indicatorOverflow.open = false
  indicatorOverflow.querySelector('summary')!.focus()
  sounds.play('back')
})
indicatorOverflow.querySelector('summary')!.addEventListener('click', () => sounds.play(indicatorOverflow.open ? 'back' : 'confirm'))

function positionDamagePreviews() {
  badgeLayer.replaceChildren()
  const viewport = mapScroll.getBoundingClientRect()
  const badges = Array.from(table.querySelectorAll<HTMLElement>('.preview-badge')).filter((badge) => {
    badge.style.translate = 'none'
    const cell = badge.closest('.tile-button')!.getBoundingClientRect()
    badge.hidden = cell.right <= viewport.left || cell.left >= viewport.right || cell.bottom <= viewport.top || cell.top >= viewport.bottom
    return !badge.hidden
  })
  const boxes = badges.map((badge) => badge.getBoundingClientRect())
  const obstacles = Array.from(document.querySelectorAll<HTMLElement>('.mission-panel, .game-controls, .board-controls, .enemy-order:not([hidden])'), (panel) => panel.getBoundingClientRect())
  const positions = previewBadgePositions(boxes, { left: viewport.left + 4, top: viewport.top + 4, right: viewport.right - 4, bottom: viewport.bottom - 4 }, obstacles)
  const boardBounds = board.getBoundingClientRect()
  const extent = boardExtent(game.map.length, game.map[0].length)
  const point = (x: number, y: number) => `${(x - boardBounds.left) / boardBounds.width * extent.width} ${(y - boardBounds.top) / boardBounds.height * extent.height}`
  badges.forEach((badge, index) => {
    const box = boxes[index], position = positions[index]
    const dx = position.left - box.left, dy = position.top - box.top
    badge.style.translate = `${dx}px ${dy}px`
    if (!dx && !dy) return
    const cell = badge.closest('.tile-button')!.getBoundingClientRect()
    const edge = position.top >= cell.bottom ? position.top : position.top + box.height
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    path.setAttribute('class', 'preview-tether')
    path.setAttribute('d', `M ${point(position.left + box.width / 2, edge)} L ${point(cell.left + cell.width / 2, cell.top + cell.height / 2)}`)
    badgeLayer.append(path)
  })
}

function positionAttackPreview() {
  cancelAnimationFrame(indicatorFrame)
  indicatorFrame = 0
  positionDamagePreviews()
  positionUnitIndicators()
  const source = previewedTarget && table.querySelector<HTMLElement>(`[data-row="${previewedTarget.row}"][data-column="${previewedTarget.column}"]`)
  hoverPreview.hidden = !source || buildingPreview.hidden
  if (!source || hoverPreview.hidden) return
  hoverPreview.style.width = ''
  const cell = source.getBoundingClientRect()
  const visible = mapScroll.getBoundingClientRect()
  if (cell.right <= Math.max(0, visible.left) || cell.left >= Math.min(innerWidth, visible.right)
    || cell.bottom <= Math.max(0, visible.top) || cell.top >= Math.min(innerHeight, visible.bottom)) {
    hoverPreview.hidden = true
    return
  }
  let badge = hoverPreview.getBoundingClientRect()
  let left = cell.right + 8
  let top = cell.top
  if (left + badge.width > innerWidth - 8) {
    left = cell.left - badge.width - 8
    if (left < 8) {
      left = cell.left + (cell.width - badge.width) / 2
      if (cell.bottom + 8 + badge.height <= innerHeight - 8) top = cell.bottom + 8
      else if (cell.top - badge.height - 8 >= 8) top = cell.top - badge.height - 8
      else {
        const rightSpace = innerWidth - cell.right - 16
        const leftSpace = cell.left - 16
        const width = Math.max(rightSpace, leftSpace)
        if (width <= 0) {
          hoverPreview.hidden = true
          return
        }
        hoverPreview.style.width = `${width}px`
        badge = hoverPreview.getBoundingClientRect()
        left = rightSpace >= leftSpace ? cell.right + 8 : cell.left - badge.width - 8
      }
    }
  }
  left = Math.max(8, Math.min(left, innerWidth - badge.width - 8))
  top = Math.max(8, Math.min(top, innerHeight - badge.height - 8))
  const panels = Array.from(document.querySelectorAll<HTMLElement>('.mission-panel, .unit-roster, .selected-unit, .deployment-panel, .game-controls, .enemy-order'))
    .filter(panel => !panel.hidden).map(panel => panel.getBoundingClientRect())
  const positions = [{ left, top }, ...panels.flatMap(panel => [
    { left: panel.right + 8, top }, { left: panel.left - badge.width - 8, top },
    { left, top: panel.bottom + 8 }, { left, top: panel.top - badge.height - 8 },
  ])]
  const free = positions.find(position => position.left >= 8 && position.top >= 8
    && position.left + badge.width <= innerWidth - 8 && position.top + badge.height <= innerHeight - 8
    && [...panels, cell].every(area => position.left + badge.width <= area.left || position.left >= area.right
      || position.top + badge.height <= area.top || position.top >= area.bottom))
  hoverPreview.style.left = `${free?.left ?? left}px`
  hoverPreview.style.top = `${free?.top ?? top}px`
}

function renderMovementPreview(destination: Position | null) {
  for (const copy of table.querySelectorAll('.movement-preview-unit')) copy.remove()
  for (const tile of table.querySelectorAll('.tile--move-origin, .tile--move-destination, .tile--preview-stacked')) {
    tile.classList.remove('tile--move-origin', 'tile--move-destination', 'tile--preview-stacked')
  }
  const preview = movementPreview(game, selected, destination)
  const announcement = preview ? `Aperçu du déplacement vers la case ${preview.to.row + 1},${preview.to.column + 1}. ${touchDestination ? 'Touchez à nouveau cette case pour confirmer.' : 'Cliquez ou appuyez sur Entrée ou Espace pour confirmer.'}` : ''
  if (movementPreviewStatus.textContent !== announcement) movementPreviewStatus.textContent = announcement
  if (!preview) return
  const origin = table.querySelector<HTMLElement>(`[data-row="${preview.from.row}"][data-column="${preview.from.column}"]`)!
  const target = table.querySelector<HTMLElement>(`[data-row="${preview.to.row}"][data-column="${preview.to.column}"]`)!
  const copy = origin.querySelector('.unit-group')!.cloneNode(true) as HTMLElement
  copy.classList.add('movement-preview-unit')
  copy.style.setProperty('--unit-head', origin.parentElement!.style.getPropertyValue('--unit-head'))
  copy.style.setProperty('--unit-facing', String(unitFacing(0, preview.path.at(-2) ?? preview.from, preview.to, rotation)))
  origin.parentElement!.classList.add('tile--move-origin')
  target.parentElement!.classList.add('tile--move-destination')
  const cell = game.map[preview.to.row][preview.to.column]
  target.parentElement!.classList.toggle('tile--preview-stacked', (cell.buildingHealth ?? 0) > 0)
  target.querySelector('.tile-content')!.append(copy)
}

function renderDeploymentPreview(target: Position | null) {
  for (const tile of table.querySelectorAll<HTMLElement>('[data-deployment-preview]')) delete tile.dataset.deploymentPreview
  for (const ghost of table.querySelectorAll('.deployment-ghost')) ghost.remove()
  const status = document.querySelector<HTMLElement>('#deployment-preview-status')!
  let text = ''
  const unit = game.pendingDeployment[0] ?? (selected && game.map[selected.row]?.[selected.column]?.unit)
  if (target && unit && game.phase === 'deployment' && !playback.busy && !mapScroll.classList.contains('map-scroll--dragging')
    && (game.pendingDeployment.length || !selected || positionKey(selected) !== positionKey(target))) {
    const button = table.querySelector<HTMLButtonElement>(`[data-row="${target.row}"][data-column="${target.column}"]`)
    if (button) {
      const valid = deploymentCells(game).some(position => positionKey(position) === positionKey(target))
      const displaced = game.map[target.row][target.column].unit
      const kind = !valid ? 'invalid' : displaced ? 'swap' : 'place'
      button.parentElement!.dataset.deploymentPreview = kind
      const ghost = document.createElement('span')
      ghost.className = 'unit-group deployment-ghost'
      ghost.setAttribute('aria-hidden', 'true')
      ghost.innerHTML = unitSprite(unit, 'idle', target.row, target.column)
      button.querySelector('.tile-content')!.append(ghost)
      text = !valid ? 'Placement impossible : choisissez une case praticable dans la zone de départ.'
        : displaced ? `Échange : ${UNIT_STATS[unit.unitID].name} prend la place de ${UNIT_STATS[displaced.unitID].name}.`
          : `Placer ${UNIT_STATS[unit.unitID].name}, ligne ${target.row + 1}, colonne ${target.column + 1}.`
    }
  }
  if (status.textContent !== text) status.textContent = text
}

function renderAttackPreview() {
  const focused = table.contains(document.activeElement) ? (document.activeElement as Element).closest<HTMLButtonElement>('.tile-button') : null
  previewedTarget = attackPreviewTarget(hoveredCell, focused ? { row: Number(focused.dataset.row), column: Number(focused.dataset.column) } : null, previewedTarget, previewPanels.some((panel) => document.activeElement === panel))
  renderDeploymentPreview(previewedTarget)
  const suppressed = playback.busy || game.phase === 'deployment' || game.turn !== 0 || game.winner !== null || mapScroll.classList.contains('map-scroll--dragging')
  renderMovementPreview(suppressed || aiming ? null : touchDestination ?? previewedTarget)
  const enemyPlans = renderWarningConnections(suppressed ? null : previewedTarget)
  const enemyBlast = enemyPlans.flatMap(({ outcome }) => outcome?.blast ?? [])
  const targetCell = previewedTarget && game.map[previewedTarget.row]?.[previewedTarget.column]
  const pendingEscort = isPendingEscort(game, targetCell?.unit)
  const dialogue = !suppressed && pendingEscort && selected && previewedTarget && canTalkToEscort(game, selected, previewedTarget) ? previewedTarget : null
  const dialogueLabel = 'Activer l’escorte'
  const canAim = selected && game.map[selected.row]?.[selected.column]?.unit?.moved
  const preview = suppressed || pendingEscort || !canAim || !aiming && !targetCell?.unit ? null : forecastPreview(game, selected, previewedTarget)
  renderTargetConnections(playerLayer, preview && selected && previewedTarget
    ? intentConnections([{ order: 0, from: selected, to: previewedTarget, status: 'attack', outcome: preview.outcome, target: null }], undefined, game.map.length, rotation, game.map[0].length) : [], 'player')
  playerLayer.classList.toggle('player-layer--intercepted', Boolean(preview?.interception))
  const enemy = suppressed ? null : enemyHoverPreview(game, previewedTarget)
  const buildingHealth = !suppressed && previewedTarget ? game.map[previewedTarget.row]?.[previewedTarget.column]?.buildingHealth ?? null : null
  const buildingMaximum = previewedTarget && game.mission.targetBuilding && positionKey(previewedTarget) === positionKey(game.mission.targetBuilding) ? game.mission.targetBuildingMaxHealth ?? 10 : BUILDING_HEALTH
  const buildingText = buildingHealth === null ? '' : `Bâtiment en ${previewedTarget!.row + 1},${previewedTarget!.column + 1} · PV ${buildingHealth}/${buildingMaximum}`
  for (const [panel, summary, text] of [
    [attackPreview, dialogue ? dialogueLabel : preview ? `Vous ${compactAttackText(preview.outcome)}` : '', dialogue ? `${dialogueLabel} · 1 action.` : preview?.text ?? ''],
    [enemyAttackPreview, enemy?.summary ?? '', enemy?.text ?? ''],
    [buildingPreview, buildingHealth === null ? '' : `⌂ ${buildingHealth}/${buildingMaximum} PV`, buildingText],
  ] as const) {
    panel.querySelector<HTMLElement>('.preview-value')!.textContent = summary
    panel.querySelector<HTMLElement>('.sr-only')!.textContent = text
    panel.hidden = text === ''
  }
  for (const badge of table.querySelectorAll('.preview-badge')) badge.remove()
  for (const tile of table.querySelectorAll<HTMLElement>('[data-preview]')) delete tile.dataset.preview
  for (const tile of table.querySelectorAll<HTMLElement>('[data-blast]')) delete tile.dataset.blast
  for (const tile of table.querySelectorAll<HTMLElement>('[data-interception]')) delete tile.dataset.interception
  if (preview?.interception) {
    const { row, column } = preview.interception
    table.querySelector<HTMLElement>(`[data-row="${row}"][data-column="${column}"]`)!.parentElement!.dataset.interception = ''
  }
  for (const [area, kind] of [[enemyBlast, 'enemy'], [preview?.outcome.blast ?? [], 'player']] as const) {
    for (const position of area) {
      const tile = table.querySelector<HTMLElement>(`[data-row="${position.row}"][data-column="${position.column}"]`)?.parentElement
      if (tile) tile.dataset.blast = tile.dataset.blast && tile.dataset.blast !== kind ? 'both' : kind
    }
  }
  const layer = intentPaths.querySelector<SVGGElement>('#preview-layer')!
  layer.replaceChildren()
  const marks = [
    ...enemyPlans.flatMap((plan) => plan.status === 'attack' && plan.outcome && plan.to
      ? attackPreviewMarks(plan.outcome, plan.to, plan.unitPositions, plan.targetPosition).map((mark) => ({ ...mark, source: `#${plan.order}` })) : []),
    ...(preview?.marks ?? []).map((mark) => ({ ...mark, source: 'VOUS' })),
    ...(dialogue ? [{ position: dialogue, kind: 'target', text: `${dialogueLabel}\n1 action`, source: 'VOUS' }] : []),
  ]
  const cellMarks = new Map<string, typeof marks>()
  for (const mark of marks) {
    const key = positionKey(mark.position)
    const group = cellMarks.get(key) ?? []
    group.push(mark)
    cellMarks.set(key, group)
  }
  for (const group of cellMarks.values()) {
    const mark = group.at(-1)!
    const button = table.querySelector<HTMLButtonElement>(`[data-row="${mark.position.row}"][data-column="${mark.position.column}"]`)!
    button.parentElement!.dataset.preview = mark.kind
    const badge = document.createElement('span')
    badge.className = `preview-badge preview-badge--${mark.source === 'VOUS' ? 'player' : 'enemy'}`
    badge.classList.toggle('preview-badge--poison', group.some(({ text }) => text.startsWith('POISON')))
    badge.setAttribute('aria-hidden', 'true')
    badge.textContent = group.map((mark) => `${group.length > 1 ? `${mark.source}\n` : ''}${mark.text}`).join('\n')
    button.querySelector('.tile-content')!.append(badge)
  }
  positionAttackPreview()
  if (!preview) return
  const push = preview.outcome.push
  if (push) {
    const { x, y } = projectCell(push.from, game.map.length, 100, rotation, game.map[0].length)
    const delta = projectVector(push.from, push.to, 100, rotation)
    const scale = push.blocked ? .4 : 1
    const endX = x + delta.x * scale
    const endY = y + delta.y * scale
    layer.innerHTML = `<path class="path-backing" d="M ${x} ${y} L ${endX} ${endY}"/><path class="preview-line${push.blocked ? ' preview-line--blocked' : ''}" d="M ${x} ${y} L ${endX} ${endY}"${push.blocked ? '' : ' marker-end="url(#action-arrow)"'}/>${push.blocked ? `<path class="preview-block" d="M ${endX - 9} ${endY - 9} l 18 18 M ${endX + 9} ${endY - 9} l -18 18"/>` : ''}`
  }
}

function renderWarningConnections(hovered: Position | null): EnemyAttackPreview[] {
  const sourceOrder = hovered && enemyTurnOrder(game).find(({ position }) => positionKey(position) === positionKey(hovered))?.order
  const matching = hovered ? connectionPlans.filter((plan) => plan.order === sourceOrder
    || [plan.from, plan.to].some((position) => position && positionKey(position) === positionKey(hovered))) : []
  const warnings = intentConnections(connectionPlans, undefined, game.map.length, rotation, game.map[0].length)
  renderTargetConnections(warningLayer, warnings, 'warning')
  return matching
}

function renderTargetConnections(layer: SVGGElement, lines: ReturnType<typeof intentConnections>, kind: 'warning' | 'player') {
  const existing = new Map(Array.from(layer.children, (node) => [(node as SVGGElement).dataset.connection, node]))
  for (const line of lines) {
    const key = `${line.order}:${line.path}`
    if (existing.has(key)) {
      existing.delete(key)
      continue
    }
    const group = document.createElementNS('http://www.w3.org/2000/svg', 'g')
    group.classList.add('intent-connection', `${kind}-connection`)
    group.dataset.connection = key
    group.dataset.order = String(line.order)
    group.innerHTML = `<path class="path-backing" pathLength="100" d="${line.path}"/><path class="connection-line ${kind}-line" pathLength="100" d="${line.path}"/><path class="connection-head" d="${line.path}" marker-end="url(#${kind}-arrow)"/>`
    layer.append(group)
  }
  for (const node of existing.values()) node.remove()
}

function renderConnections(plans: EnemyAttackPreview[]) {
  connectionPlans = plans
  const extent = boardExtent(game.map.length, game.map[0].length)
  intentPaths.setAttribute('viewBox', `0 0 ${extent.width} ${extent.height}`)
  intentPaths.setAttribute('preserveAspectRatio', 'none')
  let actionPath = ''
  if (visual?.kind === 'move' || visual?.kind === 'attack' && strikeStage?.kind === 'push') {
    const movement = visual.kind === 'move' ? visual : { from: visual.outcome.push!.from, path: [visual.outcome.push!.to] }
    actionPath = [movement.from, ...movement.path].map((position, index) => {
      const { x, y } = projectCell(position, game.map.length, 100, rotation, game.map[0].length)
      return `${index ? 'L' : 'M'} ${x} ${y}`
    }).join(' ')
  } else if (visual?.kind === 'attack' && strikeStage && ['aim', 'travel', 'hit', 'contact'].includes(strikeStage.kind)) {
    actionPath = intentConnections([{ order: 1, from: visual.from, to: visual.position, status: 'attack', outcome: visual.outcome, target: null }], undefined, game.map.length, rotation, game.map[0].length)[0]?.path ?? ''
  }
  if (visual?.kind === 'attack' && visual.outcome.delivery === 'dart') {
    const endpoint = projectCell(visual.position, game.map.length, 100, rotation, game.map[0].length)
    const healing = visual.outcome.effects.some(({ cause }) => cause === 'heal')
    actionLayer.innerHTML = strikeStage?.kind === 'travel' ? `<g class="medic-dart"${reducedMotion.matches ? ` transform="translate(${endpoint.x} ${endpoint.y})"` : ''}><path d="M -9 0 H 9 M 5 -4 L 10 0 L 5 4" stroke="${healing ? '#b4ebcc' : '#bdcf87'}" stroke-width="3" fill="none"/>${reducedMotion.matches ? '' : `<animateMotion begin="indefinite" dur="280ms" path="${actionPath}" fill="freeze"/>`}</g>` : ''
    actionLayer.querySelector<SVGAnimationElement>('animateMotion')?.beginElement()
  } else if (visual?.kind === 'attack' && visual.outcome.blast) {
    const endpoint = projectCell(visual.position, game.map.length, 100, rotation, game.map[0].length)
    actionLayer.innerHTML = strikeStage?.kind === 'travel' ? `<g class="grenade-projectile"${reducedMotion.matches ? ` transform="translate(${endpoint.x} ${endpoint.y})"` : ''}><ellipse rx="9" ry="11" fill="#788248" stroke="#20271b" stroke-width="3"/><path d="M -7 -2 L 7 -2 M -5 5 L 5 5" stroke="#c4bc7c" stroke-width="2"/><rect x="-4" y="-14" width="8" height="5" rx="1" fill="#b6ad78"/>${reducedMotion.matches ? '' : `<animateMotion begin="indefinite" dur="280ms" path="${actionPath}" fill="freeze"/>`}</g>` : ''
    // Dynamically inserted motion must start on the current SVG timeline.
    actionLayer.querySelector<SVGAnimationElement>('animateMotion')?.beginElement()
  } else actionLayer.innerHTML = actionPath ? `<g class="action-connection action-connection--${strikeStage?.kind ?? 'move'}"><path class="path-backing" d="${actionPath}"/><path class="action-line" pathLength="100" d="${actionPath}" marker-end="url(#action-arrow)"/></g>` : ''
}

function renderMap(focus?: Position) {
  if (campaignMode && game.winner !== null) playerProgress.completeMission(activeMissionId, game, activeMissionRun)
  else if (game.winner !== null) serviceTestProgress?.completePracticeCombat(game)
  table.querySelector('.map-movement')?.remove()
  fitMap()
  const scrollTop = mapScroll.scrollTop
  const scrollLeft = mapScroll.scrollLeft
  const focusCell = focus ?? (table.contains(document.activeElement) ? activeCell : undefined)
  const rowCount = game.map.length
  const columnCount = game.map[0].length
  const displayedMap = viewMap ?? game.map
  const displayedGame = { ...game, map: displayedMap, secondaryObjective: viewSecondary ?? game.secondaryObjective, winner: playback.busy ? null : game.winner }
  const selectedUnit = game.pendingDeployment[0] ?? (selected ? displayedMap[selected.row]?.[selected.column]?.unit : null)
  const inspectingEnemy = selectedUnit?.teamID === 1
  const preview = selected && !playback.busy && game.turn === 0 && game.winner === null ? previewUnit(game, selected) : { moves: [], range: [], targets: [] }
  const deployment = new Set(deploymentCells(game).map(positionKey))
  const moves = new Set((game.phase === 'deployment' && selectedUnit?.teamID === 0 ? deploymentCells(game) : aiming ? [] : preview.moves).map(positionKey))
  const showAttack = inspectingEnemy || selectedUnit?.moved
  const showsAttackOn = ({ row, column }: Position) => inspectingEnemy || !isPendingEscort(game, displayedMap[row][column].unit)
  const range = new Set((showAttack ? preview.range.filter(showsAttackOn) : []).map(positionKey))
  const targets = new Set((showAttack ? preview.targets.filter(showsAttackOn) : []).filter(({ row, column }) => {
    const target = displayedMap[row][column].unit
    return target !== null && (inspectingEnemy || selectedUnit?.unitID !== 2 || target.teamID === 1)
      || game.mission.objective === 'destroy-building' && game.mission.targetBuilding?.row === row && game.mission.targetBuilding.column === column
  }).map(positionKey))
  const plans = displayedIntents(enemyAttackPreviews(game), viewPlans, strikeStage)
  const escortStep = !playback.busy && game.turn === 0 ? escortMovementPreview(game)?.to ?? null : null
  const escortRoute = new Set((game.mission.objective === 'escort' ? game.mission.escortRoute ?? [] : []).map(positionKey))
  const viewRows = rotation % 2 ? columnCount : rowCount
  const viewColumns = rotation % 2 ? rowCount : columnCount
  const cells = Array.from({ length: viewRows }, () => Array<string>(viewColumns))
  displayedMap.forEach((row, rowIndex) => row.forEach((cell, column) => {
    const view = rotateCell({ row: rowIndex, column }, rowCount, columnCount, rotation)
    cells[view.row][view.column] = renderCell(cell, rowIndex, column, moves, range, targets, inspectingEnemy, plans, deployment, escortStep, escortRoute)
  }))

  if (renderedCells.length !== viewRows || renderedCells[0]?.length !== viewColumns) {
    table.innerHTML = `<caption class="sr-only">Carte tactique, ${rowCount} lignes et ${columnCount} colonnes</caption><tbody>${cells.map((row) => `<tr>${row.join('')}</tr>`).join('')}</tbody>`
  } else {
    const parser = document.createElement('tr')
    cells.forEach((row, rowIndex) => row.forEach((markup, column) => {
      if (markup === renderedCells[rowIndex][column]) return
      // Layout offsets are transient; compare authored content to preserve unchanged sprite nodes.
      parser.innerHTML = renderedCells[rowIndex][column]
      const previousContent = parser.firstElementChild!.firstElementChild!.innerHTML
      parser.innerHTML = markup
      const next = parser.firstElementChild as HTMLTableCellElement
      const current = table.tBodies[0].rows[rowIndex].cells[column]
      if (current.className !== next.className) current.className = next.className
      if (current.style.cssText !== next.style.cssText) current.style.cssText = next.style.cssText
      const button = current.firstElementChild!, nextButton = next.firstElementChild!
      for (const { name, value } of nextButton.attributes) {
        if (button.getAttribute(name) !== value) button.setAttribute(name, value)
      }
      if (previousContent !== nextButton.innerHTML) button.replaceChildren(...nextButton.childNodes)
    }))
  }
  renderedCells = cells
  table.dataset.rotation = String(rotation)
  rotateLeft.disabled = rotateRight.disabled = playback.busy || game.winner !== null
  const orientation = document.querySelector<HTMLElement>('#board-orientation')!
  const orientationText = `Vue du plateau : ${rotation * 90}°`
  if (orientation.textContent !== orientationText) orientation.textContent = orientationText
  table.dataset.stage = arrivingTeam === null ? strikeStage?.kind ?? visual?.kind ?? 'planning' : arrivingTeam === 0 ? 'arrival-player' : 'arrival-enemy'
  table.setAttribute('aria-busy', String(playback.busy))
  renderConnections(plans)
  renderEnemyOrder()
  renderFriendlyUnits(displayedMap, preview)
  mapScroll.scrollTop = scrollTop
  mapScroll.scrollLeft = scrollLeft
  if (focusCell) table.querySelector<HTMLButtonElement>(`[data-row="${focusCell.row}"][data-column="${focusCell.column}"]`)?.focus({ preventScroll: true })

  const heading = missionHeading(displayedGame)
  missionStatus.innerHTML = `<span class="mission-title">${heading.title}<span class="sr-only"> — </span></span><span class="mission-meta">${heading.difficulty ? `<span class="mission-difficulty"><span class="mission-difficulty-label">Difficulté </span>${heading.difficulty}</span><span class="sr-only"> · </span>` : ''}${heading.unlimited ? '<span class="mission-mode">Sans limite de tours</span><span class="sr-only"> · </span>' : ''}</span><span class="mission-turn">${heading.turn}</span>`
  document.querySelector<HTMLElement>('#mission-objective')!.textContent = missionObjective(displayedGame)
  const secondary = secondaryObjectiveInfo(displayedGame)
  const secondaryStatus = document.querySelector<HTMLElement>('#secondary-objective')!
  const secondaryText = secondary.text.replace('Secondaire : ', '')
  if (secondaryStatus.textContent !== secondaryText) secondaryStatus.textContent = secondaryText
  secondaryStatus.dataset.state = secondary.state
  const countdown = missionCountdowns(game)
  countdowns.hidden = countdown === null
  missionEnd.textContent = countdown ? `${countdown.ending ? '⚑ ' : ''}${countdown.end}` : ''
  missionEnd.classList.toggle('mission-urgent', countdown?.ending ?? false)
  missionWave.textContent = countdown ? `${countdown.imminent ? '⚠ ' : ''}${countdown.wave}` : ''
  missionWave.hidden = !countdown?.wave
  missionWave.classList.toggle('mission-urgent', countdown?.imminent ?? false)
  missionCalendar.textContent = countdown?.calendar ?? ''
  missionCalendar.hidden = !countdown?.calendar
  waveAnnouncement.textContent = countdown?.announcement ?? ''
  waveAnnouncement.hidden = !countdown?.announcement
  document.querySelector<HTMLElement>('#wave-report-detail')!.textContent = game.waveReport.join(' ')
  waveReport.hidden = game.waveReport.length === 0
  endTurnButton.disabled = playback.busy || game.phase === 'deployment' || game.turn !== 0 || game.winner !== null
  undoMoveButton.disabled = playback.busy || !canUndoMovement(game)
  undoMoveButton.hidden = displayedGame.winner !== null
  endTurnButton.hidden = displayedGame.winner !== null
  const deploying = game.phase === 'deployment' && game.winner === null
  deploymentPanel.hidden = !deploying
  const remaining = game.pendingDeployment.length
  document.querySelector<HTMLElement>('#deployment-info')!.textContent = !deploying ? '' : remaining
    ? `${UNIT_STATS[game.pendingDeployment[0].unitID].name} à placer · ${remaining} unité${remaining > 1 ? 's' : ''} restante${remaining > 1 ? 's' : ''}. Placez toutes vos unités pour confirmer.`
    : 'Déploiement terminé. Ajustez ou confirmez : les ennemis se déplacent et annoncent leurs actions.'
  startBattleButton.hidden = !deploying
  startBattleButton.disabled = !canStartBattle(game) || playback.busy
  document.querySelector<HTMLButtonElement>('#restart-match')!.disabled = game.winner !== null && !playback.busy
  document.querySelector<HTMLButtonElement>('#open-size')!.disabled = campaignMode || game.winner !== null && !playback.busy
  document.querySelector<HTMLButtonElement>('#open-size')!.title = campaignMode ? 'Taille de carte disponible en mode Test.' : ''
  document.querySelector<HTMLButtonElement>('#quit-match')!.hidden = campaignMode && game.winner === null
  endTurnButton.innerHTML = game.turn === 1 && displayedGame.winner === null ? 'Tour ennemi…' : 'Fin du tour <span aria-hidden="true">↗</span>'
  const outcome = battleResult(game, playback.busy)
  const enteringResult = resultPanel.hidden && outcome !== null
  resultPanel.hidden = outcome === null
  syncMusic()
  mapScroll.inert = outcome !== null
  if (enteringResult) {
    sounds.clear()
    sounds.play(game.winner === 0 ? 'victory' : 'defeat')
    resultPanel.dataset.outcome = game.winner === 0 ? 'victory' : 'defeat'
    resultLabel.textContent = outcome.label
    resultDetail.textContent = outcome.detail
    newMatchButton.textContent = campaignMode && playerProgress.campaignWon ? 'Menu principal ↗' : 'Continuer ↗'
    const secondaryResult = document.querySelector<HTMLElement>('#result-secondary')!
    secondaryResult.dataset.state = secondary.state
    secondaryResult.innerHTML = `<span class="result-secondary-mark" aria-hidden="true">${{ complete: '✓', failed: '×', incomplete: '−', active: '◇' }[secondary.state]}</span>
      <div class="result-secondary-copy"><span class="result-caption">Objectif secondaire</span><p class="result-secondary-name">${secondary.label}</p>${secondary.reason ? `<p class="result-secondary-name">${secondary.reason}</p>` : ''}</div>
      <strong class="result-secondary-status">${secondary.status}</strong>`
    const earned = missionEarnings(game, campaignMode ? missionTeam.length : 0)
    const gains = document.querySelector<HTMLElement>('#result-gains')!
    gains.hidden = campaignMode && game.winner === 1
    gains.innerHTML = campaignMode
      ? game.winner === 0 ? `<div class="result-earnings"><span class="result-coin" aria-hidden="true">◈</span><div><span class="result-caption">Total gagné</span><strong id="result-earned">+${earned.total} pièces</strong></div></div>
        <dl class="result-breakdown">
          <div><dt>Principal</dt><dd>+${earned.primary}<span class="sr-only"> pièces</span></dd></div>
          <div><dt>Bonus secondaire</dt><dd>+${earned.secondary}<span class="sr-only"> pièces</span></dd></div>
          <div><dt>Bâtiments sauvés <span class="result-building-count">${earned.savedBuildings}</span></dt><dd>+${earned.buildings}<span class="sr-only"> pièces</span></dd></div>
          <div><dt>Groupe réduit</dt><dd>+${earned.squad}<span class="sr-only"> pièces</span></dd></div>
        </dl>` : ''
      : '<p class="result-test-note">Mode Test : aucun gain ni changement de votre partie en cours.</p>'
    document.querySelector<HTMLElement>('#result-wallet')!.hidden = !campaignMode
    document.querySelector<HTMLElement>('#result-balance')!.textContent = campaignMode ? `${playerProgress.coins} pièces` : ''
    document.querySelector<HTMLElement>('#result-save-warning')!.hidden = !campaignMode || playerProgress.persistent
    if (campaignMode && playerProgress.gameOver) showMainMenu('Défaite : toutes vos unités ont été perdues. Partie terminée. Commencez une nouvelle partie.')
    else newMatchButton.focus({ preventScroll: true })
  }
  const stageMessage = arrivingTeam !== null ? `Arrivée des unités ${arrivingTeam === 0 ? 'alliées' : 'ennemies'}.` : visual?.kind === 'attack' && strikeStage
    ? `${{ aim: 'Préparation de l’attaque', travel: 'Projectile en vol', hit: 'Impact', contact: 'Contact', push: 'Push', collision: 'Collision', burn: 'Dégâts de feu', poison: 'Dégâts de poison', collapse: 'Effondrement du terrain', death: 'Destruction' }[strikeStage.kind]}: ${visual.from.row + 1},${visual.from.column + 1} → ${visual.position.row + 1},${visual.position.column + 1}. ${strikeStage.effects.map((effect) => effect.cause === 'heal' ? `Soin +${effect.healing} PV, ${effect.remainingHealth} PV restants.` : effect.cause === 'poison-apply' ? `Poison ${effect.poisonDamage} PV au début de chaque tour ennemi pendant ${effect.poisonTurns} tours.` : `${effect.target === 'building' ? 'Bâtiment' : 'Unité'} en ${effect.position.row + 1},${effect.position.column + 1}: ${effect.damage} dégâts, ${effect.remainingHealth} PV restants.`).join(' ')}`
    : feedback
  actionFeedback.textContent = liveFeedback(displayedGame, stageMessage)
  actionFeedback.classList.toggle('sr-only', visual?.kind !== 'failure')
  const feedbackHost = deploying ? deploymentPanel : document.querySelector<HTMLElement>('.context-feedback')!
  if (actionFeedback.parentElement !== feedbackHost) feedbackHost.prepend(actionFeedback)
  updateHudLayout()
  renderAttackPreview()
}

function clearTimers() {
  cancelTouchAttack()
  touchAttackConsumed = false
  renderedCells = []
  highlightedEnemyOrder = null
  cancelAnimationFrame(zoomFrame)
  cancelAnimationFrame(indicatorFrame)
  indicatorFrame = 0
  zoomFrame = 0
  targetZoom = zoom
  zoomAnchor = null
  playback.cancel()
  arrivingTeam = null
  sounds.clear()
  music.setPlaying(false)
  for (const animation of table.getAnimations({ subtree: true })) animation.cancel()
  viewMap = null
  viewSecondary = null
  viewEnemyOrder = null
  viewPlans = null
  strikeStage = null
  impact = null
  visual = null
}

async function presentArrivals(): Promise<void> {
  const teams = ([1, 0] as const).filter((team) => game.map.some((row) => row.some((cell) => cell.unit?.teamID === team)))
  if (reducedMotion.matches || !teams.length) return
  const currentGame = game
  const animations: Animation[] = []
  try {
    await playback.play(teams.map((team) => ({ duration: 80, show: async () => {
      arrivingTeam = team
      renderMap()
      await artworkReady
      if (game !== currentGame || arrivingTeam !== team) return
      const arrivals = [...table.querySelectorAll<HTMLElement>(`.unit-group:has(.piece-team-${team})`)].map((group) => group.animate([
        { transform: 'translateY(-180%)', opacity: 0 },
        { transform: 'translateY(0)', opacity: 1 },
      ], { duration: 450, easing: 'cubic-bezier(.2, .7, .3, 1)', fill: 'both' }))
      animations.push(...arrivals)
      positionAttackPreview()
      await Promise.all(arrivals.map((animation) => animation.finished.catch(() => {})))
    } })))
  } finally {
    for (const animation of animations) animation.cancel()
    if (game === currentGame && arrivingTeam !== null) {
      arrivingTeam = null
      renderMap()
    }
  }
}

reducedMotion.addEventListener('change', () => {
  if (!reducedMotion.matches || arrivingTeam === null) return
  playback.cancel()
  arrivingTeam = null
  for (const group of table.querySelectorAll('.unit-group')) for (const animation of group.getAnimations()) animation.cancel()
  renderMap()
})

function animateMovement(action: Extract<EnemyAction, { kind: 'move' }>, duration: number, faceMovement = true) {
  if (reducedMotion.matches) return
  const destination = table.querySelector<HTMLButtonElement>(`[data-row="${action.to.row}"][data-column="${action.to.column}"]`)
  const group = destination?.querySelector('.unit-group')
  if (!destination || !group) return
  const destinationTile = destination.closest<HTMLElement>('.tile')!
  const layer = document.createElement('tbody')
  layer.className = 'map-movement'
  layer.setAttribute('aria-hidden', 'true')
  const mover = layer.insertRow().insertCell()
  mover.className = 'tile tile-mover'
  mover.classList.toggle('tile--player-building', destinationTile.classList.contains('tile--player-building'))
  mover.style.cssText = destinationTile.style.cssText
  const viewTo = rotateCell(action.to, game.map.length, game.map[0].length, rotation)
  mover.style.left = `calc(${viewTo.column} * var(--tile-size))`
  mover.style.top = `calc(${viewTo.row} * var(--tile-size))`
  const content = document.createElement('span')
  content.className = 'tile-content'
  content.append(group)
  mover.append(content)
  table.append(layer)
  const route = [action.from, ...action.path]
  const frames = route.map((position) => {
    const delta = projectVector(action.to, position, 1, rotation)
    return { transform: `translate(calc(${delta.x} * var(--tile-size)), calc(${delta.y} * var(--tile-size)))` }
  })
  const timing = { duration, easing: 'cubic-bezier(.25, .1, .25, 1)' }
  group.animate(frames, timing)
  // Odd depths keep the moving sprite above its support tile, below nearer rows.
  mover.animate(route.map((position) => {
    const view = rotateCell(position, game.map.length, game.map[0].length, rotation)
    return { zIndex: (view.row + view.column) * 2 + 1 }
  }), timing)
  const sprite = group.querySelector<HTMLElement>('.tile-unit')
  if (faceMovement && sprite && action.path.length) {
    const teamID = sprite.classList.contains('piece-team-1') ? 1 : 0
    const facings = action.path.map((to, index) => ({
      offset: index / action.path.length,
      '--unit-facing': String(unitFacing(teamID, route[index], to, rotation)),
      easing: 'step-end',
    }))
    facings.push({ ...facings[facings.length - 1], offset: 1 })
    sprite.animate(facings, timing)
  }
  positionAttackPreview()
}

function actionSnapshot() {
  return { map: structuredClone(game.map), plans: enemyAttackPreviews(game), secondary: { ...game.secondaryObjective }, order: enemyTurnOrder(game) }
}

async function presentAction(effect: NonNullable<typeof visual>, before: ReturnType<typeof actionSnapshot>, focus?: Position): Promise<boolean> {
  viewMap = before.map
  viewSecondary = before.secondary
  viewEnemyOrder = before.order
  viewPlans = before.plans
  visual = effect
  const currentGame = game
  const steps: { duration: number, show: () => void }[] = []
  const addStrike = (strike: Extract<CombatEffect, { kind: 'attack' }>, unitID: NonNullable<Cell['unit']>['unitID'], targetPresent = false) => {
    for (const stage of strikeSequence(strike.outcome, targetPresent)) {
      const duration = reducedMotion.matches ? (stage.kind === 'death' ? 450 : 250)
        : { aim: 180, travel: 280, hit: 400, contact: 220, push: 360, collision: 420, burn: 400, poison: 400, collapse: 450, death: 650 }[stage.kind]
      steps.push({ duration, show: () => {
        visual = strike
        strikeStage = stage
        const feedback = strikeFeedback(unitID, stage, strike.outcome.delivery)
        impact = feedback.impact
        if (stage.kind === 'hit' || stage.kind === 'burn' || stage.kind === 'collapse') {
          for (const [row, cells] of viewMap!.entries()) for (const [column, cell] of cells.entries()) {
            cell.fireUntilRound = game.map[row][column].fireUntilRound
            cell.groundTypeID = game.map[row][column].groundTypeID
            if (stage.kind === 'collapse' && game.map[row][column].destroyed) {
              cell.destroyed = true
              cell.buildingID = 0
              cell.buildingHealth = null
            }
          }
        }
        for (const event of stage.effects) {
          const cell = viewMap![event.position.row][event.position.column]
          if (event.unit) cell.unit = { ...event.unit, health: event.remainingHealth,
            ...(event.cause === 'poison-apply' ? { poisonDamage: event.poisonDamage, poisonTurns: event.poisonTurns } : {}) }
          else cell.buildingHealth = event.remainingHealth
        }
        const push = strike.outcome.push
        if (stage.kind === 'push' && push) {
          viewMap![push.to.row][push.to.column].unit = viewMap![push.from.row][push.from.column].unit
          viewMap![push.from.row][push.from.column].unit = null
        }
        renderMap(focus)
        if (feedback.cue) sounds.play(feedback.cue)
        if (stage.kind === 'push' && push) animateMovement({ kind: 'move', from: push.from, to: push.to, path: [push.to] }, duration, false)
      } })
    }
  }
  const addMovement = (movement: Extract<EnemyAction, { kind: 'move' }>, unit: GameCell['unit']) => {
    const origin = movement.from
    const pushed = effect.kind === 'move' && effect.push && positionKey(origin) === positionKey(effect.push.from)
    const previous = effect.kind === 'move' && !pushed && positionKey(origin) !== positionKey(effect.from)
      ? before.map[origin.row][origin.column].unit : null
    const duration = reducedMotion.matches ? 350 : Math.max(360, movement.path.length * 200)
    steps.push({ duration, show: () => {
      visual = movement
      strikeStage = null
      impact = null
      sounds.play('move')
      viewMap![origin.row][origin.column].unit = previous
      viewMap![movement.to.row][movement.to.column].unit = unit
      renderMap(focus)
      animateMovement(movement, duration)
    } })
  }
  if (effect.kind === 'attack') {
    const attacker = before.map[effect.from.row][effect.from.column].unit
    const unitID = attacker ? attackUnitID(attacker) : effect.outcome.effects[0]?.unit?.unitID ?? 0
    const target = before.map[effect.position.row]?.[effect.position.column]
    addStrike(effect, unitID, Boolean(target?.unit) || (target?.buildingHealth ?? 0) > 0)
  } else if (effect.kind === 'move') {
    if (effect.push) {
      const pushed = before.map[effect.push.from.row][effect.push.from.column].unit!
      addMovement({ kind: 'move', ...effect.push, path: [effect.push.to] }, pushed)
      const burns = effect.effects?.filter(event => positionKey(event.position) === positionKey(effect.push!.to)) ?? []
      if (burns.length) addStrike({ kind: 'attack', from: effect.push.to, position: effect.push.to, attacker: pushed.teamID,
        damage: burns[0].damage, defeated: burns[0].defeated, outcome: { damage: burns[0].damage, remainingHealth: burns[0].remainingHealth,
          defeated: burns[0].defeated, effects: burns, push: null } }, pushed.unitID)
    }
    const contacts = effect.effects?.filter(event => !effect.push || positionKey(event.position) !== positionKey(effect.push.to)) ?? []
    const contact = contacts[0]
    if (contact?.unit) {
      const index = effect.path.findIndex(position => positionKey(position) === positionKey(contact.position))
      addMovement({ kind: 'move', from: effect.from, to: contact.position, path: effect.path.slice(0, index + 1) }, before.map[effect.from.row][effect.from.column].unit)
      addStrike({ kind: 'attack', from: contact.position, position: contact.position, damage: contact.damage, defeated: contact.defeated,
        attacker: contact.team ?? 0, outcome: { damage: contact.damage, remainingHealth: contact.remainingHealth,
          defeated: contact.defeated, effects: contacts, push: null } }, contact.unit.unitID)
      if (!contact.defeated && index + 1 < effect.path.length) {
        addMovement({ kind: 'move', from: contact.position, to: effect.to, path: effect.path.slice(index + 1) }, game.map[effect.to.row][effect.to.column].unit)
      }
    } else addMovement(effect, game.map[effect.to.row][effect.to.column].unit)
  } else if (effect.kind === 'shield') {
    if (!reducedMotion.matches) {
      for (const pose of ['shield-ready', 'shield-brace'] as const) {
        steps.push({ duration: 120, show: () => { plantingPose = pose; renderMap(focus) } })
      }
    }
    steps.push({ duration: reducedMotion.matches ? 220 : 300, show: () => {
      plantingPose = 'shield-planted'
      const { row, column } = effect.position
      viewMap![row][column].unit = game.map[row][column].unit
      viewPlans = null
      renderMap(focus)
      sounds.play('shield-impact')
    } })
  } else steps.push({ duration: 650, show: () => renderMap(focus) })
  const completed = await playback.play(steps)
  if (!completed || game !== currentGame) return false
  visual = null
  strikeStage = null
  impact = null
  viewMap = null
  viewSecondary = null
  viewEnemyOrder = null
  viewPlans = null
  renderMap()
  return true
}

function startMatch(map: Cell[][], message: string, prepared?: import('./game').Game) {
  clearTimers()
  finishPan()
  dragged = false
  setupMap = map
  game = prepared ? structuredClone(prepared) : createGame(setupMap, Math.random, true, selectedObjective, selectedDifficulty)
  if (!campaignMode && missionTeam.length === TEAM_SIZE) game.pendingDeployment = game.pendingDeployment.filter(unit => missionTeam.includes(unit.unitID))
  selected = null
  aiming = false
  hoveredCell = null
  previewedTarget = null
  touchDestination = null
  resultPanel.hidden = true
  activeCell = deploymentCells(game)[0] ?? firstFriendlyCell(game.map)
  visual = null
  feedback = message
  settings.open = false
  renderMap()
  centerMap()
  mapScroll.focus({ preventScroll: true })
  sounds.play('confirm')
  if (game.phase === 'deployment') void presentArrivals().catch(console.error)
}

function clearError() {
  errorMessage.hidden = true
  errorMessage.textContent = ''
  rowsInput.removeAttribute('aria-invalid')
  columnsInput.removeAttribute('aria-invalid')
}

function selectObjective(index: number, focus = true, activate = false) {
  const nextIndex = (index + OBJECTIVES.length) % OBJECTIVES.length
  const changingObjective = nextIndex !== objectiveIndex
  if (changingObjective) pickerDifficulty = 1
  objectiveIndex = nextIndex
  if (activate && !changingObjective && OBJECTIVES[nextIndex].id !== 'boss') {
    pickerDifficulty = (pickerDifficulty % 3 + 1) as Difficulty
  }
  for (const [cardIndex, card] of objectiveCards.entries()) {
    card.setAttribute('aria-pressed', String(cardIndex === objectiveIndex))
    card.tabIndex = cardIndex === objectiveIndex ? 0 : -1
    if (card.dataset.objective === 'boss') {
      card.dataset.difficulty = '1'
      card.querySelector<HTMLElement>('.objective-card-difficulty')!.textContent = 'Difficulté unique · 50 PV · déplacement 3'
      continue
    }
    const levels = card.dataset.objective === 'defend-building-timed' ? BUILDING_DEFENSE_DIFFICULTIES
      : card.dataset.objective === 'defend-building-unlimited' ? UNLIMITED_BUILDING_DEFENSE_DIFFICULTIES
        : card.dataset.objective === 'defend-civilians-timed' ? CIVILIAN_DEFENSE_DIFFICULTIES
          : card.dataset.objective === 'defend-civilians-unlimited' ? UNLIMITED_CIVILIAN_DEFENSE_DIFFICULTIES
            : card.dataset.objective === 'mini-boss' ? MINI_BOSS_DIFFICULTIES
              : card.dataset.objective === 'destroy-building' ? DESTROY_BUILDING_DIFFICULTIES : ESCORT_DIFFICULTIES
    if (levels) {
      const level = levels[cardIndex === objectiveIndex ? pickerDifficulty - 1 : 0]
      card.dataset.difficulty = String(level.id)
      card.querySelector<HTMLElement>('.objective-card-difficulty')!.textContent = `Difficulté ${level.id} · ${level.label}`
      if ('guards' in level) {
        const waves = level.id === 1 ? 'Aucun renfort' : level.id === 2 ? '3 renforts au tour 5 uniquement' : '3 renforts tous les 5 tours, dès le tour 5'
        card.querySelector('p')!.textContent = `Affrontez un mini-boss de ${level.health} PV et ${level.guards.join('–')} gardes. Détruisez le mini-boss pour gagner. Il traque vos unités fragiles et évite les berges. Sans limite de tours. ${waves}. Cliquez pour changer la difficulté.`
      } else if (card.dataset.objective === 'escort' && 'waveInterval' in level) {
        card.querySelector('p')!.textContent = `Escortez le civil de ${level.health} PV sur son trajet fixe visible dès le départ. Parlez-lui pour 1 action : il avance automatiquement, mais ne pousse personne. Libérez son trajet avec vos soldats. Les ennemis le ciblent en priorité pendant le retour. Gardez un soldat vivant. ${level.enemies.join('–')} ennemis au départ. Prévisualisation au premier pas, arrivée au tour suivant même si la cible attend. Vagues de ${level.waveSize.join('–')} ennemis tous les ${level.waveInterval} tours. Sans limite de tours. Cliquez pour changer la difficulté.`
      } else if ('waveInterval' in level) {
        card.querySelector('p')!.textContent = `Détruisez le bâtiment ennemi rouge de ${level.health} PV dans la zone ennemie pour gagner, même s’il reste des ennemis. ${level.enemies.join('–')} ennemis au départ. Vagues de ${level.waveSize.join('–')} ennemis tous les ${level.waveInterval} tours, dès le tour ${level.waveInterval}, annoncées un tour avant. Sans limite de tours. Cliquez pour changer la difficulté.`
      } else if ('civilians' in level) {
        const goal = 'rounds' in level ? `pendant ${level.rounds} tours ou éliminez tous les ennemis` : 'et éliminez tous les ennemis'
        const waves = 'waveTurns' in level ? ` ; vagues de ${level.waveSize.join('–')} aux tours ${level.waveTurns.join(' / ')}` : '. Sans limite de tours. Aucun renfort'
        card.querySelector('p')!.textContent = `Protégez ${level.civilians} civil${level.civilians > 1 ? 's' : ''} allié${level.civilians > 1 ? 's' : ''} de 5 PV ${goal}. Un survivant suffit. ${level.enemies.join('–')} ennemis au départ${waves}. Cliquez pour changer la difficulté.`
      } else {
        const health = level.health[0] === level.health[1] ? String(level.health[0]) : level.health.join('–')
        card.querySelector('p')!.textContent = 'rounds' in level
          ? `Protégez le bâtiment de ${health} PV pendant ${level.rounds.join('–')} tours ou éliminez tous les ennemis. ${level.enemies.join('–')} ennemis au départ ; vagues de ${level.waveSize.join('–')} aux tours ${level.waveTurns.join(' / ')}. Cliquez pour changer la difficulté.`
          : `Protégez le bâtiment de ${health} PV et éliminez tous les ennemis. ${level.enemies.join('–')} ennemis au départ. Sans limite de tours. Aucun renfort. Cliquez pour changer la difficulté.`
      }
    }
  }
  const card = objectiveCards[objectiveIndex]
  if (focus) card.focus({ preventScroll: true })
  card.scrollIntoView({ block: 'nearest', inline: 'center' })
  document.querySelector<HTMLElement>('#objective-position')!.textContent = `Objectif ${objectiveIndex + 1} / ${OBJECTIVES.length}`
}

function openObjectivePicker(fromMainMenu = false) {
  clearTimers()
  finishPan()
  settings.open = false
  objectiveFromMainMenu = fromMainMenu
  pickerDifficulty = 1
  updateTestWallet()
  if (fromMainMenu) mainMenu.hidden = true
  if (!objectiveDialog.open) objectiveDialog.showModal()
  selectObjective(objectiveIndex)
}

function closeObjectivePicker() {
  objectiveDialog.close()
  if (objectiveFromMainMenu) {
    mainMenu.hidden = false
    menuTest.focus()
  } else if (!resultPanel.hidden) newMatchButton.focus()
  else settings.querySelector('summary')!.focus()
  sounds.play('back')
}

function updateMainMenu() {
  playerProgress.refresh()
  menuContinue.hidden = !playerProgress.hasGame
  if (playerProgress.campaignWon && !document.querySelector<HTMLElement>('#new-unavailable')!.textContent) {
    document.querySelector<HTMLElement>('#new-unavailable')!.textContent = 'Victoire finale : BOSS détruit. Campagne terminée. Commencez une nouvelle partie.'
  }
  menuTest.disabled = playerProgress.hasActiveMission
  menuWorldMap.disabled = playerProgress.hasActiveMission || worldScreenLoading
}

function showMainMenu(message = '') {
  clearTimers()
  finishPan()
  settings.open = false
  worldOpenRequested = false
  worldScreen?.close()
  appShell.hidden = true
  mainMenu.hidden = false
  document.querySelector<HTMLElement>('#new-unavailable')!.textContent = message
  updateMainMenu()
  syncMusic()
  const focusButton = menuContinue.hidden ? menuNew : menuContinue
  focusButton.focus()
}

function startNewCampaign() {
  playerProgress.refresh()
  clearTimers()
  finishPan()
  playerProgress.reset()
  campaignMode = true
  activeMissionId = null
  selectedTeam = []
  missionTeam = []
  missionFromWorld = false
  updateMainMenu()
  document.querySelector<HTMLElement>('#new-unavailable')!.textContent = ''
  void openWorldMap(true)
  sounds.play('confirm')
}

menuNew.addEventListener('click', () => {
  playerProgress.refresh()
  if (playerProgress.hasGame) {
    newGameDialog.showModal()
    sounds.play('confirm')
  } else startNewCampaign()
})
function cancelNewGame() {
  newGameDialog.close()
  menuNew.focus()
  sounds.play('back')
}
document.querySelector('#cancel-new-game')!.addEventListener('click', cancelNewGame)
newGameDialog.addEventListener('cancel', event => { event.preventDefault(); cancelNewGame() })
document.querySelector('#confirm-new-game')!.addEventListener('click', () => {
  if (!newGameDialog.open) return
  newGameDialog.close()
  startNewCampaign()
})
menuContinue.addEventListener('click', () => {
  playerProgress.refresh()
  if (!playerProgress.hasGame) return
  campaignMode = true
  const attempt = playerProgress.resumeMission()
  if (!attempt) { void openWorldMap(); sounds.play('confirm'); return }
  activeMissionId = attempt.id
  activeMissionRun = attempt.run
  selectedWorldMission = null
  missionFromWorld = true
  missionTeam = attempt.team
  selectedObjective = attempt.game.mission.objective!
  selectedDifficulty = attempt.game.mission.difficulty!
  mainMenu.hidden = true
  appShell.hidden = false
  const message = attempt.game.phase === 'battle' ? `Mission reprise au début du tour ${attempt.game.playerTurn}.` : 'Mission reprise au déploiement. Placez vos unités.'
  startMatch(attempt.game.map, message, attempt.game)
})
menuTest.addEventListener('click', () => {
  playerProgress.refresh()
  if (playerProgress.hasActiveMission) return
  campaignMode = false
  activeMissionId = null
  selectedWorldMission = null
  openObjectivePicker(true)
  sounds.play('confirm')
})

function closeWorldMap() {
  worldOpenRequested = false
  worldScreen?.close()
  mainMenu.hidden = false
  syncMusic()
  updateMainMenu()
  if (campaignMode) menuContinue.focus()
  else menuWorldMap.focus()
  sounds.play('back')
}

async function openWorldMap(refresh = false) {
  playerProgress.refresh()
  if (campaignMode && playerProgress.campaignWon) {
    showMainMenu('Victoire finale : BOSS détruit. Campagne terminée. Commencez une nouvelle partie.')
    return
  }
  if (campaignMode && playerProgress.hasActiveMission) {
    worldOpenRequested = false
    document.querySelector<HTMLElement>('#new-unavailable')!.textContent = 'Une mission est déjà en cours. Utilisez Continuer pour la reprendre.'
    return
  }
  worldOpenRequested = true
  const completedCombats = campaignMode ? playerProgress.completedCombats : null
  if (refresh || worldMissionMode !== campaignMode || worldMissionCombatCount !== completedCombats) {
    worldMissions = null
    selectedWorldMission = null
    worldMissionMode = campaignMode
    worldMissionCombatCount = completedCombats
  }
  if (worldScreenLoading) return
  if (!worldScreen) {
    worldScreenLoading = true
    menuWorldMap.disabled = true
    try {
      const { createWorldMapScreen } = await import('./world-map-screen')
      if (!worldOpenRequested) return
      worldScreen = createWorldMapScreen(worldMapHost, mission => {
        playerProgress.refresh()
        if (playerProgress.hasActiveMission) {
          showMainMenu('Une mission est déjà en cours. Utilisez Continuer pour la reprendre.')
          return
        }
        if (campaignMode && playerProgress.completedCombats !== worldMissionCombatCount) {
          void openWorldMap()
          return
        }
        selectedWorldMission = mission
        worldScreen!.close()
        openTeamSelection()
        sounds.play('confirm')
      }, closeWorldMap, undefined, cue => sounds.play(cue))
    } catch (error) {
      document.querySelector<HTMLElement>('#new-unavailable')!.textContent = 'La carte du monde n’a pas pu être chargée. Réessayez.'
      console.error(error)
      return
    } finally {
      worldScreenLoading = false
      updateMainMenu()
    }
  }
  playerProgress.refresh()
  if (playerProgress.hasActiveMission) {
    showMainMenu('Une mission est déjà en cours. Utilisez Continuer pour la reprendre.')
    return
  }
  const progress = campaignMode ? playerProgress : getServiceTestProgress()
  worldMissions ??= createWorldMissions(Math.random, campaignMode ? progress.completedCombats : 3)
  mainMenu.hidden = true
  appShell.hidden = true
  worldScreen.open(worldMissions, progress.coins, progress.persistent, progress)
  syncMusic()
}
menuWorldMap.addEventListener('click', () => {
  playerProgress.refresh()
  if (playerProgress.hasActiveMission) return
  campaignMode = false
  activeMissionId = null
  void openWorldMap()
  sounds.play('confirm')
})
mainMenu.addEventListener('click', event => {
  const button = (event.target as Element).closest('button')
  if (button && button !== menuWorldMap && button !== menuNew && button !== menuContinue) worldOpenRequested = false
})
function openOptions(fromGame: boolean) {
  optionsFromGame = fromGame
  gameSettings.hidden = !fromGame
  settings.open = false
  optionsDialog.showModal()
  document.querySelector<HTMLInputElement>('#audio-volume')!.focus()
  sounds.play('confirm')
}
function closeOptions() {
  optionsDialog.close()
  if (optionsFromGame) {
    settings.open = true
    gameOptionsButton.focus()
  } else menuOptions.focus()
  sounds.play('back')
}
menuOptions.addEventListener('click', () => openOptions(false))
gameOptionsButton.addEventListener('click', () => openOptions(true))
document.querySelector<HTMLButtonElement>('#options-back')!.addEventListener('click', closeOptions)
optionsDialog.addEventListener('cancel', event => { event.preventDefault(); closeOptions() })
document.querySelector<HTMLButtonElement>('#resume-game')!.addEventListener('click', () => {
  settings.open = false
  settings.querySelector('summary')!.focus()
  sounds.play('back')
})
document.querySelector<HTMLButtonElement>('#objective-back')!.addEventListener('click', closeObjectivePicker)
objectiveDialog.addEventListener('cancel', event => { event.preventDefault(); closeObjectivePicker() })
objectiveCards.forEach((card, index) => {
  card.addEventListener('click', () => selectObjective(index, true, true))
  card.addEventListener('keydown', event => {
    const next = event.key === 'ArrowRight' ? objectiveIndex + 1 : event.key === 'ArrowLeft' ? objectiveIndex - 1
      : event.key === 'Home' ? 0 : event.key === 'End' ? OBJECTIVES.length - 1 : null
    if (next === null) return
    event.preventDefault()
    selectObjective(next)
  })
})
document.querySelector<HTMLButtonElement>('#objective-prev')!.addEventListener('click', () => selectObjective(objectiveIndex - 1))
document.querySelector<HTMLButtonElement>('#objective-next')!.addEventListener('click', () => selectObjective(objectiveIndex + 1))
document.querySelector<HTMLButtonElement>('#choose-objective')!.addEventListener('click', () => {
  selectedWorldMission = null
  objectiveDialog.close()
  openTeamSelection()
  sounds.play('confirm')
})

function openTeamSelection() {
  const units = campaignMode ? playerProgress.availableUnits : ([0, 1, 2, 3, 4] as const).map(unitID => ({ id: String(unitID), unitID, health: UNIT_STATS[unitID].health }))
  selectedTeam = selectedTeam.filter(id => units.some(unit => unit.id === id))
  document.querySelector<HTMLElement>('#team-description')!.textContent = campaignMode
    ? `Choisissez de 1 à ${TEAM_SIZE} unités de votre effectif (${units.length} disponibles). Les blessés gardent leurs PV.`
    : 'Sélectionnez quatre classes différentes pour cette mission de test.'
  teamChoices.replaceChildren(...units.map(unit => {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'team-choice'
    button.dataset.teamUnit = unit.id
    const stats = UNIT_STATS[unit.unitID]
    const maximum = unitMaxHealth(unit)
    const statistics = teamUnitStatistics(unit)
    button.innerHTML = `<span class="tile-piece army-piece team-portrait piece-unit-${unit.unitID} piece-team-0" aria-hidden="true"></span><strong>${stats.name}</strong>
      <span class="roster-health" role="meter" aria-label="${stats.name} : points de vie" aria-valuemin="0" aria-valuemax="${maximum}" aria-valuenow="${unit.health}" aria-valuetext="${statistics.health}" style="--health-fill: ${unit.health / maximum * 100}%">${statistics.health}</span>
      <span>${statistics.damage}</span><span>${statistics.movement}</span>${upgradeBadges(unit)}<span class="team-selected" aria-hidden="true" hidden>✓ Sélectionnée</span>`
    return button
  }))
  teamButtons = Array.from(teamChoices.querySelectorAll<HTMLButtonElement>('[data-team-unit]'))
  updateTeamSelection()
  if (!teamDialog.open) teamDialog.showModal()
  teamButtons[0]?.focus()
  syncMusic()
}

function updateTeamSelection() {
  for (const button of teamButtons) {
    const selected = selectedTeam.includes(button.dataset.teamUnit!)
    button.setAttribute('aria-pressed', String(selected))
    button.querySelector<HTMLElement>('.team-selected')!.hidden = !selected
    button.disabled = !selected && selectedTeam.length === TEAM_SIZE
  }
  startMissionButton.disabled = campaignMode ? selectedTeam.length < 1 || selectedTeam.length > TEAM_SIZE : selectedTeam.length !== TEAM_SIZE
  document.querySelector<HTMLElement>('#team-count')!.textContent = `${selectedTeam.length} / ${TEAM_SIZE} ${campaignMode ? 'unités' : 'classes'} sélectionnées`
  const bonus = document.querySelector<HTMLElement>('#team-bonus')!
  const amount = selectedWorldMission?.game.mission.objective === 'boss' ? 0
    : squadBonus(selectedWorldMission?.game.mission.difficulty ?? pickerDifficulty, selectedTeam.length)
  bonus.hidden = !campaignMode || amount <= 0
  bonus.querySelector<HTMLElement>('.team-bonus-value')!.textContent = `+${amount} pièces`
}
teamChoices.addEventListener('click', event => {
  const button = (event.target as Element).closest<HTMLButtonElement>('[data-team-unit]')
  if (!button || button.disabled) return
  const id = button.dataset.teamUnit!
  selectedTeam = selectedTeam.includes(id) ? selectedTeam.filter(value => value !== id) : [...selectedTeam, id]
  updateTeamSelection()
  sounds.play('confirm')
})
function returnToObjectives() {
  teamDialog.close()
  if (selectedWorldMission) void openWorldMap()
  else {
    objectiveDialog.showModal()
    selectObjective(objectiveIndex)
  }
  sounds.play('back')
}
document.querySelector<HTMLButtonElement>('#team-back')!.addEventListener('click', returnToObjectives)
teamDialog.addEventListener('cancel', event => { event.preventDefault(); returnToObjectives() })
startMissionButton.addEventListener('click', () => {
  if (startMissionButton.disabled) return
  playerProgress.refresh()
  if (playerProgress.hasActiveMission) {
    teamDialog.close()
    showMainMenu('Une mission est déjà en cours. Utilisez Continuer pour la reprendre.')
    return
  }
  if (campaignMode && playerProgress.completedCombats !== worldMissionCombatCount) {
    teamDialog.close()
    void openWorldMap()
    return
  }
  const prepared = selectedWorldMission?.game
  missionFromWorld = Boolean(prepared)
  selectedObjective = prepared?.mission.objective ?? OBJECTIVES[objectiveIndex].id
  selectedDifficulty = prepared?.mission.difficulty ?? pickerDifficulty
  missionTeam = campaignMode ? playerProgress.units.filter(unit => selectedTeam.includes(unit.id)).map(unit => unit.unitID) : selectedTeam.map(Number) as UnitID[]
  let initial = prepared
  if (campaignMode) {
    if (!prepared) return
    let attempt
    try { attempt = playerProgress.startMission(prepared, selectedTeam) }
    catch (error) {
      if (!(error instanceof RangeError)) throw error
      if (playerProgress.resumeMission() || !playerProgress.hasGame) {
        teamDialog.close()
        showMainMenu(playerProgress.hasGame
          ? 'Une mission est déjà en cours. Choisissez Continuer pour la reprendre.'
          : 'Cette partie n’est plus disponible. Commencez une nouvelle partie.')
      } else openTeamSelection()
      return
    }
    activeMissionId = attempt.id
    activeMissionRun = attempt.run
    initial = attempt.game
  } else activeMissionId = null
  teamDialog.close()
  mainMenu.hidden = true
  appShell.hidden = false
  startMatch(initial?.map ?? createScenario(EXAMPLE_MAP_SIZE.rows, EXAMPLE_MAP_SIZE.columns, setupMap), 'Nouvelle mission. Placez vos soldats puis confirmez le déploiement.', initial)
})

document.querySelector<HTMLButtonElement>('#open-size')!.addEventListener('click', () => {
  if (campaignMode) return
  rowsInput.value = String(setupMap.length)
  columnsInput.value = String(setupMap[0].length)
  sizeFromOptions = optionsDialog.open
  if (sizeFromOptions) optionsDialog.close()
  settings.open = false
  clearError()
  dialog.showModal()
  rowsInput.focus()
  sounds.play('confirm')
})

function closeSize() {
  dialog.close()
  if (sizeFromOptions) {
    optionsDialog.showModal()
    document.querySelector<HTMLButtonElement>('#open-size')!.focus()
  }
  sounds.play('back')
}
document.querySelector<HTMLButtonElement>('#close-size')!.addEventListener('click', closeSize)
document.querySelector<HTMLButtonElement>('#cancel-size')!.addEventListener('click', closeSize)
dialog.addEventListener('cancel', event => { event.preventDefault(); closeSize() })
settings.querySelector('summary')!.addEventListener('click', () => sounds.play(settings.open ? 'back' : 'confirm'))
const volumeInput = document.querySelector<HTMLInputElement>('#audio-volume')!
volumeInput.addEventListener('input', () => {
  const volume = volumeInput.valueAsNumber / 100
  sounds.setVolume(volume)
  music.setVolume(volume)
  document.querySelector<HTMLOutputElement>('#audio-volume-value')!.value = `${volumeInput.value}%`
  volumeInput.setAttribute('aria-valuetext', `${volumeInput.value} %`)
})
const sfxButton = document.querySelector<HTMLButtonElement>('#sfx-toggle')!
sfxButton.addEventListener('click', () => {
  const enabled = sfxButton.getAttribute('aria-pressed') !== 'true'
  sounds.setEnabled(enabled)
  sfxButton.setAttribute('aria-pressed', String(enabled))
  sfxButton.textContent = enabled ? 'Bruitages : activés' : 'Bruitages : désactivés'
  sounds.play(enabled ? 'confirm' : 'back')
})
const musicButton = document.querySelector<HTMLButtonElement>('#music-toggle')!
musicButton.addEventListener('click', () => {
  const enabled = musicButton.getAttribute('aria-pressed') !== 'true'
  music.setEnabled(enabled)
  musicButton.setAttribute('aria-pressed', String(enabled))
  musicButton.textContent = enabled ? 'Musique : activée' : 'Musique : désactivée'
  sounds.play(enabled ? 'confirm' : 'back')
})
rowsInput.addEventListener('input', clearError)
columnsInput.addEventListener('input', clearError)

let pan: ReturnType<typeof startPan> | null = null
let panPointer: number | null = null
let dragged = false

app.addEventListener('pointerdown', (event) => {
  if (event.button === 0) dragged = false
  touchAttackConsumed = false
}, true)

mapScroll.addEventListener('pointerdown', (event) => {
  if (event.pointerType !== 'mouse' || event.button !== 0) return
  const bounds = mapScroll.getBoundingClientRect()
  if (event.clientX >= bounds.left + mapScroll.clientWidth || event.clientY >= bounds.top + mapScroll.clientHeight) return
  if (zoomFrame) {
    cancelAnimationFrame(zoomFrame)
    zoomFrame = 0
    applyZoom(targetZoom)
  }
  pan = startPan(event.clientX, event.clientY, mapScroll.scrollLeft, mapScroll.scrollTop)
  panPointer = event.pointerId
  const target = event.target as Element
  target.setPointerCapture(event.pointerId)
})

window.addEventListener('pointermove', (event) => {
  if (!pan || event.pointerId !== panPointer) return
  const offset = pan(event.clientX, event.clientY)
  if (!offset) return
  if (!dragged) {
    dragged = true
    mapScroll.classList.add('map-scroll--dragging')
    hoveredCell = null
    touchDestination = null
    renderAttackPreview()
  }
  mapScroll.scrollLeft = offset.left
  mapScroll.scrollTop = offset.top
})

function finishPan(event?: PointerEvent) {
  if (event && event.pointerId !== panPointer) return
  pan = null
  panPointer = null
  mapScroll.classList.remove('map-scroll--dragging')
}

window.addEventListener('pointerup', finishPan)
window.addEventListener('pointercancel', finishPan)
window.addEventListener('lostpointercapture', finishPan)
window.addEventListener('blur', () => finishPan())
mapScroll.addEventListener('dragstart', (event) => event.preventDefault())
app.addEventListener('click', (event) => {
  if (!dragged || event.detail === 0) return
  dragged = false
  event.preventDefault()
  event.stopPropagation()
}, true)

app.addEventListener('contextmenu', (event) => {
  event.preventDefault()
  if (touchAttackConsumed) return
  if (newGameDialog.open) cancelNewGame()
  else if (dialog.open) closeSize()
  else if (optionsDialog.open) closeOptions()
  else if (teamDialog.open) returnToObjectives()
  else if (objectiveDialog.open) closeObjectivePicker()
  else if (!worldMapHost.hidden) return
  else if (settings.open) {
    settings.open = false
    sounds.play('back')
  }
  else if (selected && !playback.busy) {
    selected = null
    touchDestination = null
    feedback = 'Unité désélectionnée.'
    sounds.play('back')
    renderMap()
  }
})

function isSimpleLeftClick(event: MouseEvent): boolean {
  return event.button === 0 && event.detail > 0 && !event.shiftKey && !event.ctrlKey && !event.altKey && !event.metaKey
}

app.addEventListener('click', (event) => {
  const target = event.target as Element
  const fromControl = event.composedPath().some((node) => node instanceof Element && node.matches('button, summary, input, label, select, textarea, dialog, a'))
  if (!worldMapHost.hidden || playback.busy || fromControl || !selected) return
  const team = game.map[selected.row]?.[selected.column]?.unit?.teamID
  if (team !== 0 && (team !== 1 || !isSimpleLeftClick(event) || target.closest('details'))) return
  selected = null
  touchDestination = null
  feedback = 'Unité désélectionnée.'
  sounds.play('back')
  renderMap()
})

form.addEventListener('submit', (event) => {
  event.preventDefault()
  if (campaignMode) return
  if (game.winner !== null && !playback.busy) return
  const rows = rowsInput.valueAsNumber
  const columns = columnsInput.valueAsNumber
  if (!isValidDimensions(rows, columns)) {
    const invalidRows = !isValidDimensions(rows, EXAMPLE_MAP_SIZE.columns)
    rowsInput.setAttribute('aria-invalid', String(invalidRows))
    columnsInput.setAttribute('aria-invalid', String(!isValidDimensions(EXAMPLE_MAP_SIZE.rows, columns)))
    errorMessage.textContent = `Saisissez des nombres entiers : lignes ${EXAMPLE_MAP_SIZE.rows}–${MAX_DIMENSION}, colonnes ${EXAMPLE_MAP_SIZE.columns}–${MAX_DIMENSION}.`
    errorMessage.hidden = false
    const invalidInput = invalidRows ? rowsInput : columnsInput
    invalidInput.focus()
    return
  }
  dialog.close()
  startMatch(createScenario(rows, columns, setupMap), 'Nouveau scénario à la taille choisie. Recommencer rétablit la taille par défaut.')
})

table.addEventListener('focusin', (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>('.tile-button')
  if (!button) return
  table.querySelector<HTMLButtonElement>('.tile-button[tabindex="0"]')?.setAttribute('tabindex', '-1')
  button.tabIndex = 0
  activeCell = { row: Number(button.dataset.row), column: Number(button.dataset.column) }
  renderAttackPreview()
})

table.addEventListener('focusout', (event) => {
  if (!previewPanels.some((panel) => event.relatedTarget === panel)) renderAttackPreview()
})
for (const panel of previewPanels) {
  panel.addEventListener('focus', renderAttackPreview)
  panel.addEventListener('focusout', (event) => {
    if (previewPanels.some((preview) => event.relatedTarget === preview)) return
    previewedTarget = null
    renderAttackPreview()
  })
  panel.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      sounds.play('back')
      const source = previewedTarget ?? activeCell
      table.querySelector<HTMLButtonElement>(`[data-row="${source.row}"][data-column="${source.column}"]`)?.focus()
    }
  })
}
table.addEventListener('pointerover', (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>('.tile-button')
  if (!button) return
  if (event.pointerType === 'mouse') touchDestination = null
  hoveredCell = { row: Number(button.dataset.row), column: Number(button.dataset.column) }
  renderAttackPreview()
})
table.addEventListener('pointerout', (event) => {
  const button = (event.target as Element).closest('.tile-button')
  if (event.relatedTarget instanceof Node && button?.contains(event.relatedTarget)) return
  const next = event.relatedTarget instanceof Element ? event.relatedTarget.closest<HTMLButtonElement>('.tile-button') : null
  hoveredCell = next ? { row: Number(next.dataset.row), column: Number(next.dataset.column) } : null
  renderAttackPreview()
})

function choose(position: Position, attackIntent = false, deselectEnemy = false) {
  cancelTouchAttack()
  if (playback.busy || game.turn !== 0 || game.winner !== null) return
  touchDestination = null
  activeCell = position
  if (game.phase === 'deployment') {
    visual = null
    const unit = game.map[position.row]?.[position.column]?.unit
    const pending = game.pendingDeployment.length > 0
    if ((pending || selected) && !(selected && !pending && positionKey(selected) === positionKey(position))
      && deployUnit(game, pending ? null : selected, position)) {
      selected = pending ? null : position
      feedback = game.pendingDeployment.length ? 'Unité placée. Placez maintenant l’unité suivante.' : 'Déploiement modifiable jusqu’à votre confirmation.'
      sounds.play('confirm')
    } else if (!pending && unit?.teamID === 0 && unit.unitID <= 4 && (!selected || positionKey(selected) === positionKey(position))) {
      selected = selected ? null : position
      feedback = selected ? 'Unité sélectionnée. Choisissez une case libre ou alliée de la zone de départ.' : 'Unité désélectionnée.'
    } else {
      feedback = 'Placement impossible : choisissez une case libre ou alliée et praticable dans la zone à gauche.'
      visual = { kind: 'failure', position, reason: feedback }
    }
    renderMap(position)
    return
  }
  const before = actionSnapshot()
  const targetUnit = game.map[position.row]?.[position.column]?.unit
  const supporting = selected !== null && game.map[selected.row]?.[selected.column]?.unit?.unitID === 4
  const dialogueTarget = isPendingEscort(game, targetUnit)
  const result = chooseCell(game, selected, position, attackIntent || !dialogueTarget && aiming && (targetUnit?.teamID !== 0 || supporting), deselectEnemy)
  const selectionChanged = selected?.row !== result.selected?.row || selected?.column !== result.selected?.column
  selected = result.selected
  feedback = result.message
  if (selectionChanged || result.effect?.kind === 'move') {
    const unit = selected && game.map[selected.row]?.[selected.column]?.unit
    aiming = unit?.teamID === 0 && unit.moved && !unit.attacked
  }
  if (result.effect?.kind === 'attack' || result.effect?.kind === 'shield' || !selected) aiming = false
  if (result.effect?.kind === 'move' && !result.effect.path.length) {
    sounds.play('confirm')
    renderMap(position)
  } else if (result.effect) void presentAction(result.effect, before, position)
  else renderMap(position)
}

table.addEventListener('keydown', (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>('.tile-button')
  if (!button) return
  touchDestination = null
  if (event.key === 'Escape' && selected && !playback.busy) {
    event.preventDefault()
    if (aiming) {
      aiming = false
      renderMap(activeCell)
      return
    }
    selected = null
    feedback = 'Unité désélectionnée.'
    sounds.play('back')
    renderMap(activeCell)
    return
  }
  const readablePreview = previewPanels.find((panel) => !panel.hidden)
  if (event.key.toLowerCase() === 'p' && readablePreview) {
    event.preventDefault()
    readablePreview.focus()
    return
  }
  if (event.key.toLowerCase() === 'a') {
    event.preventDefault()
    choose(activeCell, true)
    return
  }
  const position = nextCell(event.key, activeCell, game.map.length, game.map[0].length, rotation)
  if (!position) return
  event.preventDefault()
  hoveredCell = null
  table.querySelector<HTMLButtonElement>(`[data-row="${position.row}"][data-column="${position.column}"]`)?.focus()
})

function cancelTouchAttack() {
  if (touchAttack) clearTimeout(touchAttack.timer)
  touchAttack = null
}

table.addEventListener('pointerdown', (event) => {
  if (event.pointerType !== 'touch') return
  cancelTouchAttack()
  touchAttackConsumed = false
  if (!event.isPrimary || playback.busy || game.phase !== 'battle' || game.turn !== 0 || !selected) return
  const button = (event.target as Element).closest<HTMLButtonElement>('.tile-button')
  const actor = game.map[selected.row][selected.column].unit
  if (!button || !actor?.moved || actor.attacked || actor.teamID !== 0 || actor.unitID !== 1 && actor.unitID !== 2) return
  const position = { row: Number(button.dataset.row), column: Number(button.dataset.column) }
  if (game.map[position.row][position.column].unit?.teamID !== 0 || !forecastPreview(game, selected, position)) return
  touchAttack = { pointer: event.pointerId, x: event.clientX, y: event.clientY, timer: window.setTimeout(() => {
    if (!selected || game.map[selected.row][selected.column].unit !== actor || playback.busy || !actor.moved || actor.attacked) return
    touchAttackConsumed = true
    choose(position, true)
  }, 450) }
})
window.addEventListener('pointermove', (event) => {
  if (touchAttack?.pointer === event.pointerId && Math.hypot(event.clientX - touchAttack.x, event.clientY - touchAttack.y) > 8) cancelTouchAttack()
})
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
  window.addEventListener(type, (event) => {
    if (touchAttack?.pointer === event.pointerId) cancelTouchAttack()
  })
}
window.addEventListener('blur', cancelTouchAttack)
mapScroll.addEventListener('scroll', cancelTouchAttack)

table.addEventListener('click', (event) => {
  if (touchAttackConsumed && event instanceof PointerEvent && event.pointerType === 'touch') {
    touchAttackConsumed = false
    return
  }
  const button = (event.target as Element).closest<HTMLButtonElement>('.tile-button')
  if (!button) return
  const position = { row: Number(button.dataset.row), column: Number(button.dataset.column) }
  if (event instanceof PointerEvent && event.pointerType === 'touch' && !aiming && !playback.busy && movementPreview(game, selected, position)
    && (!touchDestination || positionKey(touchDestination) !== positionKey(position))) {
    touchDestination = position
    renderAttackPreview()
    return
  }
  choose(position, event.shiftKey, isSimpleLeftClick(event))
})

undoMoveButton.addEventListener('click', () => {
  if (playback.busy) return
  const movement = undoLastMovement(game)
  if (!movement) return
  touchDestination = null
  hoveredCell = null
  previewedTarget = null
  selected = movement.to
  aiming = false
  activeCell = movement.to
  feedback = `Déplacement annulé : retour à la case ${movement.to.row + 1},${movement.to.column + 1}.`
  sounds.play('back')
  renderMap()
})

async function beginEnemyTurn(opening = false) {
  if (playback.busy || !(opening ? startBattle(game) : endTurn(game))) return
  sounds.play('confirm')
  selected = null
  aiming = false
  touchDestination = null
  highlightedEnemyOrder = null
  visual = null
  feedback = opening ? 'Les ennemis se positionnent et préparent leurs prochaines actions.' : 'Resolving locked attacks, then enemy repositioning.'
  const currentGame = game
  if (!await playback.play([{ duration: 350, show: () => renderMap() }])) return
  const actions = enemyTurnActions(currentGame)
  while (game === currentGame) {
    const before = actionSnapshot()
    const next = actions.next()
    if (next.done) break
    const action = next.value
    if (action.kind === 'shield') {
      feedback = 'L’ennemi plante son bouclier. Mode tank actif.'
      if (!await presentAction(action, before)) return
      continue
    }
    const effect = action.kind === 'move' ? action : {
      kind: 'attack' as const, from: action.from, position: action.to,
      damage: action.damage, defeated: action.defeated, attacker: action.kind === 'spawn-block' ? 0 as const : action.kind === 'burn' || action.kind === 'poison' ? action.outcome.effects[0].team ?? 0 : 1 as const, outcome: action.outcome,
    }
    feedback = action.kind === 'move'
      ? `${before.map[action.from.row][action.from.column].unit?.teamID === 0 ? 'Escorte déplacée' : 'Ennemi déplacé'} de ${action.from.row + 1},${action.from.column + 1} vers ${action.to.row + 1},${action.to.column + 1}.`
      : action.kind === 'poison' ? `Poison : ${action.damage} PV perdus au début du tour ennemi en ${action.to.row + 1},${action.to.column + 1}.`
        : action.kind === 'collapse' ? `Effondrement : case ${action.to.row + 1},${action.to.column + 1} détruite. Toute unité présente est perdue dans le vide.`
          : action.kind === 'burn' ? `Feu : ${action.damage} PV perdus en ${action.to.row + 1},${action.to.column + 1}.` : action.kind === 'spawn-block' ? `Blocage d'un renfort : ${action.damage} dégâts en ${action.to.row + 1},${action.to.column + 1}${action.defeated ? ', unité détruite' : ''}.` : describeStrike(1, action.from, action.to, action.outcome)
    table.querySelector<HTMLButtonElement>(`[data-row="${action.to.row}"][data-column="${action.to.column}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    if (!await presentAction(effect, before)) return
  }
  if (game !== currentGame) return
  if (campaignMode) playerProgress.saveTurnCheckpoint(activeMissionId, activeMissionRun, currentGame)
  feedback = game.winner === null ? opening ? 'À vous de jouer. Consultez les actions ennemies annoncées avant de terminer votre tour.' : 'Intentions ennemies annoncées. Sélectionnez une unité et préparez votre réponse.' : 'Mission terminée.'
  renderMap()
}

endTurnButton.addEventListener('click', () => { void beginEnemyTurn().catch(console.error) })
startBattleButton.addEventListener('click', () => { void beginEnemyTurn(true).catch(console.error) })
function newBattle() {
  if (campaignMode && playerProgress.campaignWon) { showMainMenu('Victoire finale : BOSS détruit. Campagne terminée. Commencez une nouvelle partie.'); return }
  if (campaignMode && game.winner === null) return
  if (campaignMode && playerProgress.gameOver) { showMainMenu('Défaite : votre partie est terminée.'); return }
  if (missionFromWorld) returnToWorld()
  else openObjectivePicker()
}
function returnToWorld() {
  if (campaignMode && playerProgress.campaignWon) { showMainMenu('Victoire finale : BOSS détruit. Campagne terminée. Commencez une nouvelle partie.'); return }
  clearTimers()
  finishPan()
  settings.open = false
  appShell.hidden = true
  syncMusic()
  void openWorldMap(true)
}
newMatchButton.addEventListener('click', newBattle)
document.querySelector<HTMLButtonElement>('#restart-match')!.addEventListener('click', () => {
  if (campaignMode) {
    if (game.winner !== null) return
    const attempt = playerProgress.restartMission(activeMissionId)
    if (attempt) {
      activeMissionRun = attempt.run
      missionTeam = attempt.team
      startMatch(attempt.game.map, 'Mission recommencée. Placez vos unités avec leurs PV initiaux.', attempt.game)
    }
    return
  }
  if (game.winner !== null && !playback.busy) return
  const prepared = missionFromWorld ? selectedWorldMission?.game : undefined
  startMatch(prepared?.map ?? createScenario(EXAMPLE_MAP_SIZE.rows, EXAMPLE_MAP_SIZE.columns, setupMap), 'Mission recommencée. Placez vos soldats puis confirmez le déploiement.', prepared)
})
document.querySelector<HTMLButtonElement>('#quit-match')!.addEventListener('click', () => {
  if (campaignMode && game.winner === null) return
  if (missionFromWorld) {
    returnToWorld()
    return
  }
  appShell.hidden = true
  mainMenu.hidden = false
  updateMainMenu()
  settings.open = false
  clearTimers()
  finishPan()
  menuTest.focus()
})

function rotateBoard(direction: number) {
  if (playback.busy || game.winner !== null) return
  cancelAnimationFrame(zoomFrame)
  zoomFrame = 0
  targetZoom = zoom
  zoomAnchor = null
  finishPan()
  cancelTouchAttack()
  const anchor = selected ?? (table.contains(document.activeElement) ? activeCell : null)
  const before = anchor && table.querySelector<HTMLElement>(`[data-row="${anchor.row}"][data-column="${anchor.column}"]`)?.getBoundingClientRect()
  rotation = (rotation + direction + 4) % 4
  hoveredCell = null
  touchDestination = null
  renderedCells = []
  renderMap()
  const after = anchor && table.querySelector<HTMLElement>(`[data-row="${anchor.row}"][data-column="${anchor.column}"]`)?.getBoundingClientRect()
  if (before && after) {
    mapScroll.scrollLeft += after.left - before.left
    mapScroll.scrollTop += after.top - before.top
  } else centerMap()
  positionAttackPreview()
  sounds.play('confirm')
}

rotateLeft.addEventListener('click', () => rotateBoard(-1))
rotateRight.addEventListener('click', () => rotateBoard(1))

function fitMap() {
  const rows = rotation % 2 ? game.map[0].length : game.map.length
  const columns = rotation % 2 ? game.map.length : game.map[0].length
  const size = fitTileSize(mapScroll.clientWidth, mapScroll.clientHeight, rows, columns) * zoom
  const extent = boardExtent(rows, columns, size)
  mapScroll.style.setProperty('--tile-size', `${size}px`)
  board.style.width = `${extent.width}px`
  board.style.height = `${extent.height}px`
  table.style.width = `${columns * size}px`
  table.style.height = `${rows * size}px`
  table.style.left = `${rows * size / 2}px`
  table.style.top = `${size * SPRITE_HEADROOM}px`
  for (const [name, value] of Object.entries({
    'edge-left-y': (SPRITE_HEADROOM + rows * .375) * size,
    'edge-right-y': (SPRITE_HEADROOM + columns * .375) * size,
    'edge-bottom-y': (SPRITE_HEADROOM + (rows + columns) * .375) * size,
    'edge-bottom-x': columns * size / 2,
    'board-depth': size * BOARD_DEPTH,
  })) board.style.setProperty(`--${name}`, `${value}px`)
}

function applyZoom(next: number) {
  // Flush current layout before resizing and compensating the scroll position.
  const currentBounds = board.getBoundingClientRect()
  const before = zoomAnchor ?? currentBounds
  zoom = next
  fitMap()
  const offset = zoomScrollOffset(before, board.getBoundingClientRect(), zoomPointer.x, zoomPointer.y)
  mapScroll.scrollLeft += offset.left
  mapScroll.scrollTop += offset.top
  const button = document.elementFromPoint(zoomPointer.x, zoomPointer.y)?.closest<HTMLButtonElement>('.tile-button')
  hoveredCell = button ? { row: Number(button.dataset.row), column: Number(button.dataset.column) } : null
  renderAttackPreview()
}

function animateZoom(now: number) {
  const blend = 1 - Math.exp(-Math.min(64, now - zoomTime) / 65)
  zoomTime = now
  const next = zoom + (targetZoom - zoom) * blend
  const settled = Math.abs(targetZoom - next) < .0005
  applyZoom(settled ? targetZoom : next)
  zoomFrame = settled ? 0 : requestAnimationFrame(animateZoom)
}

mapScroll.addEventListener('wheel', (event) => {
  if (event.deltaY === 0) return
  event.preventDefault()
  finishPan()
  zoomPointer = { x: event.clientX, y: event.clientY }
  // Reuse the gesture's anchor so native scroll rounding cannot accumulate drift.
  zoomAnchor = board.getBoundingClientRect()
  targetZoom = wheelZoom(targetZoom, event.deltaY, event.deltaMode, mapScroll.clientHeight)
  if (reducedMotion.matches) {
    cancelAnimationFrame(zoomFrame)
    zoomFrame = 0
    applyZoom(targetZoom)
  } else if (!zoomFrame && targetZoom !== zoom) {
    zoomTime = performance.now()
    zoomFrame = requestAnimationFrame(animateZoom)
  }
}, { passive: false })

function centerMap() {
  mapScroll.scrollLeft = (mapScroll.scrollWidth - mapScroll.clientWidth) / 2
  mapScroll.scrollTop = (mapScroll.scrollHeight - mapScroll.clientHeight) / 2
}

mapScroll.addEventListener('scroll', () => {
  if (touchDestination) {
    touchDestination = null
    hoveredCell = null
    renderMovementPreview(null)
  }
  if (!indicatorFrame) indicatorFrame = requestAnimationFrame(positionAttackPreview)
}, { passive: true })
new ResizeObserver(() => {
  requestAnimationFrame(() => {
    zoomAnchor = null
    fitMap()
    positionAttackPreview()
  })
}).observe(mapScroll)
new ResizeObserver(() => {
  if (!indicatorFrame) indicatorFrame = requestAnimationFrame(positionAttackPreview)
}).observe(unitRoster.parentElement!)
window.addEventListener('resize', () => {
  updateHudLayout()
  fitMap()
  centerMap()
  positionAttackPreview()
})
renderMap()
centerMap()
updateMainMenu()
if (playerProgress.corrupt) document.querySelector<HTMLElement>('#new-unavailable')!.textContent = 'Sauvegarde illisible : cette partie ne peut pas être reprise. Commencez une nouvelle partie.'
else if (playerProgress.gameOver) document.querySelector<HTMLElement>('#new-unavailable')!.textContent = 'Défaite : votre partie est terminée. Commencez une nouvelle partie.'
