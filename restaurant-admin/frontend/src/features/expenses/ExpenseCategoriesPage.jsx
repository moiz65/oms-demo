import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Pencil, Trash2 } from 'lucide-react'
import { PageHeader } from '@/components/shared/PageHeader'
import { DataTable } from '@/components/shared/DataTable'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { FormDialog } from '@/components/shared/FormDialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import {
  BranchScopeField,
  branchScopeFromRecord,
  branchScopeToApi,
  useDefaultBranchScope,
} from '@/components/shared/BranchScopeField'
import { useAppSelector } from '@/store/hooks'
import { selectAuth, selectSelectedBranchId } from '@/store/selectors'
import { apiBranchParams } from '@/lib/branches'
import {
  createExpenseCategoryRequest,
  deleteExpenseCategoryRequest,
  fetchExpenseCategories,
  updateExpenseCategoryRequest,
} from '@/lib/api'
import { usePermission } from '@/hooks/usePermission'

const emptyForm = {
  name: '',
  description: '',
  sortOrder: '0',
  isActive: true,
  branchScope: 'all',
}

export default function ExpenseCategoriesPage() {
  const { token } = useAppSelector(selectAuth)
  const selectedBranchId = useAppSelector(selectSelectedBranchId)
  const defaultBranchScope = useDefaultBranchScope()
  const { canManage } = usePermission()
  const canEdit = canManage('expenses')

  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [deleteId, setDeleteId] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    if (!token) return
    setLoading(true)
    try {
      const rows = await fetchExpenseCategories(token, apiBranchParams(selectedBranchId))
      setCategories(rows || [])
    } catch (err) {
      toast.error(err.message || 'Failed to load categories')
    } finally {
      setLoading(false)
    }
  }, [token, selectedBranchId])

  useEffect(() => {
    load()
  }, [load])

  const resetAndClose = () => {
    setOpen(false)
    setEditing(null)
    setForm(emptyForm)
  }

  const openCreate = () => {
    setEditing(null)
    setForm({ ...emptyForm, branchScope: defaultBranchScope })
    setOpen(true)
  }

  const openEdit = (row) => {
    setEditing(row)
    setForm({
      name: row.name || '',
      description: row.description || '',
      sortOrder: String(row.sortOrder ?? 0),
      isActive: row.isActive !== false,
      branchScope: branchScopeFromRecord(row.branchId),
    })
    setOpen(true)
  }

  const handleSave = async () => {
    if (!form.name.trim() || !token) {
      toast.error('Name is required')
      return
    }
    setSaving(true)
    const payload = {
      name: form.name.trim(),
      description: form.description.trim(),
      sortOrder: parseInt(form.sortOrder, 10) || 0,
      isActive: form.isActive,
      branchId: branchScopeToApi(form.branchScope),
    }
    try {
      if (editing) {
        await updateExpenseCategoryRequest(token, editing.id, payload)
        toast.success('Category updated')
      } else {
        await createExpenseCategoryRequest(token, payload)
        toast.success('Category created')
      }
      resetAndClose()
      await load()
    } catch (err) {
      toast.error(err.message || 'Failed to save category')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteId || !token) return
    try {
      await deleteExpenseCategoryRequest(token, deleteId)
      toast.success('Category deleted')
      setDeleteId(null)
      await load()
    } catch (err) {
      toast.error(err.message || 'Failed to delete')
    }
  }

  const handleBulkStatusChange = async (category, status) => {
    if (!token) throw new Error('Please sign in again')
    const updated = await updateExpenseCategoryRequest(token, category.id, {
      isActive: status === 'active',
    })
    setCategories((current) => current.map((item) => item.id === updated.id ? updated : item))
  }

  const columns = [
    { header: 'Name', key: 'name' },
    {
      header: 'Description',
      render: (r) => r.description || '—',
    },
    { header: 'Order', key: 'sortOrder' },
    {
      header: 'Active',
      render: (r) => (r.isActive !== false ? 'Yes' : 'No'),
    },
    {
      header: 'Expenses',
      render: (r) => r.expenseCount ?? 0,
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
        title="Expense Categories"
        description="Group expenses (rent, utilities, supplies, etc.)"
        actionLabel={canEdit ? 'Add Category' : undefined}
        onAction={canEdit ? openCreate : undefined}
      />
      <DataTable
        data={categories}
        columns={columns}
        searchKey="name"
        bulkStatusOptions={canEdit ? [
          { value: 'active', label: 'Active' },
          { value: 'inactive', label: 'Inactive' },
        ] : undefined}
        onBulkStatusChange={canEdit ? handleBulkStatusChange : undefined}
        searchPlaceholder="Search categories..."
        emptyMessage={loading ? 'Loading…' : 'No expense categories yet'}
      />

      <FormDialog
        open={open}
        onOpenChange={(n) => !n && resetAndClose()}
        title={editing ? 'Edit Category' : 'Add Category'}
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
          <Label>Name</Label>
          <Input
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Utilities"
          />
        </div>
        <div className="grid gap-2">
          <Label>Description</Label>
          <Input
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Electricity, water, gas…"
          />
        </div>
        <div className="grid gap-2">
          <Label>Sort order</Label>
          <Input
            type="number"
            value={form.sortOrder}
            onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
          />
        </div>
        <div className="flex items-center justify-between rounded-md border px-3 py-2">
          <Label>Active</Label>
          <Switch
            checked={form.isActive}
            onCheckedChange={(v) => setForm({ ...form, isActive: v })}
            disabled={!canEdit}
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
        title="Delete category?"
        description="Expenses in this category will keep their records but lose the category link."
        onConfirm={handleDelete}
      />
    </div>
  )
}
