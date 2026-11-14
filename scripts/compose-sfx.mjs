// Original deterministic tactical-game Foley and outcome cues; no recordings or external samples.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const rate = 44100
const selectedCue = process.argv[2]
const output = fileURLToPath(new URL('../src/assets/sfx/', import.meta.url))
const scratch = fileURLToPath(new URL('../.superpowers/sfx-render/', import.meta.url))
mkdirSync(output, { recursive: true })
mkdirSync(scratch, { recursive: true })
let seed = 0x54726f6e
const random = () => {
  seed ^= seed << 13
  seed ^= seed >>> 17
  seed ^= seed << 5
  return (seed >>> 0) / 4294967296
}

function render(cue, seconds, targetRms, compose) {
  if (selectedCue && selectedCue !== cue) return
  seed = [...cue].reduce((hash, letter) => Math.imul(hash ^ letter.charCodeAt(0), 16777619), 2166136261)
  const left = new Float64Array(Math.round(seconds * rate))
  const right = new Float64Array(left.length)
  function layer(start, duration, amplitude, pan, sample) {
    const offset = Math.round(start * rate)
    const frames = Math.min(Math.round(duration * rate), left.length - offset)
    for (let i = 0; i < frames; i++) {
      const t = i / rate
      const edge = Math.min(1, t / .0025, (frames - i - 1) / (rate * .008))
      const value = sample(t) * amplitude * Math.max(0, edge)
      left[offset + i] += value * Math.sqrt((1 - pan) / 2)
      right[offset + i] += value * Math.sqrt((1 + pan) / 2)
    }
  }
  // Inharmonic damped modes make a struck object, rather than a pitched UI beep.
  function material(start, duration, amplitude, frequency, decay, pan = 0) {
    const modes = [1, 1.43, 2.18, 3.76, 5.41]
    const phases = modes.map(() => random() * Math.PI * 2)
    layer(start, duration, amplitude, pan, (t) => modes.reduce((sum, ratio, index) =>
      sum + Math.sin(2 * Math.PI * frequency * ratio * t + phases[index])
        * Math.exp(-t / (decay / (1 + index * .65))) / (1 + index * 1.5), 0))
  }
  // Resonant band-pass excitation: constrained spectra, no naked white-noise hiss.
  function texture(start, duration, amplitude, frequency, q, decay, pan = 0, swell = false) {
    const omega = 2 * Math.PI * frequency / rate
    const alpha = Math.sin(omega) / (2 * q)
    const b0 = alpha / (1 + alpha)
    const a1 = -2 * Math.cos(omega) / (1 + alpha)
    const a2 = (1 - alpha) / (1 + alpha)
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0
    layer(start, duration, amplitude, pan, (t) => {
      const x = random() * 2 - 1
      const y = b0 * (x - x2) - a1 * y1 - a2 * y2
      x2 = x1
      x1 = x
      y2 = y1
      y1 = y
      return y * Math.exp(-t / decay) * (swell ? Math.sin(Math.PI * t / duration) : 1)
    })
  }
  function pressure(start, duration, amplitude, from, to, decay, pan = 0) {
    let phase = 0
    layer(start, duration, amplitude, pan, (t) => {
      phase += 2 * Math.PI * (to + (from - to) * Math.exp(-t / .032)) / rate
      return Math.tanh(1.7 * (Math.sin(phase) + .22 * Math.sin(2.03 * phase)))
        * Math.exp(-t / decay)
    })
  }
  function tone(start, duration, amplitude, frequency, decay, pan = 0) {
    layer(start, duration, amplitude, pan, (t) => {
      const phase = 2 * Math.PI * frequency * t
      const attack = 1 - Math.exp(-t / .012)
      return (Math.sin(phase) + .28 * Math.sin(2 * phase) + .1 * Math.sin(3 * phase))
        * attack * Math.exp(-t / decay)
    })
  }
  function synth(start, duration, amplitude, frequency, pan = 0) {
    layer(start, duration, amplitude, pan, t => {
      const phase = 2 * Math.PI * frequency * t
      const cutoff = 2 + 8 * Math.exp(-t / .14)
      const envelope = Math.min(1, t / .005, (duration - t) / .12) * (.28 + .72 * Math.exp(-t / .18))
      let sample = 0
      for (let harmonic = 1; harmonic <= 9; harmonic++) {
        sample += (Math.sin(phase * harmonic) * .65 + Math.sin(phase * 1.004 * harmonic) * .35)
          * Math.exp(-harmonic / cutoff) / harmonic
      }
      return sample * Math.max(0, envelope)
    })
  }
  compose({ material, texture, pressure, tone, synth })
  // A tiny diffuse room gives objects depth without a long reverberant wash.
  for (let i = left.length - 1; i >= Math.round(rate * .043); i--) {
    left[i] += right[i - Math.round(rate * .029)] * .07
    right[i] += left[i - Math.round(rate * .043)] * .06
  }
  let energy = 0
  let peak = 0
  for (const channel of [left, right]) {
    const mean = channel.reduce((sum, value) => sum + value, 0) / channel.length
    for (let i = 0; i < channel.length; i++) {
      const fade = Math.max(0, Math.min(1, (i / rate - .004) / .003, (seconds - i / rate - .012) / .018))
      channel[i] = Math.tanh((channel[i] - mean) * 1.6) * fade
      energy += channel[i] ** 2
      peak = Math.max(peak, Math.abs(channel[i]))
    }
  }
  // Leave room for four simultaneous cues plus music at the existing runtime gains.
  const gain = Math.min(targetRms / Math.sqrt(energy / (left.length * 2)), .73 / peak) * .72
  assert.ok(Number.isFinite(gain) && gain > 0, `${cue}: invalid synthesis output`)
  const wav = Buffer.alloc(44 + left.length * 4)
  wav.write('RIFF', 0)
  wav.writeUInt32LE(wav.length - 8, 4)
  wav.write('WAVEfmt ', 8)
  wav.writeUInt32LE(16, 16)
  wav.writeUInt16LE(1, 20)
  wav.writeUInt16LE(2, 22)
  wav.writeUInt32LE(rate, 24)
  wav.writeUInt32LE(rate * 4, 28)
  wav.writeUInt16LE(4, 32)
  wav.writeUInt16LE(16, 34)
  wav.write('data', 36)
  wav.writeUInt32LE(left.length * 4, 40)
  for (let i = 0; i < left.length; i++) {
    wav.writeInt16LE(Math.round(left[i] * gain * 32767), 44 + i * 4)
    wav.writeInt16LE(Math.round(right[i] * gain * 32767), 46 + i * 4)
  }
  const source = `${scratch}${cue}.wav`
  writeFileSync(source, wav)
  const encoded = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', source, '-map_metadata', '-1',
    '-c:a', 'libmp3lame', '-b:a', '128k', '-ar', String(rate), `${output}${cue}.mp3`], { encoding: 'utf8' })
  assert.equal(encoded.status, 0, encoded.error?.message ?? encoded.stderr)
  console.log(`${cue}: ${seconds}s, pre-encode peak ${(peak * gain).toFixed(3)}`)
}

