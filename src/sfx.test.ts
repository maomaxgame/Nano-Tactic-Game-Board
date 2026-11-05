import * as audio from './sfx.js'

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message)
}
const api = audio as unknown as {
  SoundEffects: new (factory?: (source: string) => HTMLAudioElement) => { unlock(): void, play(cue: audio.SoundCue): void, clear(): void }
}
const clips: { src: string, preload: string, muted: boolean, volume: number, currentTime: number, paused: boolean, ended: boolean, plays: number, pauses: number, onended: (() => void) | null, onerror: (() => void) | null, play(): Promise<void>, pause(): void, load(): void }[] = []
let rejectPlay = false
const sounds = new api.SoundEffects((src) => {
  const clip = {
    src, preload: '', muted: false, volume: 1, currentTime: 0, paused: true, ended: false, plays: 0, pauses: 0,
    onended: null as (() => void) | null, onerror: null as (() => void) | null,
    play() { this.plays++; this.paused = false; this.ended = false; return rejectPlay ? Promise.reject(new Error('Playback blocked')) : Promise.resolve() },
    pause() { this.pauses++; this.paused = true },
    load() {},
  }
  clips.push(clip)
  return clip as unknown as HTMLAudioElement
})
const cues: audio.SoundCue[] = ['move', 'shot', 'strike', 'drown', 'shot-impact', 'strike-impact', 'confirm', 'back', 'grenade-launch', 'grenade-impact']
sounds.play('move')
assert(clips.length === 0, 'SFX must wait for user activation')
sounds.unlock()
assert(Number(clips.length) === 10 && new Set(clips.map(({ src }) => src)).size === 10 && clips.every(({ src }) => new URL(src).pathname.endsWith('.mp3')), 'each action including grenade launch and impact must preload a distinct real MP3')
assert(clips.every(({ muted, preload }) => muted && preload === 'auto'), 'unlock must prime native media silently inside input gesture')
await Promise.resolve()
assert(clips.every(({ muted, paused, volume }) => !muted && paused && volume > 0 && volume <= .5), 'primed clips must be paused, audible and bounded for gameplay')
sounds.unlock()
assert(Number(clips.length) === 10, 'later inputs must reuse cached clips')
for (const cue of cues) sounds.play(cue)
assert(clips.filter(({ paused }) => !paused).length === 4, 'SFX overlap must remain bounded to four voices')
const back = clips.find(({ src }) => new URL(src).pathname.endsWith('/back.mp3'))!
back.currentTime = .05
const before = back.pauses
sounds.play('back')
assert(back.currentTime === 0 && back.pauses > before && !back.paused, 'repeat cue must restart same native clip without stacking it')
back.ended = true
back.paused = true
back.onended?.()
sounds.play('move')
assert(!clips[0].paused, 'a completed clip must free its active voice')
sounds.clear()
assert(clips.every(({ paused, currentTime }) => paused && currentTime === 0), 'restart must stop and rewind every pending/playing MP3')
rejectPlay = true
sounds.play('shot')
await Promise.resolve()
rejectPlay = false
sounds.play('shot')
assert(!clips[1].paused, 'autoplay rejection must allow retry on later input')
sounds.clear()
const unavailable = new api.SoundEffects(() => { throw new Error('Audio unavailable') })
unavailable.unlock()
unavailable.play('confirm')
unavailable.clear()
const pending = new api.SoundEffects((src) => {
  const clip = clips[0]
  return { ...clip, src, play: () => Promise.reject(new Error('Decode unavailable')) } as unknown as HTMLAudioElement
})
pending.unlock()
pending.clear()
await Promise.resolve()
console.log('✓ ten native MP3 clips including grenades prime silently, replay, bound overlap, cancel on reset and tolerate playback failures')
