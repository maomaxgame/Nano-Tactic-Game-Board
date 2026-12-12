import * as audio from './sfx.js'

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message)
}
const api = audio as unknown as {
  SoundEffects: new (factory?: (source: string) => HTMLAudioElement) => { preload(): void, unlock(): void, play(cue: audio.SoundCue): void, clear(): void, setVolume(volume: number): void, setEnabled(enabled: boolean): void }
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
const cues: audio.SoundCue[] = ['move', 'shot', 'strike', 'drown', 'shot-impact', 'strike-impact', 'confirm', 'back', 'grenade-launch', 'grenade-impact', 'slash', 'slash-impact', 'shield-impact', 'victory', 'defeat']
sounds.play('move')
assert(clips.length === 0, 'SFX must wait for user activation')
assert(typeof sounds.preload === 'function', 'SFX must support silent preloading from the main menu')
sounds.preload()
sounds.preload()
sounds.play('move')
assert(Number(clips.length) === 15 && clips.some(({ src }) => new URL(src).pathname.endsWith('/shield-impact.mp3')) && clips.every((clip) => clip.preload === 'auto' && clip.plays === 0 && clip.paused), 'menu preloading must start every clip, including shield impact, without playing')
sounds.unlock()
assert(Number(clips.length) === 15 && new Set(clips.map(({ src }) => src)).size === 15 && clips.every(({ src }) => new URL(src).pathname.endsWith('.mp3')), 'each action and outcome must preload a distinct real MP3')
assert(clips.every(({ muted, preload }) => muted && preload === 'auto'), 'unlock must prime native media silently inside input gesture')
await Promise.resolve()
assert(clips.every(({ muted, paused, volume }) => !muted && paused && volume > 0 && volume <= .5), 'primed clips must be paused, audible and bounded for gameplay')
sounds.unlock()
assert(Number(clips.length) === 15, 'later inputs must reuse cached clips')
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
let audioUnavailable = true
let recoveredClips = 0
const recoverable = new api.SoundEffects((src) => {
  if (audioUnavailable) throw new Error('Audio temporarily unavailable')
  recoveredClips++
  return { ...clips[0], src, play: () => Promise.resolve() } as unknown as HTMLAudioElement
})
recoverable.preload()
recoverable.unlock()
audioUnavailable = false
recoverable.unlock()
assert(recoveredClips === 15, 'unavailable audio during menu loading or activation must allow a later gesture to retry')
const pending = new api.SoundEffects((src) => {
  const clip = clips[0]
  return { ...clip, src, play: () => Promise.reject(new Error('Decode unavailable')) } as unknown as HTMLAudioElement
})
pending.unlock()
pending.clear()
await Promise.resolve()
console.log('✓ fifteen native MP3 clips including Cutter and outcomes prime silently, replay, bound overlap, cancel on reset and tolerate playback failures')

assert(typeof sounds.setVolume === 'function' && typeof sounds.setEnabled === 'function', 'SFX must expose volume and mute controls')
const optionClips: typeof clips = []
const options = new api.SoundEffects((src) => {
  const clip = { ...clips[0], src, paused: true, currentTime: 0, plays: 0, pauses: 0, onended: null, onerror: null }
  optionClips.push(clip)
  return clip as unknown as HTMLAudioElement
})
options.setVolume(.4)
options.setEnabled(false)
options.unlock()
await Promise.resolve()
assert(optionClips.every((clip) => clip.volume === .2 && clip.paused), 'volume set before activation must apply to silently primed effects')
const primePlays = optionClips.reduce((sum, clip) => sum + clip.plays, 0)
options.play('shot')
assert(optionClips.reduce((sum, clip) => sum + clip.plays, 0) === primePlays, 'disabled effects must not issue play requests')
options.setEnabled(true)
options.play('shot')
const active = optionClips.find((clip) => !clip.paused)!
assert(active?.volume === .2, 're-enabling must allow a new cue at the selected volume')
options.setVolume(.8)
assert(!active.paused && Number(active.volume) === .4 && optionClips.every((clip) => clip.volume === .4), 'live volume must update active and future effects')
options.setEnabled(false)
assert(optionClips.every((clip) => clip.paused && clip.currentTime === 0), 'SFX mute must immediately cancel every playing cue')
options.setVolume(.6)
options.clear()
options.unlock()
options.play('confirm')
assert(optionClips.every((clip) => clip.paused && clip.volume === .3), 'volume and reset must not re-enable disabled effects')
options.setEnabled(true)
options.play('confirm')
assert(optionClips.some((clip) => !clip.paused && clip.volume === .3), 'new cues must retain volume after reset')
for (const [input, expected] of [[0, 0], [2, .5], [-1, 0], [NaN, 0], [.6, .3], [Infinity, .3]]) {
  options.setVolume(input)
  assert(optionClips.every((clip) => clip.volume === expected), `SFX volume must safely handle ${input}`)
}

let finishPrime!: () => void
const delayedPrime = new Promise<void>((resolve) => { finishPrime = resolve })
const delayedClips: typeof clips = []
const delayed = new api.SoundEffects((src) => {
  const clip = { ...clips[0], src, paused: true, onended: null, onerror: null, play() { this.paused = false; return delayedPrime } }
  delayedClips.push(clip)
  return clip as unknown as HTMLAudioElement
})
delayed.unlock()
delayed.setVolume(.2)
delayed.setEnabled(false)
finishPrime()
await Promise.resolve()
assert(delayedClips.every((clip) => clip.paused && clip.volume === .1), 'late priming must not bypass a newer mute or volume choice')
delayed.play('shot')
assert(delayedClips.every((clip) => clip.paused), 'effects must remain muted after priming completes')
console.log('✓ global SFX level applies before activation and live; independent mute cancels cues and survives reset/late priming')

for (const cue of ['victory', 'defeat'] as const) {
  options.setVolume(.6)
  options.setEnabled(true)
  options.clear()
  options.play(cue)
  const outcome = optionClips.find((clip) => new URL(clip.src).pathname.endsWith(`/${cue}.mp3`))!
  assert(!outcome.paused && outcome.volume === .3, `${cue}: outcome must use the selected effects volume`)
  options.setEnabled(false)
  assert(outcome.paused && outcome.currentTime === 0, `${cue}: mute must cancel the outcome`)
  const plays = outcome.plays
  options.setEnabled(true)
  assert(outcome.plays === plays && outcome.paused, `${cue}: re-enable must not replay an old outcome`)
  options.play(cue)
  options.clear()
  assert(outcome.paused && outcome.currentTime === 0, `${cue}: restart must stop and rewind the outcome`)
}
console.log('✓ victory and defeat use the effects controls, cancel on mute/reset and never replay on re-enable')
