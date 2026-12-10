import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import pool from '../config/database.js'
import { getPublicTheme, getThemeSettings, updateThemeSettings } from './theme.service.js'
import { mapThemeSettings } from '../models/theme.model.js'

test('saves footer settings, allows clearing text, and validates input', async (t) => {
  let row
  t.mock.method(pool, 'query', async (sql, params) => {
    if (sql.startsWith('SELECT * FROM website_theme_settings')) return [row ? [row] : []]
    if (sql.includes('INSERT INTO website_theme_settings')) {
      row = { id: params.id, preset_id: params.presetId, tokens: params.tokens, layout: params.layout }
      return [{ affectedRows: 1 }]
    }
    throw new Error(`Unexpected query: ${sql}`)
  })

  const saved = await updateThemeSettings({
    tokens: { footerBrand: 'My Cafe', footerEmail: 'hi@cafe.com', footerInstagram: 'https://instagram.com/cafe' },
    layout: { footerStyle: 'centered', footerSocial: 'hide' },
  })
  assert.equal(saved.tokens.footerBrand, 'My Cafe')
  assert.equal(saved.layout.footerStyle, 'centered')
  assert.equal(saved.layout.footerSocial, 'hide')
  const cleared = await updateThemeSettings({ tokens: { footerBrand: '' } })
  assert.equal(cleared.tokens.footerBrand, '')
  assert.equal(cleared.tokens.footerEmail, 'hi@cafe.com')
  await assert.rejects(updateThemeSettings({ tokens: { footerFacebook: 'javascript:alert(1)' } }), /valid http\(s\) URL/)
  await assert.rejects(updateThemeSettings({ tokens: { footerEmail: 'nope' } }), /valid email/)
  await assert.rejects(updateThemeSettings({ layout: { footerStyle: 'bad' } }), /footerStyle must be one of/)
})

test('persists and validates independent footer logo adjustments', async (t) => {
  let row
  t.mock.method(pool, 'query', async (sql, params) => {
    if (sql.startsWith('SELECT * FROM website_theme_settings')) return [row ? [row] : []]
    if (sql.includes('INSERT INTO website_theme_settings')) {
      row = { id: params.id, preset_id: params.presetId, tokens: params.tokens, layout: params.layout }
      return [{ affectedRows: 1 }]
    }
    throw new Error(`Unexpected query: ${sql}`)
  })

  const saved = await updateThemeSettings({
    tokens: { footerLogoWidth: '7.5rem', footerLogoHeight: '80px' },
    layout: { footerLogoStyle: 'circle', footerLogoFit: 'cover', footerLogoPadding: 'none' },
  })
  assert.equal(saved.tokens.footerLogoWidth, '7.5rem')
  assert.equal(saved.tokens.footerLogoHeight, '80px')
  assert.equal(saved.layout.footerLogoStyle, 'circle')
  assert.equal(saved.layout.footerLogoFit, 'cover')
  assert.equal(saved.layout.footerLogoPadding, 'none')
  const cleared = await updateThemeSettings({ tokens: { footerLogoWidth: '', footerLogoHeight: '' } })
  assert.equal(cleared.tokens.footerLogoWidth, '')
  assert.equal(cleared.tokens.footerLogoHeight, '')
  await assert.rejects(updateThemeSettings({ tokens: { footerLogoWidth: 'calc(100% + 1px)' } }), /footerLogoWidth must use/)
  await assert.rejects(updateThemeSettings({ layout: { footerLogoFit: 'stretch' } }), /footerLogoFit must be one of/)
})

