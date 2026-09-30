import { useEffect, useMemo, useState } from 'react'
import { Banknote, CreditCard } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { formatCurrency } from '@/lib/formatters'

const QUICK_AMOUNTS = [500, 1000, 2000, 5000]

export function PosCheckoutDialog({
  open,
  onOpenChange,
  total = 0,
  initialMethod = 'Cash',
  confirming = false,
  onConfirm,
}) {
  const [method, setMethod] = useState(initialMethod === 'Cash' ? 'Cash' : 'Card')
  const [cardType, setCardType] = useState('Debit Card')
  const [tendered, setTendered] = useState('')

  useEffect(() => {
    if (!open) return
    setMethod(initialMethod === 'Cash' ? 'Cash' : 'Card')
    setCardType(initialMethod === 'Online' ? 'Credit Card' : 'Debit Card')
    setTendered(total > 0 ? String(Math.ceil(total)) : '')
  }, [open, initialMethod, total])

  const tenderedAmt = Math.max(0, Number(tendered) || 0)
  const change = useMemo(() => Math.max(0, tenderedAmt - Number(total || 0)), [tenderedAmt, total])
  const shortfall = useMemo(
    () => Math.max(0, Number(total || 0) - tenderedAmt),
    [tenderedAmt, total],
  )

  const canConfirm =
    method === 'Card' || (method === 'Cash' && tenderedAmt + 1e-9 >= Number(total || 0))

  const handleConfirm = () => {
    if (!canConfirm || confirming) return
    onConfirm?.({
      method: method === 'Cash' ? 'Cash' : cardType,
      tendered: method === 'Cash' ? tenderedAmt : Number(total || 0),
      change: method === 'Cash' ? change : 0,
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Collect payment</DialogTitle>
          <DialogDescription>
            Choose how the customer is paying, then confirm to punch the order.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="rounded-lg bg-muted/50 px-4 py-3 text-center">
            <p className="text-xs text-muted-foreground">Amount due</p>
            <p className="text-2xl font-bold tabular-nums text-primary">
              {formatCurrency(total)}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant={method === 'Cash' ? 'default' : 'outline'}
              className="h-11"
              onClick={() => setMethod('Cash')}
            >
              <Banknote className="mr-1.5 h-4 w-4" />
              Cash
            </Button>
            <Button
              type="button"
              variant={method === 'Card' ? 'default' : 'outline'}
              className="h-11"
              onClick={() => setMethod('Card')}
            >
              <CreditCard className="mr-1.5 h-4 w-4" />
              Card
            </Button>
          </div>

          {method === 'Cash' ? (
            <div className="space-y-3">
              <div>
                <Label htmlFor="pos-tendered">Customer paid</Label>
                <Input
                  id="pos-tendered"
                  type="number"
                  min="0"
                  step="0.01"
                  autoFocus
                  className="mt-1 h-11 text-lg tabular-nums"
                  value={tendered}
                  onChange={(e) => setTendered(e.target.value)}
                  placeholder="0"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_AMOUNTS.map((amt) => (
                  <Button
                    key={amt}
                    type="button"
                    size="sm"
                    variant="secondary"
                    className="tabular-nums"
                    onClick={() => setTendered(String(amt))}
                  >
                    {formatCurrency(amt)}
                  </Button>
                ))}
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => setTendered(String(Math.ceil(Number(total) || 0)))}
                >
                  Exact
                </Button>
              </div>
              <div
                className={cn(
                  'rounded-lg border px-3 py-2 text-sm',
                  shortfall > 0 ? 'border-destructive/40 bg-destructive/5' : 'bg-muted/40',
                )}
              >
                {shortfall > 0 ? (
                  <div className="flex justify-between font-medium text-destructive">
                    <span>Still due</span>
                    <span className="tabular-nums">{formatCurrency(shortfall)}</span>
                  </div>
                ) : (
                  <div className="flex justify-between font-semibold">
                    <span>Return / change</span>
                    <span className="tabular-nums text-primary">{formatCurrency(change)}</span>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <Label>Card type</Label>
              <div className="grid grid-cols-2 gap-2">
                {['Debit Card', 'Credit Card'].map((type) => (
                  <Button
                    key={type}
                    type="button"
                    variant={cardType === type ? 'default' : 'outline'}
                    onClick={() => setCardType(type)}
                  >
                    {type}
                  </Button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                Confirm after the card machine accepts the payment.
              </p>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={confirming}>
            Cancel
          </Button>
          <Button type="button" onClick={handleConfirm} disabled={!canConfirm || confirming}>
            {confirming ? 'Please wait…' : 'Continue to receipt'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
