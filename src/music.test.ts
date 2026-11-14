import * as audio from './music.js'

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message)
}
type MusicTrack = 'battle' | 'world-map' | 'boss'
const api = audio as unknown as {
  BattleMusic: new (createContext?: () => AudioContext, loadAudio?: (track: MusicTrack) => Promise<ArrayBuffer>) => {
    preload(track?: MusicTrack): Promise<void>, unlock(): void, setPlaying(playing: boolean, track?: MusicTrack): void, setEnabled(enabled: boolean): void, setVolume(volume: number): void
  }
}
assert(typeof api.BattleMusic === 'function', 'battle music controller must exist')
const settle = async () => { for (let i = 0; i < 12; i++) await Promise.resolve() }

function harness() {
  const sources: { loop: boolean, buffer: AudioBuffer | null, starts: number, stops: number, disconnects: number }[] = []
  const state = { contexts: 0, fetches: 0, decodes: 0, resumes: 0, gain: 1, status: 'suspended', failFetch: false, failDecode: false, failResume: false, failStart: false, file: null as Promise<ArrayBuffer> | null, decoding: null as Promise<AudioBuffer> | null, files: {} as Partial<Record<MusicTrack, Promise<ArrayBuffer>>>, requests: [] as MusicTrack[] }
  const format = { duration: 64, length: 2822400, numberOfChannels: 2, sampleRate: 44100 }
  const buffer = format as AudioBuffer
  const buffers = { battle: buffer, 'world-map': { ...format, duration: 65 } as AudioBuffer, boss: { ...format, duration: 66 } as AudioBuffer }
  const sizes = { battle: 8, 'world-map': 16, boss: 24 }
  const context = {
    get state() { return state.status },
    destination: {},
    createGain() { return { gain: { get value() { return state.gain }, set value(value: number) { state.gain = value } }, connect() {} } },
    resume() { state.resumes++; if (state.failResume) return Promise.reject(new Error('Autoplay blocked')); state.status = 'running'; return Promise.resolve() },
    suspend() { state.status = 'suspended'; return Promise.resolve() },
    decodeAudioData(file: ArrayBuffer) { state.decodes++; return state.failDecode ? Promise.reject(new Error('Decode failed')) : state.decoding ?? Promise.resolve(file.byteLength === 16 ? buffers['world-map'] : file.byteLength === 24 ? buffers.boss : buffer) },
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
  const music = new api.BattleMusic(() => { state.contexts++; return context }, (track = 'battle') => {
    state.fetches++
    state.requests.push(track)
    return state.failFetch ? Promise.reject(new Error('Network failed')) : state.files[track] ?? state.file ?? Promise.resolve(new ArrayBuffer(sizes[track]))
  })
  return { music, state, sources, buffer, buffers }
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
quietStart.music.setPlaying(true, 'world-map')
quietStart.music.unlock()
await settle()
assert(quietStart.state.gain === .195, 'world-map music must apply its 30% boost to volume chosen before activation')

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

const tracks = harness()
await tracks.music.preload('world-map')
tracks.music.setPlaying(true, 'world-map')
tracks.music.unlock()
await settle()
assert(tracks.state.requests.join() === 'world-map' && tracks.sources[0].buffer === tracks.buffers['world-map'], 'world-map playback must reuse its own preload and decoded buffer')
assert(tracks.state.gain === .65, 'world-map music must start 30% louder than the unchanged .5 battle gain')
tracks.music.setVolume(.4)
assert(Number(tracks.state.gain) === .26, 'live world-map volume must retain its 30% boost')
for (const [track, gain] of [['battle', .2], ['boss', .2], ['world-map', .26], ['boss', .2], ['battle', .2]] as const) {
  const previous = tracks.sources.at(-1)!
  tracks.music.setPlaying(true, track)
  assert(previous.stops === 1 && previous.disconnects === 1, 'a track change must stop and disconnect the previous source synchronously')
  await settle()
  const active = tracks.sources.filter(source => source.starts > 0 && source.stops === 0)
  assert(active.length === 1 && active[0].buffer === tracks.buffers[track] && active[0].loop, `only the selected ${track} buffer must loop`)
  assert(Number(tracks.state.gain) === gain && tracks.state.contexts === 1, `track switches must apply the ${track} gain while preserving the shared context and master volume`)
}
assert(tracks.state.fetches === 3 && tracks.state.decodes === 3, 'every track must download and decode only once across repeated switches')
tracks.music.setEnabled(false)
tracks.music.setPlaying(true, 'world-map')
tracks.music.unlock()
await settle()
assert(tracks.sources.every(source => source.stops === 1), 'changing tracks and activating input must preserve the disabled preference')
tracks.music.setVolume(.6)
assert(Number(tracks.state.gain) === .39 && tracks.sources.every(source => source.stops === 1), 'changing world-map volume must retain its boost without unmuting playback')
tracks.music.setVolume(0)
tracks.music.setEnabled(true)
await settle()
assert(tracks.sources.at(-1)!.buffer === tracks.buffers['world-map'] && Number(tracks.state.gain) === 0, 're-enabling must use the current track and retained zero volume')

const obsolete = harness()
let finishOldTrack!: (value: ArrayBuffer) => void
obsolete.state.files['world-map'] = new Promise(resolve => { finishOldTrack = resolve })
obsolete.music.setPlaying(true, 'world-map')
obsolete.music.unlock()
await settle()
obsolete.music.setPlaying(true, 'boss')
await settle()
finishOldTrack(new ArrayBuffer(16))
await settle()
assert(obsolete.sources.length === 1 && obsolete.sources[0].buffer === obsolete.buffers.boss, 'an obsolete world-map load must never play over the selected boss track')
obsolete.music.setPlaying(true, 'world-map')
obsolete.music.setPlaying(true, 'battle')
obsolete.music.setPlaying(true, 'world-map')
await settle()
assert(obsolete.sources.filter(source => source.stops === 0).length === 1 && obsolete.sources.at(-1)!.buffer === obsolete.buffers['world-map'], 'rapid A-B-A switches must leave exactly the latest track playing')
obsolete.music.setPlaying(false)
await settle()
assert(obsolete.sources.every(source => source.stops === 1), 'returning to a silent screen must stop every track')

const obsoleteFailure = harness()
let rejectOldTrack!: (reason: Error) => void
obsoleteFailure.state.files['world-map'] = new Promise((_resolve, reject) => { rejectOldTrack = reject })
obsoleteFailure.music.setPlaying(true, 'world-map')
obsoleteFailure.music.unlock()
await settle()
obsoleteFailure.music.setPlaying(true, 'boss')
await settle()
rejectOldTrack(new Error('Old track unavailable'))
await settle()
obsoleteFailure.music.setPlaying(false)
obsoleteFailure.music.setPlaying(true, 'boss')
await settle()
assert(obsoleteFailure.sources.at(-1)!.buffer === obsoleteFailure.buffers.boss && obsoleteFailure.state.requests.filter(track => track === 'boss').length === 1, 'an obsolete load failure must not invalidate the selected track cache')

const decoding = harness()
let finishDecode!: (buffer: AudioBuffer) => void
decoding.state.decoding = new Promise(resolve => { finishDecode = resolve })
decoding.music.setPlaying(true, 'boss')
decoding.music.unlock()
await settle()
decoding.state.decoding = null
decoding.music.setPlaying(true, 'world-map')
await settle()
finishDecode(decoding.buffers.boss)
await settle()
assert(decoding.sources.length === 1 && decoding.sources[0].buffer === decoding.buffers['world-map'], 'a late boss decode must not replace the active world-map source')
decoding.music.setPlaying(true, 'boss')
await settle()
assert(decoding.sources.at(-1)!.buffer === decoding.buffers.boss && decoding.state.decodes === 2, 'a late decoded track must remain cached for the next matching screen')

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
