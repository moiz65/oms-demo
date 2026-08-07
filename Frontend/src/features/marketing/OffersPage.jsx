import { useState } from 'react'
import { toast } from 'sonner'
import { Pencil, Trash2 } from 'lucide-react'
import { PageHeader } from '@/components/shared/PageHeader'
import { DataTable } from '@/components/shared/DataTable'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { TaxFields } from '@/components/shared/TaxFields'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { FormDialog, FormSection } from '@/components/shared/FormDialog'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { addOffer, updateOffer, deleteOffer } from '@/store/slices/marketingSlice'
import { selectAuth, selectOffers, selectCategories, selectProducts } from '@/store/selectors'
import { formatDate } from '@/lib/formatters'
import {
  createOfferRequest,
  deleteOfferRequest,
  updateOfferRequest,
} from '@/lib/api'

const NONE = '__none__'

const emptyForm = {
  title: '',
  description: '',
  type: 'percentage',
  discountValue: '',
  minOrder: '0',
  maxDiscount: '',
  buyQty: '1',
  getQty: '1',
  applyScope: 'all',
  categoryId: '',
  productIds: [],
  freeProductId: '',
  taxCodeId: '',
  taxMode: 'inclusive',
  active: true,
  startDate: '',
  endDate: '',
}

const TYPE_LABELS = {
  percentage: 'Percentage off',
  fixed: 'Fixed amount off',
  bogo: 'Buy X Get Y',
  freebie: 'Free item (min order)',
}

