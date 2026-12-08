import { useMemo } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Download } from 'lucide-react'
import {
  Line,
  LineChart,
  Bar,
  BarChart,
  Pie,
  PieChart,
  Cell,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Legend,
} from 'recharts'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/shared/PageHeader'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAppSelector } from '@/store/hooks'
import {
  selectCurrentBranch,
  selectIsAllBranches,
  selectOrders,
  selectRevenueChartData,
  selectSalesByCategory,
  selectCombinedBranchStats,
} from '@/store/selectors'
import { formatCurrency, formatCurrencyCompact } from '@/lib/formatters'
import CombinedReportsPage from '@/features/reports/CombinedReportsPage'
import ShiftClosingPage from '@/features/reports/ShiftClosingPage'
import { PnLReportPanel } from '@/features/reports/PnLReportPanel'
import { ReportsDetailedPanel } from '@/features/reports/ReportsDetailedPanel'
import { ProfitSummary } from '@/features/reports/ProfitSummary'
import { profitSummaryRows, useSalesProfit } from '@/features/reports/useSalesProfit'

const COLORS = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)']
const VALID_TABS = new Set(['detailed', 'overview', 'combined', 'pnl', 'shift'])

function BranchOverviewTab() {
  const orders = useAppSelector(selectOrders)
  const revenueData = useAppSelector(selectRevenueChartData)
  const categoryData = useAppSelector(selectSalesByCategory)
  const allMode = useAppSelector(selectIsAllBranches)
  const branchStats = useAppSelector(selectCombinedBranchStats)
  const profitState = useSalesProfit()

  const stats = useMemo(() => {
    const delivered = orders.filter((o) => o.status === 'delivered')
    const totalRevenue = delivered.reduce((s, o) => s + o.total, 0)
    return { totalOrders: orders.length, delivered: delivered.length, totalRevenue }
  }, [orders])

  const handleExport = () => {
    const headers = ['ID', 'Customer', 'Total', 'Status', 'Date']
    const rows = orders.map((o) => [o.id, o.customerName, o.total, o.status, o.createdAt])
    const csv = [
      ['Summary'], ['Total orders', stats.totalOrders], ['Delivered orders', stats.delivered],
      ...profitSummaryRows(profitState.profit), [], headers, ...rows,
    ].map((r) => r.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'orders-report.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <Button variant="outline" size="sm" onClick={handleExport} disabled={profitState.allowed && !profitState.profit}>
          <Download className="mr-2 h-4 w-4" /> Export CSV
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium uppercase text-muted-foreground">Total Orders</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{stats.totalOrders}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium uppercase text-muted-foreground">Delivered</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{stats.delivered}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium uppercase text-muted-foreground">Revenue</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatCurrencyCompact(stats.totalRevenue)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium uppercase text-muted-foreground">Locations</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{allMode ? branchStats.length : 1}</p>
          </CardContent>
        </Card>
      </div>
      {profitState.error ? <p role="alert" className="text-sm text-destructive">{profitState.error}</p> : (
        <ProfitSummary profit={profitState.profit} title="Delivered sales profit (all dates)" />
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Revenue trend</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={revenueData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v) => formatCurrency(Number(v))} />
                <Line type="monotone" dataKey="revenue" stroke="var(--chart-1)" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Sales by category</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={categoryData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
                  {categoryData.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v) => formatCurrency(Number(v))} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {allMode && branchStats.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Branch comparison</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={branchStats}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v) => formatCurrency(Number(v))} />
                  <Bar dataKey="revenue" fill="var(--chart-1)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="pb-2 font-medium">Branch</th>
                    <th className="pb-2 font-medium">Orders</th>
                    <th className="pb-2 font-medium">Pending</th>
                    <th className="pb-2 font-medium">Revenue</th>
                    <th className="pb-2 font-medium">Share</th>
                  </tr>
                </thead>
                <tbody>
                  {branchStats.map((b) => (
                    <tr key={b.id} className="border-b last:border-0">
                      <td className="py-2">{b.name}</td>
                      <td className="py-2">{b.orders}</td>
                      <td className="py-2">{b.pending}</td>
                      <td className="py-2">{formatCurrency(b.revenue)}</td>
                      <td className="py-2">{b.share.toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}

export default function ReportsPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const allMode = useAppSelector(selectIsAllBranches)
  const currentBranch = useAppSelector(selectCurrentBranch)

  const rawTab = searchParams.get('tab') || 'detailed'
  const tab = VALID_TABS.has(rawTab) ? rawTab : 'detailed'

  const setTab = (next) => {
    navigate(`/reports?tab=${next}`, { replace: true })
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports"
        description={
          allMode
            ? 'Detailed analytics, sales overview, P&L, combined HQ view, and shift closing'
            : `Analytics for ${currentBranch?.name || 'this location'} · switch tabs for overview, P&L, and shift closing`
        }
      />

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList
          variant="line"
          className="flex w-full flex-nowrap justify-start overflow-x-auto [scrollbar-width:thin] [&::-webkit-scrollbar]:h-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-border [&::-webkit-scrollbar-track]:bg-transparent"
        >
          <TabsTrigger value="detailed" className="shrink-0">Detailed reports</TabsTrigger>
          <TabsTrigger value="overview" className="shrink-0">Branch overview</TabsTrigger>
          <TabsTrigger value="combined" className="shrink-0">Combined</TabsTrigger>
          <TabsTrigger value="pnl" className="shrink-0">P&L statement</TabsTrigger>
          <TabsTrigger value="shift" className="shrink-0">Shift closing</TabsTrigger>
        </TabsList>

        <TabsContent value="detailed" className="mt-6">
          <ReportsDetailedPanel embedded />
        </TabsContent>
        <TabsContent value="overview" className="mt-6">
          <BranchOverviewTab />
        </TabsContent>
        <TabsContent value="combined" className="mt-6">
          <CombinedReportsPage embedded />
        </TabsContent>
        <TabsContent value="pnl" className="mt-6">
          <PnLReportPanel />
        </TabsContent>
        <TabsContent value="shift" className="mt-6">
          <ShiftClosingPage embedded />
        </TabsContent>
      </Tabs>
    </div>
  )
}