render('move', .27, .09, ({ material, texture, pressure }) => {
  for (const [time, pan] of [[.009, -.2], [.125, .2]]) {
    pressure(time, .1, .48, 155, 91, .025, pan)
    material(time + .003, .1, .3, 420, .018, pan)
    texture(time, .07, .5, 1350, .65, .012, pan)
  }
  material(.085, .055, .1, 1420, .008, -.15)
})
render('shot', .5, .19, ({ material, texture, pressure }) => {
  texture(.008, .05, 1.3, 2300, .6, .012)
  material(.009, .14, .34, 970, .027)
  pressure(.009, .25, .65, 190, 95, .072)
  texture(.012, .32, 2.3, 660, .7, .11)
  material(.044, .1, .14, 1820, .018, .15)
  texture(.067, .25, .38, 750, .8, .075, -.25)
  texture(.11, .27, .24, 340, .8, .08, .25)
})
render('shot-impact', .31, .145, ({ material, texture, pressure }) => {
  texture(.008, .035, 2.5, 3200, .45, .007)
  material(.009, .09, .42, 1360, .014, -.08)
  pressure(.009, .18, .9, 250, 85, .038)
  texture(.012, .2, 1.9, 650, .65, .05)
  for (let i = 0; i < 4; i++) material(.06 + i * .035, .055, .07 / (1 + i), 1450 + i * 270, .012, i % 2 ? .3 : -.3)
})
render('strike', .3, .12, ({ material, texture, pressure }) => {
  texture(.008, .16, 1.1, 850, .65, .16, -.15, true)
  texture(.04, .13, .5, 2200, 1.1, .08, .15, true)
  pressure(.105, .15, .48, 170, 80, .04)
  material(.109, .14, .32, 310, .027)
})
render('strike-impact', .33, .2, ({ material, texture, pressure }) => {
  pressure(.008, .24, .75, 190, 85, .063)
  material(.009, .22, .7, 330, .055)
  material(.012, .15, .3, 570, .027, -.1)
  texture(.008, .13, .9, 1150, .7, .028)
  texture(.026, .22, 1.4, 480, .8, .07, .1)
})
render('slash', .3, .13, ({ material, texture, pressure }) => {
  texture(.008, .21, 1.8, 1100, .45, .22, -.15, true)
  texture(.028, .17, 2.4, 3500, .5, .18, .15, true)
  texture(.035, .19, .7, 320, .65, .15, 0, true)
  pressure(.07, .18, .28, 200, 75, .04)
  material(.082, .1, .18, 1850, .017)
})
render('slash-impact', .33, .14, ({ material, texture, pressure }) => {
  pressure(.008, .18, .64, 170, 62, .045)
  texture(.008, .12, 1.8, 900, .45, .035)
  texture(.018, .22, 1.7, 1700, .6, .065, .1)
  for (let i = 0; i < 7; i++) {
    const time = .025 + i * .026
    const pan = random() * .8 - .4
    pressure(time, .065, .22 / (1 + i * .2), 650 + random() * 650, 160 + random() * 180, .012, pan)
    material(time + .004, .055, .14, 500 + random() * 750, .009, pan)
  }
})
render('grenade-launch', .36, .17, ({ material, texture, pressure }) => {
  material(.008, .1, .5, 1130, .014, -.15)
  pressure(.025, .24, .6, 225, 105, .06)
  texture(.025, .25, 1.6, 670, .65, .09)
  texture(.047, .23, .45, 1650, 1, .08, .15, true)
  material(.122, .1, .12, 510, .025, -.12)
})
render('grenade-impact', 1.12, .145, ({ material, texture, pressure }) => {
  texture(.008, .1, 1.8, 1750, .6, .02)
  pressure(.009, .55, 1.2, 116, 43, .14)
  material(.012, .55, .7, 82, .16)
  texture(.014, .65, 2.5, 260, .7, .18)
  texture(.05, .6, .65, 610, .8, .16, -.2)
  for (let i = 0; i < 12; i++) {
    const time = .12 + i * .061 + random() * .025
    const pan = random() * 1.2 - .6
    material(time, .13, .22 * (1 - i / 14), 310 + random() * 1100, .022, pan)
    texture(time, .08, .3 * (1 - i / 14), 900 + random() * 1700, 1.2, .016, pan)
  }
})
render('drown', 1.42, .15, ({ material, texture, pressure }) => {
  pressure(.008, .4, .55, 174, 67, .11)
  texture(.008, .35, 1.8, 940, .7, .09)
  texture(.03, .56, 1.6, 300, 1.2, .17, -.1)
  material(.012, .4, .42, 152, .085)
  texture(.16, 1.12, 1.6, 290, 2, .65, .12, true)
  for (let i = 0; i < 17; i++) {
    const time = .22 + i * .061 + random() * .025
    const frequency = 720 - i * 24 + random() * 100
    pressure(time, .08, .25 * (1 - i / 25), frequency * .65, frequency, .021, random() * .7 - .35)
    material(time, .07, .07, frequency * 1.3, .018, random() * .5 - .25)
  }
})
for (const [cue, first, second] of [['confirm', 690, 930], ['back', 820, 530]]) {
  render(cue, .13, .04, ({ material, texture, pressure }) => {
    material(.008, .075, .5, first, .012, -.08)
    pressure(.009, .065, .22, 230, 160, .012)
    texture(.008, .045, .22, 1600, 1, .008)
    material(.043, .065, .32, second, .011, .08)
  })
}

