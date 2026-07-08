import app from './app.js'
import config from './config/index.js'
import pool from './config/database.js'

async function start() {
  try {
    await pool.query('SELECT 1')
    console.log('Database connected.')
  } catch (err) {
    console.error('Database connection failed:', err.message)
    console.error('Tip: use DB_HOST=127.0.0.1 (not localhost) with XAMPP MySQL.')
    process.exit(1)
  }

  app.listen(config.port, () => {
    console.log(`Server running on http://localhost:${config.port}`)
  })
}

start()
