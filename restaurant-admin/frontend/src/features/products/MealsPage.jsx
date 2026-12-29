import { useState } from 'react'
import { toast } from 'sonner'
import { Pencil, Trash2 } from 'lucide-react'
import { PageHeader } from '@/components/shared/PageHeader'
import { DataTable } from '@/components/shared/DataTable'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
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
import { FormDialog } from '@/components/shared/FormDialog'
import { BranchBadge } from '@/components/shared/BranchBadge'
import {
  BranchScopeField,
  branchScopeFromRecord,
  branchScopeToApi,
  useDefaultBranchScope,
} from '@/components/shared/BranchScopeField'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { addMeal, updateMeal, deleteMeal } from '@/store/slices/mealsSlice'
import { selectBranchMeals, selectAuth, selectIsAllBranches } from '@/store/selectors'
import { formatCurrency } from '@/lib/formatters'
import { createMealRequest, updateMealRequest, deleteMealRequest } from '@/lib/api'
import { usePermission } from '@/hooks/usePermission'

const emptyForm = { name: '', price: '', originalPrice: '', status: 'active', branchScope: 'all' }

export default function MealsPage() {
  const dispatch = useAppDispatch()
  const { canManage } = usePermission()
  const canEdit = canManage('products')

  const meals = useAppSelector(selectBranchMeals)
  const { token } = useAppSelector(selectAuth)
  const allMode = useAppSelector(selectIsAllBranches)
  const defaultBranchScope = useDefaultBranchScope()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [deleteId, setDeleteId] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)

  const resetAndClose = () => {
    setOpen(false)
    setEditing(null)
    setForm(emptyForm)
  }

  const handleOpenChange = (next) => {
    if (!next) resetAndClose()
    else setOpen(true)
  }

  const openCreate = () => {
    setEditing(null)
    setForm({ ...emptyForm, branchScope: defaultBranchScope })
    setOpen(true)
  }

  const openEdit = (meal) => {
    setEditing(meal)
    setForm({
      name: meal.name,
      price: String(meal.price ?? ''),
      originalPrice: meal.originalPrice != null ? String(meal.originalPrice) : '',
      status: meal.status || 'active',
      branchScope: branchScopeFromRecord(meal.branchId),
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
      price: parseFloat(form.price) || 0,
      originalPrice:
        form.originalPrice !== '' && form.originalPrice != null
          ? parseFloat(form.originalPrice)
          : null,
      status: form.status,
      branchId: branchScopeToApi(form.branchScope),
    }
    try {
      if (editing) {
        const meal = await updateMealRequest(token, editing.id, payload)
        dispatch(updateMeal(meal))
        toast.success('Meal updated')
      } else {
        const meal = await createMealRequest(token, payload)
        dispatch(addMeal(meal))
        toast.success('Meal created')
      }
      resetAndClose()
    } catch (err) {
      toast.error(err.message || 'Failed to save meal')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteId || !token) return
    try {
      await deleteMealRequest(token, deleteId)
      dispatch(deleteMeal(deleteId))
      toast.success('Deleted')
      setDeleteId(null)
    } catch (err) {
      toast.error(err.message || 'Failed to delete')
    }
  }

  const handleBulkDelete = async (meal) => {
    if (!token) throw new Error('Please sign in again')
    await deleteMealRequest(token, meal.id)
    dispatch(deleteMeal(meal.id))
  }

  const handleBulkStatusChange = async (meal, status) => {
    if (!token) throw new Error('Please sign in again')
    const updated = await updateMealRequest(token, meal.id, { status })
    dispatch(updateMeal(updated))
  }

  const columns = [
    { header: 'Meal', render: (r) => <span className="font-medium">{r.name}</span> },
    {
      header: 'Price',
      render: (r) => (
        <span className="tabular-nums">
          {r.originalPrice != null && Number(r.originalPrice) > Number(r.price ?? 0) ? (
            <>
              <span className="text-muted-foreground line-through mr-1">
                {formatCurrency(r.originalPrice)}
              </span>
              {formatCurrency(r.price)}
            </>
          ) : (
            formatCurrency(r.price)
          )}
        </span>
      ),
    },
    ...(allMode
      ? [{ header: 'Branch', render: (r) => <BranchBadge branchId={r.branchId} /> }]
      : []),
    { header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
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
        title="Make it Meal"
        description="Optional meal upgrades (e.g. drinks & fries) that customers can add to a menu item"
        actionLabel={canEdit ? 'Add Meal' : undefined}
        onAction={canEdit ? openCreate : undefined}
      />
      <DataTable
        data={meals}
        columns={columns}
        searchKey="name"
        bulkStatusOptions={canEdit ? [
          { value: 'active', label: 'Active' },
          { value: 'inactive', label: 'Inactive' },
        ] : undefined}
        onBulkStatusChange={canEdit ? handleBulkStatusChange : undefined}
        onBulkDelete={canEdit ? handleBulkDelete : undefined}
      />
      <FormDialog
        open={open}
        onOpenChange={handleOpenChange}
        title={`${editing ? 'Edit' : 'Add'} Meal`}
        footer={
          <>
            <Button type="button" variant="outline" onClick={resetAndClose} disabled={saving}>
              Cancel
            </Button>
            <Button type="button" onClick={handleSave} disabled={saving || !canEdit}>
              {saving ? 'Saving…' : 'Save'}
            </Button>
          </>
        }
      >
        <BranchScopeField
          value={form.branchScope}
          onChange={(v) => setForm({ ...form, branchScope: v })}
        />
        <div className="grid gap-2">
          <Label>Name</Label>
          <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label>Price (sale)</Label>
            <Input
              type="number"
              min="0"
              step="0.01"
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
            />
          </div>
          <div className="grid gap-2">
            <Label>Original / compare-at price</Label>
            <Input
              type="number"
              min="0"
              step="0.01"
              value={form.originalPrice}
              onChange={(e) => setForm({ ...form, originalPrice: e.target.value })}
              placeholder="Optional"
            />
          </div>
        </div>
        <div className="grid gap-2">
          <Label>Status</Label>
          <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </FormDialog>
      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={(o) => !o && setDeleteId(null)}
        title="Delete Meal"
        description="Delete this meal? It will be removed from all products."
        onConfirm={handleDelete}
      />
    </div>
  )
}
