import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { resolveActivePresetId, withModernThemes } from './modernThemes.js'

test('keeps server presets available alongside modern themes', () => {
  const presets = withModernThemes([
    { id: 'midnight_ember', name: 'Midnight Ember', tokens: { primary: '#ff0000' }, layout: {} },
  ])
  assert.ok(presets.some((preset) => preset.id === 'midnight_ember'))
  assert.ok(presets.some((preset) => preset.id === 'fresh_market'))
})

test('retains server color tokens when combining a modern preset', () => {
  const presets = withModernThemes([
    {
      id: 'fresh_market',
      tokens: { cardForeground: '#10231a', primaryForeground: '#ffffff' },
      layout: { productColumns: '3' },
    },
  ])
  const preset = presets.find((item) => item.id === 'fresh_market')
  assert.equal(preset.tokens.cardForeground, '#10231a')
  assert.equal(preset.tokens.primaryForeground, '#ffffff')
  assert.equal(preset.layout.productColumns, '3')
  assert.equal(preset.tokens.primary, '#15803d')
})

test('preserves the stored preset even when colors match another theme', () => {
  const presets = withModernThemes([{ id: 'crimson_lounge', tokens: {}, layout: {} }])
  assert.equal(resolveActivePresetId({
    presetId: 'crimson_lounge',
    tokens: { primary: '#15803d', background: '#f7faf7' },
  }, presets), 'crimson_lounge')
})

test('recognizes legacy modern themes stored under the default preset', () => {
  const presets = withModernThemes([{ id: 'midnight_ember', tokens: {}, layout: {} }])
  assert.equal(resolveActivePresetId({
    presetId: 'midnight_ember',
    tokens: { primary: '#15803d', background: '#f7faf7' },
  }, presets), 'fresh_market')
})
