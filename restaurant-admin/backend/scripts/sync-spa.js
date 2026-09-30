import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const src = path.resolve(__dirname, '../../frontend/dist')
const dest = path.resolve(__dirname, '../public')

if (!fs.existsSync(path.join(src, 'index.html'))) {
  console.error('frontend/dist/index.html missing. Run: cd restaurant-admin/frontend && npm run build')
  process.exit(1)
}

fs.rmSync(dest, { recursive: true, force: true })
fs.cpSync(src, dest, { recursive: true })
console.log(`Synced SPA → ${dest}`)
