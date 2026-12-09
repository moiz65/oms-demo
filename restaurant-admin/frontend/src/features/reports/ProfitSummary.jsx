import { StatCard } from '@/components/shared/StatCard'
import { formatCurrency } from '@/lib/formatters'
import { useSalesProfit } from './useSalesProfit'

export function ProfitSummary({ profit, expenses, title = 'Profit summary' }) {
  if (!profit) return null
  const amount = (value) => value == null ? '—' : formatCurrency(value)
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">{title}</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Delivered sales" value={amount(profit.sales)} />
        <StatCard title="Product costs" value={amount(profit.cost)} />
        <StatCard title="Profit before expenses" value={amount(profit.grossProfit)} />
        {expenses != null ? (
          <StatCard title="Profit after expenses" value={amount(profit.grossProfit == null ? null : profit.grossProfit - expenses)} />
        ) : null}
      </div>
      <p className="text-xs text-muted-foreground">
        Sales include tax and delivery. Profit before expenses = delivered sales − product costs.
        {profit.unknownItems ? ` ${profit.unknownItems} item(s) have unknown cost; profit is unavailable.` : ''}
        {profit.estimatedItems ? ` ${profit.estimatedItems} older item(s) use current costs as an estimate.` : ''}
      </p>
    </section>
  )
}

export function SalesProfitSummary({ title, allBranches = false, currentBusinessDay = false, refreshInterval = 0 }) {
  const { allowed, profit, error } = useSalesProfit({ allBranches, currentBusinessDay, refreshInterval })
  if (!allowed) return null
  if (error) return <p role="alert" className="text-sm text-destructive">{error}</p>
  if (!profit) return <p className="text-sm text-muted-foreground">Loading profit summary…</p>
  return <ProfitSummary profit={profit} title={title} />
}
