import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import {
  Banknote,
  BarChart3,
  CalendarRange,
  FileSpreadsheet,
  Filter,
  Pencil,
  PieChart as PieIcon,
  Receipt,
  RotateCcw,
  Trash2,
  Wallet,
} from 'lucide-react'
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
} from 'recharts'
import { PageHeader } from '@/components/shared/PageHeader'
import { DataTable } from '@/components/shared/DataTable'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { FormDialog, FormSection } from '@/components/shared/FormDialog'
import { StatCard } from '@/components/shared/StatCard'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  BranchScopeField,
  branchScopeFromRecord,
  branchScopeToApi,
  useDefaultBranchScope,
} from '@/components/shared/BranchScopeField'
import { useAppSelector } from '@/store/hooks'
import { selectAuth, selectSelectedBranchId } from '@/store/selectors'
import { apiBranchParams } from '@/lib/branches'
import { formatCurrency, formatCurrencyCompact, formatDate } from '@/lib/formatters'
import {
  createExpenseRequest,
  deleteExpenseRequest,
  fetchExpenseCategories,
  fetchExpenses,
  updateExpenseRequest,
} from '@/lib/api'
import { usePermission } from '@/hooks/usePermission'
import { ExpenseImportDialog } from '@/features/expenses/ExpenseImportDialog'

const PAYMENT_OPTIONS = [
  { value: 'cash', label: 'Cash' },
  { value: 'card', label: 'Card' },
  { value: 'bank_transfer', label: 'Bank transfer' },
  { value: 'other', label: 'Other' },
]

const COLORS = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)']

const emptyForm = {
  title: '',
  amount: '',
  expenseDate: new Date().toISOString().slice(0, 10),
  categoryId: '',
  paymentMethod: 'cash',
  notes: '',
  branchScope: 'all',
}

