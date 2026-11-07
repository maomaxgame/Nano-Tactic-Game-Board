import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// Original orchestral score. The reference soundtrack is never sampled or read.
const sampleRate = 44100
const bpm = 130
const bars = 32
const beats = bars * 4
const frames = Math.round(beats * 60 / bpm * sampleRate)
const ticksPerBeat = 480
const scratch = fileURLToPath(new URL('../.superpowers/orchestra-render/', import.meta.url))
const bank = resolve(process.argv[2] ?? fileURLToPath(new URL('../.superpowers/instruments/GeneralUser-GS.sf2', import.meta.url)))
assert.ok(existsSync(bank), 'GeneralUser GS 2.0.3 is required for offline rendering; see docs/audio/battle-bgm.md')
const bankHash = createHash('sha256').update(readFileSync(bank)).digest('hex')
assert.equal(bankHash, '9575028c7a1f589f5770fccc8cff2734566af40cd26ed836944e9a5152688cfe', 'Use the documented GeneralUser GS 2.0.3 instrument bank')
mkdirSync(scratch, { recursive: true })

function variableLength(value) {
  assert.ok(Number.isInteger(value) && value >= 0 && value <= 0x0fffffff)
  const bytes = [value & 127]
  while (value >>= 7) bytes.unshift((value & 127) | 128)
  return Buffer.from(bytes)
}
for (const [value, hex] of [[0, '00'], [127, '7f'], [128, '8100'], [16383, 'ff7f'], [0x0fffffff, 'ffffff7f']]) {
  assert.equal(variableLength(value).toString('hex'), hex)
}
const events = []
const event = (tick, data) => events.push({ tick, data: Buffer.from(data), order: events.length })
const tempo = Math.round(60_000_000 / bpm)
event(0, [255, 81, 3, tempo >> 16 & 255, tempo >> 8 & 255, tempo & 255])
event(0, [255, 88, 4, 4, 2, 24, 8])
// GM acoustic programs: ensemble, violin, cello, bass, horn, trumpet, timpani, oboe, harp; orchestral kit on channel 10.
for (const [channel, program, volume, pan] of [
  [0, 48, 68, 42], [1, 40, 86, 33], [2, 42, 92, 78], [3, 43, 76, 70],
  [4, 60, 95, 77], [5, 56, 76, 47], [6, 47, 98, 72], [7, 68, 68, 55],
  [8, 46, 55, 38], [9, 48, 94, 64],
]) {
  event(0, [192 + channel, program])
  for (const [controller, value] of [[7, volume], [10, pan], [91, 32], [93, 0]]) event(0, [176 + channel, controller, value])
}
let randomState = 20261107
function variation() {
  randomState ^= randomState << 13
  randomState ^= randomState >>> 17
  randomState ^= randomState << 5
  return (randomState >>> 0) / 4294967296
}
function note(channel, key, beat, length, velocity) {
  assert.ok(channel >= 0 && channel < 16 && key >= 0 && key < 128 && length > 0 && beat >= 0)
  const tick = Math.max(0, Math.round(beat * ticksPerBeat) + Math.round((variation() - .5) * 4))
  const strength = Math.max(1, Math.min(127, Math.round(velocity + (variation() - .5) * 7)))
  event(tick, [144 + channel, key, strength])
  event(tick + Math.round(length * ticksPerBeat), [128 + channel, key, 0])
}
const roots = [36, 36, 32, 32, 29, 29, 31, 31]
const chords = [[48, 55, 60, 63], [44, 51, 56, 60], [41, 48, 53, 56], [43, 50, 53, 59]]
const motor = [0, 7, 12, 7, 3, 7, 12, 7, 0, 7, 12, 7, 3, 7, 10, 7]
const phrases = [
  [[0, 60, 1.5], [2, 67, .7], [3, 63, .7], [4, 72, 1.5], [6, 70, .7], [8, 68, 2.5], [12, 67, 1.5], [16, 65, 1.5], [18, 68, .7], [20, 72, 2], [24, 62, 1.5], [26, 65, .7], [28, 67, 2.5]],
  [[0, 67, 1.5], [2, 72, .7], [4, 75, 2.5], [8, 72, 1.5], [10, 68, .7], [12, 67, 2], [16, 65, 1.5], [18, 68, .7], [20, 72, 2], [24, 74, 1.5], [26, 71, .7], [28, 67, 2]],
  [[0, 72, 1.5], [2, 75, .7], [3, 77, .7], [4, 79, 2], [8, 80, 1.5], [10, 79, .7], [12, 75, 2], [16, 77, 1.5], [18, 75, .7], [20, 72, 2], [24, 74, 1.5], [26, 71, .7], [28, 79, 2]],
  [[0, 72, 1.5], [2, 67, .7], [4, 75, 1.5], [6, 72, .7], [8, 68, 1.5], [10, 72, .7], [12, 75, 2], [16, 77, 1.5], [18, 75, .7], [20, 72, 2], [24, 74, 1.5], [26, 71, .7], [28, 67, 2]],
]
// Three performances warm instrument releases and room ambience before taking the middle cycle.
for (let repeat = 0; repeat < 3; repeat++) {
  randomState = 20261107
  const origin = repeat * beats
  for (let bar = 0; bar < bars; bar++) {
    const beat = origin + bar * 4
    const section = Math.floor(bar / 8), position = bar % 8
    const intensity = [1, .78, 1.2, .98][section]
    const root = roots[position]
    if (position % 2 === 0) for (const key of chords[Math.floor(position / 2)]) note(0, key, beat, 7.65, 66 * intensity)
    for (let step = 0; step < 16; step++) {
      let interval = motor[step]
      if (position >= 6 && interval === 3) interval = 4
      note(1, root + 24 + interval, beat + step / 4, .19, (step % 4 === 0 ? 92 : step % 2 ? 60 : 77) * intensity)
    }
    for (let step = 0; step < 8; step++) note(2, root + 12 + (step % 4 === 3 ? 7 : 0), beat + step / 2, .38, (step % 2 ? 70 : 88) * intensity)
    note(3, root, beat, 1.75, 85 * intensity)
    note(3, root, beat + 2, 1.6, 78 * intensity)
    for (const offset of [0, 1.5, 2, 3.5]) note(9, 35, beat + offset, .35, (offset === 0 ? 101 : 78) * intensity)
    for (const offset of [1, 3]) note(9, 38, beat + offset, .25, 87 * intensity)
    note(6, root + 12, beat, .8, 78 * intensity)
    note(6, root + 19, beat + 2.5, .5, 62 * intensity)
    if (position === 0 || position === 4) note(9, 49, beat, 2.5, 65 * intensity)
    if (position === 3 || position === 7) for (const [offset, key] of [[3, root + 19], [3.5, root + 15], [3.75, root + 12]]) note(6, key, beat + offset, .22, 82 * intensity)
    if (position % 2 === 0) for (let step = 0; step < 4; step++) note(8, chords[Math.floor(position / 2)][step] + 12, beat + step * .125, .8, 57 * intensity)
  }
  for (const [section, phrase] of phrases.entries()) for (const [beat, key, length] of phrase) {
    const onset = origin + section * 32 + beat
    note(4, section === 2 ? key - 12 : key, onset, length, [91, 76, 106, 94][section])
    if (section === 0 || section === 2 || section === 3) note(5, key, onset, length * .92, [66, 0, 90, 71][section])
    if (section === 1) note(7, key + 12, onset + .5, Math.min(length, 1), 68)
  }
}
event((3 * beats + 4) * ticksPerBeat, [255, 47, 0])
events.sort((a, b) => a.tick - b.tick || a.order - b.order)
let previousTick = 0
const track = Buffer.concat(events.flatMap(({ tick, data }) => {
  const delta = variableLength(tick - previousTick)
  previousTick = tick
  return [delta, data]
}))
const header = Buffer.alloc(14)
header.write('MThd')
header.writeUInt32BE(6, 4)
header.writeUInt16BE(1, 10)
header.writeUInt16BE(ticksPerBeat, 12)
const trackHeader = Buffer.alloc(8)
trackHeader.write('MTrk')
trackHeader.writeUInt32BE(track.length, 4)
const midi = `${scratch}battle-score.mid`
writeFileSync(midi, Buffer.concat([header, trackHeader, track]))
const wav = `${scratch}orchestra.wav`
const performance = spawnSync('fluidsynth', ['-niq', '-r', String(sampleRate), '-g', '.4', '-C', '0', '-R', '1',
  '-o', 'synth.reverb.room-size=.64', '-o', 'synth.reverb.damp=.35', '-o', 'synth.reverb.width=70',
  '-o', 'synth.reverb.level=.28', '-o', 'synth.polyphony=512', '-T', 'wav', '-O', 'float', '-F', wav, bank, midi], { maxBuffer: 1024 * 1024 })
