import { useState } from 'react'
import { toast } from 'sonner'
import { Pencil } from 'lucide-react'
import { PageHeader } from '@/components/shared/PageHeader'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { toggleShippingMethod, updateShippingMethod } from '@/store/slices/settingsSlice'
import { formatCurrency } from '@/lib/formatters'

export default function ShippingPage() {
  const dispatch = useAppDispatch()
  const methods = useAppSelector((s) => s.settings.shippingMethods)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState({ name: '', description: '', price: '', estimatedTime: '' })

  const openEdit = (m) => {
    setEditing(m)
    setForm({ name: m.name, description: m.description, price: String(m.price), estimatedTime: m.estimatedTime })
  }

  const handleSave = () => {
    dispatch(updateShippingMethod({ ...editing, ...form, price: parseFloat(form.price) }))
    toast.success('Shipping method updated')
    setEditing(null)
  }

  return (
    <div>
      <PageHeader title="Shipping Methods" description="Configure delivery and pickup options" />
      <div className="grid gap-4">
        {methods.map((m) => (
          <Card key={m.id}>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base">{m.name}</CardTitle>
                <CardDescription>{m.description} · {m.estimatedTime}</CardDescription>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-semibold">{m.price === 0 ? 'Free' : formatCurrency(m.price)}</span>
                <Button variant="ghost" size="icon" onClick={() => openEdit(m)}><Pencil className="h-4 w-4" /></Button>
                <Switch checked={m.enabled} onCheckedChange={() => { dispatch(toggleShippingMethod(m.id)); toast.success('Updated') }} />
              </div>
            </CardHeader>
          </Card>
        ))}
      </div>

      <Dialog open={!!editing} onOpenChange={() => setEditing(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit Shipping Method</DialogTitle></DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2"><Label>Name</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="grid gap-2"><Label>Description</Label><Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2"><Label>Price</Label><Input type="number" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></div>
              <div className="grid gap-2"><Label>Est. Time</Label><Input value={form.estimatedTime} onChange={(e) => setForm({ ...form, estimatedTime: e.target.value })} /></div>
            </div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button><Button onClick={handleSave}>Save</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
