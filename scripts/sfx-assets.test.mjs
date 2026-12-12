import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

const durations = {
  move: [.2, .35], shot: [.38, .65], strike: [.2, .4], drown: [1.15, 1.6],
  'shot-impact': [.24, .4], 'strike-impact': [.24, .4], confirm: [.08, .17],
  back: [.08, .17], 'grenade-launch': [.25, .5], 'grenade-impact': [.85, 1.3],
  victory: [2.95, 3.05], defeat: [1.3, 1.9],
  slash: [.2, .4], 'slash-impact': [.24, .4],
  'shield-impact': [.25, .5],
}
const files = Object.fromEntries(Object.keys(durations).map((cue) => [cue,
  fileURLToPath(new URL(`../src/assets/sfx/${cue}.mp3`, import.meta.url))]))

test('all fifteen cue paths contain distinct, bounded MP3 assets', () => {
  const hashes = new Set()
  for (const [cue, path] of Object.entries(files)) {
    const bytes = readFileSync(path)
    assert.ok(bytes.length > 1000 && bytes.length < (cue === 'victory' ? 250_000 : 40_000), `${cue}: invalid asset size`)
    const id3Size = bytes.toString('ascii', 0, 3) === 'ID3'
      ? 10 + ((bytes[6] & 127) << 21 | (bytes[7] & 127) << 14 | (bytes[8] & 127) << 7 | bytes[9] & 127)
      : 0
    assert.equal(bytes[id3Size], 255, `${cue}: missing MPEG frame`)
    assert.equal(bytes[id3Size + 1] & 254, 250, `${cue}: expected MPEG-1 layer III`)
    assert.equal((bytes[id3Size + 2] >> 2) & 3, 0, `${cue}: expected 44.1 kHz`)
    hashes.add(createHash('sha256').update(bytes).digest('hex'))
  }
  assert.equal(hashes.size, 15, 'different actions must not share the same sound file')
})

const signal = process.env.SFX_SIGNAL_TEST === '1'
test('decoded effects have action bodies, quiet edges, and a restrained UI mix', { skip: !signal }, async (t) => {
  const levels = {}
  const decodedCues = new Map()
  for (const [cue, path] of Object.entries(files)) {
    await t.test(cue, () => {
      const decoded = spawnSync('ffmpeg', ['-v', 'error', '-i', path, '-f', 'f32le', '-ac', '2', '-ar', '44100', '-'], { maxBuffer: 2 * 1024 * 1024 })
      assert.equal(decoded.status, 0, decoded.error?.message ?? decoded.stderr.toString())
      const samples = new Float32Array(decoded.stdout.buffer, decoded.stdout.byteOffset, decoded.stdout.byteLength / 4)
      decodedCues.set(cue, samples)
      const seconds = samples.length / 2 / 44100
      const [min, max] = durations[cue]
      let peak = 0
      let energy = 0
      let sum = 0
      for (const sample of samples) {
        assert.ok(Number.isFinite(sample), `${cue}: non-finite audio`)
        peak = Math.max(peak, Math.abs(sample))
        energy += sample * sample
        sum += sample
      }
      const rms = Math.sqrt(energy / samples.length)
      levels[cue] = rms
      assert.ok(seconds >= min && seconds <= max, `${cue}: ${seconds}s needs a readable attack/body/tail (${min}–${max}s)`)
      const windowRms = (start, end) => {
        const window = samples.subarray(Math.round(start * 88200), Math.round(end * 88200))
        return Math.sqrt(window.reduce((total, sample) => total + sample * sample, 0) / window.length)
      }
      assert.ok(peak < .81, `${cue}: ${peak} leaves insufficient overlap headroom`)
      assert.ok(rms > .015 && rms < .26, `${cue}: unexpected RMS ${rms}`)
      assert.ok(Math.abs(sum / samples.length) < .003, `${cue}: DC offset`)
      assert.ok(windowRms(0, .001) < .006, `${cue}: abrupt start`)
      assert.ok(windowRms(seconds - .008, seconds) < .002, `${cue}: tail ends abruptly`)
      if (cue === 'victory' || cue === 'defeat') assert.ok(windowRms(.45, 1.1) > .025, `${cue}: missing outcome phrase/body`)
      if (cue === 'victory') assert.ok(windowRms(2.3, 2.7) > .025, 'victory: fanfare needs a sustained final note rather than silence padding')
      if (cue === 'shot') assert.ok(windowRms(.04, .16) > .035, 'shot: report needs a sustained body')
      if (cue === 'grenade-impact') assert.ok(windowRms(.12, .4) > .035, 'grenade: missing pressure/debris body')
      if (cue === 'drown') assert.ok(windowRms(.35, .9) > .025, 'drown: missing sinking/bubble tail')
      console.log(JSON.stringify({ cue, seconds, peak, rms, bytes: readFileSync(path).length }))
    })
  }
  const combat = ['shot', 'strike-impact', 'grenade-impact', 'slash', 'slash-impact', 'shot-impact'].map((cue) => levels[cue])
  for (const cue of ['confirm', 'back']) {
    assert.ok(levels[cue] < Math.min(...combat) * .7, `${cue}: UI must remain quieter than combat`)
  }
  await t.test('four simultaneous effects retain music mix headroom', () => {
    const musicFile = fileURLToPath(new URL('../src/assets/music/battle-bgm.mp3', import.meta.url))
    const decoded = spawnSync('ffmpeg', ['-v', 'error', '-i', musicFile, '-ac', '2', '-ar', '44100', '-f', 'f32le', '-'], { maxBuffer: 32 * 1024 * 1024 })
    assert.equal(decoded.status, 0, decoded.error?.message ?? decoded.stderr.toString())
    const music = new Float32Array(decoded.stdout.buffer, decoded.stdout.byteOffset, decoded.stdout.byteLength / 4)
    // Outcomes clear combat; include the shield contact and other action cues.
    const combatCues = Object.keys(durations).filter((cue) => cue !== 'victory' && cue !== 'defeat')
    assert.equal(combatCues.length, 13)
    let worstPeak = 0
    let simultaneousCueCombinations = 0
    for (let a = 0; a < combatCues.length - 3; a++) for (let b = a + 1; b < combatCues.length - 2; b++) {
      for (let c = b + 1; c < combatCues.length - 1; c++) for (let d = c + 1; d < combatCues.length; d++) {
        simultaneousCueCombinations++
        const clips = [a, b, c, d].map((index) => decodedCues.get(combatCues[index]))
        const length = Math.max(...clips.map((clip) => clip.length))
        for (const seconds of [0, 16, 32, 48, music.length / 2 / 44100 - .2]) {
          const offset = Math.round(seconds * 44100) * 2
          for (let i = 0; i < length; i++) {
            const mixed = (music[(offset + i) % music.length]
              + (clips[0][i] ?? 0) + (clips[1][i] ?? 0)
              + (clips[2][i] ?? 0) + (clips[3][i] ?? 0)) * .5
            worstPeak = Math.max(worstPeak, Math.abs(mixed))
          }
        }
      }
    }
    assert.ok(worstPeak < .98, `four-cue/music mix clips or lacks headroom: ${worstPeak}`)
    console.log(JSON.stringify({ registeredCues: decodedCues.size, combatCues: combatCues.length, simultaneousCueCombinations, musicOffsets: 5, worstPeak }))
  })

})
