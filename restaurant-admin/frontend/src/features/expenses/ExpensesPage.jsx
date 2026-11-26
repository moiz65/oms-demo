import { useCallback, useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Pencil, Trash2 } from 'lucide-react'
import { PageHeader } from '@/components/shared/PageHeader'
import { DataTable } from '@/components/shared/DataTable'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { FormDialog } from '@/components/shared/FormDialog'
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
import {
  BranchScopeField,
  branchScopeFromRecord,
  branchScopeToApi,
  useDefaultBranchScope,
} from '@/components/shared/BranchScopeField'
import { useAppSelector } from '@/store/hooks'
import { selectAuth, selectSelectedBranchId } from '@/store/selectors'
import { apiBranchParams } from '@/lib/branches'
import { formatCurrency, formatDate } from '@/lib/formatters'
import {
  createExpenseRequest,
  deleteExpenseRequest,
  fetchExpenseCategories,
  fetchExpenses,
  updateExpenseRequest,
} from '@/lib/api'
import { usePermission } from '@/hooks/usePermission'

const PAYMENT_OPTIONS = [
  { value: 'cash', label: 'Cash' },
  { value: 'card', label: 'Card' },
  { value: 'bank_transfer', label: 'Bank transfer' },
  { value: 'other', label: 'Other' },
]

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

  const [expenses, setExpenses] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [deleteId, setDeleteId] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [filterCategory, setFilterCategory] = useState('all')

  const branchParams = useMemo(
    () => apiBranchParams(selectedBranchId),
    [selectedBranchId],
  )

  const load = useCallback(async () => {
    if (!token) return
    setLoading(true)
    try {
      const params = {
        ...branchParams,
        ...(filterCategory !== 'all' ? { categoryId: filterCategory } : {}),
      }
      const [expenseRows, categoryRows] = await Promise.all([
        fetchExpenses(token, params),
        fetchExpenseCategories(token, branchParams),
      ])
      setExpenses(expenseRows || [])
      setCategories((categoryRows || []).filter((c) => c.isActive !== false))
    } catch (err) {
      toast.error(err.message || 'Failed to load expenses')
    } finally {
      setLoading(false)
    }
  }, [token, branchParams, filterCategory])

  useEffect(() => {
    load()
  }, [load])

  const totalAmount = useMemo(
    () => expenses.reduce((sum, row) => sum + (Number(row.amount) || 0), 0),
    [expenses],
  )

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
    {
      header: 'Category',
      render: (r) => r.categoryName || '—',
    },
    {
      header: 'Amount',
      render: (r) => formatCurrency(r.amount),
    },
    {
      header: 'Payment',
      render: (r) => paymentLabel(r.paymentMethod),
    },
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
    <div>
      <PageHeader
        title="Expenses"
        description={`Track branch costs · Total shown: ${formatCurrency(totalAmount)}`}
        actionLabel={canEdit ? 'Add Expense' : undefined}
        onAction={canEdit ? openCreate : undefined}
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="w-56">
          <Select value={filterCategory} onValueChange={setFilterCategory}>
            <SelectTrigger>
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
      </div>

      <DataTable
        data={expenses}
        columns={columns}
        searchKey="title"
        searchPlaceholder="Search expenses..."
        emptyMessage={loading ? 'Loading…' : 'No expenses yet'}
        onBulkDelete={canEdit ? handleBulkDelete : undefined}
      />

      <FormDialog
        open={open}
        onOpenChange={(n) => !n && resetAndClose()}
        title={editing ? 'Edit Expense' : 'Add Expense'}
        footer={
          <>
            <Button variant="outline" onClick={resetAndClose} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving || !canEdit}>
              {saving ? 'Saving…' : 'Save'}
            </Button>
          </>
        }
      >
        <div className="grid gap-2">
          <Label>Title</Label>
          <Input
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Electricity bill"
          />
        </div>
        <div className="grid gap-2">
          <Label>Amount</Label>
          <Input
            type="number"
            min="0"
            step="0.01"
            value={form.amount}
            onChange={(e) => setForm({ ...form, amount: e.target.value })}
            placeholder="0.00"
          />
        </div>
        <div className="grid gap-2">
          <Label>Date</Label>
          <Input
            type="date"
            value={form.expenseDate}
            onChange={(e) => setForm({ ...form, expenseDate: e.target.value })}
          />
        </div>
        <div className="grid gap-2">
          <Label>Category</Label>
          <Select
            value={form.categoryId || 'none'}
            onValueChange={(v) => setForm({ ...form, categoryId: v === 'none' ? '' : v })}
          >
            <SelectTrigger>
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
            <SelectTrigger>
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
        <div className="grid gap-2">
          <Label>Notes</Label>
          <Input
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="Optional notes"
          />
        </div>
        <BranchScopeField
          value={form.branchScope}
          onChange={(branchScope) => setForm({ ...form, branchScope })}
          disabled={!canEdit}
        />
      </FormDialog>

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