export default function ExpensesPage() {
  const { token } = useAppSelector(selectAuth)
  const selectedBranchId = useAppSelector(selectSelectedBranchId)
  const defaultBranchScope = useDefaultBranchScope()
  const { canManage } = usePermission()
  const canEdit = canManage('expenses')
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab = searchParams.get('tab') === 'analytics' ? 'analytics' : 'list'

  const handleTabChange = (value) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      if (value === 'analytics') {
        next.set('tab', 'analytics')
      } else {
        next.delete('tab')
      }
      return next
    })
  }

  const [expenses, setExpenses] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [deleteId, setDeleteId] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [filterCategory, setFilterCategory] = useState('all')
  const [filterPayment, setFilterPayment] = useState('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  const branchParams = useMemo(
    () => apiBranchParams(selectedBranchId),
    [selectedBranchId],
  )

  const filterParams = useMemo(
    () => ({
      ...branchParams,
      ...(filterCategory !== 'all' ? { categoryId: filterCategory } : {}),
      ...(filterPayment !== 'all' ? { paymentMethod: filterPayment } : {}),
      ...(dateFrom ? { from: dateFrom } : {}),
      ...(dateTo ? { to: dateTo } : {}),
    }),
    [branchParams, filterCategory, filterPayment, dateFrom, dateTo],
  )

  const load = useCallback(async () => {
    if (!token) return
    setLoading(true)
    try {
      const [expenseRows, categoryRows] = await Promise.all([
        fetchExpenses(token, filterParams),
        fetchExpenseCategories(token, branchParams),
      ])
      setExpenses(expenseRows || [])
      setCategories((categoryRows || []).filter((c) => c.isActive !== false))
    } catch (err) {
      toast.error(err.message || 'Failed to load expenses')
    } finally {
      setLoading(false)
    }
  }, [token, filterParams, branchParams])

  useEffect(() => {
    load()
  }, [load])

  const kpis = useMemo(() => {
    const total = expenses.reduce((sum, row) => sum + (Number(row.amount) || 0), 0)
    const count = expenses.length
    const avg = count ? total / count : 0
    const byCategory = {}
    const byMethod = {}
    const byDay = {}
    for (const row of expenses) {
      const cat = row.categoryName || 'Uncategorized'
      byCategory[cat] = (byCategory[cat] || 0) + (Number(row.amount) || 0)
      const method = row.paymentMethod || 'cash'
      byMethod[method] = (byMethod[method] || 0) + (Number(row.amount) || 0)
      const day = row.expenseDate || '—'
      byDay[day] = (byDay[day] || 0) + (Number(row.amount) || 0)
    }
    const topCategory = Object.entries(byCategory).sort((a, b) => b[1] - a[1])[0]
    return {
      total,
      count,
      avg,
      topCategoryName: topCategory?.[0] || '—',
      topCategoryAmount: topCategory?.[1] || 0,
      categoryChart: Object.entries(byCategory)
        .map(([name, value]) => ({ name, value }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 6),
      methodChart: Object.entries(byMethod).map(([name, value]) => ({
        name: PAYMENT_OPTIONS.find((o) => o.value === name)?.label || name,
        value,
      })),
      trendChart: Object.entries(byDay)
        .map(([date, amount]) => ({ date, amount }))
        .sort((a, b) => a.date.localeCompare(b.date)),
    }
  }, [expenses])

  const resetAndClose = () => {
    setOpen(false)
    setEditing(null)
    setForm(emptyForm)
  }

  const openCreate = () => {
    setEditing(null)
    setForm({
      ...emptyForm,
      expenseDate: new Date().toISOString().slice(0, 10),
      branchScope: defaultBranchScope,
    })
    setOpen(true)
  }

  const openEdit = (row) => {
    setEditing(row)
    setForm({
      title: row.title || '',
      amount: String(row.amount ?? ''),
      expenseDate: row.expenseDate || new Date().toISOString().slice(0, 10),
      categoryId: row.categoryId || '',
      paymentMethod: row.paymentMethod || 'cash',
      notes: row.notes || '',
      branchScope: branchScopeFromRecord(row.branchId),
    })
    setOpen(true)
  }

  const handleSave = async () => {
    if (!form.title.trim() || !token) {
      toast.error('Title is required')
      return
    }
    const amount = parseFloat(form.amount)
    if (!Number.isFinite(amount) || amount < 0) {
      toast.error('Enter a valid amount')
      return
    }
    setSaving(true)
    const payload = {
      title: form.title.trim(),
      amount,
      expenseDate: form.expenseDate,
      categoryId: form.categoryId || null,
      paymentMethod: form.paymentMethod,
      notes: form.notes.trim(),
      branchId: branchScopeToApi(form.branchScope),
    }
    try {
      if (editing) {
        await updateExpenseRequest(token, editing.id, payload)
        toast.success('Expense updated')
      } else {
        await createExpenseRequest(token, payload)
        toast.success('Expense added')
      }
      resetAndClose()
      await load()
    } catch (err) {
      toast.error(err.message || 'Failed to save expense')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteId || !token) return
    try {
      await deleteExpenseRequest(token, deleteId)
      toast.success('Expense deleted')
      setDeleteId(null)
      await load()
    } catch (err) {
      toast.error(err.message || 'Failed to delete')
    }
  }

  const handleBulkDelete = async (expense) => {
    if (!token) throw new Error('Please sign in again')
    await deleteExpenseRequest(token, expense.id)
    setExpenses((current) => current.filter((row) => row.id !== expense.id))
  }

  const paymentLabel = (value) =>
    PAYMENT_OPTIONS.find((o) => o.value === value)?.label || value || '—'

  const columns = [
    { header: 'Date', render: (r) => formatDate(r.expenseDate) || '—' },
    { header: 'Title', key: 'title' },
    { header: 'Category', render: (r) => r.categoryName || '—' },
    { header: 'Amount', render: (r) => formatCurrency(r.amount) },
    { header: 'Payment', render: (r) => paymentLabel(r.paymentMethod) },
    ...(canEdit
      ? [
          {
            header: 'Actions',
            render: (r) => (
              <div className="flex gap-1">
                <Button variant="ghost" size="icon" onClick={() => openEdit(r)}>
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="icon" onClick={() => setDeleteId(r.id)}>
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            ),
          },
        ]
      : []),
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Expenses"
        description="Track costs with KPIs, filters, and Excel import/export"
        actionLabel={canEdit ? 'Add Expense' : undefined}
        onAction={canEdit ? openCreate : undefined}
      />

      <Card className="border-border/80">
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:flex-wrap sm:items-end">
          <div className="flex items-center gap-2 text-muted-foreground sm:mr-1 sm:pb-2">
            <Filter className="h-4 w-4 shrink-0" />
            <span className="text-xs font-medium uppercase tracking-wide">Filters</span>
          </div>
          <div className="grid flex-1 grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-end">
            <div className="space-y-1.5">
              <Label className="text-[11px] font-medium text-muted-foreground">From</Label>
              <Input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="h-9 w-full sm:w-[9.5rem]"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11px] font-medium text-muted-foreground">To</Label>
              <Input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="h-9 w-full sm:w-[9.5rem]"
              />
            </div>
            <div className="col-span-2 space-y-1.5 sm:col-span-1 sm:w-48">
              <Label className="text-[11px] font-medium text-muted-foreground">Category</Label>
              <Select value={filterCategory} onValueChange={setFilterCategory}>
                <SelectTrigger className="h-9 w-full">
                  <SelectValue placeholder="All categories" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All categories</SelectItem>
                  {categories.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="col-span-2 space-y-1.5 sm:col-span-1 sm:w-44">
              <Label className="text-[11px] font-medium text-muted-foreground">Payment</Label>
              <Select value={filterPayment} onValueChange={setFilterPayment}>
                <SelectTrigger className="h-9 w-full">
                  <SelectValue placeholder="All methods" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All methods</SelectItem>
                  {PAYMENT_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:ml-auto sm:pb-0">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-9"
              onClick={() => {
                setDateFrom('')
                setDateTo('')
                setFilterCategory('all')
                setFilterPayment('all')
              }}
            >
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
              Reset
            </Button>
            <Button type="button" variant="outline" size="sm" className="h-9" onClick={() => setImportOpen(true)}>
              <FileSpreadsheet className="mr-1.5 h-3.5 w-3.5" />
              Import / Export
            </Button>
          </div>
        </CardContent>
      </Card>

      <Tabs value={activeTab} onValueChange={handleTabChange} className="space-y-6">
        <TabsList className="grid w-full sm:w-80 grid-cols-2">
          <TabsTrigger value="list" className="gap-2">
            <Receipt className="h-4 w-4" />
            All Expenses
            {expenses.length > 0 && (
              <span className="text-xs text-muted-foreground">({expenses.length})</span>
            )}
          </TabsTrigger>
          <TabsTrigger value="analytics" className="gap-2">
            <BarChart3 className="h-4 w-4" />
            Analytics & Charts
          </TabsTrigger>
        </TabsList>

        <TabsContent value="list" className="space-y-6 mt-0">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard title="Total spent" value={formatCurrency(kpis.total)} icon={Wallet} description={loading ? 'Loading…' : `${kpis.count} expense(s)`} />
            <StatCard title="Average expense" value={formatCurrency(kpis.avg)} icon={Receipt} description="Per record in filter" />
            <StatCard title="Top category" value={kpis.topCategoryName} icon={PieIcon} description={formatCurrency(kpis.topCategoryAmount)} />
            <StatCard
              title="Date range"
              value={
                dateFrom && dateTo
                  ? `${dateFrom.slice(5)} → ${dateTo.slice(5)}`
                  : dateFrom
                    ? `From ${dateFrom.slice(5)}`
                    : dateTo
                      ? `To ${dateTo.slice(5)}`
                      : 'All time'
              }
              icon={CalendarRange}
              description={dateFrom || dateTo ? 'Applied to list & charts' : 'All records'}
            />
          </div>

          <DataTable
            data={expenses}
            columns={columns}
            searchKey="title"
            searchPlaceholder="Search expenses..."
            emptyMessage={loading ? 'Loading…' : 'No expenses for these filters'}
            onBulkDelete={canEdit ? handleBulkDelete : undefined}
          />
        </TabsContent>

        <TabsContent value="analytics" className="space-y-6 mt-0">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard title="Total spent" value={formatCurrency(kpis.total)} icon={Wallet} description={loading ? 'Loading…' : `${kpis.count} expense(s)`} />
            <StatCard title="Average expense" value={formatCurrency(kpis.avg)} icon={Receipt} description="Per record in filter" />
            <StatCard title="Top category" value={kpis.topCategoryName} icon={PieIcon} description={formatCurrency(kpis.topCategoryAmount)} />
            <StatCard
              title="Date range"
              value={
                dateFrom && dateTo
                  ? `${dateFrom.slice(5)} → ${dateTo.slice(5)}`
                  : dateFrom
                    ? `From ${dateFrom.slice(5)}`
                    : dateTo
                      ? `To ${dateTo.slice(5)}`
                      : 'All time'
              }
              icon={CalendarRange}
              description={dateFrom || dateTo ? 'Applied to list & charts' : 'All records'}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Spend over time</CardTitle>
              </CardHeader>
              <CardContent className="h-64">
                {kpis.trendChart.length ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={kpis.trendChart}>
                      <defs>
                        <linearGradient id="expFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="var(--chart-1)" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="var(--chart-1)" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                      <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                      <YAxis tickFormatter={(v) => formatCurrencyCompact(v)} tick={{ fontSize: 11 }} />
                      <Tooltip formatter={(v) => formatCurrency(v)} />
                      <Area type="monotone" dataKey="amount" stroke="var(--chart-1)" fill="url(#expFill)" />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-sm text-muted-foreground py-16 text-center">No spend in this range</p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">By category</CardTitle>
              </CardHeader>
              <CardContent className="h-64">
                {kpis.categoryChart.length ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={kpis.categoryChart} dataKey="value" nameKey="name" innerRadius={45} outerRadius={75}>
                        {kpis.categoryChart.map((_, i) => (
                          <Cell key={i} fill={COLORS[i % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v) => formatCurrency(v)} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-sm text-muted-foreground py-16 text-center">No categories</p>
                )}
              </CardContent>
            </Card>

            <Card className="lg:col-span-3">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Banknote className="h-4 w-4" /> By payment method
                </CardTitle>
              </CardHeader>
              <CardContent className="h-52">
                {kpis.methodChart.length ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={kpis.methodChart}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                      <YAxis tickFormatter={(v) => formatCurrencyCompact(v)} tick={{ fontSize: 11 }} />
                      <Tooltip formatter={(v) => formatCurrency(v)} />
                      <Bar dataKey="value" fill="var(--chart-2)" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-sm text-muted-foreground py-12 text-center">No payment data</p>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      <FormDialog
        open={open}
        onOpenChange={(n) => !n && resetAndClose()}
        size="lg"
        title={editing ? 'Edit Expense' : 'Add Expense'}
        description="Log a cost against a branch. Amount and date are required."
        footer={
          <>
            <Button variant="outline" onClick={resetAndClose} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving || !canEdit}>
              {saving ? 'Saving…' : editing ? 'Update expense' : 'Save expense'}
            </Button>
          </>
        }
      >
        <FormSection title="Details">
          <div className="grid gap-2">
            <Label htmlFor="expense-title">Title</Label>
            <Input
              id="expense-title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Electricity bill"
              autoFocus
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="expense-amount">Amount</Label>
              <div className="relative">
                <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-muted-foreground">
                  Rs
                </span>
                <Input
                  id="expense-amount"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.amount}
                  onChange={(e) => setForm({ ...form, amount: e.target.value })}
                  placeholder="0.00"
                  className="pl-9 tabular-nums"
                />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="expense-date">Date</Label>
              <Input
                id="expense-date"
                type="date"
                value={form.expenseDate}
                onChange={(e) => setForm({ ...form, expenseDate: e.target.value })}
              />
            </div>
          </div>
        </FormSection>

        <FormSection title="Classification">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label>Category</Label>
              <Select
                value={form.categoryId || 'none'}
                onValueChange={(v) => setForm({ ...form, categoryId: v === 'none' ? '' : v })}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No category</SelectItem>
                  {categories.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label>Payment method</Label>
              <Select
                value={form.paymentMethod}
                onValueChange={(v) => setForm({ ...form, paymentMethod: v })}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PAYMENT_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <BranchScopeField
            value={form.branchScope}
            onChange={(branchScope) => setForm({ ...form, branchScope })}
            disabled={!canEdit}
          />
        </FormSection>

        <FormSection title="Notes" description="Optional context for audits or shift closing.">
          <Textarea
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="Vendor, invoice #, or reason…"
            rows={3}
            className="resize-none"
          />
        </FormSection>
      </FormDialog>

      <ExpenseImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        token={token}
        branchId={selectedBranchId}
        exportFilters={{
          categoryId: filterCategory,
          paymentMethod: filterPayment,
          from: dateFrom,
          to: dateTo,
        }}
        onImported={load}
      />

      <ConfirmDialog
        open={Boolean(deleteId)}
        onOpenChange={(n) => !n && setDeleteId(null)}
        title="Delete expense?"
        description="This expense record will be permanently removed."
        onConfirm={handleDelete}
      />
    </div>
  )
}
