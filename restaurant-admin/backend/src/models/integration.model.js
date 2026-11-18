import pool from '../config/database.js'

const META_PIXEL_ID = 'meta_pixel'

export async function findMetaPixelIntegration() {
  const [rows] = await pool.query(
    'SELECT * FROM integration_settings WHERE id = :id LIMIT 1',
    { id: META_PIXEL_ID },
  )
  return rows[0] || null
}

export async function saveMetaPixelIntegration({
  pixelId,
  pixelName,
  accessTokenEncrypted,
}) {
  await pool.query(
    `INSERT INTO integration_settings (
       id, provider, pixel_id, pixel_name, access_token_encrypted, enabled, verified_at
     ) VALUES (
       :id, 'meta_pixel', :pixelId, :pixelName, :accessTokenEncrypted, 1, NOW()
     )
     ON DUPLICATE KEY UPDATE
       pixel_id = VALUES(pixel_id),
       pixel_name = VALUES(pixel_name),
       access_token_encrypted = VALUES(access_token_encrypted),
       enabled = 1,
       verified_at = NOW()`,
    {
      id: META_PIXEL_ID,
      pixelId,
      pixelName: pixelName || null,
      accessTokenEncrypted,
    },
  )
  return findMetaPixelIntegration()
}

export async function setMetaPixelEnabled(enabled) {
  await pool.query(
    `UPDATE integration_settings
     SET enabled = :enabled
     WHERE id = :id`,
    { id: META_PIXEL_ID, enabled: enabled ? 1 : 0 },
  )
  return findMetaPixelIntegration()
}

export async function removeMetaPixelIntegration() {
  await pool.query(
    `UPDATE integration_settings
     SET pixel_id = '', pixel_name = NULL, access_token_encrypted = '', enabled = 0
     WHERE id = :id`,
    { id: META_PIXEL_ID },
  )
}
