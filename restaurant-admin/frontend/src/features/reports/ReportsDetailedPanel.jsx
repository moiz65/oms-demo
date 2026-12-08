import { useCallback, useEffect, useState } from 'react'
import { Download, FileSpreadsheet, Loader2, RefreshCw } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { DataTable } from '@/components/shared/DataTable'
import { PageHeader } from '@/components/shared/PageHeader'
import { StatCard } from '@/components/shared/StatCard'
import { Tooltip as HoverTooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useAppSelector } from '@/store/hooks'
import {
  selectAuth,
  selectCombinedBranchStats,
  selectCurrentBranch,
  selectIsAllBranches,
  selectSalesByCategory,
  selectSelectedBranchId,
} from '@/store/selectors'
import { apiBranchParams } from '@/lib/branches'
import { fetchReportData } from '@/lib/api'
import { formatCurrency, formatDate, formatDateTime } from '@/lib/formatters'

const REPORTS = [
  { id: 'sales', label: 'Sales Report', description: 'Sales and order totals by day.' },
  { id: 'top-products', label: 'Top Selling Products', description: 'Best-selling products by quantity and revenue.' },
  { id: 'best-customers', label: 'Best Customers', description: 'Customers ranked by delivered sales.' },
  { id: 'pos-sales', label: 'POS Sales Summary', description: 'Walk-in and point-of-sale orders.' },
  { id: 'on-call-sales', label: 'On Call Sales', description: 'Orders taken from the On call channel.' },
  { id: 'foodpanda-sales', label: 'Foodpanda Sales', description: 'Orders taken from the Foodpanda channel.' },
  { id: 'customers', label: 'Customer Report', description: 'Customer accounts and lifetime totals.' },
  { id: 'abandoned-carts', label: 'Abandoned Carts Report', description: 'Incomplete checkouts and potential sales.' },
]
const ORDER_SALES_REPORT_IDS = new Set(['pos-sales', 'on-call-sales', 'foodpanda-sales'])
const CHART_COLORS = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)']

function defaultDateRange() {
  return { dateFrom: '', dateTo: '' }
}

function columnsFor(type) {
  const currency = (key, header) => ({ header, key, render: (row) => formatCurrency(row[key]) })
  const date = (key, header, format = formatDateTime) => ({
    header,
    key,
    render: (row) => row[key] ? format(row[key]) : '—',
  })

  if (type === 'sales') {
    return [
      date('date', 'Business date', formatDate),
      { header: 'Orders', key: 'orders' },
      { header: 'Delivered', key: 'deliveredOrders' },
      currency('revenue', 'Sales'),
    ]
  }
  if (type === 'top-products') {
    return [
      { header: 'Product', key: 'name' },
      { header: 'Quantity sold', key: 'quantity' },
      { header: 'Orders', key: 'orders' },
      currency('revenue', 'Revenue'),
    ]
  }
  if (type === 'best-customers') {
    return [
      { header: 'Customer', key: 'name' },
      { header: 'Email', key: 'email' },
      { header: 'Phone', key: 'phone' },
      { header: 'Delivered orders', key: 'orders' },
      currency('spent', 'Sales'),
      date('lastOrderAt', 'Last order'),
    ]
  }
  if (ORDER_SALES_REPORT_IDS.has(type)) {
    return [
      { header: 'Order', key: 'id' },
      date('date', 'Business date', formatDate),
      date('createdAt', 'Created'),
      { header: 'Customer', key: 'customer' },
      { header: 'Status', key: 'status' },
      { header: 'Source', key: 'source' },
      currency('total', 'Total'),
    ]
  }
  if (type === 'customers') {
    return [
      { header: 'Customer', key: 'name' },
      { header: 'Email', key: 'email' },
      { header: 'Phone', key: 'phone' },
      { header: 'Orders', key: 'orders' },
      currency('spent', 'Lifetime spend'),
      date('joinedAt', 'Joined', formatDate),
    ]
  }
  return [
    { header: 'Customer', key: 'customer' },
    { header: 'Email', key: 'email' },
    { header: 'Phone', key: 'phone' },
    { header: 'Items', key: 'items' },
    currency('value', 'Potential sales'),
    date('abandonedAt', 'Last activity'),
  ]
}