if (performance.error) throw performance.error
assert.equal(performance.status, 0, performance.stderr.toString())
assert.ok(!/instrument not found/i.test(performance.stderr.toString()), performance.stderr.toString())
const decoded = spawnSync('ffmpeg', ['-v', 'error', '-i', wav, '-ar', String(sampleRate), '-ac', '2', '-f', 'f32le', '-'], { maxBuffer: 128 * 1024 * 1024 })
assert.equal(decoded.status, 0, decoded.stderr.toString())
const rendered = new Float32Array(decoded.stdout.buffer, decoded.stdout.byteOffset, decoded.stdout.length / 4)
const stereo = rendered.slice(frames * 2, frames * 4)
const blendFrames = Math.round(.04 * sampleRate)
assert.ok(rendered.length >= frames * 4 + blendFrames * 2 && stereo.length === frames * 2, 'rendered performance is shorter than the loop')
// Continue the next downbeat into the opening, feathering its sample-phase difference without a timing gap.
for (let i = 0; i < blendFrames; i++) for (let channel = 0; channel < 2; channel++) {
  const blend = i / (blendFrames - 1)
  stereo[i * 2 + channel] = rendered[frames * 4 + i * 2 + channel] * (1 - blend) + stereo[i * 2 + channel] * blend
}
let peak = 0
for (const sample of stereo) {
  assert.ok(Number.isFinite(sample))
  peak = Math.max(peak, Math.abs(sample))
}
assert.ok(peak > 0)
const gain = 10 ** (-5.5 / 20) / peak
for (let i = 0; i < stereo.length; i++) stereo[i] *= gain
const destination = fileURLToPath(new URL('../src/assets/music/battle-bgm.mp3', import.meta.url))
const temporary = `${destination}.tmp.mp3`
try {
  const encoded = spawnSync('ffmpeg', ['-v', 'error', '-nostdin', '-y', '-f', 'f32le', '-ar', String(sampleRate), '-ac', '2', '-i', 'pipe:0',
    '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '128k', '-write_xing', '1', '-id3v2_version', '3',
    '-metadata', 'title=Iron Resolve: Orchestra', '-metadata', `bpm=${bpm}`, '-metadata', `comment=Original acoustic orchestral score; ${bpm} BPM; ${bars} bars; GeneralUser GS 2.0.3`, temporary],
  { input: Buffer.from(stereo.buffer), maxBuffer: 1024 * 1024 })
  if (encoded.error) throw encoded.error
  assert.equal(encoded.status, 0, encoded.stderr.toString())
  renameSync(temporary, destination)
} finally { rmSync(temporary, { force: true }) }
const result = readFileSync(destination)
console.log(JSON.stringify({ title: 'Iron Resolve: Orchestra', bpm, bars, seconds: frames / sampleRate, frames, sampleRate, channels: 2, bitrate: 128000,
  bytes: result.length, sha256: createHash('sha256').update(result).digest('hex'), bankHash, midi }, null, 2))
