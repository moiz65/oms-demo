import { useState } from 'react'
import { toast } from 'sonner'
import { Pencil, Trash2 } from 'lucide-react'
import { PageHeader } from '@/components/shared/PageHeader'
import { DataTable } from '@/components/shared/DataTable'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { addOffer, updateOffer, deleteOffer } from '@/store/slices/marketingSlice'
import { selectAuth, selectOffers } from '@/store/selectors'
import { formatDate } from '@/lib/formatters'
import {
  createOfferRequest,
  deleteOfferRequest,
  updateOfferRequest,
} from '@/lib/api'

const emptyForm = { title: '', type: 'bundle', conditions: '', active: true, startDate: '', endDate: '' }

export default function OffersPage() {
  const dispatch = useAppDispatch()
  const offers = useAppSelector(selectOffers)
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

  const openCreate = () => { setEditing(null); setForm(emptyForm); setOpen(true) }
  const openEdit = (o) => {
    setEditing(o)
    setForm({
      title: o.title,
      type: o.type,
      conditions: o.conditions || '',
      active: o.active,
      startDate: o.startDate ? String(o.startDate).slice(0, 10) : '',
      endDate: o.endDate ? String(o.endDate).slice(0, 10) : '',
    })
    setOpen(true)
  }

  const handleSave = async () => {
    if (!form.title.trim() || !token) {
      toast.error('Title is required')
      return
    }
    setSaving(true)
    const payload = {
      title: form.title.trim(),
      type: form.type,
      conditions: form.conditions,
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
    { header: 'Type', key: 'type' },
    { header: 'Conditions', key: 'conditions', render: (r) => <span className="max-w-xs truncate block">{r.conditions}</span> },
    { header: 'Period', render: (r) => `${formatDate(r.startDate)} - ${formatDate(r.endDate)}` },
    { header: 'Status', render: (r) => <StatusBadge status={r.active ? 'active' : 'inactive'} /> },
    { header: 'Actions', render: (r) => (
      <div className="flex gap-1">
        <Button variant="ghost" size="icon" onClick={() => openEdit(r)}><Pencil className="h-4 w-4" /></Button>
        <Button variant="ghost" size="icon" onClick={() => setDeleteId(r.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
      </div>
    )},
  ]

  return (
    <div>
      <PageHeader title="Offers" description="Manage BOGO, bundles, and special offers" actionLabel="Create Offer" onAction={openCreate} />
      <DataTable data={offers} columns={columns} searchKey="title" />
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? 'Edit' : 'Create'} Offer</DialogTitle></DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2"><Label>Title</Label><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
            <div className="grid gap-2"><Label>Type</Label>
              <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="bogo">BOGO</SelectItem>
                  <SelectItem value="bundle">Bundle</SelectItem>
                  <SelectItem value="freebie">Freebie</SelectItem>
                  <SelectItem value="percentage">Percentage</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2"><Label>Conditions</Label><Textarea value={form.conditions} onChange={(e) => setForm({ ...form, conditions: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2"><Label>Start Date</Label><Input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></div>
              <div className="grid gap-2"><Label>End Date</Label><Input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} /></div>
            </div>
            <div className="flex items-center gap-2"><Switch checked={form.active} onCheckedChange={(v) => setForm({ ...form, active: v })} /><Label>Active</Label></div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={resetAndClose}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ConfirmDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)} title="Delete Offer" description="Delete this offer?" onConfirm={handleDelete} />
    </div>
  )
}
