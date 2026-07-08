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
import { addDiscount, updateDiscount, deleteDiscount } from '@/store/slices/marketingSlice'
import { formatDate, formatCurrency, generateId } from '@/lib/formatters'

export default function DiscountsPage() {
  const dispatch = useAppDispatch()
  const discounts = useAppSelector((s) => s.marketing.discounts)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [deleteId, setDeleteId] = useState(null)
  const [form, setForm] = useState({ name: '', type: 'percentage', value: '', category: 'All', active: true, startDate: '', endDate: '' })

  const openCreate = () => { setEditing(null); setForm({ name: '', type: 'percentage', value: '', category: 'All', active: true, startDate: '', endDate: '' }); setOpen(true) }
  const openEdit = (d) => {
    setEditing(d)
    setForm({ name: d.name, type: d.type, value: String(d.value), category: d.category, active: d.active, startDate: d.startDate?.slice(0, 10), endDate: d.endDate?.slice(0, 10) })
    setOpen(true)
  }

  const handleSave = () => {
    const data = { ...form, value: parseFloat(form.value), startDate: new Date(form.startDate).toISOString(), endDate: new Date(form.endDate).toISOString() }
    if (editing) { dispatch(updateDiscount({ ...editing, ...data })); toast.success('Discount updated') }
    else { dispatch(addDiscount({ id: generateId('disc'), ...data })); toast.success('Discount created') }
    setOpen(false)
  }

  const columns = [
    { header: 'Name', key: 'name' },
    { header: 'Type', key: 'type' },
    { header: 'Value', render: (r) => r.type === 'percentage' ? `${r.value}%` : formatCurrency(r.value) },
    { header: 'Category', key: 'category' },
    { header: 'Period', render: (r) => `${formatDate(r.startDate)} - ${formatDate(r.endDate)}` },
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
      <PageHeader title="Discounts" description="Manage percentage and fixed discounts" actionLabel="Add Discount" onAction={openCreate} />
      <DataTable data={discounts} columns={columns} searchKey="name" />
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? 'Edit' : 'Add'} Discount</DialogTitle></DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2"><Label>Name</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2"><Label>Type</Label>
                <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="percentage">Percentage</SelectItem><SelectItem value="fixed">Fixed</SelectItem></SelectContent>
                </Select>
              </div>
              <div className="grid gap-2"><Label>Value</Label><Input type="number" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} /></div>
            </div>
            <div className="grid gap-2"><Label>Category</Label><Input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2"><Label>Start Date</Label><Input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></div>
              <div className="grid gap-2"><Label>End Date</Label><Input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} /></div>
            </div>
            <div className="flex items-center gap-2"><Switch checked={form.active} onCheckedChange={(v) => setForm({ ...form, active: v })} /><Label>Active</Label></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={handleSave}>Save</Button></DialogFooter>
        </DialogContent>
      </Dialog>
      <ConfirmDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)} title="Delete Discount" description="Delete this discount?" onConfirm={() => { dispatch(deleteDiscount(deleteId)); toast.success('Deleted') }} />
    </div>
  )
}
