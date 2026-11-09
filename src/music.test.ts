import * as audio from './music.js'

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message)
}
const api = audio as unknown as {
  BattleMusic: new (createContext?: () => AudioContext, loadAudio?: () => Promise<ArrayBuffer>) => {
    preload(): Promise<void>, unlock(): void, setPlaying(playing: boolean): void, setEnabled(enabled: boolean): void, setVolume(volume: number): void
  }
}
assert(typeof api.BattleMusic === 'function', 'battle music controller must exist')
const settle = async () => { for (let i = 0; i < 12; i++) await Promise.resolve() }

function harness() {
  const sources: { loop: boolean, buffer: AudioBuffer | null, starts: number, stops: number, disconnects: number }[] = []
  const state = { contexts: 0, fetches: 0, decodes: 0, resumes: 0, gain: 1, status: 'suspended', failFetch: false, failDecode: false, failResume: false, failStart: false, file: null as Promise<ArrayBuffer> | null }
  const buffer = { duration: 64, length: 2822400, numberOfChannels: 2, sampleRate: 44100 } as AudioBuffer
  const context = {
    get state() { return state.status },
    destination: {},
    createGain() { return { gain: { get value() { return state.gain }, set value(value: number) { state.gain = value } }, connect() {} } },
    resume() { state.resumes++; if (state.failResume) return Promise.reject(new Error('Autoplay blocked')); state.status = 'running'; return Promise.resolve() },
    suspend() { state.status = 'suspended'; return Promise.resolve() },
    decodeAudioData() { state.decodes++; return state.failDecode ? Promise.reject(new Error('Decode failed')) : Promise.resolve(buffer) },
    createBufferSource() {
      const source = {
        loop: false, buffer: null as AudioBuffer | null, starts: 0, stops: 0, disconnects: 0,
        connect() {},
        start() { if (state.failStart) throw new Error('Source failed'); this.starts++ },
        stop() { this.stops++ },
        disconnect() { this.disconnects++ },
      }
      sources.push(source)
      return source
    },
  } as unknown as AudioContext
  const music = new api.BattleMusic(() => { state.contexts++; return context }, () => {
    state.fetches++
    return state.failFetch ? Promise.reject(new Error('Network failed')) : state.file ?? Promise.resolve(new ArrayBuffer(8))
  })
  return { music, state, sources, buffer }
}

const menu = harness()
assert(typeof menu.music.preload === 'function', 'music must support downloading from the menu before user activation')
let finishMenuDownload!: (value: ArrayBuffer) => void
menu.state.file = new Promise((resolve) => { finishMenuDownload = resolve })
const menuDownloads = [menu.music.preload(), menu.music.preload()]
await settle()
assert(menu.state.fetches === 1 && menu.state.contexts === 0 && menu.sources.length === 0, 'concurrent menu preloads must share one download without creating or playing audio')
menu.music.setPlaying(true)
menu.music.unlock()
await settle()
assert(menu.sources.length === 0 && menu.state.fetches === 1, 'activation during preloading must wait for the existing download')
finishMenuDownload(new ArrayBuffer(8))
await Promise.all(menuDownloads)
await settle()
assert(Number(menu.sources.length) === 1 && menu.state.fetches === 1 && menu.state.decodes === 1, 'playback must reuse the menu download and decode it once')
const failedMenu = harness()
failedMenu.state.failFetch = true
await failedMenu.music.preload()
failedMenu.state.failFetch = false
failedMenu.music.setPlaying(true)
failedMenu.music.unlock()
await settle()
assert(failedMenu.state.fetches === 2 && failedMenu.sources.length === 1, 'a failed menu preload must allow playback to retry without an unhandled rejection')

