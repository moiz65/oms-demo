import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import pool from '../config/database.js'
import { getThemeSettings, updateThemeSettings } from './theme.service.js'

test('exposes and saves all supported navbar styles while rejecting invalid styles', async (t) => {
  let row
  t.mock.method(pool, 'query', async (sql, params) => {
    if (sql.startsWith('SELECT * FROM website_theme_settings')) {
      return [row ? [row] : []]
    }
    if (sql.includes('INSERT INTO website_theme_settings')) {
      row = {
        id: params.id,
        preset_id: params.presetId,
        tokens: params.tokens,
        layout: params.layout,
      }
      return [{ affectedRows: 1 }]
    }
    throw new Error(`Unexpected query: ${sql}`)
  })

  const styles = ['tall', 'comfortable', 'compact', 'minimal', 'split', 'centered', 'sidebar', 'pill']
  assert.deepEqual((await getThemeSettings()).options.navStyles, styles)
  for (const navStyle of styles) {
    const saved = await updateThemeSettings({ layout: { navStyle } })
    assert.equal(saved.layout.navStyle, navStyle)
  }
  await assert.rejects(
    updateThemeSettings({ layout: { navStyle: 'invalid' } }),
    /navStyle must be one of/,
  )
})
