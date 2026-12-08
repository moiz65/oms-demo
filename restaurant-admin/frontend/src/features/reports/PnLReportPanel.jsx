import { useCallback, useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Download, RefreshCw, TrendingDown, TrendingUp, Wallet } from 'lucide-react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Legend,
} from 'recharts'
import { StatCard } from '@/components/shared/StatCard'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { DataTable } from '@/components/shared/DataTable'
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
import { fetchProfitAndLoss } from '@/lib/api'
import { formatCurrency, formatCurrencyCompact } from '@/lib/formatters'

const COLORS = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)']

function defaultFrom() {
  const d = new Date()
  d.setDate(d.getDate() - 29)
  return d.toISOString().slice(0, 10)
}

export function PnLReportPanel() {
  const { token } = useAppSelector(selectAuth)
  const selectedBranchId = useAppSelector(selectSelectedBranchId)
  const allMode = useAppSelector(selectIsAllBranches)
  const branches = useAppSelector(selectAccessibleActiveBranches)

  const [from, setFrom] = useState(defaultFrom)
  const [to, setTo] = useState(() => new Date().toISOString().slice(0, 10))
  const [branchFilter, setBranchFilter] = useState('current')
  const [loading, setLoading] = useState(false)
  const [data, setData] = useState(null)

  const resolvedBranchId = useMemo(() => {
    if (branchFilter === 'all') return null
    if (branchFilter === 'current') return allMode ? null : selectedBranchId
    return branchFilter
  }, [branchFilter, allMode, selectedBranchId])

  const load = useCallback(async () => {
    if (!token) return
    setLoading(true)
    try {
      const result = await fetchProfitAndLoss(token, {
        from,
        to,
        ...(resolvedBranchId ? { branchId: resolvedBranchId } : {}),
      })
      setData(result)
    } catch (err) {
      toast.error(err.message || 'Failed to load P&L')
    } finally {
      setLoading(false)
    }
  }, [token, from, to, resolvedBranchId])

  useEffect(() => {
    load()
  }, [load])

  const kpis = data?.kpis

  const exportCsv = () => {
    if (!data) return
    const headers = ['Branch', 'Revenue', 'Product costs', 'Profit before expenses', 'Expenses', 'Net profit', 'Margin %', 'Orders', 'Unknown cost items', 'Estimated cost items']
    const rows = (data.branches || []).map((b) => [
      b.branchName,
      b.revenue,
      b.cost,
      b.grossProfit,
      b.expenses,
      b.net,
      b.marginPct != null ? b.marginPct.toFixed(1) : '',
      b.deliveredOrders,
      b.unknownItems,
      b.estimatedItems,
    ])
    const csv = [
      ['Summary'], ['Revenue (including tax and delivery)', data.kpis.revenue],
      ['Product costs', data.kpis.cost], ['Profit before expenses', data.kpis.grossProfit],
      ['Expenses', data.kpis.expenses], ['Net profit', data.kpis.netProfit],
      ['Unknown cost items', data.kpis.unknownItems], ['Estimated cost items', data.kpis.estimatedItems],
      [], headers, ...rows,
    ].map((r) => r.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `pnl-${from}-to-${to}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const columns = [
    { header: 'Branch', key: 'branchName' },
    { header: 'Revenue', render: (r) => formatCurrency(r.revenue) },
    { header: 'Product costs', render: (r) => r.cost == null ? '—' : formatCurrency(r.cost) },
    { header: 'Profit before expenses', render: (r) => r.grossProfit == null ? '—' : formatCurrency(r.grossProfit) },
    { header: 'Expenses', render: (r) => formatCurrency(r.expenses) },
    {
      header: 'Net',
      render: (r) => (
        <span className={r.net >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-destructive'}>
          {r.net == null ? '—' : formatCurrency(r.net)}
        </span>
      ),
    },
    {
      header: 'Margin',
      render: (r) => (r.marginPct == null ? '—' : `${r.marginPct.toFixed(1)}%`),
    },
    { header: 'Delivered', key: 'deliveredOrders' },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">From</Label>
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-40" />
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">To</Label>
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-40" />
        </div>
        <div className="w-52 space-y-1">
          <Label className="text-xs text-muted-foreground">Branch</Label>
          <Select value={branchFilter} onValueChange={setBranchFilter}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="current">Current selection</SelectItem>
              <SelectItem value="all">All branches</SelectItem>
              {branches.map((b) => (
                <SelectItem key={b.id} value={b.id}>
                  {b.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button type="button" variant="outline" onClick={load} disabled={loading}>
          <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
        <Button type="button" variant="outline" onClick={exportCsv} disabled={!data}>
          <Download className="mr-2 h-4 w-4" />
          Export CSV
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Gross sales"
          value={formatCurrency(kpis?.revenue || 0)}
          icon={TrendingUp}
          description={`${kpis?.deliveredOrders || 0} delivered orders`}
        />
        <StatCard
          title="Operating expenses"
          value={formatCurrency(kpis?.expenses || 0)}
          icon={TrendingDown}
          description={`${kpis?.expenseCount || 0} expense records`}
        />
        <StatCard
          title="Product costs"
          value={kpis?.cost == null ? '—' : formatCurrency(kpis.cost)}
          description="Delivered items"
        />
        <StatCard
          title="Profit before expenses"
          value={kpis?.grossProfit == null ? '—' : formatCurrency(kpis.grossProfit)}
        />
        <StatCard
          title="Net operating profit"
          value={kpis?.netProfit == null ? '—' : formatCurrency(kpis.netProfit)}
          icon={Wallet}
          description={
            kpis?.marginPct == null ? '—' : `Margin ${kpis.marginPct.toFixed(1)}%`
          }
          className={
            kpis?.netProfit == null
              ? ''
              : kpis.netProfit >= 0
              ? 'border-emerald-500/20 bg-emerald-500/5'
              : 'border-destructive/20 bg-destructive/5'
          }
        />
        <StatCard
          title="Expense ratio"
          value={kpis?.expenseRatio == null ? '—' : `${kpis.expenseRatio.toFixed(1)}%`}
          description={`AOV ${formatCurrency(kpis?.avgTicket || 0)}`}
        />
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium">P&L statement (MVP)</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="divide-y divide-border rounded-lg border border-border overflow-hidden">
            {(data?.statement || []).map((row) => (
              <div
                key={row.label}
                className={`flex items-center justify-between px-4 py-3 text-sm ${
                  row.type === 'net' ? 'bg-muted/40 font-semibold' : ''
                }`}
              >
                <span>{row.label}</span>
                <span
                  className={
                    row.type === 'expense'
                      ? 'text-destructive tabular-nums'
                      : row.type === 'net'
                        ? 'tabular-nums'
                        : 'text-emerald-600 dark:text-emerald-400 tabular-nums'
                  }
                >
                  {row.amount == null ? '—' : formatCurrency(row.amount)}
                </span>
              </div>
            ))}
            {!data && (
              <p className="px-4 py-8 text-center text-sm text-muted-foreground">
                {loading ? 'Loading…' : 'No data'}
              </p>
            )}
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            Sales include tax and delivery. Profit subtracts product costs; net profit also subtracts
            expenses. {kpis?.unknownItems ? `${kpis.unknownItems} item(s) have unknown cost, so profit is unavailable. ` : ''}
            {kpis?.estimatedItems ? `${kpis.estimatedItems} older item(s) use current costs as an estimate.` : ''}
          </p>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Daily revenue vs expenses</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            {(data?.daily || []).length ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.daily}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis tickFormatter={(v) => formatCurrencyCompact(v)} tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v) => formatCurrency(v)} />
                  <Legend />
                  <Area type="monotone" dataKey="revenue" stroke="var(--chart-1)" fill="var(--chart-1)" fillOpacity={0.2} />
                  <Area type="monotone" dataKey="expenses" stroke="var(--chart-2)" fill="var(--chart-2)" fillOpacity={0.15} />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <p className="py-20 text-center text-sm text-muted-foreground">No daily series</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Expenses by category</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            {(data?.expensesByCategory || []).length ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.expensesByCategory.slice(0, 6)}
                    dataKey="amount"
                    nameKey="name"
                    innerRadius={48}
                    outerRadius={78}
                  >
                    {data.expensesByCategory.slice(0, 6).map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v) => formatCurrency(v)} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <p className="py-20 text-center text-sm text-muted-foreground">No expenses</p>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Branch breakdown</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {(data?.branches || []).length > 1 ? (
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.branches}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="branchName" tick={{ fontSize: 11 }} />
                    <YAxis tickFormatter={(v) => formatCurrencyCompact(v)} tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(v) => formatCurrency(v)} />
                    <Legend />
                    <Bar dataKey="revenue" fill="var(--chart-1)" name="Revenue" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="expenses" fill="var(--chart-2)" name="Expenses" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : null}
            <DataTable
              data={data?.branches || []}
              columns={columns}
              emptyMessage={loading ? 'Loading…' : 'No branch rows'}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
