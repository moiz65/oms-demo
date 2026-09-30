import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { PageHeader } from '@/components/shared/PageHeader'
import { DataTable } from '@/components/shared/DataTable'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { BranchBadge } from '@/components/shared/BranchBadge'
import { Input } from '@/components/ui/input'
import { useAppSelector } from '@/store/hooks'
import { selectIsAllBranches, selectOrders } from '@/store/selectors'
import { formatCurrency, formatDateTime, formatOrderId } from '@/lib/formatters'

function isWalkInOrder(order) {
  if (!order) return false
  if (!order.customerId) return true
  const notes = String(order.notes || '')
  return notes.includes('Source: POS')
}

function contactOrDash(value) {
  const v = String(value || '').trim()
  if (!v) return '—'
  if (/@(guest|saved|pos)\.local$/i.test(v)) return '—'
  return v
}

export default function WalkinOrdersPage() {
  const orders = useAppSelector(selectOrders)
  const allMode = useAppSelector(selectIsAllBranches)
  const [search, setSearch] = useState('')

  const walkins = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (orders || [])
      .filter(isWalkInOrder)
      .filter((o) => {
        if (!q) return true
        const hay = `${o.id} ${o.customerName} ${o.total} ${o.status}`.toLowerCase()
        return hay.includes(q)
      })
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
  }, [orders, search])

  const columns = [
    {
      header: 'Track ID',
      render: (r) => (
        <span className="font-mono text-xs font-semibold">{formatOrderId(r.id)}</span>
      ),
    },
    {
      header: 'Customer',
      render: (r) => (
        <div>
          <p className="font-medium">{r.customerId ? r.customerName : 'Walk-in'}</p>
          <p className="text-xs text-muted-foreground">
            {contactOrDash(r.customerPhone)} · {contactOrDash(r.customerEmail)}
          </p>
        </div>
      ),
    },
    ...(allMode
      ? [{ header: 'Branch', render: (r) => <BranchBadge branchId={r.branchId} /> }]
      : []),
    {
      header: 'Items',
      render: (r) => r.items?.length || 0,
    },
    {
      header: 'Total',
      render: (r) => formatCurrency(r.total),
    },
    {
      header: 'Status',
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      header: 'Punched',
      render: (r) => formatDateTime(r.createdAt),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Walk-in / POS orders"
        description="Counter punches tracked without creating Customers records. Kitchen still sees them in Incoming Orders."
      />

      <div className="flex flex-wrap items-center gap-3">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search track id or name…"
          className="max-w-sm"
        />
        <p className="text-sm text-muted-foreground">
          {walkins.length} order{walkins.length === 1 ? '' : 's'} ·{' '}
          <Link to="/orders/upcoming" className="text-primary hover:underline">
            Open Incoming Orders
          </Link>
        </p>
      </div>

      <DataTable columns={columns} data={walkins} emptyMessage="No walk-in / POS orders yet" />
    </div>
  )
}
