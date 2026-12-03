import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { PageHeader } from '@/components/shared/PageHeader'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { useAppSelector } from '@/store/hooks'
import { selectAuth } from '@/store/selectors'
import { fetchRides, updateRideStatusRequest } from '@/lib/api'
import { hasPermission } from '@/lib/permissions'
import { parseOrderNotes } from '@/lib/orderNotes'
import { formatCurrency, formatDateTime, formatOrderId } from '@/lib/formatters'

// pending = assigned, not started; active = rider is out; previous = delivered
const TABS = [
  { key: 'pending', label: 'Pending', match: (s) => ['pending', 'confirmed', 'preparing'].includes(s) },
  { key: 'active', label: 'Active', match: (s) => s === 'on_the_way' },
  { key: 'previous', label: 'Previous', match: (s) => s === 'delivered' },
]

export default function RidesPage() {
  const { token, user } = useAppSelector(selectAuth)
  const canRide = hasPermission(user?.permissions, 'rides.manage') && !hasPermission(user?.permissions, 'orders.manage')
  const [rides, setRides] = useState([])
  const [busyId, setBusyId] = useState(null)

  const load = useCallback(() => {
    fetchRides(token).then(setRides).catch((err) => toast.error(err.message || 'Could not load rides'))
  }, [token])

  useEffect(() => {
    load()
    const t = setInterval(load, 30000)
    return () => clearInterval(t)
  }, [load])

  const move = async (id, status) => {
    setBusyId(id)
    try {
      await updateRideStatusRequest(token, id, status)
      load()
    } catch (err) {
      toast.error(err.message || 'Could not update ride')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Rides"
        description={canRide ? 'Your deliveries' : 'Deliveries assigned to riders'}
      />
      <Tabs defaultValue="active">
        <TabsList>
          {TABS.map((t) => (
            <TabsTrigger key={t.key} value={t.key}>
              {t.label} ({rides.filter((r) => t.match(r.status)).length})
            </TabsTrigger>
          ))}
        </TabsList>
        {TABS.map((t) => {
          const list = rides.filter((r) => t.match(r.status))
          return (
            <TabsContent key={t.key} value={t.key} className="grid gap-3">
              {list.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">No {t.label.toLowerCase()} rides</p>
              ) : null}
              {list.map((r) => {
                const n = parseOrderNotes(r.notes)
                return (
                  <Card key={r.id}>
                    <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                      <div className="min-w-0 space-y-1 text-sm">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-semibold">{formatOrderId(r.id)}</span>
                          <StatusBadge status={r.status} />
                        </div>
                        <p>{r.customerName}{r.customerPhone ? ` · ${r.customerPhone}` : ''}</p>
                        {n.address ? <p className="text-muted-foreground">{n.address}</p> : null}
                        <p className="text-xs text-muted-foreground">
                          {formatCurrency(r.total)}{n.payment ? ` · ${n.payment}` : ''} · {formatDateTime(r.createdAt)}
                          {!canRide && r.riderName ? ` · Rider: ${r.riderName}` : ''}
                        </p>
                      </div>
                      {canRide && t.key !== 'previous' ? (
                        <Button
                          disabled={busyId === r.id}
                          onClick={() => move(r.id, t.key === 'pending' ? 'on_the_way' : 'delivered')}
                        >
                          {t.key === 'pending' ? 'Start ride' : 'Mark delivered'}
                        </Button>
                      ) : null}
                    </CardContent>
                  </Card>
                )
              })}
            </TabsContent>
          )
        })}
      </Tabs>
    </div>
  )
}
