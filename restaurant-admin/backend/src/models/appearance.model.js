import pool from '../config/database.js'

function parsePalette(raw) {
  if (typeof raw === 'string') return JSON.parse(raw)
  return raw || {}
}

export async function findAppearanceSettings() {
  const [rows] = await pool.query(
    'SELECT dark_palette, updated_at FROM appearance_settings WHERE id = :id LIMIT 1',
    { id: 'global' },
  )
  const row = rows[0]
  return row
    ? { configured: true, darkPalette: parsePalette(row.dark_palette), updatedAt: row.updated_at }
    : { configured: false, darkPalette: {}, updatedAt: null }
}

export async function saveAppearanceSettings(darkPalette) {
  await pool.query(
    `INSERT INTO appearance_settings (id, dark_palette)
     VALUES (:id, :darkPalette)
     ON DUPLICATE KEY UPDATE dark_palette = VALUES(dark_palette)`,
    { id: 'global', darkPalette: JSON.stringify(darkPalette) },
  )
  return findAppearanceSettings()
}