function salesDetailColumns() {
  const currency = (key, header) => ({ header, key, render: (row) => formatCurrency(row[key]) })
  return [
    { header: 'Order', key: 'id' },
    { header: 'Business date', key: 'businessDate', render: (row) => row.businessDate ? formatDate(row.businessDate) : '—' },
    { header: 'Created', key: 'createdAt', render: (row) => formatDateTime(row.createdAt) },
    { header: 'Customer', key: 'customer' },
    {
      header: 'Items',
      key: 'items',
      render: (row) => row.items ? (
        <HoverTooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              className="block max-w-[220px] truncate text-left"
              aria-label={`Show all items for order ${row.id}`}
            >
              {row.items}
            </button>
          </TooltipTrigger>
          <TooltipContent className="max-w-sm whitespace-pre-wrap break-words">
            {row.items}
          </TooltipContent>
        </HoverTooltip>
      ) : '—',
    },
    currency('subtotal', 'Subtotal'),
    currency('discounts', 'Discounts'),
    currency('tax', 'Tax'),
    currency('shipping', 'Shipping'),
    currency('total', 'Sales'),
  ]
}

function summaryCards(type, summary) {
  const cards = {
    sales: [
      ['Orders', summary.orders],
      ['Delivered orders', summary.deliveredOrders],
      ['Sales', formatCurrency(summary.revenue)],
      ['Average Sales', formatCurrency(summary.averageOrderValue)],
    ],
    'top-products': [
      ['Products', summary.products],
      ['Quantity sold', summary.quantitySold],
      ['Revenue', formatCurrency(summary.revenue)],
    ],
    'best-customers': [
      ['Customers', summary.customers],
      ['Delivered orders', summary.orders],
      ['Sales', formatCurrency(summary.revenue)],
    ],
    'pos-sales': [
      ['POS orders', summary.orders],
      ['Delivered orders', summary.deliveredOrders],
      ['Sales', formatCurrency(summary.revenue)],
      ['Average Sales', formatCurrency(summary.averageOrderValue)],
    ],
    customers: [
      ['Customers', summary.customers],
      ['Orders', summary.orders],
      ['Lifetime spend', formatCurrency(summary.revenue)],
    ],
    'abandoned-carts': [
      ['Abandoned carts', summary.carts],
      ['Potential sales', formatCurrency(summary.potentialRevenue)],
    ],
  }
  return cards[ORDER_SALES_REPORT_IDS.has(type) ? 'pos-sales' : type] || []
}

