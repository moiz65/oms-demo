import { Badge } from '@/components/ui/badge'

const statusConfig = {
  pending: { label: 'Pending', variant: 'outline', className: 'border-yellow-500 text-yellow-600 dark:text-yellow-400' },
  confirmed: { label: 'Confirmed', variant: 'outline', className: 'border-blue-500 text-blue-600 dark:text-blue-400' },
  preparing: { label: 'Preparing', variant: 'outline', className: 'border-orange-500 text-orange-600 dark:text-orange-400' },
  delivered: { label: 'Delivered', variant: 'outline', className: 'border-green-500 text-green-600 dark:text-green-400' },
  rejected: { label: 'Rejected', variant: 'destructive' },
  cancelled: { label: 'Cancelled', variant: 'secondary' },
  active: { label: 'Active', variant: 'default' },
  inactive: { label: 'Inactive', variant: 'secondary' },
  out_of_stock: { label: 'Out of Stock', variant: 'destructive' },
  approved: { label: 'Approved', variant: 'default', className: 'bg-green-600' },
  admin: { label: 'Admin', variant: 'default' },
  manager: { label: 'Manager', variant: 'outline', className: 'border-blue-500 text-blue-600' },
  staff: { label: 'Staff', variant: 'secondary' },
}

export function StatusBadge({ status }) {
  const config = statusConfig[status] || { label: status, variant: 'outline' }
  return (
    <Badge variant={config.variant} className={config.className}>
      {config.label}
    </Badge>
  )
}
