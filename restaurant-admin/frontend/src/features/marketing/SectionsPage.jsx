import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Pencil, Trash2, Upload } from 'lucide-react'
import { PageHeader } from '@/components/shared/PageHeader'
import { DataTable } from '@/components/shared/DataTable'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { FormDialog } from '@/components/shared/FormDialog'
import { BranchBadge } from '@/components/shared/BranchBadge'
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
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import {
  addWebsiteSection,
  updateWebsiteSection,
  deleteWebsiteSection,
} from '@/store/slices/marketingSlice'
import { selectAuth, selectBranchWebsiteSections } from '@/store/selectors'
import { formatDate } from '@/lib/formatters'
import {
  createWebsiteSectionRequest,
  deleteWebsiteSectionRequest,
  resolveMediaUrl,
  updateWebsiteSectionRequest,
  uploadCatalogImage,
} from '@/lib/api'
import { usePermission } from '@/hooks/usePermission'

const TYPE_HERO = 'hero_banner'
const TYPE_POPUP = 'promo_popup'

const TYPE_LABELS = {
  [TYPE_HERO]: 'Hero Banner',
  [TYPE_POPUP]: 'Promo Popup',
}

function createEmptyForm(type = TYPE_HERO) {
  return {
    type,
    title: '',
    image: '',
    ctaLabel: '',
    ctaUrl: '',
    sortOrder: '0',
    active: true,
    startAt: '',
    endAt: '',
    branchScope: 'all',
  }
}

