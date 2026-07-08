import { useState } from 'react'
import { toast } from 'sonner'
import { MoreHorizontal, Eye, Plus, Trash2 } from 'lucide-react'
import { PageHeader } from '@/components/shared/PageHeader'
import { DataTable } from '@/components/shared/DataTable'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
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
import { addOrder, setOrders, updateOrderStatus } from '@/store/slices/ordersSlice'
import { selectAuth, selectCustomers, selectUpcomingOrders } from '@/store/selectors'
import { formatCurrency, formatDateTime } from '@/lib/formatters'
import { createOrder, fetchOrders, updateOrderStatusRequest } from '@/lib/api'

const emptyItem = { name: '', qty: '1', price: '' }

const emptyForm = {
  customerId: '',
  customerName: '',
  customerEmail: '',
  customerPhone: '',
  status: 'pending',
  notes: '',
  items: [{ ...emptyItem }],
}

export default function UpcomingOrdersPage() {
  const dispatch = useAppDispatch()
  const orders = useAppSelector(selectUpcomingOrders)
  const customers = useAppSelector(selectCustomers)
  const { token } = useAppSelector(selectAuth)
  const [selected, setSelected] = useState(null)
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)

  const refreshOrders = async () => {
    const data = await fetchOrders(token)
    dispatch(setOrders(data))
  }

  const handleStatus = async (id, status) => {
    try {
      await updateOrderStatusRequest(token, id, status)
      dispatch(updateOrderStatus({ id, status }))
      toast.success(`Order updated to ${status}`)
    } catch {
      toast.error('Failed to update order')
    }
  }

  const updateItem = (index, field, value) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((item, i) => (i === index ? { ...item, [field]: value } : item)),
    }))
  }

  const addItemRow = () => {
    setForm((prev) => ({ ...prev, items: [...prev.items, { ...emptyItem }] }))
  }

  const removeItemRow = (index) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.length > 1 ? prev.items.filter((_, i) => i !== index) : prev.items,
    }))
  }

  const handleCustomerSelect = (customerId) => {
    const customer = customers.find((c) => c.id === customerId)
    setForm((prev) => ({
      ...prev,
      customerId,
      customerName: customer?.name || '',
      customerEmail: customer?.email || '',
      customerPhone: customer?.phone || '',
    }))
  }

  const handleSave = async () => {
    const items = form.items
      .filter((item) => item.name.trim())
      .map((item) => ({
        name: item.name.trim(),
        qty: parseInt(item.qty, 10) || 1,
        price: parseFloat(item.price) || 0,
      }))

    if (!items.length) {
      toast.error('Add at least one item')
      return
    }

    if (!form.customerId && !form.customerName.trim()) {
      toast.error('Select a customer or enter a customer name')
      return
    }

    setSaving(true)
    try {
      const payload = {
        customerId: form.customerId || undefined,
        customerName: form.customerName.trim(),
        customerEmail: form.customerEmail.trim() || undefined,
        customerPhone: form.customerPhone.trim() || undefined,
        status: form.status,
        notes: form.notes.trim() || undefined,
        source: 'admin',
        items,
      }

      const order = await createOrder(token, payload)
      dispatch(addOrder(order))
      await refreshOrders()
      toast.success('Manual order created')
      setOpen(false)
      setForm(emptyForm)
    } catch (err) {
      toast.error(err.message || 'Failed to create order')
    } finally {
      setSaving(false)
    }
  }

  const columns = [
    { header: 'Order ID', key: 'id', render: (r) => <span className="font-mono text-xs">{r.id}</span> },
    { header: 'Customer', key: 'customerName' },
    { header: 'Items', render: (r) => r.items.length },
    { header: 'Total', render: (r) => formatCurrency(r.total) },
    { header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    { header: 'Date', render: (r) => formatDateTime(r.createdAt) },
    {
      header: 'Actions',
      render: (r) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon"><MoreHorizontal className="h-4 w-4" /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => setSelected(r)}>
              <Eye className="mr-2 h-4 w-4" /> View
            </DropdownMenuItem>
            {r.status === 'pending' && (
              <DropdownMenuItem onClick={() => handleStatus(r.id, 'confirmed')}>Confirm</DropdownMenuItem>
            )}
            {r.status === 'confirmed' && (
              <DropdownMenuItem onClick={() => handleStatus(r.id, 'preparing')}>Start Preparing</DropdownMenuItem>
            )}
            {r.status === 'preparing' && (
              <DropdownMenuItem onClick={() => handleStatus(r.id, 'delivered')}>Mark Delivered</DropdownMenuItem>
            )}
            <DropdownMenuItem className="text-destructive" onClick={() => handleStatus(r.id, 'rejected')}>
              Reject
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Upcoming Orders"
        description="Manage pending, confirmed, and preparing orders"
        actionLabel="Add Manual Order"
        onAction={() => { setForm(emptyForm); setOpen(true) }}
      />
      <DataTable data={orders} columns={columns} searchKey="customerName" searchPlaceholder="Search customers..." />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add Manual Order</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-2">
              <Label>Existing Customer</Label>
              <Select value={form.customerId || 'none'} onValueChange={(v) => handleCustomerSelect(v === 'none' ? '' : v)}>
                <SelectTrigger><SelectValue placeholder="Select customer (optional)" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">New / manual customer</SelectItem>
                  {customers.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.name} — {c.email}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Customer Name</Label>
                <Input value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} />
              </div>
              <div className="grid gap-2">
                <Label>Status</Label>
                <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="confirmed">Confirmed</SelectItem>
                    <SelectItem value="preparing">Preparing</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Email</Label>
                <Input type="email" value={form.customerEmail} onChange={(e) => setForm({ ...form, customerEmail: e.target.value })} />
              </div>
              <div className="grid gap-2">
                <Label>Phone</Label>
                <Input value={form.customerPhone} onChange={(e) => setForm({ ...form, customerPhone: e.target.value })} />
              </div>
            </div>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label>Order Items</Label>
                <Button type="button" variant="outline" size="sm" onClick={addItemRow}>
                  <Plus className="mr-1 h-4 w-4" /> Add Item
                </Button>
              </div>
              {form.items.map((item, index) => (
                <div key={index} className="grid grid-cols-[1fr_80px_120px_40px] gap-2 items-end">
                  <div className="grid gap-1">
                    {index === 0 && <Label className="text-xs">Item</Label>}
                    <Input placeholder="Item name" value={item.name} onChange={(e) => updateItem(index, 'name', e.target.value)} />
                  </div>
                  <div className="grid gap-1">
                    {index === 0 && <Label className="text-xs">Qty</Label>}
                    <Input type="number" min="1" value={item.qty} onChange={(e) => updateItem(index, 'qty', e.target.value)} />
                  </div>
                  <div className="grid gap-1">
                    {index === 0 && <Label className="text-xs">Price (PKR)</Label>}
                    <Input type="number" min="0" step="0.01" value={item.price} onChange={(e) => updateItem(index, 'price', e.target.value)} />
                  </div>
                  <Button type="button" variant="ghost" size="icon" onClick={() => removeItemRow(index)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
            <div className="grid gap-2">
              <Label>Notes</Label>
              <Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Optional notes" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>{saving ? 'Saving...' : 'Create Order'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Sheet open={!!selected} onOpenChange={() => setSelected(null)}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Order {selected?.id}</SheetTitle>
          </SheetHeader>
          {selected && (
            <div className="mt-6 space-y-4">
              <div>
                <p className="text-sm text-muted-foreground">Customer</p>
                <p className="font-medium">{selected.customerName}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground mb-2">Items</p>
                {selected.items.map((item, i) => (
                  <div key={i} className="flex justify-between py-1 border-b">
                    <span>{item.qty}x {item.name}</span>
                    <span>{formatCurrency(item.qty * item.price)}</span>
                  </div>
                ))}
              </div>
              <div className="flex justify-between font-bold">
                <span>Total</span>
                <span>{formatCurrency(selected.total)}</span>
              </div>
              <StatusBadge status={selected.status} />
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  )
}
