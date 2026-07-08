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
import { addCategory, updateCategory, deleteCategory } from '@/store/slices/categoriesSlice'
import { generateId } from '@/lib/formatters'

export default function CategoriesPage() {
  const dispatch = useAppDispatch()
  const categories = useAppSelector((s) => s.categories.items)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [deleteId, setDeleteId] = useState(null)
  const [name, setName] = useState('')

  const openCreate = () => { setEditing(null); setName(''); setOpen(true) }
  const openEdit = (cat) => { setEditing(cat); setName(cat.name); setOpen(true) }

  const handleSave = () => {
    const slug = name.toLowerCase().replace(/\s+/g, '-')
    if (editing) {
      dispatch(updateCategory({ ...editing, name, slug }))
      toast.success('Category updated')
    } else {
      dispatch(addCategory({ id: generateId('cat'), name, slug, productCount: 0 }))
      toast.success('Category created')
    }
    setOpen(false)
  }

  const columns = [
    { header: 'Name', key: 'name' },
    { header: 'Slug', key: 'slug' },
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
      <PageHeader title="Categories" description="Organize products into categories" actionLabel="Add Category" onAction={openCreate} />
      <DataTable data={categories} columns={columns} searchKey="name" />
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? 'Edit' : 'Add'} Category</DialogTitle></DialogHeader>
          <div className="grid gap-2 py-4">
            <Label>Name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={handleSave}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ConfirmDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)} title="Delete Category" description="Delete this category?" onConfirm={() => { dispatch(deleteCategory(deleteId)); toast.success('Deleted') }} />
    </div>
  )
}
