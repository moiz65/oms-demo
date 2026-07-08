import { useState } from 'react'
import { toast } from 'sonner'
import { Pencil, Trash2 } from 'lucide-react'
import { PageHeader } from '@/components/shared/PageHeader'
import { DataTable } from '@/components/shared/DataTable'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { addBrand, updateBrand, deleteBrand } from '@/store/slices/brandsSlice'
import { generateId } from '@/lib/formatters'

export default function BrandsPage() {
  const dispatch = useAppDispatch()
  const brands = useAppSelector((s) => s.brands.items)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [deleteId, setDeleteId] = useState(null)
  const [form, setForm] = useState({ name: '', logo: '🏷️' })

  const openCreate = () => { setEditing(null); setForm({ name: '', logo: '🏷️' }); setOpen(true) }
  const openEdit = (b) => { setEditing(b); setForm({ name: b.name, logo: b.logo }); setOpen(true) }

  const handleSave = () => {
    if (editing) {
      dispatch(updateBrand({ ...editing, ...form }))
      toast.success('Brand updated')
    } else {
      dispatch(addBrand({ id: generateId('brand'), ...form, productCount: 0 }))
      toast.success('Brand created')
    }
    setOpen(false)
  }

  const columns = [
    { header: '', render: (r) => <span className="text-xl">{r.logo}</span> },
    { header: 'Name', key: 'name' },
    { header: 'Products', key: 'productCount' },
    {
      header: 'Actions',
      render: (r) => (
        <div className="flex gap-1">
          <Button variant="ghost" size="icon" onClick={() => openEdit(r)}><Pencil className="h-4 w-4" /></Button>
          <Button variant="ghost" size="icon" onClick={() => setDeleteId(r.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
        </div>
      ),
    },
  ]

  return (
    <div>
      <PageHeader title="Brands / Collections" description="Manage product brands and collections" actionLabel="Add Brand" onAction={openCreate} />
      <DataTable data={brands} columns={columns} searchKey="name" />
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? 'Edit' : 'Add'} Brand</DialogTitle></DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2"><Label>Name</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="grid gap-2"><Label>Logo (emoji)</Label><Input value={form.logo} onChange={(e) => setForm({ ...form, logo: e.target.value })} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={handleSave}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ConfirmDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)} title="Delete Brand" description="Delete this brand?" onConfirm={() => { dispatch(deleteBrand(deleteId)); toast.success('Deleted') }} />
    </div>
  )
}
