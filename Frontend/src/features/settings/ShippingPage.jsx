import { useState } from 'react'
import { toast } from 'sonner'
import { Pencil } from 'lucide-react'
import { PageHeader } from '@/components/shared/PageHeader'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { updateShippingMethod } from '@/store/slices/settingsSlice'
import { selectAuth } from '@/store/selectors'
import { formatCurrency } from '@/lib/formatters'
import { updateShippingMethodRequest } from '@/lib/api'

const emptyForm = { name: '', description: '', price: '', estimatedTime: '', enabled: true }

export default function ShippingPage() {
  const dispatch = useAppDispatch()
  const methods = useAppSelector((s) => s.settings.shippingMethods)
  const { token } = useAppSelector(selectAuth)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)

  const resetAndClose = () => {
    setEditing(null)
    setForm(emptyForm)
  }

  const handleOpenChange = (next) => {
    if (!next) resetAndClose()
  }

  const openEdit = (m) => {
    setEditing(m)
    setForm({
      name: m.name,
      description: m.description || '',
      price: String(m.price ?? 0),
      estimatedTime: m.estimatedTime || '',
      enabled: m.enabled !== false,
    })
  }

  const handleSave = async () => {
    if (!editing || !token) return
    if (!form.name.trim()) {
      toast.error('Name is required')
      return
    }
    setSaving(true)
    try {
      const method = await updateShippingMethodRequest(token, editing.id, {
        name: form.name.trim(),
        description: form.description,
        price: parseFloat(form.price) || 0,
        estimatedTime: form.estimatedTime,
        enabled: form.enabled,
      })
      dispatch(updateShippingMethod(method))
      toast.success('Shipping method updated')
      resetAndClose()
    } catch (err) {
      toast.error(err.message || 'Failed to save shipping method')
    } finally {
      setSaving(false)
    }
  }

  const handleToggle = async (m) => {
    if (!token) return
    try {
      const method = await updateShippingMethodRequest(token, m.id, {
        name: m.name,
        description: m.description,
        price: m.price,
        estimatedTime: m.estimatedTime,
        enabled: !m.enabled,
      })
      dispatch(updateShippingMethod(method))
      toast.success('Updated')
    } catch (err) {
      toast.error(err.message || 'Failed to update')
    }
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
                <CardDescription>
                  {m.description} · {m.estimatedTime}
                </CardDescription>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-semibold">
                  {m.price === 0 ? 'Free' : formatCurrency(m.price)}
                </span>
                <Button type="button" variant="ghost" size="icon" onClick={() => openEdit(m)}>
                  <Pencil className="h-4 w-4" />
                </Button>
                <Switch checked={m.enabled} onCheckedChange={() => handleToggle(m)} />
              </div>
            </CardHeader>
          </Card>
        ))}
        {methods.length === 0 && (
          <p className="text-sm text-muted-foreground py-8 text-center">
            No shipping methods yet. They will appear here after CatalogSync loads them from the API.
          </p>
        )}
      </div>

      <Dialog open={!!editing} onOpenChange={handleOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Shipping Method</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label>Name</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="grid gap-2">
              <Label>Description</Label>
              <Input
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Price</Label>
                <Input
                  type="number"
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                />
              </div>
              <div className="grid gap-2">
                <Label>Est. Time</Label>
                <Input
                  value={form.estimatedTime}
                  onChange={(e) => setForm({ ...form, estimatedTime: e.target.value })}
                />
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
    </div>
  )
}
