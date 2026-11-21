import { useState } from 'react'
import { toast } from 'sonner'
import { Pencil, Plus, Trash2, X } from 'lucide-react'
import { PageHeader } from '@/components/shared/PageHeader'
import { DataTable } from '@/components/shared/DataTable'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { FormDialog } from '@/components/shared/FormDialog'
import {
  BranchScopeField,
  branchScopeFromRecord,
  branchScopeToApi,
  useDefaultBranchScope,
} from '@/components/shared/BranchScopeField'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import {
  addCardOffer,
  updateCardOffer,
  deleteCardOffer,
} from '@/store/slices/marketingSlice'
import { selectAuth, selectBranchCardOffers } from '@/store/selectors'
import { formatCurrency, formatDate } from '@/lib/formatters'
import {
  createCardOfferRequest,
  deleteCardOfferRequest,
  updateCardOfferRequest,
} from '@/lib/api'
import { usePermission } from '@/hooks/usePermission'
import { cn } from '@/lib/utils'

const emptyForm = {
  name: '',
  bankName: '',
  binPrefixes: [],
  type: 'percentage',
  value: '',
  minOrder: '0',
  maxDiscount: '',
  startDate: '',
  endDate: '',
  active: true,
  branchScope: 'all',
}

function normalizeBinInput(raw) {
  return String(raw || '')
    .split(/[\s,;]+/)
    .map((s) => s.replace(/\D/g, ''))
    .filter((s) => s.length >= 4 && s.length <= 8)
}

function BinPrefixEditor({ value = [], onChange, disabled = false }) {
  const [draft, setDraft] = useState('')

  const addPrefixes = (raw = draft) => {
    const next = normalizeBinInput(raw)
    if (!next.length) {
      toast.error('Enter a BIN prefix (4–8 digits)')
      return
    }
    const merged = [...value]
    let added = 0
    for (const bin of next) {
      if (!merged.includes(bin)) {
        merged.push(bin)
        added += 1
      }
    }
    if (!added) {
      toast.error('Prefix already added')
      return
    }
    onChange(merged)
    setDraft('')
  }

  const removePrefix = (bin) => {
    onChange(value.filter((p) => p !== bin))
  }

  return (
    <div className="space-y-2.5 rounded-lg border bg-muted/20 p-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <Label>BIN prefixes</Label>
          <p className="mt-0.5 text-xs text-muted-foreground">
            One offer, many card types — add every prefix from the same bank program.
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
          {value.length ? `${value.length} prefix${value.length === 1 ? '' : 'es'}` : 'Any card'}
        </span>
      </div>

      <div className="flex gap-2">
        <Input
          value={draft}
          disabled={disabled}
          inputMode="numeric"
          maxLength={48}
          className="font-mono tracking-wide"
          placeholder="e.g. 421234"
          onChange={(e) => setDraft(e.target.value.replace(/[^\d\s,;]/g, ''))}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              addPrefixes()
            }
          }}
        />
        <Button
          type="button"
          variant="secondary"
          className="shrink-0"
          disabled={disabled}
          onClick={() => addPrefixes()}
        >
          <Plus className="mr-1 h-4 w-4" />
          Add prefix
        </Button>
      </div>

      {value.length ? (
        <div className="flex flex-wrap gap-1.5">
          {value.map((bin) => (
            <span
              key={bin}
              className={cn(
                'inline-flex items-center gap-1 rounded-md border bg-background px-2 py-1',
                'font-mono text-xs tracking-wide',
              )}
            >
              {bin}
              {!disabled ? (
                <button
                  type="button"
                  className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                  onClick={() => removePrefix(bin)}
                  aria-label={`Remove ${bin}`}
                >
                  <X className="h-3 w-3" />
                </button>
              ) : null}
            </span>
          ))}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">
          Leave empty to apply to any card under this bank offer (cashier selects the offer by name).
        </p>
      )}
    </div>
  )
}