function downloadCsv(report, label) {
  const rows = report.rows || []
  const columns = columnsFor(report.type)
  const csvRows = [
    columns.map((column) => column.header),
    ...rows.map((row) => columns.map((column) => row[column.key])),
  ]
  if (report.type === 'sales') {
    const salesColumns = salesDetailColumns()
    csvRows.push(
      [],
      salesColumns.map((column) => column.header),
      ...(report.sales || []).map((row) => salesColumns.map((column) => row[column.key])),
    )
  }
  const csv = csvRows
    .map((row) => row.map((value) => {
      const cell = String(value ?? '')
      return /[,"\r\n]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell
    }).join(','))
    .join('\r\n')
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-report-${report.dateFrom || 'all'}-${report.dateTo || 'all'}.csv`
  anchor.click()
  URL.revokeObjectURL(url)
}

function addReportWorksheet(workbook, report, definition) {
  const sheetName = definition.id === 'abandoned-carts'
    ? 'Abandoned Carts'
    : definition.label.slice(0, 31)
  const worksheet = workbook.addWorksheet(sheetName)
  worksheet.addRow([definition.label])
  worksheet.addRow(['Generated', formatDateTime(report.generatedAt)])
  worksheet.addRow([])
  worksheet.addRow(['Summary'])
  worksheet.addRow(['Metric', 'Value'])
  Object.entries(report.summary || {}).forEach(([key, value]) => {
    worksheet.addRow([key, value])
  })

  const columns = columnsFor(report.type)
  worksheet.addRow([])
  worksheet.addRow(['Report data'])
  worksheet.addRow(columns.map((column) => column.header))
  ;(report.rows || []).forEach((row) => {
    worksheet.addRow(columns.map((column) => row[column.key] ?? ''))
  })

  if (report.type === 'sales') {
    const salesColumns = salesDetailColumns()
    worksheet.addRow([])
    worksheet.addRow(['Delivered sales details'])
    worksheet.addRow(salesColumns.map((column) => column.header))
    ;(report.sales || []).forEach((row) => {
      worksheet.addRow(salesColumns.map((column) => row[column.key] ?? ''))
    })
  }

  const widths = Array(worksheet.columnCount).fill(12)
  worksheet.eachRow((row) => {
    row.eachCell({ includeEmpty: true }, (cell, columnNumber) => {
      widths[columnNumber - 1] = Math.min(
        42,
        Math.max(widths[columnNumber - 1], String(cell.value ?? '').length + 2),
      )
    })
  })
  worksheet.columns.forEach((column, index) => {
    column.width = widths[index]
  })
}

async function downloadAllReportsXlsx(token, params) {
  const { default: ExcelJS } = await import('exceljs')
  const reports = await Promise.all(
    REPORTS.map(async (definition) => ({
      definition,
      report: await fetchReportData(token, definition.id, params),
    })),
  )
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'Restaurant Admin'
  workbook.created = new Date()
  reports.forEach(({ definition, report }) => addReportWorksheet(workbook, report, definition))
  const buffer = await workbook.xlsx.writeBuffer()
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `all-reports-${params.dateFrom || 'all'}-${params.dateTo || 'all'}.xlsx`
  anchor.click()
  URL.revokeObjectURL(url)
}

export function ReportsDetailedPanel({ embedded = false } = {}) {
  const { token } = useAppSelector(selectAuth)
  const selectedBranchId = useAppSelector(selectSelectedBranchId)
  const currentBranch = useAppSelector(selectCurrentBranch)
  const allMode = useAppSelector(selectIsAllBranches)
  const categoryData = useAppSelector(selectSalesByCategory)
  const branchStats = useAppSelector(selectCombinedBranchStats)
  const [activeReport, setActiveReport] = useState(REPORTS[0].id)
  const [dateRange, setDateRange] = useState(defaultDateRange)
  const [report, setReport] = useState(null)
  const [loading, setLoading] = useState(false)
  const [exportingAll, setExportingAll] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const activeDefinition = REPORTS.find((item) => item.id === activeReport)

  const loadReport = useCallback(async (signal) => {
    if (!token) return
    setLoading(true)
    setReport(null)
    setLoadError('')
    try {
      const result = await fetchReportData(token, activeReport, {
        ...dateRange,
        ...apiBranchParams(selectedBranchId),
      })
      if (!signal.aborted) setReport(result)
    } catch (error) {
      if (!signal.aborted) {
        const message = error.message || 'Failed to load report'
        setLoadError(message)
        toast.error(message)
      }
    } finally {
      if (!signal.aborted) setLoading(false)
    }
  }, [activeReport, dateRange, selectedBranchId, token])

  useEffect(() => {
    const controller = new AbortController()
    loadReport(controller.signal)
    return () => controller.abort()
  }, [loadReport, refreshKey])

  const onDateChange = (event) => {
    setDateRange((range) => ({ ...range, [event.target.name]: event.target.value }))
  }

  const handleExportAll = async () => {
    if (!token) {
      toast.error('Please sign in again to export reports.')
      return
    }
    setExportingAll(true)
    try {
      await downloadAllReportsXlsx(token, {
        ...dateRange,
        ...apiBranchParams(selectedBranchId),
      })
      toast.success('All reports exported to Excel.')
    } catch (error) {
      toast.error(error.message || 'Failed to export all reports.')
    } finally {
      setExportingAll(false)
    }
  }

  return (
    <div className="w-full min-w-0 space-y-6">
      {embedded ? (
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            {allMode
              ? 'Detailed reports for every location. Pick a report type below.'
              : `Detailed reports for ${currentBranch?.name || 'this location'}`}
          </p>
          <div className="flex min-w-0 flex-wrap justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => report && downloadCsv(report, activeDefinition.label)}
              disabled={!report || loading}
            >
              <Download className="mr-2 h-4 w-4" /> Export CSV
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportAll}
              disabled={exportingAll || loading}
            >
              {exportingAll ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <FileSpreadsheet className="mr-2 h-4 w-4" />
              )}
              Export all Excel
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setRefreshKey((value) => value + 1)}
              disabled={loading}
            >
              <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        </div>
      ) : (
      <PageHeader
        title="Reports"
        description={
          allMode
            ? 'Analytics for every location. Select a report tab to load its data.'
            : `Sales analytics for ${currentBranch?.name || 'this location'}`
        }
        action={
          <div className="flex min-w-0 flex-wrap justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => report && downloadCsv(report, activeDefinition.label)}
              disabled={!report || loading}
            >
              <Download className="mr-2 h-4 w-4" /> Export {activeDefinition.label} CSV
            </Button>
            <Button
              variant="outline"
              onClick={handleExportAll}
              disabled={exportingAll || loading}
            >
              {exportingAll
                ? <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                : <FileSpreadsheet className="mr-2 h-4 w-4" />}
              {exportingAll ? 'Exporting all…' : 'Export All (Excel)'}
            </Button>
            <Button variant="outline" onClick={() => setRefreshKey((key) => key + 1)} disabled={loading}>
              <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </Button>
          </div>
        }
      />
      )}

      <Card>
        <CardContent className="flex flex-wrap items-end gap-4">
          <div className="grid gap-2">
            <Label htmlFor="report-date-from">From</Label>
            <Input id="report-date-from" name="dateFrom" type="date" value={dateRange.dateFrom} onChange={onDateChange} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="report-date-to">To</Label>
            <Input id="report-date-to" name="dateTo" type="date" value={dateRange.dateTo} onChange={onDateChange} />
          </div>
          <p className="text-sm text-muted-foreground">
            {activeDefinition.description} Leave dates blank to include all available data.
          </p>
        </CardContent>
      </Card>

      <Tabs value={activeReport} onValueChange={setActiveReport} className="min-w-0 space-y-4">
        <TabsList className="grid h-auto w-full min-w-0 grid-cols-2 sm:grid-cols-3 xl:grid-cols-6">
          {REPORTS.map((item) => (
            <TabsTrigger
              key={item.id}
              value={item.id}
              className="min-h-10 min-w-0 whitespace-normal px-2 text-center text-xs sm:text-sm"
            >
              {item.label}
            </TabsTrigger>
          ))}
        </TabsList>

        {REPORTS.map((item) => (
          <TabsContent key={item.id} value={item.id} className="min-w-0 space-y-4">
            {loading ? (
              <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
                <Loader2 className="h-5 w-5 animate-spin" /> Loading {item.label.toLowerCase()}…
              </div>
            ) : loadError ? (
              <p role="alert" className="py-8 text-center text-sm text-destructive">
                Could not load this report: {loadError}
              </p>
            ) : report ? (
              <>
                <div className="grid min-w-0 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {summaryCards(item.id, report.summary).map(([title, value]) => (
                    <StatCard key={title} title={title} value={value ?? 0} />
                  ))}
                </div>
                {item.id === 'sales' ? (
                  <>
                    <Card className="w-full min-w-0 max-w-full">
                      <CardHeader>
                        <CardTitle>Sales details ({report.sales?.length || 0} delivered orders)</CardTitle>
                      </CardHeader>
                      <CardContent className="w-full min-w-0 max-w-full">
                        <DataTable
                          data={report.sales || []}
                          columns={salesDetailColumns()}
                          pageSize={10}
                          searchKey="customer"
                          searchPlaceholder="Search sales by customer..."
                          emptyMessage="No delivered sales found for this date range."
                        />
                      </CardContent>
                    </Card>
                    <div className="grid min-w-0 gap-4 lg:grid-cols-2">
                      <Card className="min-w-0">
                        <CardHeader><CardTitle>Revenue Trend</CardTitle></CardHeader>
                        <CardContent>
                          <ResponsiveContainer width="100%" height={300}>
                            <LineChart data={report.rows}>
                              <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                              <XAxis dataKey="date" className="text-xs" />
                              <YAxis className="text-xs" tickFormatter={formatCurrency} />
                              <Tooltip formatter={(value) => formatCurrency(value)} />
                              <Line type="monotone" dataKey="revenue" stroke="var(--primary)" strokeWidth={2} />
                            </LineChart>
                          </ResponsiveContainer>
                        </CardContent>
                      </Card>
                      <Card className="min-w-0">
                        <CardHeader><CardTitle>Orders per Day</CardTitle></CardHeader>
                        <CardContent>
                          <ResponsiveContainer width="100%" height={300}>
                            <BarChart data={report.rows}>
                              <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                              <XAxis dataKey="date" className="text-xs" />
                              <YAxis className="text-xs" />
                              <Tooltip />
                              <Bar dataKey="orders" fill="var(--chart-2)" radius={[4, 4, 0, 0]} />
                            </BarChart>
                          </ResponsiveContainer>
                        </CardContent>
                      </Card>
                    </div>
                    <Card>
                      <CardHeader><CardTitle>Sales by Category</CardTitle></CardHeader>
                      <CardContent>
                        {categoryData.length ? (
                          <ResponsiveContainer width="100%" height={300}>
                            <PieChart>
                              <Pie
                                data={categoryData}
                                dataKey="value"
                                nameKey="name"
                                cx="50%"
                                cy="50%"
                                outerRadius={100}
                                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                              >
                                {categoryData.map((_, index) => (
                                  <Cell key={index} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                                ))}
                              </Pie>
                              <Tooltip formatter={(value) => formatCurrency(value)} />
                              <Legend />
                            </PieChart>
                          </ResponsiveContainer>
                        ) : (
                          <p className="py-12 text-center text-sm text-muted-foreground">No category sales yet.</p>
                        )}
                      </CardContent>
                    </Card>
                    {allMode ? (
                      <Card>
                        <CardHeader><CardTitle>By location</CardTitle></CardHeader>
                        <CardContent>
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
                                {branchStats.map((branch) => (
                                  <tr key={branch.id} className="border-b last:border-0">
                                    <td className="py-2 font-medium">{branch.name}</td>
                                    <td className="py-2">{branch.orders}</td>
                                    <td className="py-2">{branch.pending}</td>
                                    <td className="py-2">{formatCurrency(branch.revenue)}</td>
                                    <td className="py-2">{branch.share.toFixed(1)}%</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </CardContent>
                      </Card>
                    ) : null}
                  </>
                ) : null}
                <DataTable
                  data={report.rows || []}
                  columns={columnsFor(item.id)}
                  pageSize={10}
                  searchKey={
                    ORDER_SALES_REPORT_IDS.has(item.id) || item.id === 'abandoned-carts'
                      ? 'customer'
                      : item.id === 'sales'
                        ? 'date'
                        : 'name'
                  }
                  searchPlaceholder="Search report..."
                  emptyMessage="No report data found for this date range."
                />
                <p className="text-right text-xs text-muted-foreground">
                  Generated {formatDateTime(report.generatedAt)}
                </p>
              </>
            ) : null}
          </TabsContent>
        ))}
      </Tabs>
    </div>
  )
}

export default ReportsDetailedPanel
