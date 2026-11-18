import mysql from 'mysql2/promise'
import config from './index.js'

const pool = mysql.createPool({
  host: config.db.host,
  port: config.db.port,
  user: config.db.user,
  password: config.db.password,
  database: config.db.database,
  timezone: 'Z',
  waitForConnections: true,
  connectionLimit: 10,
  namedPlaceholders: true,
})

function serializeCell(value) {
  if (value == null) return value
  if (Buffer.isBuffer(value)) return value.toString('base64')
  if (value instanceof Date) return value.toISOString()
  if (typeof value === 'bigint') return Number(value)
  return value
}

function serializeRow(row) {
  const out = {}
  for (const [key, value] of Object.entries(row)) {
    out[key] = serializeCell(value)
  }
  return out
}

/** Full schema + row dump for local ops / support (used by /health when unlocked). */
export async function collectDatabaseSnapshot() {
  try {
    await pool.query('SELECT 1')
    const [[dbRow]] = await pool.query('SELECT DATABASE() AS name')
    const [tableRows] = await pool.query(
      `SELECT TABLE_NAME AS name
       FROM information_schema.TABLES
       WHERE TABLE_SCHEMA = DATABASE()
         AND TABLE_TYPE = 'BASE TABLE'
       ORDER BY TABLE_NAME ASC`,
    )

    const tables = []
    const data = {}

    for (const { name } of tableRows) {
      try {
        const [rows] = await pool.query(`SELECT * FROM \`${name}\``)
        const safeRows =
          name === 'integration_settings'
            ? rows.map(({ access_token_encrypted, ...row }) => ({
                ...row,
                access_token_encrypted: access_token_encrypted ? '[redacted]' : '',
              }))
            : rows
        const entries = safeRows.map(serializeRow)
        tables.push({ name, rowCount: entries.length })
        data[name] = entries
      } catch (err) {
        tables.push({ name, rowCount: null, error: err.message || 'Failed to read table' })
        data[name] = []
      }
    }

    return {
      ok: true,
      database: dbRow?.name || config.db.database,
      host: config.db.host,
      port: config.db.port,
      user: config.db.user,
      tableCount: tables.length,
      tables,
      data,
    }
  } catch (err) {
    return {
      ok: false,
      error: err.message || 'Database connection failed',
      host: config.db.host,
      port: config.db.port,
      database: config.db.database,
    }
  }
}

export default pool
