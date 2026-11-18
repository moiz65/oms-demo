import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import {
  ArrowLeft,
  ArrowRight,
  ArrowRightLeft,
  Check,
  MapPin,
  Package,
  User,
} from 'lucide-react'
import { PageHeader } from '@/components/shared/PageHeader'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import {
  selectAccessibleActiveBranches,
  selectAuth,
  selectBranchNameById,
  selectIsAllBranches,
  selectOrders,
  selectSelectedBranchId,
  selectWriteBranchId,
} from '@/store/selectors'
import { deleteOrder, updateOrder } from '@/store/slices/ordersSlice'
import { fetchOrderById, transferOrderRequest } from '@/lib/api'
import { isDemoRecord } from '@/lib/branches'
import { formatCurrency, formatDateTime, formatOrderId } from '@/lib/formatters'
import { usePermission } from '@/hooks/usePermission'
import { cn } from '@/lib/utils'

export default function OrderTransferPage() {
  const { orderId } = useParams()
  const navigate = useNavigate()
  const dispatch = useAppDispatch()
  const { token } = useAppSelector(selectAuth)
  const { canManage } = usePermission()
  const canEdit = canManage('orders')
  const orders = useAppSelector(selectOrders)
  const branches = useAppSelector(selectAccessibleActiveBranches)
  const branchNames = useAppSelector(selectBranchNameById)
  const allMode = useAppSelector(selectIsAllBranches)
  const selectedBranchId = useAppSelector(selectSelectedBranchId)
  const writeBranchId = useAppSelector(selectWriteBranchId)

  const cached = useMemo(
    () => (orders || []).find((o) => o.id === orderId) || null,
    [orders, orderId],
  )

  const [order, setOrder] = useState(cached)
  const [loading, setLoading] = useState(!cached)
  const [toBranchId, setToBranchId] = useState('')
  const [note, setNote] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!token || !orderId) return
    if (cached) {
      setOrder(cached)
      setLoading(false)
      return
    }
    let active = true
    setLoading(true)
    fetchOrderById(token, orderId)
      .then((o) => {
        if (!active) return
        setOrder(o)
      })
      .catch((err) => {
        if (!active) return
        toast.error(err.message || 'Order not found')
        setOrder(null)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [token, orderId, cached])

  const fromBranchId = order?.branchId || null
  const fromName = fromBranchId
    ? branchNames[fromBranchId] || fromBranchId
    : 'Unassigned'

  const targets = useMemo(
    () => (branches || []).filter((b) => b.id !== fromBranchId),
    [branches, fromBranchId],
  )

  const selectedTarget = targets.find((b) => b.id === toBranchId) || null

  const backToPending = () => navigate('/orders?tab=pending')

  const handleTransfer = async () => {
    if (!canEdit) {
      toast.error('You do not have permission to transfer orders')
      return
    }
    if (!order) return
    if (order.status !== 'pending') {
      toast.error('Only pending orders can be transferred')
      return
    }
    if (!toBranchId) {
      toast.error('Choose a destination branch')
      return
    }
    if (isDemoRecord(order)) {
      toast.error('Demo orders cannot be transferred')
      return
    }

    setSubmitting(true)
    try {
      const data = await transferOrderRequest(token, order.id, {
        branchId: toBranchId,
        note: note.trim() || undefined,
      })
      const next = data.order
      const toName = data.transfer?.toBranchName || branchNames[toBranchId] || 'branch'

      if (
        !allMode &&
        next.branchId &&
        next.branchId !== selectedBranchId &&
        next.branchId !== writeBranchId
      ) {
        dispatch(deleteOrder(next.id))
      } else {
        dispatch(updateOrder(next))
      }

      toast.success(`Transferred to ${toName}`)
      navigate('/orders?tab=pending', { replace: true })
    } catch (err) {
      toast.error(err.message || 'Failed to transfer order')
    } finally {
      setSubmitting(false)
    }
  }

  if (!canEdit) {
    return (
      <div className="space-y-4">
        <PageHeader title="Transfer order" description="Move a pending order to another branch" />
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            You need order manage permission to transfer orders.
            <div className="mt-4">
              <Button type="button" variant="outline" asChild>
                <Link to="/orders?tab=pending">Back to orders</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <PageHeader title="Transfer order" description="Loading…" />
        <p className="text-sm text-muted-foreground">Fetching order details…</p>
      </div>
    )
  }

  if (!order) {
    return (
      <div className="space-y-4">
        <PageHeader title="Transfer order" description="Order not found" />
        <Button type="button" variant="outline" onClick={backToPending}>
          <ArrowLeft className="mr-2 h-4 w-4" /> Back to pending
        </Button>
      </div>
    )
  }

  if (order.status !== 'pending') {
    return (
      <div className="space-y-4">
        <PageHeader
          title="Transfer order"
          description="Only pending orders can be moved between branches"
        />
        <Card>
          <CardContent className="space-y-3 py-8 text-center">
            <p className="text-sm text-muted-foreground">
              Order <span className="font-mono font-semibold">{formatOrderId(order.id)}</span> is{' '}
              <StatusBadge status={order.status} /> — transfer is unavailable.
            </p>
            <Button type="button" variant="outline" onClick={backToPending}>
              <ArrowLeft className="mr-2 h-4 w-4" /> Back to pending
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="-ml-2 h-8 px-2 text-muted-foreground"
            onClick={backToPending}
          >
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            Pending orders
          </Button>
          <PageHeader
            title="Transfer order"
            description="Send this pending order to another branch. Kitchen status stays Pending."
          />
        </div>
      </div>

      {/* Journey strip */}
      <div className="grid gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
        <Card className="border-dashed bg-muted/20">
          <CardContent className="flex items-start gap-3 py-4">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-background border">
              <MapPin className="h-4 w-4 text-muted-foreground" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                From
              </p>
              <p className="truncate text-base font-semibold">{fromName}</p>
              <p className="text-xs text-muted-foreground">Current branch</p>
            </div>
          </CardContent>
        </Card>

        <div className="hidden justify-center sm:flex">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
            <ArrowRightLeft className="h-4 w-4" />
          </div>
        </div>

        <Card
          className={cn(
            'border-primary/25 bg-primary/5 transition-colors',
            !selectedTarget && 'border-dashed bg-muted/10',
          )}
        >
          <CardContent className="flex items-start gap-3 py-4">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
              <MapPin className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-primary/80">
                To
              </p>
              <p className="truncate text-base font-semibold">
                {selectedTarget?.name || 'Choose a branch'}
              </p>
              <p className="text-xs text-muted-foreground">
                {selectedTarget?.city || 'Destination kitchen'}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        {/* Order summary */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Package className="h-4 w-4 text-muted-foreground" />
              Order summary
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs text-muted-foreground">Track ID</p>
                <p className="font-mono text-lg font-bold tracking-wide">
                  {formatOrderId(order.id)}
                </p>
              </div>
              <StatusBadge status={order.status} />
            </div>

            <div className="rounded-xl border bg-muted/30 px-3 py-3">
              <div className="flex items-start gap-2">
                <User className="mt-0.5 h-4 w-4 text-muted-foreground" />
                <div className="min-w-0">
                  <p className="font-medium">{order.customerName || '—'}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {[order.customerPhone, order.customerEmail].filter(Boolean).join(' · ') ||
                      'No contact on file'}
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Items
              </p>
              <ul className="divide-y rounded-xl border">
                {(order.items || []).map((item, idx) => (
                  <li
                    key={item.id || `${item.name}-${idx}`}
                    className="flex items-center justify-between gap-3 px-3 py-2 text-sm"
                  >
                    <span className="min-w-0 truncate">
                      <span className="tabular-nums text-muted-foreground">{item.qty}×</span>{' '}
                      {item.name}
                    </span>
                    <span className="shrink-0 tabular-nums font-medium">
                      {formatCurrency(Number(item.price) * Number(item.qty))}
                    </span>
                  </li>
                ))}
                {!(order.items || []).length ? (
                  <li className="px-3 py-4 text-sm text-muted-foreground">No items</li>
                ) : null}
              </ul>
            </div>

            <div className="flex items-center justify-between border-t pt-3 text-sm">
              <span className="text-muted-foreground">Total</span>
              <span className="text-lg font-bold tabular-nums text-primary">
                {formatCurrency(order.total)}
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Placed {formatDateTime(order.createdAt)}
            </p>
          </CardContent>
        </Card>

        {/* Destination picker */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Choose destination</CardTitle>
            <p className="text-sm text-muted-foreground">
              Pick which branch should receive and prepare this order.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            {targets.length ? (
              <div className="grid gap-2 sm:grid-cols-1">
                {targets.map((branch) => {
                  const active = toBranchId === branch.id
                  return (
                    <button
                      key={branch.id}
                      type="button"
                      onClick={() => setToBranchId(branch.id)}
                      className={cn(
                        'flex w-full items-start gap-3 rounded-xl border px-3 py-3 text-left transition-all',
                        active
                          ? 'border-primary bg-primary/5 shadow-sm ring-1 ring-primary/30'
                          : 'hover:border-primary/40 hover:bg-muted/40',
                      )}
                    >
                      <div
                        className={cn(
                          'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border',
                          active
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'bg-background text-muted-foreground',
                        )}
                      >
                        {active ? <Check className="h-4 w-4" /> : <MapPin className="h-4 w-4" />}
                      </div>
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold">{branch.name}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {[branch.city, branch.address].filter(Boolean).join(' · ') ||
                            'Active branch'}
                        </span>
                      </span>
                      {active ? (
                        <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-primary" />
                      ) : null}
                    </button>
                  )
                })}
              </div>
            ) : (
              <p className="rounded-xl border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
                No other active branches are available for transfer.
              </p>
            )}

            <div className="grid gap-2">
              <Label htmlFor="transfer-note">Note (optional)</Label>
              <Input
                id="transfer-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Closer to delivery area"
                maxLength={500}
              />
            </div>

            <div className="flex flex-wrap gap-2 border-t pt-4">
              <Button type="button" variant="outline" onClick={backToPending} disabled={submitting}>
                Cancel
              </Button>
              <Button
                type="button"
                className="min-w-[140px]"
                onClick={handleTransfer}
                disabled={submitting || !toBranchId || !targets.length}
              >
                <ArrowRightLeft className="mr-2 h-4 w-4" />
                {submitting ? 'Transferring…' : 'Confirm transfer'}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
