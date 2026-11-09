const musicFile = new URL('./assets/music/battle-bgm.mp3?no-inline', import.meta.url).href

export class BattleMusic {
  private context: AudioContext | null = null
  private gain: GainNode | null = null
  private buffer: AudioBuffer | null = null
  private file: Promise<ArrayBuffer> | null = null
  private loading: Promise<AudioBuffer> | null = null
  private source: AudioBufferSourceNode | null = null
  private unlocked = false
  private playing = false
  private enabled = true
  private volume = 1
  private createContext: () => AudioContext
  private loadAudio: () => Promise<ArrayBuffer>

  constructor(
    createContext: () => AudioContext = () => new AudioContext(),
    loadAudio: () => Promise<ArrayBuffer> = async () => {
      const response = await fetch(musicFile)
      if (!response.ok) throw new Error(`Music request failed: ${response.status}`)
      return response.arrayBuffer()
    },
  ) {
    this.createContext = createContext
    this.loadAudio = loadAudio
  }

  async preload() {
    try { await (this.file ??= this.loadAudio()) }
    catch { this.file = null }
  }

  unlock() {
    this.unlocked = true
    void this.update()
  }

  setPlaying(playing: boolean) {
    this.playing = playing
    void this.update()
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled
    void this.update()
  }

  setVolume(volume: number) {
    if (!Number.isFinite(volume)) return
    this.volume = Math.max(0, Math.min(1, volume))
    if (this.gain) this.gain.gain.value = .5 * this.volume
  }

  private async update() {
    if (!this.playing || !this.enabled) {
      const source = this.source
      this.source = null
      try {
        source?.stop()
        source?.disconnect()
      } catch { /* An unavailable source must not interrupt the game. */ }
      try { await this.context?.suspend() } catch { /* Suspending unavailable audio is harmless. */ }
      return
    }
    if (!this.unlocked || this.source && this.context?.state === 'running') return
    try {
      if (!this.context) {
        const context = this.createContext()
        const gain = context.createGain()
        gain.gain.value = .5 * this.volume
        gain.connect(context.destination)
        this.context = context
        this.gain = gain
      }
      const context = this.context
      await context.resume()
      if (!this.playing || !this.enabled || context.state !== 'running') return
      const buffer = this.buffer ?? await (this.loading ??= (this.file ??= this.loadAudio()).then((file) => context.decodeAudioData(file.slice(0))))
      this.buffer = buffer
      if (!this.playing || !this.enabled || this.source || context.state !== 'running') return
      const source = context.createBufferSource()
      source.buffer = buffer
      source.loop = true
      source.connect(this.gain!)
      try { source.start() } catch (error) {
        source.disconnect()
        throw error
      }
      this.source = source
    } catch {
      // Retry failed loading or playback on the next input without blocking combat.
      this.loading = null
      this.file = null
    }
  }
}
