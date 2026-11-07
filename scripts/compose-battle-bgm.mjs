import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, renameSync, rmSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

// Original score: Signal Under Fire. All sounds are synthesized; no reference audio is read.
const sampleRate = 44100
const bpm = 90
const beatSeconds = 60 / bpm
const bars = 24
const frames = Math.round(bars * 4 * beatSeconds * sampleRate)
const left = new Float32Array(frames)
const right = new Float32Array(frames)
const sendLeft = new Float32Array(frames)
const sendRight = new Float32Array(frames)
const tau = Math.PI * 2
let randomState = 20261107
function noise() {
  randomState ^= randomState << 13
  randomState ^= randomState >>> 17
  randomState ^= randomState << 5
  return (randomState >>> 0) / 2147483648 - 1
}
const frequency = (midi) => 440 * 2 ** ((midi - 69) / 12)
const sine = (cycles) => Math.sin(tau * cycles)
const envelope = (time, hold, attack, release) =>
  (1 - Math.exp(-time / attack)) * (time <= hold ? 1 : Math.exp(-(time - hold) / release))

function add(beat, seconds, gain, pan, voice, send = 0.25) {
  assert.ok(beat >= 0 && seconds > 0 && Number.isFinite(gain))
  const start = Math.round(beat * beatSeconds * sampleRate)
  const count = Math.ceil(seconds * sampleRate)
  const gainLeft = gain * Math.cos((pan + 1) * Math.PI / 4)
  const gainRight = gain * Math.sin((pan + 1) * Math.PI / 4)
  for (let i = 0; i < count; i++) {
    const value = voice(i / sampleRate)
    const position = (start + i) % frames
    left[position] += value * gainLeft
    right[position] += value * gainRight
    sendLeft[position] += value * gainLeft * send
    sendRight[position] += value * gainRight * send
  }
}

function pad(beat, notes, gain) {
  const hold = 8 * beatSeconds
  for (const [index, midi] of notes.entries()) {
    const hz = frequency(midi)
    const phase = index * 0.193
    add(beat, hold + 4.8, gain, -0.8 + index * 1.6 / (notes.length - 1), (time) => {
      const drift = 0.0014 * sine(time * 0.18 + phase)
      const a = hz * time + phase + drift
      const b = hz * 1.0027 * time + phase
      const tone = (sine(a) + sine(b)) * 0.36
        + (sine(a * 2) + sine(b * 2)) * 0.095
        + sine(a * 3) * 0.055 + sine(a * 4) * 0.021
      return tone * envelope(time, hold - 0.15, 0.45, 0.75)
        * (0.91 + 0.09 * sine(time * 0.31 + phase))
    }, 0.85)
  }
}

function bass(beat, midi, length, gain) {
  const hz = frequency(midi)
  const hold = length * beatSeconds
  add(beat, hold + 0.5, gain, 0, (time) => {
    const phase = hz * time
    const brightness = Math.exp(-time * 7)
    const tone = sine(phase) * 0.72 + sine(phase * 2) * 0.19
      + sine(phase * 3) * (0.055 + brightness * 0.1)
      + sine(phase * 4) * brightness * 0.06
    return Math.tanh(tone * 1.5) * envelope(time, hold, 0.006, 0.07)
      * (0.72 + 0.28 * Math.exp(-time * 8))
  }, 0.08)
}

function pluck(beat, midi, gain, pan) {
  const hz = frequency(midi)
  add(beat, 2.4, gain, pan, (time) => {
    const phase = hz * time
    const tone = sine(phase + 0.17 * sine(phase * 2) * Math.exp(-time * 9))
      + 0.21 * sine(phase * 2) * Math.exp(-time * 6)
      + 0.07 * sine(phase * 3.002) * Math.exp(-time * 12)
    return tone * (1 - Math.exp(-time * 500)) * Math.exp(-time * 4.5)
  }, 0.65)
}

function lead(beat, midi, length, gain, pan = -0.08) {
  const hz = frequency(midi)
  const hold = length * beatSeconds
  add(beat, hold + 2.4, gain, pan, (time) => {
    const phase = hz * time + 0.0025 * sine(time * 4.3) * Math.min(1, time * 2)
    const tone = sine(phase + 0.15 * sine(phase * 2)) * 0.64
      + sine(phase * 1.0014) * 0.19 + sine(phase * 2) * 0.10
      + sine(phase * 3) * 0.028
    return tone * envelope(time, hold, 0.035, 0.36)
      * (0.82 + 0.18 * Math.exp(-time * 3))
  }, 0.78)
}

