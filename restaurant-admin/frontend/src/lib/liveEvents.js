const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'

let source
const listeners = { orders: new Set(), catalog: new Set() }
const timers = {}

function connect() {
  if (source || typeof EventSource === 'undefined') return
  source = new EventSource(`${API_BASE}/events`)
  for (const topic of Object.keys(listeners)) {
    source.addEventListener(topic, () => {
      // coalesce bursts (e.g. bulk edits) into one refetch
      clearTimeout(timers[topic])
      timers[topic] = setTimeout(() => listeners[topic].forEach((fn) => fn()), 300)
    })
  }
}

/** Call fn whenever the server says `topic` ('orders' | 'catalog') changed. Returns unsubscribe. */
export function onLiveChange(topic, fn) {
  connect()
  listeners[topic].add(fn)
  return () => listeners[topic].delete(fn)
}
