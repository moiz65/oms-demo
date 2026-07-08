import { PageHeader } from '@/components/shared/PageHeader'
import { DataTable } from '@/components/shared/DataTable'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { useAppSelector } from '@/store/hooks'
import { selectRejectedOrders } from '@/store/selectors'
import { formatCurrency, formatDateTime } from '@/lib/formatters'

export default function RejectedOrdersPage() {
  const orders = useAppSelector(selectRejectedOrders)

  const columns = [
    { header: 'Order ID', key: 'id', render: (r) => <span className="font-mono text-xs">{r.id}</span> },
    { header: 'Customer', key: 'customerName' },
    { header: 'Items', render: (r) => r.items.length },
    { header: 'Total', render: (r) => formatCurrency(r.total) },
    { header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    { header: 'Date', render: (r) => formatDateTime(r.createdAt) },
  ]

  return (
    <div>
      <PageHeader
        title="Rejected Orders"
        description="View cancelled and rejected orders"
      />
      <DataTable
        data={orders}
        columns={columns}
        searchKey="customerName"
        searchPlaceholder="Search customers..."
        emptyMessage="No rejected orders found."
      />
    </div>
  )
}