render('victory', 3, .12, ({ tone, material, pressure, synth }) => {
  // Original electric fanfare: quick calls and a rising fill resolve within three seconds.
  const frequency = midi => 440 * 2 ** ((midi - 69) / 12)
  const melody = [[.02, 72, .06], [.10, 72, .06], [.18, 72, .06], [.26, 76, .18],
    [.50, 74, .06], [.58, 76, .18], [.80, 79, .06], [.88, 83, .06], [.96, 84, .30],
    [1.34, 79, .07], [1.43, 81, .07], [1.53, 79, .07], [1.62, 88, .12],
    [1.80, 86, .07], [1.90, 83, .07], [2.00, 84, .88]]
  for (const [start, midi, duration] of melody) {
    synth(start, duration, .42, frequency(midi), -.12)
    synth(start + .006, duration, .10, frequency(midi - 12), .18)
    tone(start + .08, duration, .10, frequency(midi + 12), duration * .5, .35)
  }
  for (let beat = 0; beat < 10; beat++) {
    const start = .02 + beat / 5
    tone(start, .12, .20, frequency(beat < 4 ? 36 : 43), .05)
    pressure(start, .07, .08, 120, 60, .02)
    material(start + .1, .05, .015, 2200, .01, beat % 2 ? -.3 : .3)
  }
  for (const [start, chord, duration] of [[.02, [48, 55, 60, 64], .40],
    [.50, [43, 55, 59, 62], .27], [.96, [48, 55, 60, 64], .33],
    [1.34, [43, 55, 59, 62], .61], [2.00, [48, 55, 60, 64], .88]]) {
    for (const [index, midi] of chord.entries()) {
      tone(start, duration, .12, frequency(midi), duration * .5, (index - 1.5) * .22)
    }
    material(start, .2, .035, 1760, .035)
  }
})
render('defeat', 1.8, .105, ({ tone, material, pressure }) => {
  // Descending minor tones settle into a lower, darker material resonance.
  for (const [index, frequency] of [392, 311.13, 293.66, 261.63].entries()) {
    const start = .012 + index * .19
    tone(start, .72, .4, frequency, .22, (.15 - index * .1))
    material(start, .2, .08, frequency * .74, .045)
  }
  for (const [index, frequency] of [130.81, 155.56, 196].entries()) {
    tone(.8, .96, .4, frequency, .31, (index - 1) * .2)
  }
  pressure(.8, .5, .13, 95, 52, .14)
})
