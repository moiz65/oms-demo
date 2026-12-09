import bcrypt from 'bcryptjs'
import pool from '../config/database.js'

// Demo data for the Rides page: 2 riders + 8 delivery orders. Safe to re-run.
const riders = [
  { id: 'demo_rider_1', name: 'Ahmed Rider', email: 'rider1@restaurant.com' },
  { id: 'demo_rider_2', name: 'Bilal Rider', email: 'rider2@restaurant.com' },
]

// [id, rider, status, customer, phone, address, total, minutes ago]
const rides = [
  ['RIDE01', 0, 'confirmed', 'Ali Khan', '03001234567', 'House 12, Street 4, DHA Phase 5', 1450, 20],
  ['RIDE02', 0, 'preparing', 'Sara Ahmed', '03211234567', 'Flat 301, Clifton Block 2', 980, 35],
  ['RIDE03', 0, 'on_the_way', 'Usman Raza', '03331234567', 'Shop 5, Tariq Road', 2100, 55],
  ['RIDE04', 0, 'delivered', 'Hina Malik', '03451234567', 'House 8, Gulshan Block 13', 760, 1500],
  ['RIDE05', 0, 'delivered', 'Zain Ali', '03121234567', 'Bahadurabad Chowrangi', 1320, 2900],
  ['RIDE06', 1, 'preparing', 'Fatima Noor', '03011234567', 'Plot 22, PECHS Block 6', 1690, 25],
  ['RIDE07', 1, 'on_the_way', 'Omar Sheikh', '03221234567', 'Apartment 9, Saddar', 540, 48],
  ['RIDE08', 1, 'delivered', 'Maria Iqbal', '03361234567', 'House 3, North Nazimabad', 890, 1800],
]

const hash = await bcrypt.hash('rider123', 10)
for (const r of riders) {
  await pool.query(
    `INSERT INTO users (id, name, email, password_hash, role, role_id, status)
     VALUES (:id, :name, :email, :hash, 'rider', 'role_rider', 'active')
     ON DUPLICATE KEY UPDATE name = VALUES(name), role = 'rider', role_id = 'role_rider', status = 'active'`,
    { ...r, hash },
  )
}

for (const [id, ri, status, name, phone, address, total, ago] of rides) {
  await pool.query(
    `INSERT INTO orders (id, customer_name, customer_phone, status, subtotal, total, notes, source,
                         delivery_type, rider_id, created_at)
     VALUES (:id, :name, :phone, :status, :total, :total, :notes, 'website',
             'delivery', :rider, DATE_SUB(NOW(), INTERVAL :ago MINUTE))
     ON DUPLICATE KEY UPDATE status = VALUES(status), rider_id = VALUES(rider_id), created_at = VALUES(created_at)`,
    {
      id, name, phone, status, total, ago,
      rider: riders[ri].id,
      notes: `Delivery type: delivery\nAddress: ${address}\nPayment: Cash on delivery`,
    },
  )
}
console.log(`Seeded ${riders.length} riders and ${rides.length} rides`)
process.exit(0)