export default function OffersPage() {
  const dispatch = useAppDispatch()
  const offers = useAppSelector(selectOffers)
  const categories = useAppSelector(selectCategories)
  const products = useAppSelector(selectProducts)
  const taxCodes = useAppSelector((s) => s.settings.taxCodes || [])
  const { token } = useAppSelector(selectAuth)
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
    setForm(emptyForm)
    setOpen(true)
  }

  const openEdit = (o) => {
    setEditing(o)
    setForm({
      title: o.title,
      description: o.description || o.conditions || '',
      type: ['percentage', 'fixed', 'bogo', 'freebie'].includes(o.type) ? o.type : 'percentage',
      discountValue: String(o.discountValue ?? ''),
      minOrder: String(o.minOrder ?? 0),
      maxDiscount: o.maxDiscount != null ? String(o.maxDiscount) : '',
      buyQty: String(o.buyQty ?? 1),
      getQty: String(o.getQty ?? 1),
      applyScope: o.applyScope || 'all',
      categoryId: o.categoryId || '',
      productIds: Array.isArray(o.productIds) ? o.productIds : [],
      freeProductId: o.freeProductId || '',
      taxCodeId: o.taxCodeId || '',
      taxMode: o.taxMode || 'inclusive',
      active: o.active,
      startDate: o.startDate ? String(o.startDate).slice(0, 10) : '',
      endDate: o.endDate ? String(o.endDate).slice(0, 10) : '',
    })
    setOpen(true)
  }

  const toggleProduct = (id) => {
    setForm((prev) => ({
      ...prev,
      productIds: prev.productIds.includes(id)
        ? prev.productIds.filter((p) => p !== id)
        : [...prev.productIds, id],
    }))
  }

  const handleSave = async () => {
    if (!form.title.trim() || !token) {
      toast.error('Title is required')
      return
    }
    setSaving(true)
    const payload = {
      title: form.title.trim(),
      description: form.description,
      type: form.type,
      discountValue: parseFloat(form.discountValue) || 0,
      minOrder: parseFloat(form.minOrder) || 0,
      maxDiscount: form.maxDiscount === '' ? null : parseFloat(form.maxDiscount),
      buyQty: parseInt(form.buyQty, 10) || 1,
      getQty: parseInt(form.getQty, 10) || 1,
      applyScope: form.applyScope,
      categoryId: form.applyScope === 'category' ? form.categoryId || null : null,
      productIds: form.applyScope === 'products' ? form.productIds : [],
      freeProductId: form.type === 'freebie' ? form.freeProductId || null : null,
      taxCodeId: form.taxCodeId || null,
      taxMode: form.taxMode || 'inclusive',
      active: form.active,
      startDate: form.startDate ? new Date(form.startDate).toISOString() : null,
      endDate: form.endDate ? new Date(form.endDate).toISOString() : null,
    }
    try {
      if (editing) {
        const offer = await updateOfferRequest(token, editing.id, payload)
        dispatch(updateOffer(offer))
        toast.success('Offer updated')
      } else {
        const offer = await createOfferRequest(token, payload)
        dispatch(addOffer(offer))
        toast.success('Offer created')
      }
      resetAndClose()
    } catch (err) {
      toast.error(err.message || 'Failed to save offer')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteId || !token) return
    try {
      await deleteOfferRequest(token, deleteId)
      dispatch(deleteOffer(deleteId))
      toast.success('Deleted')
      setDeleteId(null)
    } catch (err) {
      toast.error(err.message || 'Failed to delete')
    }
  }

  const columns = [
    { header: 'Title', key: 'title' },
    { header: 'Type', render: (r) => TYPE_LABELS[r.type] || r.type },
    {
      header: 'Rule',
      render: (r) => {
        if (r.type === 'percentage') return `${r.discountValue}% off`
        if (r.type === 'fixed') return `${r.discountValue} off`
        if (r.type === 'bogo') return `Buy ${r.buyQty} Get ${r.getQty}`
        if (r.type === 'freebie') return `Free item @ min ${r.minOrder}`
        return r.conditions || '—'
      },
    },
    {
      header: 'Dates',
      render: (r) =>
        r.startDate || r.endDate
          ? `${formatDate(r.startDate)} – ${formatDate(r.endDate)}`
          : 'Always',
    },
    {
      header: 'Status',
      render: (r) => <StatusBadge status={r.active ? 'active' : 'inactive'} />,
    },
    {
      header: '',
      render: (r) => (
        <div className="flex gap-1 justify-end">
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

  return (
    <div>
      <PageHeader
        title="Offers"
        description="Automatic promotions (no code) — shown on the website. Use product/category scope to list orderable items with drink picker. Different from fixed-price Deals."
        action={<Button onClick={openCreate}>Add Offer</Button>}
      />
      <DataTable data={offers} columns={columns} searchKey="title" searchPlaceholder="Search offers..." />

      <FormDialog
        open={open}
        onOpenChange={handleOpenChange}
        title={editing ? 'Edit Offer' : 'Add Offer'}
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={resetAndClose}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
          </>
        }
      >
        <FormSection title="Basics">
          <div className="grid gap-2">
            <Label>Title</Label>
            <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </div>
          <div className="grid gap-2">
            <Label>Description</Label>
            <Textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              rows={2}
            />
          </div>
          <div className="grid gap-2">
            <Label>Type</Label>
            <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(TYPE_LABELS).map(([value, label]) => (
                  <SelectItem key={value} value={value}>{label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </FormSection>

        <FormSection title="Discount rules">
          {(form.type === 'percentage' || form.type === 'fixed') && (
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>{form.type === 'percentage' ? 'Percent' : 'Amount'}</Label>
                <Input
                  type="number"
                  value={form.discountValue}
                  onChange={(e) => setForm({ ...form, discountValue: e.target.value })}
                />
              </div>
              {form.type === 'percentage' && (
                <div className="grid gap-2">
                  <Label>Max discount</Label>
                  <Input
                    type="number"
                    value={form.maxDiscount}
                    onChange={(e) => setForm({ ...form, maxDiscount: e.target.value })}
                    placeholder="Optional cap"
                  />
                </div>
              )}
            </div>
          )}

          {form.type === 'bogo' && (
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Buy qty</Label>
                <Input
                  type="number"
                  min="1"
                  value={form.buyQty}
                  onChange={(e) => setForm({ ...form, buyQty: e.target.value })}
                />
              </div>
              <div className="grid gap-2">
                <Label>Get qty free</Label>
                <Input
                  type="number"
                  min="1"
                  value={form.getQty}
                  onChange={(e) => setForm({ ...form, getQty: e.target.value })}
                />
              </div>
            </div>
          )}

          {form.type === 'freebie' && (
            <div className="grid gap-2">
              <Label>Free product</Label>
              <Select
                value={form.freeProductId || NONE}
                onValueChange={(v) => setForm({ ...form, freeProductId: v === NONE ? '' : v })}
              >
                <SelectTrigger><SelectValue placeholder="Select product" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>Select…</SelectItem>
                  {products.map((p) => (
                    <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="grid gap-2">
            <Label>Min order</Label>
            <Input
              type="number"
              value={form.minOrder}
              onChange={(e) => setForm({ ...form, minOrder: e.target.value })}
            />
          </div>

          <div className="grid gap-2">
            <Label>Applies to</Label>
            <Select value={form.applyScope} onValueChange={(v) => setForm({ ...form, applyScope: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Entire order</SelectItem>
                <SelectItem value="category">One category</SelectItem>
                <SelectItem value="products">Selected products</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {form.applyScope === 'category' && (
            <div className="grid gap-2">
              <Label>Category</Label>
              <Select
                value={form.categoryId || NONE}
                onValueChange={(v) => setForm({ ...form, categoryId: v === NONE ? '' : v })}
              >
                <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>Select…</SelectItem>
                  {categories.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {form.applyScope === 'products' && (
            <div className="grid gap-2 max-h-40 overflow-y-auto rounded-md border p-2">
              <Label>Products</Label>
              {products.map((p) => (
                <label key={p.id} className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.productIds.includes(p.id)}
                    onChange={() => toggleProduct(p.id)}
                  />
                  {p.name}
                </label>
              ))}
            </div>
          )}
        </FormSection>

        <FormSection title="Tax">
          <TaxFields
            taxCodes={taxCodes}
            taxCodeId={form.taxCodeId}
            taxMode={form.taxMode}
            onChange={(patch) => setForm({ ...form, ...patch })}
          />
        </FormSection>

        <FormSection title="Schedule">
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label>Start date</Label>
              <Input
                type="date"
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
              />
            </div>
            <div className="grid gap-2">
              <Label>End date</Label>
              <Input
                type="date"
                value={form.endDate}
                onChange={(e) => setForm({ ...form, endDate: e.target.value })}
              />
            </div>
          </div>
          <div className="flex items-center justify-between rounded-md border px-3 py-2">
            <Label>Active</Label>
            <Switch checked={form.active} onCheckedChange={(v) => setForm({ ...form, active: v })} />
          </div>
        </FormSection>
      </FormDialog>

      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={(o) => !o && setDeleteId(null)}
        title="Delete Offer"
        description="Remove this offer?"
        onConfirm={handleDelete}
      />
    </div>
  )
}
