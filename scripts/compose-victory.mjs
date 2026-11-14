import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

// Same instrument bank and pulse as the boss reference; an original A-major resolution.
const rate = 44100, seconds = 3, bpm = 144, ticks = 480
const scratch = fileURLToPath(new URL('../.superpowers/victory-render/', import.meta.url))
const bank = fileURLToPath(new URL('../.superpowers/instruments/GeneralUser-GS.sf2', import.meta.url))
assert.equal(createHash('sha256').update(readFileSync(bank)).digest('hex'),
  '9575028c7a1f589f5770fccc8cff2734566af40cd26ed836944e9a5152688cfe', 'Use GeneralUser GS 2.0.3, as documented in docs/audio/battle-bgm.md')
mkdirSync(scratch, { recursive: true })

function variableLength(value) {
  assert.ok(Number.isInteger(value) && value >= 0 && value <= 0x0fffffff)
  const bytes = [value & 127]
  while (value >>= 7) bytes.unshift((value & 127) | 128)
  return Buffer.from(bytes)
}
for (const [value, hex] of [[0, '00'], [127, '7f'], [128, '8100'], [16383, 'ff7f']]) {
  assert.equal(variableLength(value).toString('hex'), hex)
}
const events = []
const event = (tick, data) => events.push({ tick, data: Buffer.from(data), order: events.length })
const tempo = Math.round(60_000_000 / bpm)
event(0, [255, 81, 3, tempo >> 16 & 255, tempo >> 8 & 255, tempo & 255])
// Strings, electric piano, harp, synth strings, timpani and orchestral kit; no brass lead.
for (const [channel, program, volume, pan] of [
  [0, 48, 68, 42], [1, 5, 100, 60], [2, 46, 65, 88],
  [3, 50, 50, 76], [4, 47, 78, 64], [9, 48, 70, 64],
]) {
  event(0, [192 + channel, program])
  for (const [controller, value] of [[7, volume], [10, pan], [91, 30], [93, 0]]) event(0, [176 + channel, controller, value])
}
function note(channel, key, beat, length, velocity) {
  assert.ok(Number.isInteger(key) && key >= 0 && key < 128 && beat >= 0 && length > 0)
  assert.ok((beat + length) * 60 / bpm < seconds, 'score must resolve before the three-second tail')
  event(Math.round(beat * ticks), [144 + channel, key, velocity])
  event(Math.round((beat + length) * ticks), [128 + channel, key, 0])
}
for (const [beat, key, length] of [[0, 76, .35], [.5, 81, .35], [1, 85, .35], [1.5, 88, .35],
  [2, 86, .35], [2.5, 88, .35], [3, 92, .35], [3.5, 95, .35], [4, 93, 2.4]]) {
  note(1, key, beat, length, beat === 4 ? 110 : 95)
}
for (const [beat, chord, length] of [[0, [57, 61, 64], 1.7], [2, [52, 59, 62, 68], 1.7], [4, [57, 61, 64, 71], 2.5]]) {
  for (const key of chord) {
    note(0, key, beat, length, 80)
    note(3, key + 12, beat, length, 65)
  }
  for (let step = 0; step < 8; step++) note(2, chord[step % chord.length] + 24, beat + step / 4, .35, 72)
}
for (const beat of [0, 1, 2, 3, 4]) {
  note(4, beat < 2 || beat === 4 ? 45 : 40, beat, .35, beat === 4 ? 95 : 75)
  note(9, 36, beat, .15, beat === 4 ? 95 : 65)
}
for (const beat of [3.25, 3.5, 3.75]) note(9, 38, beat, .12, 60 + (beat - 3) * 30)
note(9, 49, 4, 2, 65)
event(Math.round(seconds * bpm / 60 * ticks), [255, 47, 0])
events.sort((a, b) => a.tick - b.tick || a.order - b.order)
let previous = 0
const track = Buffer.concat(events.flatMap(({ tick, data }) => {
  const delta = variableLength(tick - previous)
  previous = tick
  return [delta, data]
}))
const header = Buffer.alloc(14), trackHeader = Buffer.alloc(8)
header.write('MThd')
header.writeUInt32BE(6, 4)
header.writeUInt16BE(1, 10)
header.writeUInt16BE(ticks, 12)
trackHeader.write('MTrk')
trackHeader.writeUInt32BE(track.length, 4)
const midi = `${scratch}victory.mid`, wav = `${scratch}victory.wav`
writeFileSync(midi, Buffer.concat([header, trackHeader, track]))
const rendered = spawnSync('fluidsynth', ['-niq', '-r', String(rate), '-g', '.4', '-C', '0', '-R', '1',
  '-o', 'synth.reverb.room-size=.6', '-o', 'synth.reverb.damp=.35', '-o', 'synth.reverb.width=70',
  '-o', 'synth.reverb.level=.2', '-T', 'wav', '-O', 'float', '-F', wav, bank, midi], { maxBuffer: 1024 * 1024 })
assert.equal(rendered.status, 0, rendered.error?.message ?? rendered.stderr.toString())
assert.ok(!/instrument not found/i.test(rendered.stderr.toString()), rendered.stderr.toString())
const decoded = spawnSync('ffmpeg', ['-v', 'error', '-i', wav, '-t', String(seconds), '-ar', String(rate), '-ac', '2', '-f', 'f32le', '-'], { maxBuffer: 2 * 1024 * 1024 })
assert.equal(decoded.status, 0, decoded.error?.message ?? decoded.stderr.toString())
const stereo = new Float32Array(decoded.stdout.buffer, decoded.stdout.byteOffset, decoded.stdout.length / 4)
assert.equal(stereo.length, seconds * rate * 2)
let peak = 0, energy = 0
for (const sample of stereo) {
  assert.ok(Number.isFinite(sample))
  peak = Math.max(peak, Math.abs(sample))
  energy += sample * sample
}
assert.ok(peak > 0 && energy > 0)
const gain = Math.min(.0864 / Math.sqrt(energy / stereo.length), .5 / peak)
for (let index = 0; index < stereo.length; index++) {
  const time = Math.floor(index / 2) / rate
  stereo[index] *= gain * Math.max(0, Math.min(1, time / .005, (2.95 - time) / .2))
}
const destination = fileURLToPath(new URL('../src/assets/sfx/victory.mp3', import.meta.url))
const temporary = `${destination}.tmp.mp3`
try {
  const encoded = spawnSync('ffmpeg', ['-v', 'error', '-nostdin', '-y', '-f', 'f32le', '-ar', String(rate), '-ac', '2', '-i', 'pipe:0',
    '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '128k', '-write_xing', '1',
    '-metadata', 'title=Victory: Boss Protocol', '-metadata', `bpm=${bpm}`,
    '-metadata', 'comment=Original A-major victory; GeneralUser GS 2.0.3; boss-reference palette', temporary],
  { input: Buffer.from(stereo.buffer, stereo.byteOffset, stereo.byteLength), maxBuffer: 1024 * 1024 })
  assert.equal(encoded.status, 0, encoded.error?.message ?? encoded.stderr.toString())
  assert.ok(readFileSync(temporary).length < 250_000)
  renameSync(temporary, destination)
} finally { rmSync(temporary, { force: true }) }
console.log(JSON.stringify({ seconds, bpm, key: 'A major', bytes: readFileSync(destination).length }))
