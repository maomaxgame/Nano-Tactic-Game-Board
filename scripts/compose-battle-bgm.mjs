import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, renameSync, rmSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

// Original score: Iron Resolve. All sounds are synthesized; no reference audio is read.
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
    add(beat, hold + 3.5, gain, -0.75 + index * 1.5 / (notes.length - 1), (time) => {
      const a = hz * time + phase + 0.0015 * sine(time * 0.22)
      const b = hz * 1.0021 * time + phase
      return (sine(a) + sine(b) + 0.35 * sine(a * 2) + 0.17 * sine(a * 3))
        * 0.4 * envelope(time, hold - 0.3, 0.35, 0.58)
    }, 0.75)
  }
}

function bass(beat, midi, length, gain) {
  const hz = frequency(midi)
  const hold = length * beatSeconds
  add(beat, hold + 0.3, gain, 0, (time) => {
    const phase = hz * time
    const edge = Math.exp(-time * 11)
    const tone = sine(phase) * 0.6 + sine(phase * 2) * 0.4
      + sine(phase * 3) * (0.18 + edge * 0.25)
      + sine(phase * 4) * 0.14 + sine(phase * 5) * edge * 0.12
    return Math.tanh(tone * 1.7) * envelope(time, hold, 0.004, 0.055)
  }, 0.06)
}

function strings(beat, midi, gain, pan, length = 0.18) {
  const hz = frequency(midi)
  add(beat, length + 0.35, gain, pan, (time) => {
    const phase = hz * time
    let tone = 0
    for (let harmonic = 1; harmonic <= 7; harmonic++) {
      tone += (sine(phase * harmonic) + 0.45 * sine(phase * harmonic * 1.003))
        / harmonic ** 0.85
    }
    return tone * 0.38 * envelope(time, length, 0.009, 0.052)
      * (0.7 + 0.3 * Math.exp(-time * 17))
  }, 0.22)
}

function lead(beat, midi, length, gain, pan = -0.1) {
  const hz = frequency(midi)
  const hold = length * beatSeconds
  add(beat, hold + 1.8, gain, pan, (time) => {
    const phase = hz * time + 0.003 * sine(time * 4.8) * Math.min(1, time * 2)
    const opening = 0.35 + 0.65 * (1 - Math.exp(-time * 12))
    const tone = sine(phase) + 0.55 * sine(phase * 2) * opening
      + 0.33 * sine(phase * 3) * opening + 0.18 * sine(phase * 4)
      + 0.13 * sine(phase * 5) + 0.32 * sine(phase * 1.0023)
    return Math.tanh(tone * 0.9) * envelope(time, hold, 0.045, 0.2)
  }, 0.46)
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
  [60, 67, 72, 75, 77], // Cm(add11)
  [56, 63, 67, 72, 75], // Abmaj7
  [53, 60, 65, 68, 72], // Fm
  [55, 62, 65, 68, 71], // G7(b9), resolving at the loop
]
const roots = [36, 36, 32, 32, 29, 29, 31, 31]
const motor = [0, 12, 7, 12, 0, 12, 7, 15, 0, 12, 7, 12, 0, 12, 7, 10]
for (let bar = 0; bar < bars; bar++) {
  const beat = bar * 4
  const section = Math.floor(bar / 8)
  const position = bar % 8
  const intensity = [0.70, 1.1, 0.88][section]
  if (bar % 2 === 0) pad(beat, chords[Math.floor(position / 2)], 0.04 * intensity)

  for (const offset of [0, 0.75, 1.5, 2, 2.75, 3.5]) {
    bass(beat + offset, roots[position], offset % 1 === 0 ? 0.46 : 0.2, 0.105 * intensity)
  }
  // Repeated low strings provide forward motion while leaving the upper register for action cues.
  for (let step = 0; step < 16; step++) {
    if (section === 2 && position < 4 && step % 2) continue
    const accent = step % 4 === 0 ? 1 : step % 2 === 0 ? 0.7 : 0.45
    const interval = position >= 6 && motor[step] === 15 ? 16 : motor[step]
    strings(beat + step / 4, roots[position] + 12 + interval,
      0.125 * intensity * accent, step % 2 ? 0.48 : -0.48)
    if (section !== 2 || position >= 4) strings(beat + step / 4, roots[position] + 24 + interval,
      0.028 * intensity * accent, step % 2 ? -0.65 : 0.65)
  }

  kick(beat, 0.26 * intensity)
  kick(beat + 1.5, 0.18 * intensity)
  kick(beat + 2, 0.22 * intensity)
  kick(beat + 3.5, 0.16 * intensity)
  snare(beat + 1, 0.19 * intensity)
  snare(beat + 3, 0.21 * intensity)
  snare(beat + 2.75, 0.04 * intensity, -0.24)
  for (let eighth = 0; eighth < 8; eighth++) {
    hat(beat + eighth / 2, (eighth % 2 ? 0.023 : 0.037) * intensity,
      eighth === 7 && position % 2 === 1)
  }
  tom(beat, 41, 0.12 * intensity, -0.32)
  tom(beat + 2.5, 48, 0.12 * intensity, 0.36)
  if (position === 3 || position === 7) {
    for (const [offset, note, pan] of [[3, 48, -0.4], [3.5, 43, 0.4], [3.75, 36, 0]]) {
      tom(beat + offset, note, 0.15 * intensity, pan)
    }
    snare(beat + 3.25, 0.075 * intensity)
    snare(beat + 3.75, 0.12 * intensity)
  }
  if (position === 0 || position === 4) {
    hat(beat, 0.095 * intensity, true)
    lead(beat, roots[position] + 24, 1.7, 0.08 * intensity, 0.22)
    lead(beat, roots[position] + 19, 1.3, 0.045 * intensity, -0.22)
  }
}

