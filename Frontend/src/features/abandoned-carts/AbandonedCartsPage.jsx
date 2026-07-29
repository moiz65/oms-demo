import { toast } from 'sonner'
import { Mail } from 'lucide-react'
import { PageHeader } from '@/components/shared/PageHeader'
import { DataTable } from '@/components/shared/DataTable'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { Button } from '@/components/ui/button'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { markCartRecovered } from '@/store/slices/cartsSlice'
import { formatCurrency, formatRelative } from '@/lib/formatters'

export default function AbandonedCartsPage() {
  const dispatch = useAppDispatch()
  const carts = useAppSelector((s) => s.carts.items)

  const handleRecovery = (cart) => {
    toast.success(`Recovery email sent to ${cart.email}`)
    dispatch(markCartRecovered(cart.id))
  }

  const columns = [
    { header: 'Customer', key: 'customerName' },
    { header: 'Email', key: 'email' },
    { header: 'Items', render: (r) => r.items.length },
    { header: 'Value', render: (r) => formatCurrency(r.value) },
    { header: 'Abandoned', render: (r) => formatRelative(r.abandonedAt) },
    {
      header: 'Status',
      render: (r) => (
        <StatusBadge status={r.recovered ? 'recovered' : 'abandoned'} />
      ),
    },
    {
      header: 'Actions',
      render: (r) => !r.recovered && (
        <Button variant="outline" size="sm" onClick={() => handleRecovery(r)}>
          <Mail className="mr-2 h-4 w-4" /> Send Recovery
        </Button>
      ),
    },
  ]

  return (
    <div>
      <PageHeader title="Abandoned Carts" description="Recover lost sales from abandoned shopping carts" />
      <DataTable data={carts} columns={columns} searchKey="customerName" searchPlaceholder="Search customers..." />
    </div>
  )
}
