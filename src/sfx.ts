export type SoundCue = 'move' | 'shot' | 'strike' | 'drown' | 'shot-impact' | 'strike-impact' | 'confirm' | 'back'

const sounds = {
  move: { type: 'triangle', from: 140, to: 75, duration: .09, volume: .045 },
  shot: { type: 'sawtooth', from: 950, to: 240, duration: .12, volume: .025 },
  strike: { type: 'triangle', from: 240, to: 65, duration: .13, volume: .05 },
  drown: { type: 'sine', from: 420, to: 40, duration: .28, volume: .06 },
  'shot-impact': { type: 'square', from: 190, to: 45, duration: .085, volume: .035 },
  'strike-impact': { type: 'triangle', from: 95, to: 30, duration: .16, volume: .07 },
  confirm: { type: 'sine', from: 620, to: 980, duration: .065, volume: .045 },
  back: { type: 'sine', from: 520, to: 300, duration: .075, volume: .04 },
} as const

export class SoundEffects {
  private context: AudioContext | null = null
  private voices = new Map<SoundCue, OscillatorNode>()
  private createContext: () => AudioContext

  constructor(createContext: () => AudioContext = () => new AudioContext()) {
    this.createContext = createContext
  }

  unlock() {
    try {
      this.context ??= this.createContext()
      if (this.context.state === 'suspended') void this.context.resume().catch(() => {})
    } catch { /* Audio is optional when the browser or device refuses it. */ }
  }

  play(cue: SoundCue) {
    const context = this.context
    if (context?.state !== 'running') return
    try {
      this.voices.get(cue)?.stop()
      this.voices.delete(cue)
      if (this.voices.size >= 4) {
        const oldest = this.voices.keys().next().value!
        this.voices.get(oldest)?.stop()
        this.voices.delete(oldest)
      }
      const sound = sounds[cue]
      const source = context.createOscillator()
      const envelope = context.createGain()
      const start = context.currentTime
      const end = start + sound.duration
      source.type = sound.type
      source.frequency.setValueAtTime(sound.from, start)
      source.frequency.exponentialRampToValueAtTime(sound.to, end)
      envelope.gain.setValueAtTime(.0001, start)
      envelope.gain.linearRampToValueAtTime(sound.volume, start + .008)
      envelope.gain.exponentialRampToValueAtTime(.0001, end)
      source.connect(envelope)
      envelope.connect(context.destination)
      source.onended = () => {
        source.disconnect()
        envelope.disconnect()
        if (this.voices.get(cue) === source) this.voices.delete(cue)
      }
      this.voices.set(cue, source)
      source.start(start)
      source.stop(end)
    } catch { /* A lost audio device must not interrupt an action. */ }
  }

  clear() {
    for (const source of this.voices.values()) {
      try { source.stop() } catch { /* A closed device may already have stopped the voice. */ }
    }
    this.voices.clear()
  }
}