function kick(beat, gain = 0.36) {
  add(beat, 0.85, gain, 0, (time) => {
    const phase = 45 * time + 43 * 0.027 * (1 - Math.exp(-time / 0.027))
    const body = sine(phase) * Math.exp(-time * 7)
    const attack = noise() * Math.exp(-time * 180) * 0.12
    return (body + attack) * (1 - Math.exp(-time * 1800))
  }, 0.10)
}

function snare(beat, gain = 0.115, pan = 0.12) {
  let filtered = 0
  let previous = 0
  add(beat, 0.68, gain, pan, (time) => {
    const white = noise()
    filtered += 0.27 * (white - filtered)
    const high = filtered - previous
    previous += 0.022 * (filtered - previous)
    const body = (sine(172 * time) * 0.43 + sine(287 * time) * 0.16) * Math.exp(-time * 23)
    const wires = high * 1.5 * Math.exp(-time * 14)
    return (body + wires) * (1 - Math.exp(-time * 1800))
  }, 0.35)
}

function hat(beat, gain, open = false) {
  let low = 0
  add(beat, open ? 0.65 : 0.18, gain, -0.38, (time) => {
    const white = noise()
    low += 0.42 * (white - low)
    return (white - low) * (1 - Math.exp(-time * 2400)) * Math.exp(-time * (open ? 13 : 48))
  }, 0.12)
}

function tom(beat, midi, gain, pan) {
  const hz = frequency(midi)
  add(beat, 1.1, gain, pan, (time) => {
    const phase = hz * time + 0.6 * (1 - Math.exp(-time * 28))
    return (sine(phase) + 0.22 * sine(phase * 1.58) + noise() * 0.035)
      * (1 - Math.exp(-time * 900)) * Math.exp(-time * 6)
  }, 0.43)
}

const chords = [
  [50, 57, 60, 64, 65], // Dm(add9)
  [46, 53, 57, 62, 65], // Bbmaj7
  [43, 50, 53, 57, 62], // Gm9
  [45, 52, 55, 62, 64], // A suspended, resolving at the loop
]
const roots = [38, 38, 34, 34, 31, 31, 33, 33]
const arpNotes = [[62, 69, 64, 65], [62, 65, 69, 72], [62, 65, 69, 70], [64, 67, 69, 74]]
for (let bar = 0; bar < bars; bar++) {
  const beat = bar * 4
  const section = Math.floor(bar / 8)
  const position = bar % 8
  const intensity = section === 1 ? 1.08 : section === 2 ? 0.95 : 1
  if (bar % 2 === 0) pad(beat, chords[Math.floor(position / 2)], 0.054 * intensity)

  const bassPattern = [[0, 0, 0.57], [0.75, 0, 0.29], [1.5, 12, 0.29], [2, 0, 0.57], [2.75, 7, 0.29], [3.5, 0, 0.28]]
  for (const [offset, interval, length] of bassPattern) {
    bass(beat + offset, roots[position] + interval, length, (interval === 12 ? 0.115 : 0.185) * intensity)
  }
  kick(beat, 0.33 * intensity)
  kick(beat + (position % 2 ? 2.5 : 2), 0.27 * intensity)
  if (position === 3 || position === 7) kick(beat + 3.5, 0.18)
  snare(beat + 1, 0.12 * intensity)
  snare(beat + 3, 0.128 * intensity)
  snare(beat + 2.75, 0.025, -0.17)
  if (section !== 0 || position > 3) snare(beat + 0.875, 0.022, -0.12)
  for (let eighth = 0; eighth < 8; eighth++) {
    hat(beat + eighth * 0.5 + (eighth % 2 ? 0.016 : 0), eighth % 2 ? 0.021 : 0.031, eighth === 7 && position % 2 === 1)
  }
  if (position % 2 === 0) tom(beat + 2.5, 43, 0.066, -0.46)
  if (position === 7) {
    for (const [offset, velocity] of [[2.5, 0.035], [2.75, 0.05], [3.5, 0.035], [3.75, 0.065]]) {
      snare(beat + offset, velocity, -0.2)
    }
    tom(beat + 3.5, 41, 0.06, 0.45)
    tom(beat + 3.75, 38, 0.065, -0.3)
  }

  const notes = arpNotes[Math.floor(position / 2)]
  for (const [index, offset] of [0.5, 1.75, 2.5, 3.25].entries()) {
    pluck(beat + offset, notes[(index + position % 2) % notes.length], (section === 1 ? 0.048 : 0.033) * (index % 2 ? 0.8 : 1), index % 2 ? 0.35 : -0.35)
  }
}