export default function CardOffersPage() {
  const dispatch = useAppDispatch()
  const cardOffers = useAppSelector(selectBranchCardOffers)
  const { token } = useAppSelector(selectAuth)
  const { canManage } = usePermission()
  const canEdit = canManage('marketing')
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
    setForm({ ...emptyForm, branchScope: defaultBranchScope, binPrefixes: [] })
    setOpen(true)
  }

  const openEdit = (row) => {
    setEditing(row)
    setForm({
      name: row.name || '',
      bankName: row.bankName || '',
      binPrefixes: Array.isArray(row.binPrefixes) ? [...row.binPrefixes] : [],
      type: row.type || 'percentage',
      value: String(row.value ?? ''),
      minOrder: String(row.minOrder ?? 0),
      maxDiscount: row.maxDiscount != null ? String(row.maxDiscount) : '',
      startDate: row.startDate ? String(row.startDate).slice(0, 10) : '',
      endDate: row.endDate ? String(row.endDate).slice(0, 10) : '',
      active: Boolean(row.active),
      branchScope: branchScopeFromRecord(row.branchId),
    })
    setOpen(true)
  }

  const handleSave = async () => {
    if (!form.name.trim() || !form.bankName.trim() || !token) {
      toast.error('Name and bank are required')
      return
    }
    setSaving(true)
    const payload = {
      name: form.name.trim(),
      bankName: form.bankName.trim(),
      binPrefixes: form.binPrefixes,
      type: form.type,
      value: parseFloat(form.value) || 0,
      minOrder: parseFloat(form.minOrder) || 0,
      maxDiscount: form.maxDiscount === '' ? null : parseFloat(form.maxDiscount),
      startDate: form.startDate || null,
      endDate: form.endDate || null,
      active: form.active,
      branchId: branchScopeToApi(form.branchScope),
    }
    try {
      if (editing) {
        const cardOffer = await updateCardOfferRequest(token, editing.id, payload)
        dispatch(updateCardOffer(cardOffer))
        toast.success('Card offer updated')
      } else {
        const cardOffer = await createCardOfferRequest(token, payload)
        dispatch(addCardOffer(cardOffer))
        toast.success('Card offer created')
      }
      resetAndClose()
    } catch (err) {
      toast.error(err.message || 'Failed to save card offer')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteId || !token) return
    try {
      await deleteCardOfferRequest(token, deleteId)
      dispatch(deleteCardOffer(deleteId))
      toast.success('Deleted')
      setDeleteId(null)
    } catch (err) {
      toast.error(err.message || 'Failed to delete')
    }
  }

  const columns = [
    { header: 'Offer', key: 'name', render: (r) => <span className="font-medium">{r.name}</span> },
    { header: 'Bank', key: 'bankName' },
    {
      header: 'BIN prefixes',
      render: (r) => {
        const bins = Array.isArray(r.binPrefixes) ? r.binPrefixes : []
        if (!bins.length) {
          return <span className="text-muted-foreground">Any</span>
        }
        return (
          <div className="flex max-w-[220px] flex-wrap gap-1">
            {bins.slice(0, 4).map((bin) => (
              <span
                key={bin}
                className="rounded border bg-muted/40 px-1.5 py-0.5 font-mono text-[11px]"
              >
                {bin}
              </span>
            ))}
            {bins.length > 4 ? (
              <span className="text-[11px] text-muted-foreground">+{bins.length - 4}</span>
            ) : null}
          </div>
        )
      },
    },
    {
      header: 'Discount',
      render: (r) => (r.type === 'percentage' ? `${r.value}%` : formatCurrency(r.value)),
    },
    {
      header: 'Window',
      render: (r) =>
        r.startDate || r.endDate
          ? `${formatDate(r.startDate) || '—'} → ${formatDate(r.endDate) || '—'}`
          : 'Always',
    },
    {
      header: 'Status',
      render: (r) => <StatusBadge status={r.active ? 'active' : 'inactive'} />,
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
        title="Card Offers"
        description="One bank offer can cover many card types — add every BIN prefix under the same discount. Cashier matches by offer or BIN at POS."
        actionLabel={canEdit ? 'Create Card Offer' : undefined}
        onAction={canEdit ? openCreate : undefined}
      />
      <DataTable data={cardOffers} columns={columns} searchKey="name" />
      <FormDialog
        open={open}
        onOpenChange={handleOpenChange}
        title={`${editing ? 'Edit' : 'Create'} Card Offer`}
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
          <Label>Offer name</Label>
          <Input
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="HBL Weekend 15%"
          />
        </div>
        <div className="grid gap-2">
          <Label>Bank name</Label>
          <Input
            value={form.bankName}
            onChange={(e) => setForm({ ...form, bankName: e.target.value })}
            placeholder="HBL"
          />
        </div>

        <BinPrefixEditor
          value={form.binPrefixes}
          disabled={!canEdit}
          onChange={(binPrefixes) => setForm({ ...form, binPrefixes })}
        />

        <div className="grid grid-cols-2 gap-4">
          <div className="grid gap-2">
            <Label>Type</Label>
            <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v })}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="percentage">Percentage</SelectItem>
                <SelectItem value="fixed">Fixed</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label>Value</Label>
            <Input
              type="number"
              value={form.value}
              onChange={(e) => setForm({ ...form, value: e.target.value })}
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="grid gap-2">
            <Label>Min order</Label>
            <Input
              type="number"
              value={form.minOrder}
              onChange={(e) => setForm({ ...form, minOrder: e.target.value })}
            />
          </div>
          <div className="grid gap-2">
            <Label>Max discount</Label>
            <Input
              type="number"
              value={form.maxDiscount}
              onChange={(e) => setForm({ ...form, maxDiscount: e.target.value })}
              placeholder="Optional"
            />
          </div>
        </div>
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
        <div className="flex items-center gap-2">
          <Switch
            checked={form.active}
            onCheckedChange={(v) => setForm({ ...form, active: v })}
          />
          <Label>Active</Label>
        </div>
      </FormDialog>
      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={(o) => !o && setDeleteId(null)}
        title="Delete Card Offer"
        description="Delete this bank card offer?"
        onConfirm={handleDelete}
      />
    </div>
  )
}
