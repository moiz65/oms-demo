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
import { selectAuth } from '@/store/selectors'
import { formatDateTime } from '@/lib/formatters'
import {
  createAdminUserRequest,
  updateAdminUserRequest,
  deleteAdminUserRequest,
} from '@/lib/api'

const emptyForm = { name: '', email: '', password: '', role: 'staff', status: 'active' }

export default function UsersPage() {
  const dispatch = useAppDispatch()
  const users = useAppSelector((s) => s.settings.users)
  const { token } = useAppSelector(selectAuth)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [deleteId, setDeleteId] = useState(null)
  const [resetOpen, setResetOpen] = useState(false)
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

  const openEdit = (u) => {
    setEditing(u)
    setForm({
      name: u.name,
      email: u.email,
      password: '',
      role: u.role,
      status: u.status,
    })
    setOpen(true)
  }

  const handleSave = async () => {
    if (!form.name.trim() || !form.email.trim()) {
      toast.error('Name and email are required')
      return
    }
    if (!editing && !form.password.trim()) {
      toast.error('Password is required for new users')
      return
    }
    if (!token) return
    setSaving(true)
    try {
      if (editing) {
        const payload = {
          name: form.name.trim(),
          email: form.email.trim(),
          role: form.role,
          status: form.status,
        }
        if (form.password.trim()) payload.password = form.password.trim()
        const user = await updateAdminUserRequest(token, editing.id, payload)
        dispatch(updateUser(user))
        toast.success('User updated')
      } else {
        const user = await createAdminUserRequest(token, {
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password.trim(),
          role: form.role,
          status: form.status,
        })
        dispatch(addUser(user))
        toast.success('User created')
      }
      resetAndClose()
    } catch (err) {
      toast.error(err.message || 'Failed to save user')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteId || !token) return
    try {
      await deleteAdminUserRequest(token, deleteId)
      dispatch(deleteUser(deleteId))
      toast.success('Deleted')
    } catch (err) {
      toast.error(err.message || 'Failed to delete user')
    } finally {
      setDeleteId(null)
    }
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
          <Button type="button" variant="ghost" size="icon" onClick={() => openEdit(r)}>
            <Pencil className="h-4 w-4" />
          </Button>
          <Button type="button" variant="ghost" size="icon" onClick={() => setDeleteId(r.id)}>
            <Trash2 className="h-4 w-4 text-destructive" />
          </Button>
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
            <Button type="button" variant="outline" onClick={() => setResetOpen(true)}>
              <RotateCcw className="mr-2 h-4 w-4" /> Reset Demo Data
            </Button>
            <Button type="button" onClick={openCreate}>
              Add User
            </Button>
          </div>
        }
      />
      <DataTable data={users} columns={columns} searchKey="name" />

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit' : 'Add'} User</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label>Name</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="grid gap-2">
              <Label>Email</Label>
              <Input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div className="grid gap-2">
              <Label>{editing ? 'New password (optional)' : 'Password'}</Label>
              <Input
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                autoComplete="new-password"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Role</Label>
                <Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="admin">Admin</SelectItem>
                    <SelectItem value="manager">Manager</SelectItem>
                    <SelectItem value="staff">Staff</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>Status</Label>
                <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={resetAndClose} disabled={saving}>
              Cancel
            </Button>
            <Button type="button" onClick={handleSave} disabled={saving}>
              {saving ? 'Saving…' : 'Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={(o) => !o && setDeleteId(null)}
        title="Delete User"
        description="Delete this user?"
        onConfirm={handleDelete}
      />
      <ConfirmDialog
        open={resetOpen}
        onOpenChange={setResetOpen}
        title="Reset Demo Data"
        description="This will clear local demo carts/settings placeholders. Catalog data will reload from the API."
        confirmLabel="Reset"
        onConfirm={() => {
          resetDemoData(dispatch)
          toast.success('Demo data reset')
        }}
      />
    </div>
  )
}
