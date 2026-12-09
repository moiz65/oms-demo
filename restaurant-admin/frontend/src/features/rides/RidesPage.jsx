import { useCallback, useEffect, useRef, useState } from 'react'
import { isToday, parseISO } from 'date-fns'
import { Bike, CheckCircle2, Clock, Wallet } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { StatCard } from '@/components/shared/StatCard'
import { playNewOrderChime } from '@/components/OrdersCustomersSync'
import { PageHeader } from '@/components/shared/PageHeader'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { useAppSelector } from '@/store/hooks'
import { selectAuth } from '@/store/selectors'
import { onLiveChange } from '@/lib/liveEvents'
import { fetchRides, updateRideStatusRequest } from '@/lib/api'
import { hasPermission } from '@/lib/permissions'
import { parseOrderNotes } from '@/lib/orderNotes'
import { formatCurrency, formatDateTime, formatOrderId } from '@/lib/formatters'

// pending = assigned, not started; active = rider is out; previous = delivered
const TABS = [
  { key: 'pending', label: 'Pending', match: (s) => ['pending', 'received', 'confirmed', 'preparing'].includes(s) },
  { key: 'active', label: 'Active', match: (s) => s === 'on_the_way' },
  { key: 'previous', label: 'Previous', match: (s) => s === 'delivered' },
]

export default function RidesPage() {
  const { token, user } = useAppSelector(selectAuth)
  const canRide = hasPermission(user?.permissions, 'rides.manage') && !hasPermission(user?.permissions, 'orders.manage')
  const [rides, setRides] = useState([])
  const [busyId, setBusyId] = useState(null)

  const knownIds = useRef(null)

  const load = useCallback(() => {
    fetchRides(token)
      .then((list) => {
        // Riders get a toast + chime when a new ride is assigned to them.
        const fresh = knownIds.current ? list.filter((o) => !knownIds.current.has(o.id)) : []
        knownIds.current = new Set(list.map((o) => o.id))
        if (canRide && fresh.length) {
          toast.info(fresh.length === 1 ? `New ride assigned · ${formatOrderId(fresh[0].id)}` : `${fresh.length} new rides assigned`)
          playNewOrderChime()
        }
        setRides(list)
      })
      .catch((err) => toast.error(err.message || 'Could not load rides'))
  }, [token, canRide])

  useEffect(() => {
    load()
    const t = setInterval(load, 30000)
    const stop = onLiveChange('orders', load)
    return () => {
      clearInterval(t)
      stop()
    }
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

  const delivered = rides.filter((r) => r.status === 'delivered' && r.updatedAt && isToday(parseISO(r.updatedAt)))

  return (
    <div className="space-y-6">
      <PageHeader
        title="Rides"
        description={canRide ? 'Your deliveries' : 'Deliveries assigned to riders'}
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Pending" value={rides.filter((r) => TABS[0].match(r.status)).length} icon={Clock} />
        <StatCard title="Active" value={rides.filter((r) => r.status === 'on_the_way').length} icon={Bike} />
        <StatCard title="Delivered today" value={delivered.length} icon={CheckCircle2} />
        <StatCard title="Delivered value today" value={formatCurrency(delivered.reduce((s, r) => s + r.total, 0))} icon={Wallet} />
      </div>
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
                        <p>
                          {r.customerName}
                          {r.customerPhone ? (
                            <>
                              {' · '}
                              <a href={`tel:${r.customerPhone}`} className="text-primary hover:underline">{r.customerPhone}</a>
                            </>
                          ) : null}
                        </p>
                        {n.address ? <p className="text-muted-foreground">{n.address}</p> : null}
                        {n.landmark ? <p className="text-xs text-muted-foreground">Landmark: {n.landmark}</p> : null}
                        {n.alternatePhone ? <p className="text-xs text-muted-foreground">Alt. phone: {n.alternatePhone}</p> : null}
                        <p className="text-xs">{(r.items || []).map((i) => `${i.qty}× ${i.name}`).join(', ')}</p>
                        {n.instructions ? <p className="text-xs italic text-muted-foreground">“{n.instructions}”</p> : null}
                        <p className="text-xs text-muted-foreground">
                          {formatCurrency(r.total)}{n.payment ? ` · ${n.payment}` : ''} · {formatDateTime(r.createdAt)}
                          {!canRide && r.riderName ? ` · Rider: ${r.riderName}` : ''}
                        </p>
                      </div>
                      {canRide && r.status === 'pending' ? (
                        <span className="text-xs text-muted-foreground">Waiting for restaurant</span>
                      ) : canRide && t.key !== 'previous' ? (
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
