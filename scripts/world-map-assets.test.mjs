import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

test('stored world map is a bounded WebP asset for browser delivery', () => {
  const image = readFileSync(new URL('../src/assets/world-map.webp', import.meta.url))
  assert.ok(image.length > 0 && image.length <= 1_000_000, `world map must fit 1 Mo, got ${image.length} bytes`)
  assert.equal(image.subarray(0, 4).toString(), 'RIFF')
  assert.equal(image.subarray(8, 12).toString(), 'WEBP')
})
