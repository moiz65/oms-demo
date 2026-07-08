import { useState } from 'react'
import { toast } from 'sonner'
import { Pencil, Trash2 } from 'lucide-react'
import { PageHeader } from '@/components/shared/PageHeader'
import { DataTable } from '@/components/shared/DataTable'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { addCoupon, updateCoupon, deleteCoupon } from '@/store/slices/marketingSlice'
import { formatDate, formatCurrency, generateId } from '@/lib/formatters'

const emptyCoupon = { code: '', type: 'percentage', value: '', minOrder: '', maxUses: '', expiry: '', active: true }

export default function CouponsPage() {
  const dispatch = useAppDispatch()
  const coupons = useAppSelector((s) => s.marketing.coupons)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [deleteId, setDeleteId] = useState(null)
  const [form, setForm] = useState(emptyCoupon)

  const openCreate = () => { setEditing(null); setForm(emptyCoupon); setOpen(true) }
  const openEdit = (c) => {
    setEditing(c)
    setForm({ code: c.code, type: c.type, value: String(c.value), minOrder: String(c.minOrder), maxUses: String(c.maxUses), expiry: c.expiry?.slice(0, 10) || '', active: c.active })
    setOpen(true)
  }

  const handleSave = () => {
    const data = { ...form, value: parseFloat(form.value), minOrder: parseFloat(form.minOrder), maxUses: parseInt(form.maxUses), expiry: new Date(form.expiry).toISOString(), usedCount: editing?.usedCount || 0 }
    if (editing) { dispatch(updateCoupon({ ...editing, ...data })); toast.success('Coupon updated') }
    else { dispatch(addCoupon({ id: generateId('coup'), ...data })); toast.success('Coupon created') }
    setOpen(false)
  }

  const columns = [
    { header: 'Code', key: 'code', render: (r) => <span className="font-mono font-bold">{r.code}</span> },
    { header: 'Type', key: 'type' },
    { header: 'Value', render: (r) => r.type === 'percentage' ? `${r.value}%` : formatCurrency(r.value) },
    { header: 'Usage', render: (r) => `${r.usedCount}/${r.maxUses}` },
    { header: 'Expires', render: (r) => formatDate(r.expiry) },
    { header: 'Status', render: (r) => <Badge variant={r.active ? 'default' : 'secondary'}>{r.active ? 'Active' : 'Inactive'}</Badge> },
    { header: 'Actions', render: (r) => (
      <div className="flex gap-1">
        <Button variant="ghost" size="icon" onClick={() => openEdit(r)}><Pencil className="h-4 w-4" /></Button>
        <Button variant="ghost" size="icon" onClick={() => setDeleteId(r.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
      </div>
    )},
  ]

  return (
    <div>
      <PageHeader title="Coupons" description="Create and manage discount coupon codes" actionLabel="Create Coupon" onAction={openCreate} />
      <DataTable data={coupons} columns={columns} searchKey="code" />
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? 'Edit' : 'Create'} Coupon</DialogTitle></DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2"><Label>Code</Label><Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} /></div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2"><Label>Type</Label>
                <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="percentage">Percentage</SelectItem><SelectItem value="fixed">Fixed</SelectItem></SelectContent>
                </Select>
              </div>
              <div className="grid gap-2"><Label>Value</Label><Input type="number" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} /></div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2"><Label>Min Order</Label><Input type="number" value={form.minOrder} onChange={(e) => setForm({ ...form, minOrder: e.target.value })} /></div>
              <div className="grid gap-2"><Label>Max Uses</Label><Input type="number" value={form.maxUses} onChange={(e) => setForm({ ...form, maxUses: e.target.value })} /></div>
            </div>
            <div className="grid gap-2"><Label>Expiry Date</Label><Input type="date" value={form.expiry} onChange={(e) => setForm({ ...form, expiry: e.target.value })} /></div>
            <div className="flex items-center gap-2"><Switch checked={form.active} onCheckedChange={(v) => setForm({ ...form, active: v })} /><Label>Active</Label></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={handleSave}>Save</Button></DialogFooter>
        </DialogContent>
      </Dialog>
      <ConfirmDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)} title="Delete Coupon" description="Delete this coupon?" onConfirm={() => { dispatch(deleteCoupon(deleteId)); toast.success('Deleted') }} />
    </div>
  )
}
