import { useState } from 'react'
import { toast } from 'sonner'
import { Pencil, Trash2, RotateCcw } from 'lucide-react'
import { PageHeader } from '@/components/shared/PageHeader'
import { DataTable } from '@/components/shared/DataTable'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { addUser, updateUser, deleteUser } from '@/store/slices/settingsSlice'
import { resetDemoData } from '@/store/index'
import { formatDateTime, generateId } from '@/lib/formatters'

export default function UsersPage() {
  const dispatch = useAppDispatch()
  const users = useAppSelector((s) => s.settings.users)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [deleteId, setDeleteId] = useState(null)
  const [resetOpen, setResetOpen] = useState(false)
  const [form, setForm] = useState({ name: '', email: '', role: 'staff', status: 'active' })

  const openCreate = () => { setEditing(null); setForm({ name: '', email: '', role: 'staff', status: 'active' }); setOpen(true) }
  const openEdit = (u) => { setEditing(u); setForm({ name: u.name, email: u.email, role: u.role, status: u.status }); setOpen(true) }

  const handleSave = () => {
    if (editing) {
      dispatch(updateUser({ ...editing, ...form }))
      toast.success('User updated')
    } else {
      dispatch(addUser({ id: generateId('user'), ...form, lastLogin: new Date().toISOString() }))
      toast.success('User created')
    }
    setOpen(false)
  }

  const columns = [
    { header: 'Name', key: 'name' },
    { header: 'Email', key: 'email' },
    { header: 'Role', render: (r) => <StatusBadge status={r.role} /> },
    { header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    { header: 'Last Login', render: (r) => formatDateTime(r.lastLogin) },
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
      <PageHeader
        title="Users & Roles"
        description="Manage admin users and permissions"
        action={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setResetOpen(true)}>
              <RotateCcw className="mr-2 h-4 w-4" /> Reset Demo Data
            </Button>
            <Button onClick={openCreate}>Add User</Button>
          </div>
        }
      />
      <DataTable data={users} columns={columns} searchKey="name" />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? 'Edit' : 'Add'} User</DialogTitle></DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2"><Label>Name</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="grid gap-2"><Label>Email</Label><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2"><Label>Role</Label>
                <Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="admin">Admin</SelectItem>
                    <SelectItem value="manager">Manager</SelectItem>
                    <SelectItem value="staff">Staff</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2"><Label>Status</Label>
                <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={handleSave}>Save</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)} title="Delete User" description="Delete this user?" onConfirm={() => { dispatch(deleteUser(deleteId)); toast.success('Deleted') }} />
      <ConfirmDialog
        open={resetOpen}
        onOpenChange={setResetOpen}
        title="Reset Demo Data"
        description="This will reset all data to the original mock dataset. Your changes will be lost."
        confirmLabel="Reset"
        onConfirm={() => { resetDemoData(dispatch); toast.success('Demo data reset') }}
      />
    </div>
  )
}