// Broad calls contrast with the short motor; the last phrase rebuilds into the opening.
const phrases = [
  [[0, 60, 2.4], [3, 67, 0.7], [4, 63, 2.5], [8, 68, 2.4], [11, 67, 0.7], [12, 63, 2.4], [16, 65, 2.7], [20, 60, 2.2], [24, 62, 2.3], [28, 59, 2.2]],
  [[0, 72, 2.5], [3, 67, 0.7], [4, 75, 2.4], [8, 75, 2.2], [11, 74, 0.7], [12, 72, 2.4], [16, 77, 2.5], [19, 75, 0.7], [20, 72, 2.4], [24, 74, 2.4], [27, 71, 0.7], [28, 67, 2.4]],
  [[0, 63, 2.2], [4, 67, 2.4], [8, 68, 2.5], [12, 67, 2.4], [16, 72, 2.6], [20, 68, 2.4], [24, 71, 2.6], [28, 67, 2.0]],
]
for (const [section, phrase] of phrases.entries()) {
  for (const [beat, note, length] of phrase) {
    lead(section * 32 + beat, note, length, [0.085, 0.13, 0.1][section])
    if (section === 1) lead(section * 32 + beat, note - 12, length * 0.9, 0.045, 0.22)
  }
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
  left[i] = Math.tanh((left[i] + wetLeft[i]) * 2.4) / 2.4
  right[i] = Math.tanh((right[i] + wetRight[i]) * 2.4) / 2.4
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
    '-id3v2_version', '3', '-metadata', 'title=Iron Resolve', '-metadata', 'comment=Original synthesized battle score; 90 BPM; 24 bars; 64-second loop',
    temporary,
  ], { input: Buffer.from(stereo.buffer), maxBuffer: 1024 * 1024 })
  if (encoded.error) throw encoded.error
  assert.equal(encoded.status, 0, encoded.stderr.toString())
  renameSync(temporary, destination)
} finally {
  rmSync(temporary, { force: true })
}
const result = readFileSync(destination)
console.log(JSON.stringify({ destination, title: 'Iron Resolve', bpm, bars, seconds: frames / sampleRate, sampleRate, channels: 2, bitrate: 96000, bytes: result.length, sha256: createHash('sha256').update(result).digest('hex') }, null, 2))
