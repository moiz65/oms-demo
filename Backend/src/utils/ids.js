import { randomUUID } from 'crypto'

export function newId(prefix) {
  return `${prefix}_${Date.now()}_${randomUUID().slice(0, 8)}`
}
