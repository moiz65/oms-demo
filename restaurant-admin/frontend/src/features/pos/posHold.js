const HOLD_KEY = 'admin_pos_holds_v1'

export function loadHolds() {
  try {
    const raw = localStorage.getItem(HOLD_KEY)
    const list = raw ? JSON.parse(raw) : []
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

export function saveHolds(holds) {
  localStorage.setItem(HOLD_KEY, JSON.stringify(holds))
}

export function addHold(cartSnapshot) {
  const holds = loadHolds()
  const entry = {
    id: `hold_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
    ...cartSnapshot,
  }
  holds.unshift(entry)
  saveHolds(holds.slice(0, 20))
  return entry
}

export function removeHold(id) {
  saveHolds(loadHolds().filter((h) => h.id !== id))
}
