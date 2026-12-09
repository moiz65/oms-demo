import pool from '../config/database.js'
import { defaultThemeSettings, THEME_DEFAULT_ID } from '../constants/themePresets.js'

function parseJson(raw, fallback) {
  if (raw == null) return fallback
  if (typeof raw === 'object') return raw
  try {
    return JSON.parse(raw)
  } catch {
    return fallback
  }
}

export function mapThemeSettings(row) {
  const defaults = defaultThemeSettings()
  if (!row) return { ...defaults, updatedAt: null }
  const layout = { ...defaults.layout, ...parseJson(row.layout, {}) }
  if (layout.cardLayout === 'glass' || layout.cardLayout === 'overlay') {
    layout.cardLayout = 'classic'
  }
  return {
    id: row.id || THEME_DEFAULT_ID,
    presetId: row.preset_id || defaults.presetId,
    tokens: { ...defaults.tokens, ...parseJson(row.tokens, {}) },
    layout,
    updatedAt: row.updated_at || null,
  }
}

export async function findThemeSettings() {
  const [rows] = await pool.query(
    'SELECT * FROM website_theme_settings ORDER BY updated_at DESC LIMIT 1'
  )
  return mapThemeSettings(rows[0])
}

export async function upsertThemeSettingsRecord({ presetId, tokens, layout }) {
  const existing = await findThemeSettings()
  const id = existing.id || THEME_DEFAULT_ID

  await pool.query(
    `INSERT INTO website_theme_settings (id, preset_id, tokens, layout)
     VALUES (:id, :presetId, :tokens, :layout)
     ON DUPLICATE KEY UPDATE
       preset_id = VALUES(preset_id),
       tokens = VALUES(tokens),
       layout = VALUES(layout)`,
    {
      id,
      presetId,
      tokens: JSON.stringify(tokens),
      layout: JSON.stringify(layout),
    }
  )

  return findThemeSettings()
}