test('persists, clears, and validates hero dimensions', async (t) => {
  let row
  t.mock.method(pool, 'query', async (sql, params) => {
    if (sql.startsWith('SELECT * FROM website_theme_settings')) return [row ? [row] : []]
    if (sql.includes('INSERT INTO website_theme_settings')) {
      row = { id: params.id, preset_id: params.presetId, tokens: params.tokens, layout: params.layout }
      return [{ affectedRows: 1 }]
    }
    throw new Error(`Unexpected query: ${sql}`)
  })

  const saved = await updateThemeSettings({ tokens: { heroMaxWidth: '1440px', heroHeight: '450px' } })
  assert.equal(saved.tokens.heroMaxWidth, '1440px')
  assert.equal(saved.tokens.heroHeight, '450px')
  assert.equal((await getPublicTheme()).tokens.heroMaxWidth, '1440px')
  assert.equal((await getPublicTheme()).tokens.heroHeight, '450px')
  const cleared = await updateThemeSettings({ tokens: { heroMaxWidth: '', heroHeight: '' } })
  assert.equal(cleared.tokens.heroMaxWidth, '')
  assert.equal(cleared.tokens.heroHeight, '')
  assert.equal((await getPublicTheme()).tokens.heroMaxWidth, '')
  assert.equal((await getPublicTheme()).tokens.heroHeight, '')
  for (const value of ['319px', '2561px', '80%', 'calc(100% - 1px)']) {
    await assert.rejects(updateThemeSettings({ tokens: { heroMaxWidth: value } }), /heroMaxWidth must be/)
  }
  for (const value of ['119px', '1001px', '80%', 'calc(100% - 1px)']) {
    await assert.rejects(updateThemeSettings({ tokens: { heroHeight: value } }), /heroHeight must be/)
  }
  const mobile = await updateThemeSettings({ tokens: { heroMobileMaxWidth: '360px', heroMobileHeight: '240px' } })
  assert.equal(mobile.tokens.heroMobileMaxWidth, '360px')
  assert.equal(mobile.tokens.heroMobileHeight, '240px')
  const publicTheme = await getPublicTheme()
  assert.equal(publicTheme.tokens.heroMobileMaxWidth, '360px')
  assert.equal(publicTheme.tokens.heroMobileHeight, '240px')
  for (const value of ['319px', '641px', '80%', 'calc(100% - 1px)']) {
    await assert.rejects(updateThemeSettings({ tokens: { heroMobileMaxWidth: value } }), /heroMobileMaxWidth must be/)
  }
  for (const value of ['119px', '1001px', '80%', 'calc(100% - 1px)']) {
    await assert.rejects(updateThemeSettings({ tokens: { heroMobileHeight: value } }), /heroMobileHeight must be/)
  }
  const mobileCleared = await updateThemeSettings({ tokens: { heroMobileMaxWidth: '', heroMobileHeight: '' } })
  assert.equal(mobileCleared.tokens.heroMobileMaxWidth, '')
  assert.equal(mobileCleared.tokens.heroMobileHeight, '')
  assert.equal((await getPublicTheme()).tokens.heroMobileMaxWidth, '')
  assert.equal((await getPublicTheme()).tokens.heroMobileHeight, '')
})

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

  test('retires product overlay layouts while preserving existing themes', async (t) => {
    for (const cardLayout of ['glass', 'overlay']) {
      const mapped = mapThemeSettings({ layout: JSON.stringify({ cardLayout, hotDealLayout: 'overlay' }) })
      assert.equal(mapped.layout.cardLayout, 'classic')
      assert.equal(mapped.layout.hotDealLayout, 'overlay')
    }

    let row = { layout: JSON.stringify({ cardLayout: 'glass', hotDealLayout: 'overlay' }) }
    t.mock.method(pool, 'query', async (sql, params) => {
      if (sql.startsWith('SELECT * FROM website_theme_settings')) return [[row]]
      if (sql.includes('INSERT INTO website_theme_settings')) {
        row = { id: params.id, preset_id: params.presetId, tokens: params.tokens, layout: params.layout }
        return [{ affectedRows: 1 }]
      }
      throw new Error(`Unexpected query: ${sql}`)
    })

    const settings = await getThemeSettings()
    assert.equal(settings.layout.cardLayout, 'classic')
    assert.ok(!settings.options.cardLayouts.includes('glass'))
    assert.ok(!settings.options.cardLayouts.includes('overlay'))
    assert.ok(settings.options.hotDealLayouts.includes('overlay'))
    const saved = await updateThemeSettings({ layout: { density: 'compact' } })
    assert.equal(saved.layout.cardLayout, 'classic')
    assert.equal(saved.layout.hotDealLayout, 'overlay')
    await assert.rejects(updateThemeSettings({ layout: { cardLayout: 'glass' } }), /cardLayout must be one of/)
    await assert.rejects(updateThemeSettings({ layout: { cardLayout: 'overlay' } }), /cardLayout must be one of/)
  })

  const styles = ['split', 'centered', 'sidebar', 'pill']
  assert.deepEqual((await getThemeSettings()).options.navStyles, styles)
  for (const navStyle of styles) {
    const saved = await updateThemeSettings({ layout: { navStyle } })
    assert.equal(saved.layout.navStyle, navStyle)
  }
  for (const navStyle of ['tall', 'comfortable', 'compact', 'minimal']) {
    const migrated = await updateThemeSettings({ layout: { navStyle } })
    assert.equal(migrated.layout.navStyle, 'split')
  }
  await assert.rejects(
    updateThemeSettings({ layout: { navStyle: 'invalid' } }),
    /navStyle must be one of/,
  )
})
