import { useState } from 'react'
import { toast } from 'sonner'
import { MoreHorizontal, Eye } from 'lucide-react'
import { PageHeader } from '@/components/shared/PageHeader'
import { DataTable } from '@/components/shared/DataTable'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { addCustomer, deleteCustomer, setCustomers } from '@/store/slices/customersSlice'
import { selectAuth, selectCustomers, selectOrders } from '@/store/selectors'
import { formatCurrency, formatDate } from '@/lib/formatters'
import { createCustomer, deleteCustomerRequest, fetchCustomers } from '@/lib/api'

const emptyForm = { name: '', email: '', phone: '' }

export default function CustomersPage() {
  const dispatch = useAppDispatch()
  const customers = useAppSelector(selectCustomers)
  const orders = useAppSelector(selectOrders)
  const { token } = useAppSelector(selectAuth)
  const [selected, setSelected] = useState(null)
  const [deleteId, setDeleteId] = useState(null)
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)

  const customerOrders = selected
    ? orders.filter((o) => o.customerId === selected.id)
    : []

  const refreshCustomers = async () => {
    const data = await fetchCustomers(token)
    dispatch(setCustomers(data))
  }

  const handleSave = async () => {
    if (!form.name.trim() || !form.email.trim()) {
      toast.error('Name and email are required')
      return
    }

    setSaving(true)
    try {
      const customer = await createCustomer(token, {
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
      })
      dispatch(addCustomer(customer))
      await refreshCustomers()
      toast.success('Customer created')
      setOpen(false)
      setForm(emptyForm)
    } catch (err) {
      toast.error(err.message || 'Failed to create customer')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    try {
      await deleteCustomerRequest(token, deleteId)
      dispatch(deleteCustomer(deleteId))
      toast.success('Customer deleted')
    } catch (err) {
      toast.error(err.message || 'Failed to delete customer')
    } finally {
      setDeleteId(null)
    }
  }

  const columns = [
    { header: 'Name', key: 'name' },
    { header: 'Email', key: 'email' },
    { header: 'Phone', key: 'phone' },
    { header: 'Orders', key: 'totalOrders' },
    { header: 'Total Spent', render: (r) => formatCurrency(r.spent) },
    { header: 'Joined', render: (r) => formatDate(r.joinedAt) },
    {
      header: 'Actions',
      render: (r) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon"><MoreHorizontal className="h-4 w-4" /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => setSelected(r)}>
              <Eye className="mr-2 h-4 w-4" /> View Details
            </DropdownMenuItem>
            <DropdownMenuItem className="text-destructive" onClick={() => setDeleteId(r.id)}>
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Customers"
        description="Manage your restaurant customers"
        actionLabel="Add Customer"
        onAction={() => { setForm(emptyForm); setOpen(true) }}
      />
      <DataTable data={customers} columns={columns} searchKey="name" searchPlaceholder="Search customers..." />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Customer</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label>Name</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="grid gap-2">
              <Label>Email</Label>
              <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div className="grid gap-2">
              <Label>Phone</Label>
              <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>{saving ? 'Saving...' : 'Save Customer'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Sheet open={!!selected} onOpenChange={() => setSelected(null)}>
        <SheetContent className="overflow-y-auto">
          <SheetHeader>
            <SheetTitle>{selected?.name}</SheetTitle>
          </SheetHeader>
          {selected && (
            <div className="mt-6 space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div><p className="text-muted-foreground">Email</p><p>{selected.email}</p></div>
                <div><p className="text-muted-foreground">Phone</p><p>{selected.phone}</p></div>
                <div><p className="text-muted-foreground">Total Orders</p><p>{selected.totalOrders}</p></div>
                <div><p className="text-muted-foreground">Total Spent</p><p>{formatCurrency(selected.spent)}</p></div>
              </div>
              <div>
                <p className="font-medium mb-2">Order History ({customerOrders.length})</p>
                {customerOrders.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No orders yet</p>
                ) : (
                  customerOrders.map((o) => (
                    <div key={o.id} className="flex justify-between py-2 border-b text-sm">
                      <span>{o.id}</span>
                      <span>{formatCurrency(o.total)}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={() => setDeleteId(null)}
        title="Delete Customer"
        description="Are you sure you want to delete this customer?"
        onConfirm={handleDelete}
      />
    </div>
  )
}
