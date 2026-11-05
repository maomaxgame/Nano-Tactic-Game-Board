import * as audio from './sfx.js'

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

type Cue = 'move' | 'shot' | 'strike' | 'drown' | 'shot-impact' | 'strike-impact' | 'confirm' | 'back'
const api = audio as unknown as {
  SoundEffects?: new (factory?: () => AudioContext) => { unlock(): void, play(cue: Cue): void, clear(): void }
}
assert(typeof api.SoundEffects === 'function', 'SoundEffects must provide safe short action audio')

const voices: { type: string, frequency: number[], gain: number[], starts: number[], stops: number[], disconnects: number, onended: (() => void) | null }[] = []
let resumes = 0
let state = 'running'
const context = {
  currentTime: 10, destination: {},
  get state() { return state },
  resume: () => { resumes++; return Promise.resolve() },
  createOscillator: () => {
    const voice = { type: 'sine', frequency: [] as number[], gain: [] as number[], starts: [] as number[], stops: [] as number[], disconnects: 0, onended: null as (() => void) | null }
    voices.push(voice)
    return {
      get type() { return voice.type }, set type(value: string) { voice.type = value },
      frequency: { setValueAtTime: (value: number) => voice.frequency.push(value), exponentialRampToValueAtTime: (value: number) => voice.frequency.push(value) },
      connect: () => {}, disconnect: () => { voice.disconnects++ },
      start: (time: number) => voice.starts.push(time), stop: (time = 10) => voice.stops.push(time),
      get onended() { return voice.onended }, set onended(value: (() => void) | null) { voice.onended = value },
    }
  },
  createGain: () => {
    const voice = voices.at(-1)!
    return {
      gain: { setValueAtTime: (value: number) => voice.gain.push(value), linearRampToValueAtTime: (value: number) => voice.gain.push(value), exponentialRampToValueAtTime: (value: number) => voice.gain.push(value) },
      connect: () => {}, disconnect: () => { voice.disconnects++ },
    }
  },
} as unknown as AudioContext

let factories = 0
const sounds = new api.SoundEffects(() => { factories++; return context })
sounds.play('move')
assert(factories === 0 && voices.length === 0, 'audio must remain silent before user-gesture unlock')
sounds.unlock()
sounds.unlock()
const cues: Cue[] = ['move', 'shot', 'strike', 'drown', 'shot-impact', 'strike-impact', 'confirm', 'back']
for (const cue of cues) sounds.play(cue)
assert(Number(factories) === 1 && Number(voices.length) === 8, 'one context must serve every distinct action cue')
assert(new Set(voices.map((voice) => `${voice.type}:${voice.frequency.join(',')}:${voice.stops[0]}`)).size === 8, 'all eight cues need distinct sound profiles')
assert(voices.every((voice) => voice.starts[0] === 10 && voice.stops[0] > 10 && voice.stops[0] <= 10.35 && Math.max(...voice.gain) <= .1), 'SFX must start immediately with short quiet envelopes')
assert(voices.filter((voice) => voice.stops.at(-1)! > 10).length <= 4, 'chained actions must not build up excessive simultaneous sounds')
sounds.clear()
assert(voices.every((voice) => voice.stops.at(-1) === 10), 'reset must stop every active sound immediately')
voices.forEach((voice) => voice.onended?.())
assert(voices.every((voice) => voice.disconnects === 2), 'finished voices must release source and gain nodes')
const count = voices.length
state = 'suspended'
sounds.unlock()
sounds.play('shot')
assert(voices.length === count && resumes > 0, 'suspended audio must resume from input without queuing stale sounds')
state = 'running'
sounds.play('shot')
sounds.play('shot')
assert(voices.at(-2)!.stops.at(-1) === 10, 'repeated identical cues must replace the previous voice')
sounds.clear()

const unavailable = new api.SoundEffects(() => { throw new Error('audio unavailable') })
unavailable.unlock()
unavailable.play('confirm')
unavailable.clear()
const rejected = new api.SoundEffects(() => ({ state: 'suspended', resume: () => Promise.reject(new Error('blocked')) }) as unknown as AudioContext)
rejected.unlock()
rejected.play('confirm')
await Promise.resolve()
const broken = new api.SoundEffects(() => ({ state: 'running', createOscillator: () => { throw new Error('device lost') } }) as unknown as AudioContext)
broken.unlock()
broken.play('shot')
broken.clear()
console.log('✓ eight short distinct cues unlock safely, bound overlap, release voices, cancel on reset and tolerate unavailable audio')
