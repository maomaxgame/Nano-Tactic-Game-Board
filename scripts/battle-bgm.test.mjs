import assert from 'node:assert/strict'
import { existsSync, statSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

const asset = fileURLToPath(new URL('../src/assets/music/battle-bgm.mp3', import.meta.url))

test('battle music decodes to a continuous, unclipped stereo loop within the browser size budget', () => {
  assert.ok(existsSync(asset), 'battle music MP3 is missing; render the original score first')
  assert.ok(statSync(asset).size < 1_000_000, 'MP3 exceeds the 1 MB target')
  const probe = spawnSync('ffprobe', ['-v', 'error', '-show_streams', '-of', 'json', asset], { encoding: 'utf8' })
  assert.equal(probe.status, 0, probe.stderr)
  const { streams } = JSON.parse(probe.stdout)
  assert.equal(streams.length, 1, 'deliver only audio, without artwork or extra streams')
  assert.equal(streams[0].codec_name, 'mp3')
  assert.equal(streams[0].sample_rate, '44100')
  assert.equal(streams[0].channels, 2)
  assert.equal(Number(streams[0].bit_rate), 96_000)

  const decoded = spawnSync('ffmpeg', ['-v', 'error', '-i', asset, '-f', 'f32le', '-acodec', 'pcm_f32le', '-'], { maxBuffer: 32 * 1024 * 1024 })
  assert.equal(decoded.status, 0, decoded.stderr.toString())
  const samples = new Float32Array(decoded.stdout.buffer, decoded.stdout.byteOffset, decoded.stdout.byteLength / 4)
  assert.equal(samples.length / 2, 2_822_400, 'encoder padding must be trimmed to exactly 64 seconds')

  let peak = 0
  let energy = 0
  let stereoEnergy = 0
  let windowEnergy = 0
  let minimumWindowRms = Infinity
  const windowSamples = 4410
  for (let i = 0; i < samples.length; i++) {
    const sample = samples[i]
    assert.ok(Number.isFinite(sample), 'audio contains a non-finite sample')
    peak = Math.max(peak, Math.abs(sample))
    energy += sample * sample
    windowEnergy += sample * sample
    if (i % 2 === 0) stereoEnergy += (sample - samples[i + 1]) ** 2
    if ((i + 1) % windowSamples === 0) {
      minimumWindowRms = Math.min(minimumWindowRms, Math.sqrt(windowEnergy / windowSamples))
      windowEnergy = 0
    }
  }
  const rms = Math.sqrt(energy / samples.length)
  assert.ok(peak < 0.71, `sample peak ${peak} leaves insufficient background-music headroom`)
  assert.ok(rms > 0.025 && rms < 0.25, `unexpected overall RMS ${rms}`)
  assert.ok(minimumWindowRms > 0.001, 'a 50 ms window is effectively silent')
  assert.ok(stereoEnergy / energy > 0.005, 'stereo channels contain no meaningful width')

  for (let channel = 0; channel < 2; channel++) {
    const boundaryStep = Math.abs(samples[channel] - samples[samples.length - 2 + channel])
    let localStep = 0
    for (let frame = 1; frame < 882; frame++) {
      localStep = Math.max(localStep,
        Math.abs(samples[frame * 2 + channel] - samples[(frame - 1) * 2 + channel]),
        Math.abs(samples[samples.length - frame * 2 + channel] - samples[samples.length - (frame + 1) * 2 + channel]))
    }
    assert.ok(boundaryStep < 0.025, `large loop-boundary step: ${boundaryStep}`)
    assert.ok(boundaryStep <= Math.max(0.005, localStep * 1.5), 'boundary discontinuity exceeds nearby signal changes')
  }
  console.log(JSON.stringify({ decodedSeconds: samples.length / 2 / 44100, bytes: statSync(asset).size, peak, rms, minimumWindowRms }))
})
