import app from './app.js'
import config from './config/index.js'
import pool from './config/database.js'

function checkDatabaseConnection() {
  pool.query('SELECT 1')
    .then(() => {
      console.log('Database connected.')
    })
    .catch((err) => {
      console.error('Database connection failed:', err.message)
      console.error('Tip: check DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, and DB_NAME.')
    })
}

const server = app.listen(config.port, () => {
  console.log(`Server running on port ${config.port}`)
  checkDatabaseConnection()
})

function shutdown(signal) {
  console.log(`${signal} received. Shutting down.`)
  server.close(() => {
    pool.end().finally(() => process.exit(0))
  })
}

process.on('SIGTERM', () => shutdown('SIGTERM'))
process.on('SIGINT', () => shutdown('SIGINT'))
