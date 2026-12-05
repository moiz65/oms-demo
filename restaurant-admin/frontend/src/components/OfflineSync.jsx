import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { WifiOff } from 'lucide-react'
import { useAppSelector } from '@/store/hooks'
import { selectAuth } from '@/store/selectors'
import { flushQueue, queuedCount } from '@/lib/offlineQueue'

/** Offline banner + automatic sending of orders punched while offline. */
export function OfflineSync() {
  const { token, isAuthenticated } = useAppSelector(selectAuth)
  const [online, setOnline] = useState(navigator.onLine)
  const [waiting, setWaiting] = useState(queuedCount())

  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    const count = () => setWaiting(queuedCount())
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    window.addEventListener('offline-queue-changed', count)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
      window.removeEventListener('offline-queue-changed', count)
    }
  }, [])

  useEffect(() => {
    if (!online || !isAuthenticated || !token) return
    let busy = false
    const run = async () => {
      if (busy || !queuedCount()) return
      busy = true
      const { synced, failed } = await flushQueue(token)
      busy = false
      if (synced) toast.success(`${synced} offline order${synced > 1 ? 's' : ''} synced`)
      if (failed) toast.error(`${failed} offline order${failed > 1 ? 's were' : ' was'} rejected by the server`)
    }
    run()
    const id = setInterval(run, 30000) // also retries when "online" but the server was unreachable
    return () => clearInterval(id)
  }, [online, isAuthenticated, token])

  if (online && !waiting) return null
  return (
    <div className="flex items-center gap-2 bg-amber-500 px-4 py-1.5 text-xs font-medium text-amber-950">
      <WifiOff className="h-3.5 w-3.5" />
      {online
        ? `Syncing ${waiting} offline order${waiting > 1 ? 's' : ''}…`
        : `You're offline${waiting ? ` · ${waiting} order${waiting > 1 ? 's' : ''} waiting to sync` : ' · POS sales are saved on this device'}`}
    </div>
  )
}
