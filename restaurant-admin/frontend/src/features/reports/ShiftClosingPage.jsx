import { useCallback, useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Download, RefreshCw, Clock, Store, Layers } from 'lucide-react'
import { PageHeader } from '@/components/shared/PageHeader'
import { StatCard } from '@/components/shared/StatCard'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useAppSelector } from '@/store/hooks'
import {
  selectAccessibleActiveBranches,
  selectAuth,
  selectIsAllBranches,
  selectSelectedBranchId,
} from '@/store/selectors'
import { fetchShiftClosing } from '@/lib/api'
import { formatCurrency } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import { ProfitSummary } from '@/features/reports/ProfitSummary'

function todayKarachiDate() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

function downloadCsv(filename, headers, rows) {
  const csv = [headers, ...rows]
    .map((r) =>
      r
        .map((cell) => {
          const s = String(cell ?? '')
          return s.includes(',') || s.includes('"') || s.includes('\n')
            ? `"${s.replace(/"/g, '""')}"`
            : s
        })
        .join(','),
    )
    .join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

function ClosingSummary({ closing, highlight }) {
  if (!closing) return null
  const s = closing.sales
  const e = closing.expenses

  return (
    <div className="space-y-4">
      <div
        className={cn(
          'rounded-xl border p-4',
          highlight && 'border-primary/30 bg-primary/5',
        )}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-lg font-semibold">{closing.branchName}</p>
            <p className="text-sm text-muted-foreground">{closing.shift?.label}</p>
            {closing.shift?.start && closing.shift?.end ? (
              <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                <Clock className="h-3.5 w-3.5" />
                {closing.shift.start} → {closing.shift.end}
                {closing.shift.overnight ? ' (overnight)' : ''}
              </p>
            ) : null}
          </div>
          <div className="text-right">
            <p className="text-xs uppercase text-muted-foreground">Delivered sales</p>
            <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              {formatCurrency(s.grossSales)}
            </p>
            <p className="text-xs text-muted-foreground">
              Profit after expenses {closing.profit?.grossProfit == null ? '—' : formatCurrency(closing.profit.grossProfit - e.total)}
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Orders in shift" value={s.totalOrders} />
        <StatCard title="Delivered" value={s.deliveredCount} />
        <StatCard title="Avg ticket" value={formatCurrency(s.avgTicket)} />
        <StatCard title="Expenses" value={formatCurrency(e.total)} />
      </div>
      <ProfitSummary profit={closing.profit} expenses={e.total} />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">By status</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5 text-sm">
            {Object.entries(s.byStatus || {}).map(([status, count]) =>
              count ? (
                <div key={status} className="flex justify-between capitalize">
                  <span className="text-muted-foreground">{status}</span>
                  <span className="font-medium tabular-nums">{count}</span>
                </div>
              ) : null,
            )}
            {!s.totalOrders ? (
              <p className="text-muted-foreground">No orders in this shift.</p>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Channel / source</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Walk-in / POS</span>
              <span className="font-medium tabular-nums">{s.walkInCount}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Saved customers</span>
              <span className="font-medium tabular-nums">{s.customerCount}</span>
            </div>
            {Object.entries(s.bySource || {}).map(([source, count]) => (
              <div key={source} className="flex justify-between capitalize">
                <span className="text-muted-foreground">{source}</span>
                <span className="font-medium tabular-nums">{count}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Totals</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Subtotal</span>
              <span className="tabular-nums">{formatCurrency(s.subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Discounts</span>
              <span className="tabular-nums">
                −{formatCurrency((s.offerDiscount || 0) + (s.couponDiscount || 0))}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Tax</span>
              <span className="tabular-nums">{formatCurrency(s.taxAmount)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Shipping</span>
              <span className="tabular-nums">{formatCurrency(s.shippingFee)}</span>
            </div>
            <div className="flex justify-between border-t pt-1.5 font-semibold">
              <span>Gross delivered</span>
              <span className="tabular-nums">{formatCurrency(s.grossSales)}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Payment mix (delivered)</CardTitle>
          </CardHeader>
          <CardContent>
            {Object.keys(s.byPayment || {}).length ? (
              <div className="space-y-1.5 text-sm">
                {Object.entries(s.byPayment).map(([method, amount]) => (
                  <div key={method} className="flex justify-between">
                    <span className="text-muted-foreground">{method}</span>
                    <span className="font-medium tabular-nums">{formatCurrency(amount)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No delivered payments.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Top items (delivered)</CardTitle>
          </CardHeader>
          <CardContent>
            {(s.itemBreakdown || []).length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-muted-foreground">
                      <th className="pb-2 font-medium">Item</th>
                      <th className="pb-2 font-medium">Qty</th>
                      <th className="pb-2 font-medium">Revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {s.itemBreakdown.slice(0, 12).map((item) => (
                      <tr key={item.name} className="border-b last:border-0">
                        <td className="py-1.5">{item.name}</td>
                        <td className="py-1.5 tabular-nums">{item.qty}</td>
                        <td className="py-1.5 tabular-nums">{formatCurrency(item.revenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No sold items in this shift.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

export default function ShiftClosingPage({ embedded = false } = {}) {
  const { token } = useAppSelector(selectAuth)
  const branches = useAppSelector(selectAccessibleActiveBranches)
  const allMode = useAppSelector(selectIsAllBranches)
  const selectedBranchId = useAppSelector(selectSelectedBranchId)

  const [date, setDate] = useState(todayKarachiDate)
  const [branchFilter, setBranchFilter] = useState('all')
  const [loading, setLoading] = useState(false)
  const [report, setReport] = useState(null)
  const [viewBranchId, setViewBranchId] = useState('combined')

  useEffect(() => {
    if (!allMode && selectedBranchId) {
      setBranchFilter(selectedBranchId)
    }
  }, [allMode, selectedBranchId])

  const load = useCallback(async () => {
    if (!token) return
    setLoading(true)
    try {
      const data = await fetchShiftClosing(token, {
        date,
        branchId: branchFilter === 'all' ? undefined : branchFilter,
      })
      setReport(data)
      if (branchFilter !== 'all' && data.branches?.[0]) {
        setViewBranchId(data.branches[0].branchId)
      } else {
        setViewBranchId('combined')
      }
    } catch (err) {
      toast.error(err.message || 'Failed to load shift closing')
      setReport(null)
    } finally {
      setLoading(false)
    }
  }, [token, date, branchFilter])

  useEffect(() => {
    load()
  }, [load])

  const activeClosing = useMemo(() => {
    if (!report) return null
    if (viewBranchId === 'combined') return report.combined
    return report.branches?.find((b) => b.branchId === viewBranchId) || report.combined
  }, [report, viewBranchId])

  const handleExport = () => {
    if (!report?.branches?.length) {
      toast.error('Nothing to export')
      return
    }
    const headers = [
      'Branch',
      'Shift',
      'Start',
      'End',
      'Orders',
      'Delivered',
      'Gross sales',
      'Product costs',
      'Profit before expenses',
      'Expenses',
      'Profit after expenses',
      'Unknown cost items',
      'Estimated cost items',
      'Walk-in',
      'Customers',
    ]
    const rows = [
      ...report.branches.map((b) => [
        b.branchName,
        b.shift?.hoursLabel || '',
        b.shift?.start || '',
        b.shift?.end || '',
        b.sales.totalOrders,
        b.sales.deliveredCount,
        b.sales.grossSales.toFixed(2),
        b.profit.cost,
        b.profit.grossProfit,
        b.expenses.total.toFixed(2),
        b.profit.grossProfit == null ? '' : (b.profit.grossProfit - b.expenses.total).toFixed(2),
        b.profit.unknownItems,
        b.profit.estimatedItems,
        b.sales.walkInCount,
        b.sales.customerCount,
      ]),
      [
        report.combined.branchName,
        'Combined',
        '',
        '',
        report.combined.sales.totalOrders,
        report.combined.sales.deliveredCount,
        report.combined.sales.grossSales.toFixed(2),
        report.combined.profit.cost,
        report.combined.profit.grossProfit,
        report.combined.expenses.total.toFixed(2),
        report.combined.profit.grossProfit == null ? '' : (report.combined.profit.grossProfit - report.combined.expenses.total).toFixed(2),
        report.combined.profit.unknownItems,
        report.combined.profit.estimatedItems,
        report.combined.sales.walkInCount,
        report.combined.sales.customerCount,
      ],
    ]
    downloadCsv(`shift-closing-${report.businessDate}.csv`, headers, rows)
  }

  return (
    <div className="space-y-6">
      {embedded ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            Day-end closing by shift hours (Pakistan time), including expenses and net.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={load} disabled={loading}>
              <RefreshCw className={cn('mr-2 h-4 w-4', loading && 'animate-spin')} />
              Refresh
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={handleExport} disabled={!report}>
              <Download className="mr-2 h-4 w-4" /> Export CSV
            </Button>
          </div>
        </div>
      ) : (
        <PageHeader
          title="Shift closing"
          description="Day-end closing for each branch from shift open to shift close (Pakistan time), plus a combined total."
          action={
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" onClick={load} disabled={loading}>
                <RefreshCw className={cn('mr-2 h-4 w-4', loading && 'animate-spin')} />
                Refresh
              </Button>
              <Button type="button" variant="outline" onClick={handleExport} disabled={!report}>
                <Download className="mr-2 h-4 w-4" /> Export CSV
              </Button>
            </div>
          }
        />
      )}

      <Card>
        <CardContent className="grid gap-4 pt-6 sm:grid-cols-3">
          <div className="grid gap-2">
            <Label htmlFor="closing-date">Business day</Label>
            <Input
              id="closing-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
            <p className="text-[11px] text-muted-foreground">
              Overnight shifts (e.g. 11:00–02:00) count sales until close the next morning.
            </p>
          </div>
          <div className="grid gap-2">
            <Label>Branch</Label>
            <Select value={branchFilter} onValueChange={setBranchFilter}>
              <SelectTrigger>
                <SelectValue placeholder="All branches" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All branches</SelectItem>
                {branches.map((b) => (
                  <SelectItem key={b.id} value={b.id}>
                    {b.name}
                    {b.opensAt && b.closesAt ? ` · ${b.opensAt}–${b.closesAt}` : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label>View</Label>
            <Select value={viewBranchId} onValueChange={setViewBranchId} disabled={!report}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {report?.branches?.length > 1 || branchFilter === 'all' ? (
                  <SelectItem value="combined">
                    <span className="inline-flex items-center gap-1.5">
                      <Layers className="h-3.5 w-3.5" /> Combined closing
                    </span>
                  </SelectItem>
                ) : null}
                {(report?.branches || []).map((b) => (
                  <SelectItem key={b.branchId} value={b.branchId}>
                    <span className="inline-flex items-center gap-1.5">
                      <Store className="h-3.5 w-3.5" /> {b.branchName}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {loading && !report ? (
        <p className="text-sm text-muted-foreground">Loading shift closing…</p>
      ) : null}

      {report && activeClosing ? (
        <>
          {viewBranchId === 'combined' && report.branches?.length > 1 ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Branches at a glance</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-left text-muted-foreground">
                        <th className="pb-2 font-medium">Branch</th>
                        <th className="pb-2 font-medium">Shift</th>
                        <th className="pb-2 font-medium">Orders</th>
                        <th className="pb-2 font-medium">Delivered</th>
                        <th className="pb-2 font-medium">Sales</th>
                        <th className="pb-2 font-medium">Expenses</th>
                        <th className="pb-2 font-medium">Profit after expenses</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.branches.map((b) => (
                        <tr
                          key={b.branchId}
                          className="cursor-pointer border-b last:border-0 hover:bg-muted/40"
                          onClick={() => setViewBranchId(b.branchId)}
                        >
                          <td className="py-2 font-medium">{b.branchName}</td>
                          <td className="py-2 text-muted-foreground">{b.shift?.hoursLabel}</td>
                          <td className="py-2 tabular-nums">{b.sales.totalOrders}</td>
                          <td className="py-2 tabular-nums">{b.sales.deliveredCount}</td>
                          <td className="py-2 tabular-nums">{formatCurrency(b.sales.grossSales)}</td>
                          <td className="py-2 tabular-nums">{formatCurrency(b.expenses.total)}</td>
                          <td className="py-2 tabular-nums font-medium">
                            {b.profit.grossProfit == null ? '—' : formatCurrency(b.profit.grossProfit - b.expenses.total)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          ) : null}

          <ClosingSummary
            closing={activeClosing}
            highlight={viewBranchId === 'combined'}
          />
        </>
      ) : null}
    </div>
  )
}
