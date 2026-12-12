export type SoundCue = 'move' | 'shot' | 'strike' | 'drown' | 'shot-impact' | 'strike-impact' | 'confirm' | 'back' | 'grenade-launch' | 'grenade-impact' | 'slash' | 'slash-impact' | 'shield-impact' | 'victory' | 'defeat'

const soundFiles: Record<SoundCue, string> = {
  move: new URL('./assets/sfx/move.mp3?no-inline', import.meta.url).href,
  shot: new URL('./assets/sfx/shot.mp3?no-inline', import.meta.url).href,
  strike: new URL('./assets/sfx/strike.mp3?no-inline', import.meta.url).href,
  drown: new URL('./assets/sfx/drown.mp3?no-inline', import.meta.url).href,
  'shot-impact': new URL('./assets/sfx/shot-impact.mp3?no-inline', import.meta.url).href,
  'strike-impact': new URL('./assets/sfx/strike-impact.mp3?no-inline', import.meta.url).href,
  confirm: new URL('./assets/sfx/confirm.mp3?no-inline', import.meta.url).href,
  back: new URL('./assets/sfx/back.mp3?no-inline', import.meta.url).href,
  'grenade-launch': new URL('./assets/sfx/grenade-launch.mp3?no-inline', import.meta.url).href,
  'grenade-impact': new URL('./assets/sfx/grenade-impact.mp3?no-inline', import.meta.url).href,
  slash: new URL('./assets/sfx/slash.mp3?no-inline', import.meta.url).href,
  'slash-impact': new URL('./assets/sfx/slash-impact.mp3?no-inline', import.meta.url).href,
  'shield-impact': new URL('./assets/sfx/shield-impact.mp3?no-inline', import.meta.url).href,
  victory: new URL('./assets/sfx/victory.mp3?no-inline', import.meta.url).href,
  defeat: new URL('./assets/sfx/defeat.mp3?no-inline', import.meta.url).href,
}

export class SoundEffects {
  private clips = new Map<SoundCue, HTMLAudioElement>()
  private voices = new Map<SoundCue, number>()
  private sequence = 0
  private unlocked = false
  private enabled = true
  private volume = 1
  private createAudio: (source: string) => HTMLAudioElement

  constructor(createAudio: (source: string) => HTMLAudioElement = (source) => new Audio(source)) {
    this.createAudio = createAudio
  }

  setVolume(volume: number) {
    if (!Number.isFinite(volume)) return
    this.volume = Math.max(0, Math.min(1, volume))
    for (const clip of this.clips.values()) clip.volume = .5 * this.volume
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled
    if (!enabled) this.clear()
  }

  preload() {
    try {
      for (const cue of Object.keys(soundFiles) as SoundCue[]) {
        if (this.clips.has(cue)) continue
        const clip = this.createAudio(soundFiles[cue])
        clip.preload = 'auto'
        clip.volume = .5 * this.volume
        clip.onended = () => { if (clip.ended) this.voices.delete(cue) }
        clip.onerror = () => this.voices.delete(cue)
        this.clips.set(cue, clip)
        clip.load()
      }
      return true
    } catch { return false }
  }

  unlock() {
    if (this.unlocked) return
    if (!this.preload()) return
    try {
      this.unlocked = true
      // Prime each media element during input so delayed enemy actions can play on mobile browsers.
      for (const [cue, clip] of this.clips) {
        clip.muted = true
        void clip.play().then(() => {
          if (!this.voices.has(cue)) this.stop(cue)
          clip.muted = false
        }).catch(() => { clip.muted = false })
      }
    } catch { /* Unavailable audio must not interrupt the game. */ }
  }

  play(cue: SoundCue) {
    if (!this.unlocked || !this.enabled) return
    const clip = this.clips.get(cue)
    if (!clip) return
    this.stop(cue)
    if (this.voices.size >= 4) this.stop(this.voices.keys().next().value!)
    const sequence = ++this.sequence
    this.voices.set(cue, sequence)
    try {
      clip.muted = false
      void clip.play().catch(() => {
        if (this.voices.get(cue) === sequence) this.voices.delete(cue)
      })
    } catch { this.voices.delete(cue) }
  }

  private stop(cue: SoundCue) {
    const clip = this.clips.get(cue)
    try {
      clip?.pause()
      if (clip) clip.currentTime = 0
    } catch { /* A clip that failed to load may not be seekable yet. */ }
    this.voices.delete(cue)
  }

  clear() {
    for (const cue of this.clips.keys()) this.stop(cue)
  }
}