const h = harness()
h.music.setPlaying(true)
await settle()
assert(h.state.contexts === 0 && h.state.fetches === 0, 'initial render must not create audio or download the track before user activation')
h.music.unlock()
h.music.unlock()
await settle()
assert(Number(h.state.contexts) === 1 && Number(h.state.fetches) === 1 && h.state.decodes === 1, 'repeated activation must share one context, fetch and decode')
assert(h.sources.length === 1 && h.sources[0].starts === 1 && h.sources[0].loop && h.sources[0].buffer === h.buffer, 'one real buffer source must loop the decoded track')
assert(h.state.gain > 0 && h.state.gain <= .5, 'music must leave headroom for effects')
h.music.setPlaying(true)
h.music.unlock()
await settle()
assert(h.sources.length === 1, 'ordinary renders and input must not restart or stack music')
h.music.setPlaying(false)
await settle()
assert(h.sources[0].stops === 1 && h.sources[0].disconnects === 1 && h.state.status === 'suspended', 'result, hidden tab or reset must stop/disconnect the source and suspend its context')
h.music.setPlaying(true)
await settle()
assert(Number(h.sources.length) === 2 && h.sources[1].starts === 1 && Number(h.state.fetches) === 1 && h.state.decodes === 1, 'a new battle must restart once while reusing the decoded buffer')
h.music.setEnabled(false)
h.music.setPlaying(false)
h.music.setPlaying(true)
h.music.unlock()
await settle()
assert(h.sources[1].stops === 1 && Number(h.sources.length) === 2, 'music preference must stay disabled across battles and input')
h.music.setEnabled(true)
await settle()
assert(Number(h.sources.length) === 3 && h.sources[2].starts === 1, 're-enabling must resume the active battle')

assert(typeof h.music.setVolume === 'function', 'music must expose global volume control')
h.music.setVolume(.4)
assert(Number(h.state.gain) === .2 && Number(h.sources.length) === 3 && h.sources[2].stops === 0, 'live global volume must change gain without restarting music')
h.music.setVolume(0)
assert(Number(h.state.gain) === 0 && h.sources[2].stops === 0, 'zero global volume must silence music without changing its loop')
h.music.setEnabled(false)
await settle()
h.music.setVolume(.6)
await settle()
assert(Number(h.state.gain) === .3 && Number(h.sources.length) === 3 && Number(h.sources[2].stops) === 1, 'volume changes must not re-enable muted music')
h.music.setEnabled(true)
await settle()
assert(Number(h.state.gain) === .3 && Number(h.sources.length) === 4, 'unmuted music must use the selected volume')
for (const [input, expected] of [[2, .5], [-1, 0], [NaN, 0], [.6, .3], [Infinity, .3]]) {
  h.music.setVolume(input)
  assert(Number(h.state.gain) === expected, `music gain must safely handle ${input}`)
}
const quietStart = harness()
quietStart.music.setVolume(.3)
assert(quietStart.state.contexts === 0, 'setting volume must not initialize audio')
quietStart.music.setPlaying(true)
quietStart.music.unlock()
await settle()
assert(quietStart.state.gain === .15, 'volume chosen before activation must initialize the later gain correctly')

const pending = harness()
let release!: (value: ArrayBuffer) => void
pending.state.file = new Promise((resolve) => { release = resolve })
pending.music.setPlaying(true)
pending.music.unlock()
await settle()
pending.music.setPlaying(false)
release(new ArrayBuffer(8))
await settle()
assert(pending.sources.length === 0, 'a late fetch/decode must not start music after the battle stops')
pending.music.setPlaying(true)
await settle()
assert(Number(pending.sources.length) === 1 && pending.state.fetches === 1, 'a cancelled load may be reused by the next active battle')

for (const failure of ['failFetch', 'failDecode', 'failResume', 'failStart'] as const) {
  const retry = harness()
  retry.state[failure] = true
  retry.music.setPlaying(true)
  retry.music.unlock()
  await settle()
  assert(!retry.sources.some((source) => source.starts > 0), `${failure} must not produce playing music or unhandled errors`)
  retry.state[failure] = false
  retry.music.unlock()
  await settle()
  assert(retry.sources.filter((source) => source.starts > 0).length === 1, `${failure} must allow retry on a later user gesture`)
  if (failure === 'failStart') assert(retry.sources[0].disconnects === 1, 'a failed source must be disconnected')
}
const unavailable = new api.BattleMusic(() => { throw new Error('Web Audio unavailable') })
unavailable.setPlaying(true)
unavailable.unlock()
unavailable.setPlaying(false)
await settle()
console.log('✓ battle music waits for activation, loops once, caches audio, obeys lifecycle/mute, cancels stale loads and retries failures')
