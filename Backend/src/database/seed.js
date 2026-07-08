import bcrypt from 'bcryptjs'
import crypto from 'crypto'
import pool from '../config/database.js'

const demoUsers = [
  { name: 'Admin User', email: 'admin@restaurant.com', password: 'admin123', role: 'admin' },
  { name: 'Sarah Manager', email: 'sarah@restaurant.com', password: 'manager123', role: 'manager' },
  { name: 'Mike Staff', email: 'mike@restaurant.com', password: 'staff123', role: 'staff' },
  { name: 'Lisa Staff', email: 'lisa@restaurant.com', password: 'staff123', role: 'staff' },
  { name: 'Tom Manager', email: 'tom@restaurant.com', password: 'manager123', role: 'manager', status: 'inactive' },
]

async function seed() {
  const connection = await pool.getConnection()
  try {
    for (const user of demoUsers) {
      const id = crypto.randomUUID()
      const passwordHash = await bcrypt.hash(user.password, 10)
      const status = user.status || 'active'

      await connection.query(
        `INSERT INTO users (id, name, email, password_hash, role, status)
         VALUES (:id, :name, :email, :passwordHash, :role, :status)
         ON DUPLICATE KEY UPDATE
           name = VALUES(name),
           password_hash = VALUES(password_hash),
           role = VALUES(role),
           status = VALUES(status)`,
        {
          id,
          name: user.name,
          email: user.email,
          passwordHash,
          role: user.role,
          status,
        }
      )
    }
    console.log(`Seeded ${demoUsers.length} users.`)
  } finally {
    connection.release()
    await pool.end()
  }
}

seed().catch((err) => {
  console.error('Seed failed:', err.message)
  process.exit(1)
})
