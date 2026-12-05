import { useState } from 'react'
import { toast } from 'sonner'
import { Globe } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { selectAuth, selectPendingOrders } from '@/store/selectors'
import { updateOrder } from '@/store/slices/ordersSlice'
import { updateOrderStatusRequest } from '@/lib/api'
import { formatCurrency, formatOrderId } from '@/lib/formatters'

/** Lets the cashier accept or reject new website orders without leaving POS. */
export function PosOnlineOrders() {
  const dispatch = useAppDispatch()
  const { token } = useAppSelector(selectAuth)
  const online = useAppSelector(selectPendingOrders).filter((o) => o.source === 'website')
  const [open, setOpen] = useState(false)
  const [rejecting, setRejecting] = useState(null)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)

  const act = async (order, status, why) => {
    setBusy(true)
    try {
      dispatch(updateOrder(await updateOrderStatusRequest(token, order.id, status, why)))
      toast.success(status === 'confirmed' ? 'Order accepted' : 'Order rejected')
      setRejecting(null)
      setReason('')
    } catch (err) {
      toast.error(err.message || 'Could not update order')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Button type="button" variant="outline" size="sm" className="h-8 gap-1.5" onClick={() => setOpen(true)}>
        <Globe className="h-3.5 w-3.5 text-primary" />
        Online orders
        {online.length ? (
          <span className="rounded-md bg-amber-500 px-1.5 text-[10px] font-bold text-amber-950">{online.length}</span>
        ) : null}
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-md">
          <SheetHeader>
            <SheetTitle>New online orders</SheetTitle>
          </SheetHeader>
          <div className="space-y-3 p-4">
            {online.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">No new online orders</p>
            ) : null}
            {online.map((o) => (
              <div key={o.id} className="space-y-2 rounded-lg border p-3 text-sm">
                <div className="flex justify-between font-semibold">
                  <span className="font-mono">{formatOrderId(o.id)}</span>
                  <span>{formatCurrency(o.total)}</span>
                </div>
                <p>{o.customerName}{o.customerPhone ? ` · ${o.customerPhone}` : ''}</p>
                <p className="text-xs text-muted-foreground">
                  {(o.items || []).map((i) => `${i.qty}× ${i.name}`).join(', ')}
                </p>
                {rejecting === o.id ? (
                  <div className="flex gap-2">
                    <Input placeholder="Reason" value={reason} onChange={(e) => setReason(e.target.value)} />
                    <Button size="sm" variant="destructive" disabled={busy || !reason.trim()} onClick={() => act(o, 'rejected', reason)}>
                      Confirm
                    </Button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <Button size="sm" disabled={busy} onClick={() => act(o, 'confirmed')}>Accept</Button>
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => setRejecting(o.id)}>Reject</Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </SheetContent>
      </Sheet>
    </>
  )
}