function toLocalDateInput(value) {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function campaignDateToIso(value, endOfDay = false) {
  if (!value) return null
  const [y, m, day] = String(value).slice(0, 10).split('-').map(Number)
  if (!y || !m || !day) return null
  const d = endOfDay
    ? new Date(y, m - 1, day, 23, 59, 59, 999)
    : new Date(y, m - 1, day, 0, 0, 0, 0)
  if (Number.isNaN(d.getTime())) return null
  return d.toISOString()
}

export default function SectionsPage() {
  const dispatch = useAppDispatch()
  const sections = useAppSelector(selectBranchWebsiteSections)
  const { token } = useAppSelector(selectAuth)
  const { canManage } = usePermission()
  const canEdit = canManage('marketing')
  const defaultBranchScope = useDefaultBranchScope()

  const [typeFilter, setTypeFilter] = useState(TYPE_HERO)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [deleteId, setDeleteId] = useState(null)
  const [form, setForm] = useState(createEmptyForm())
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)

  const filtered = useMemo(
    () => (sections || []).filter((s) => s.type === typeFilter),
    [sections, typeFilter],
  )

  const resetAndClose = () => {
    setOpen(false)
    setEditing(null)
    setForm(createEmptyForm(typeFilter))
  }

  const handleOpenChange = (next) => {
    if (!next) resetAndClose()
    else setOpen(true)
  }

  const openCreate = () => {
    setEditing(null)
    setForm({ ...createEmptyForm(typeFilter), branchScope: defaultBranchScope })
    setOpen(true)
  }

  const openEdit = (row) => {
    setEditing(row)
    setForm({
      type: row.type,
      title: row.title || '',
      image: row.image || '',
      ctaLabel: row.ctaLabel || '',
      ctaUrl: row.ctaUrl || '',
      sortOrder: String(row.sortOrder ?? 0),
      active: row.active !== false,
      startAt: toLocalDateInput(row.startAt),
      endAt: toLocalDateInput(row.endAt),
      branchScope: branchScopeFromRecord(row.branchId),
    })
    setOpen(true)
  }

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file || !token) return
    setUploading(true)
    try {
      const url = await uploadCatalogImage(token, file)
      setForm((prev) => ({ ...prev, image: url }))
      toast.success('Image uploaded')
    } catch (err) {
      toast.error(err.message || 'Upload failed')
    } finally {
      setUploading(false)
      e.target.value = ''
    }
  }

  const handleSave = async () => {
    if (!form.title.trim() || !token) {
      toast.error('Title is required')
      return
    }
    if (!form.image) {
      toast.error('Image is required')
      return
    }
    setSaving(true)
    const payload = {
      type: form.type,
      title: form.title.trim(),
      image: form.image,
      ctaLabel: form.ctaLabel.trim(),
      ctaUrl: form.ctaUrl.trim(),
      sortOrder: parseInt(form.sortOrder, 10) || 0,
      active: form.active,
      startAt: campaignDateToIso(form.startAt, false),
      endAt: campaignDateToIso(form.endAt, true),
      branchId: branchScopeToApi(form.branchScope),
    }
    try {
      if (editing) {
        const section = await updateWebsiteSectionRequest(token, editing.id, payload)
        dispatch(updateWebsiteSection(section))
        toast.success('Section updated')
      } else {
        const section = await createWebsiteSectionRequest(token, payload)
        dispatch(addWebsiteSection(section))
        toast.success('Section created')
      }
      resetAndClose()
    } catch (err) {
      toast.error(err.message || 'Failed to save section')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteId || !token) return
    try {
      await deleteWebsiteSectionRequest(token, deleteId)
      dispatch(deleteWebsiteSection(deleteId))
      toast.success('Deleted')
      setDeleteId(null)
    } catch (err) {
      toast.error(err.message || 'Failed to delete')
    }
  }

  const columns = [
    {
      header: '',
      render: (r) => {
        const src = resolveMediaUrl(r.image)
        return src ? (
          <img src={src} alt="" className="h-10 w-16 rounded object-cover border" />
        ) : (
          <span className="text-muted-foreground">—</span>
        )
      },
    },
    { header: 'Title', key: 'title' },
    {
      header: 'Branch',
      render: (r) => <BranchBadge branchId={r.branchId} />,
    },
    { header: 'Order', key: 'sortOrder' },
    {
      header: 'Schedule',
      render: (r) =>
        r.startAt || r.endAt
          ? `${r.startAt ? formatDate(r.startAt) : 'Anytime'} – ${r.endAt ? formatDate(r.endAt) : 'Open'}`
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

  const previewSrc = resolveMediaUrl(form.image)
  const isPopup = form.type === TYPE_POPUP

  return (
    <div>
      <PageHeader
        title="Sections"
        description="Manage website hero banners and promotional popups. Scope each item to all branches or a single branch."
        actionLabel={canEdit ? `Add ${TYPE_LABELS[typeFilter]}` : undefined}
        onAction={canEdit ? openCreate : undefined}
      />

      <Tabs value={typeFilter} onValueChange={setTypeFilter} className="mb-4">
        <TabsList>
          <TabsTrigger value={TYPE_HERO}>Hero Banners</TabsTrigger>
          <TabsTrigger value={TYPE_POPUP}>Promo Popups</TabsTrigger>
        </TabsList>
      </Tabs>

      <DataTable data={filtered} columns={columns} searchKey="title" />

      <FormDialog
        open={open}
        onOpenChange={handleOpenChange}
        title={`${editing ? 'Edit' : 'Create'} ${TYPE_LABELS[form.type] || 'Section'}`}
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
          <Label>Title</Label>
          <Input
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder={isPopup ? 'Promo title' : 'Banner title / alt text'}
          />
        </div>

        <div className="grid gap-2">
          <Label>Image</Label>
          <div className="flex items-center gap-3">
            {previewSrc ? (
              <img
                src={previewSrc}
                alt=""
                className="h-16 w-28 rounded object-cover border"
              />
            ) : null}
            <Label htmlFor="section-image" className="cursor-pointer">
              <span className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-muted">
                <Upload className="h-4 w-4" />
                {uploading ? 'Uploading…' : 'Upload'}
              </span>
            </Label>
            <Input
              id="section-image"
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleImageUpload}
              disabled={uploading || !canEdit}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="grid gap-2">
            <Label>CTA Label (optional)</Label>
            <Input
              value={form.ctaLabel}
              onChange={(e) => setForm({ ...form, ctaLabel: e.target.value })}
              placeholder={isPopup ? 'Order Now' : 'Shop now'}
            />
            <p className="text-xs text-muted-foreground">
              Button text shown on the {isPopup ? 'popup' : 'banner'}.
            </p>
          </div>
          <div className="grid gap-2">
            <Label>CTA URL (optional)</Label>
            <Input
              value={form.ctaUrl}
              onChange={(e) => setForm({ ...form, ctaUrl: e.target.value })}
              placeholder="/#deals or https://…"
            />
            <p className="text-xs text-muted-foreground">
              Where the button goes when clicked. Leave blank to only close / show no link.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="grid gap-2">
            <Label>Sort Order</Label>
            <Input
              type="number"
              value={form.sortOrder}
              onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
            />
            <p className="text-xs text-muted-foreground">
              Lower number shows first (carousel order / popup priority). Use 0, 1, 2…
            </p>
          </div>
          <div className="flex items-end gap-2 pb-1">
            <Switch
              checked={form.active}
              onCheckedChange={(v) => setForm({ ...form, active: v })}
            />
            <Label>Active</Label>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="grid gap-2">
            <Label>Start Date (optional)</Label>
            <Input
              type="date"
              value={form.startAt}
              onChange={(e) => setForm({ ...form, startAt: e.target.value })}
            />
            <p className="text-xs text-muted-foreground">
              Leave blank to start immediately.
            </p>
          </div>
          <div className="grid gap-2">
            <Label>End Date (optional)</Label>
            <Input
              type="date"
              value={form.endAt}
              onChange={(e) => setForm({ ...form, endAt: e.target.value })}
            />
            <p className="text-xs text-muted-foreground">
              Leave blank for no end (runs indefinitely after start).
            </p>
          </div>
        </div>
      </FormDialog>

      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={(o) => !o && setDeleteId(null)}
        title="Delete Section"
        description="Delete this website section? It will no longer appear on the site."
        onConfirm={handleDelete}
      />
    </div>
  )
}
