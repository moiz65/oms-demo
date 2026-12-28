import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'

export const ORDER_STATUS_OPTIONS = [
  { value: 'pending', label: 'New (unreceived)' },
  { value: 'received', label: 'Received' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'preparing', label: 'Preparing' },
  { value: 'on_the_way', label: 'Rider on the way' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'cancelled', label: 'Cancelled' },
]

const STATUS_CLASS = {
  pending: 'text-yellow-600 dark:text-yellow-400',
  received: 'text-cyan-600 dark:text-cyan-400',
  confirmed: 'text-blue-600 dark:text-blue-400',
  preparing: 'text-orange-600 dark:text-orange-400',
  on_the_way: 'text-purple-600 dark:text-purple-400',
  delivered: 'text-green-600 dark:text-green-400',
  rejected: 'text-destructive',
  cancelled: 'text-muted-foreground',
}

/** Allowed next statuses for upcoming orders table */
export function getUpcomingStatusOptions(currentStatus) {
  const base = ORDER_STATUS_OPTIONS.filter((o) => o.value === currentStatus)
  const next = {
    pending: ['confirmed', 'rejected', 'cancelled'],
    received: ['confirmed', 'preparing', 'on_the_way', 'delivered', 'rejected', 'cancelled'],
    confirmed: ['preparing', 'on_the_way', 'delivered', 'rejected', 'cancelled'],
    preparing: ['on_the_way', 'delivered', 'rejected', 'cancelled'],
    on_the_way: ['delivered', 'rejected', 'cancelled'],
  }[currentStatus] || []

  const extras = ORDER_STATUS_OPTIONS.filter((o) => next.includes(o.value))
  return [...base, ...extras]
}

/** All statuses for manual order create */
export const MANUAL_ORDER_STATUS_OPTIONS = ORDER_STATUS_OPTIONS.filter((o) =>
  ['pending', 'received', 'confirmed', 'preparing', 'delivered'].includes(o.value),
)

export function OrderStatusSelect({
  value,
  options = ORDER_STATUS_OPTIONS,
  onChange,
  className,
  disabled = false,
}) {
  const statusClass = STATUS_CLASS[value] || ''

  return (
    <Select value={value} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger className={cn('h-8 w-[150px] text-xs font-medium', statusClass, className)}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((opt) => (
          <SelectItem key={opt.value} value={opt.value}>
            {opt.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}