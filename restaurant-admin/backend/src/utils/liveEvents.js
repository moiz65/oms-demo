// Server-sent events: tells open browsers "something changed" so they refetch. No data is sent.
const clients = new Set()

export function subscribe(req, res) {
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' })
  res.flushHeaders()
  res.write('retry: 3000\n\n')
  clients.add(res)
  const ping = setInterval(() => res.write(': ping\n\n'), 25000) // keeps proxies from closing it
  req.on('close', () => {
    clearInterval(ping)
    clients.delete(res)
  })
}

export function broadcast(topic) {
  for (const res of clients) res.write(`event: ${topic}\ndata: 1\n\n`)
}

/** After any successful write request, announce which area changed. */
export function announceChanges(req, res, next) {
  if (req.method !== 'GET' && req.method !== 'OPTIONS') {
    res.on('finish', () => {
      if (res.statusCode >= 400) return
      broadcast(/\/(orders|customers)\b/.test(req.originalUrl) ? 'orders' : 'catalog')
    })
  }
  next()
}
