const musicFiles = {
  battle: new URL('./assets/music/battle-bgm.mp3?no-inline', import.meta.url).href,
  'world-map': new URL('./assets/music/menu-map-monde-bgm-v1.mp3?no-inline', import.meta.url).href,
  boss: new URL('./assets/music/battle-boss-bgm-v1.mp3?no-inline', import.meta.url).href,
}

export type MusicTrack = keyof typeof musicFiles

export class BattleMusic {
  private context: AudioContext | null = null
  private gain: GainNode | null = null
  private track: MusicTrack = 'battle'
  private tracks = new Map<MusicTrack, {
    buffer: AudioBuffer | null, file: Promise<ArrayBuffer> | null, loading: Promise<AudioBuffer> | null
  }>()
  private source: AudioBufferSourceNode | null = null
  private unlocked = false
  private playing = false
  private enabled = true
  private volume = 1
  private createContext: () => AudioContext
  private loadAudio: (track: MusicTrack) => Promise<ArrayBuffer>

  constructor(
    createContext: () => AudioContext = () => new AudioContext(),
    loadAudio: (track: MusicTrack) => Promise<ArrayBuffer> = async (track) => {
      const response = await fetch(musicFiles[track])
      if (!response.ok) throw new Error(`Music request failed: ${response.status}`)
      return response.arrayBuffer()
    },
  ) {
    this.createContext = createContext
    this.loadAudio = loadAudio
  }

  private getAudio(track: MusicTrack) {
    let audio = this.tracks.get(track)
    if (!audio) {
      audio = { buffer: null, file: null, loading: null }
      this.tracks.set(track, audio)
    }
    return audio
  }

  async preload(track: MusicTrack = 'battle') {
    const audio = this.getAudio(track)
    try { await (audio.file ??= this.loadAudio(track)) }
    catch { audio.file = null }
  }

  unlock() {
    this.unlocked = true
    void this.update()
  }

  setPlaying(playing: boolean, track: MusicTrack = 'battle') {
    if (this.track !== track) {
      this.stopSource()
      this.track = track
      this.setVolume(this.volume)
    }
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
    if (this.gain) this.gain.gain.value = (this.track === 'world-map' ? .65 : .5) * this.volume
  }

  private stopSource() {
    const source = this.source
    this.source = null
    try {
      source?.stop()
      source?.disconnect()
    } catch { /* An unavailable source must not interrupt the game. */ }
  }

  private async update() {
    if (!this.playing || !this.enabled) {
      this.stopSource()
      try { await this.context?.suspend() } catch { /* Suspending unavailable audio is harmless. */ }
      return
    }
    if (!this.unlocked || this.source && this.context?.state === 'running') return
    const track = this.track
    const audio = this.getAudio(track)
    try {
      if (!this.context) {
        const context = this.createContext()
        const gain = context.createGain()
        gain.connect(context.destination)
        this.context = context
        this.gain = gain
        this.setVolume(this.volume)
      }
      const context = this.context
      await context.resume()
      if (!this.playing || !this.enabled || track !== this.track || context.state !== 'running') return
      const buffer = audio.buffer ?? await (audio.loading ??= (audio.file ??= this.loadAudio(track)).then((file) => context.decodeAudioData(file.slice(0))))
      audio.buffer = buffer
      if (!this.playing || !this.enabled || track !== this.track || this.source || context.state !== 'running') return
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
      audio.loading = null
      audio.file = null
    }
  }
}