// Each eight-bar phrase answers the previous one; space between notes keeps tactical effects readable.
const phrases = [
  [[2, 74, 1.2], [4.5, 69, 0.7], [6, 72, 1.4], [10.5, 77, 1.7], [13, 74, 1.0], [18, 70, 1.5], [20.5, 69, 0.7], [22, 65, 1.6], [26, 67, 1.2], [28.5, 69, 1.5]],
  [[0.5, 74, 1.5], [3, 77, 0.7], [4.5, 76, 1.5], [7, 74, 0.7], [10, 77, 1.5], [12.5, 81, 1.5], [16.5, 79, 1.2], [19, 77, 1.4], [22, 74, 1.5], [26.5, 76, 1.1], [29, 73, 1.2]],
  [[1, 74, 1.7], [4, 69, 1.0], [6, 72, 1.5], [10.5, 77, 1.5], [13, 74, 1.1], [18, 70, 1.8], [21, 69, 0.8], [22.5, 65, 1.2], [26, 67, 1.1], [28, 69, 1.4], [30.5, 76, 0.65]],
]
for (const [section, phrase] of phrases.entries()) {
  for (const [beat, note, length] of phrase) lead(section * 32 + beat, note, length, section === 1 ? 0.081 : 0.069)
}

// Circular taps preserve the previous phrase's ambience at time zero without a fade-out gap.
const taps = [
  [0.037, 0.11], [0.053, 0.09], [0.079, 0.085], [0.113, 0.08], [0.157, 0.07],
  [0.211, 0.065], [0.307, 0.06], [0.443, 0.055], [0.659, 0.05], [0.887, 0.04],
  [1.117, 0.035], [1.531, 0.022], [beatSeconds * 0.75, 0.18],
  [beatSeconds * 1.5, 0.09], [beatSeconds * 2.25, 0.045],
]
const wetLeft = new Float32Array(frames)
const wetRight = new Float32Array(frames)
for (const [index, [seconds, gain]] of taps.entries()) {
  const delay = Math.round(seconds * sampleRate)
  const sourceLeft = index % 2 ? sendRight : sendLeft
  const sourceRight = index % 2 ? sendLeft : sendRight
  for (let i = 0; i < frames; i++) {
    const source = (i - delay + frames) % frames
    wetLeft[i] += sourceLeft[source] * gain
    wetRight[i] += sourceRight[source] * gain
  }
}

function filterCircular(samples, cutoff, highpass = false) {
  const alpha = 1 - Math.exp(-tau * cutoff / sampleRate)
  let state = 0
  // Warm the filter on a full period before writing, preserving its state through the loop boundary.
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < frames; i++) {
      const sample = samples[i]
      state += alpha * (sample - state)
      if (pass === 1) samples[i] = highpass ? sample - state : state
    }
  }
}
filterCircular(wetLeft, 2800)
filterCircular(wetRight, 2800)
filterCircular(wetLeft, 220, true)
filterCircular(wetRight, 220, true)
for (let i = 0; i < frames; i++) {
  left[i] = Math.tanh((left[i] + wetLeft[i]) * 1.2) / 1.2
  right[i] = Math.tanh((right[i] + wetRight[i]) * 1.2) / 1.2
}
for (const channel of [left, right]) {
  filterCircular(channel, 28, true)
  filterCircular(channel, 11500)
}
let peak = 0
for (let i = 0; i < frames; i++) peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]))
assert.ok(peak > 0 && Number.isFinite(peak))
const gain = 10 ** (-5.5 / 20) / peak
const stereo = new Float32Array(frames * 2)
for (let i = 0; i < frames; i++) {
  stereo[i * 2] = left[i] * gain
  stereo[i * 2 + 1] = right[i] * gain
}

const destination = fileURLToPath(new URL('../src/assets/music/battle-bgm.mp3', import.meta.url))
const temporary = `${destination}.tmp.mp3`
mkdirSync(dirname(destination), { recursive: true })
try {
  const encoded = spawnSync('ffmpeg', [
    '-hide_banner', '-v', 'error', '-nostdin', '-y', '-f', 'f32le', '-ar', String(sampleRate), '-ac', '2', '-i', 'pipe:0',
    '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '96k', '-ar', String(sampleRate), '-write_xing', '1',
    '-id3v2_version', '3', '-metadata', 'title=Signal Under Fire', '-metadata', 'comment=Original synthesized battle score; 90 BPM; 24 bars; 64-second loop',
    temporary,
  ], { input: Buffer.from(stereo.buffer), maxBuffer: 1024 * 1024 })
  if (encoded.error) throw encoded.error
  assert.equal(encoded.status, 0, encoded.stderr.toString())
  renameSync(temporary, destination)
} finally {
  rmSync(temporary, { force: true })
}
const result = readFileSync(destination)
console.log(JSON.stringify({ destination, title: 'Signal Under Fire', bpm, bars, seconds: frames / sampleRate, sampleRate, channels: 2, bitrate: 96000, bytes: result.length, sha256: createHash('sha256').update(result).digest('hex') }, null, 2))
