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
import { FormDialog } from '@/components/shared/FormDialog'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { addUser, updateUser, deleteUser } from '@/store/slices/settingsSlice'
import { resetDemoData } from '@/store/index'
import { selectAuth } from '@/store/selectors'
import { formatDateTime } from '@/lib/formatters'
import { usePermission } from '@/hooks/usePermission'
import {
  createAdminUserRequest,
  updateAdminUserRequest,
  deleteAdminUserRequest,
  fetchRoles,
} from '@/lib/api'
import { useEffect } from 'react'

const emptyForm = { name: '', email: '', password: '', roleId: '', status: 'active' }

export default function UsersPage() {
  const dispatch = useAppDispatch()
  const users = useAppSelector((s) => s.settings.users)
  const { token } = useAppSelector(selectAuth)
  const { canManage } = usePermission()
  const canEdit = canManage('users')

  const [roles, setRoles] = useState([])
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [deleteId, setDeleteId] = useState(null)
  const [resetOpen, setResetOpen] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!token) return
    fetchRoles(token)
      .then(setRoles)
      .catch(() => setRoles([]))
  }, [token])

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
    setForm({ ...emptyForm, roleId: roles[0]?.id || '' })
    setOpen(true)
  }

  const openEdit = (u) => {
    setEditing(u)
    setForm({
      name: u.name,
      email: u.email,
      password: '',
      roleId: u.roleId || roles.find((r) => r.slug === u.role)?.id || '',
      status: u.status,
    })
    setOpen(true)
  }

  const roleName = (u) => u.roleName || roles.find((r) => r.id === u.roleId)?.name || u.role

  const handleSave = async () => {
    if (!form.name.trim() || !form.email.trim()) {
      toast.error('Name and email are required')
      return
    }
    if (!editing && !form.password.trim()) {
      toast.error('Password is required for new users')
      return
    }
    if (!form.roleId) {
      toast.error('Select a role')
      return
    }
    if (!token) return
    setSaving(true)
    try {
      if (editing) {
        const payload = {
          name: form.name.trim(),
          email: form.email.trim(),
          roleId: form.roleId,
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
          roleId: form.roleId,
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
    { header: 'Role', render: (r) => <span className="text-sm">{roleName(r)}</span> },
    { header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    { header: 'Last Login', render: (r) => formatDateTime(r.lastLogin) },
    {
      header: 'Actions',
      render: (r) =>
        canEdit ? (
          <div className="flex gap-1">
            <Button type="button" variant="ghost" size="icon" onClick={() => openEdit(r)}>
              <Pencil className="h-4 w-4" />
            </Button>
            <Button type="button" variant="ghost" size="icon" onClick={() => setDeleteId(r.id)}>
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          </div>
        ) : null,
    },
  ]

  return (
    <div>
      <PageHeader
        title="Users"
        description="Manage admin users. Assign a role to control which modules each user can access."
        action={
          canEdit ? (
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => setResetOpen(true)}>
                <RotateCcw className="mr-2 h-4 w-4" /> Reset Demo Data
              </Button>
              <Button type="button" onClick={openCreate}>
                Add User
              </Button>
            </div>
          ) : null
        }
      />
      <DataTable data={users} columns={columns} searchKey="name" />

      <FormDialog
        open={open}
        onOpenChange={handleOpenChange}
        title={`${editing ? 'Edit' : 'Add'} User`}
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
            <Select value={form.roleId} onValueChange={(v) => setForm({ ...form, roleId: v })}>
              <SelectTrigger>
                <SelectValue placeholder="Select role" />
              </SelectTrigger>
              <SelectContent>
                {roles.map((r) => (
                  <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>
                ))}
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
      </FormDialog>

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
        description="This will clear local cart list placeholders. Catalog data will reload from the API."
        confirmLabel="Reset"
        onConfirm={() => {
          resetDemoData(dispatch)
          toast.success('Demo data reset')
        }}
      />
    </div>
  )
}
