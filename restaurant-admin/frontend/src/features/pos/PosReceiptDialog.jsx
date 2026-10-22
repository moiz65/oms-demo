import { Printer } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { formatCurrency, formatDateTime, formatOrderId } from '@/lib/formatters'

function displayContact(value) {
  const v = String(value || '').trim()
  if (!v) return '—'
  if (/@(guest|saved|pos)\.local$/i.test(v)) return '—'
  return v
}

export function PosReceiptDialog({
  open,
  onOpenChange,
  order,
  payment,
  tendered,
  change,
  pending = false,
  punching = false,
  onPunch,
}) {
  if (!order) return null

  const isWalkIn = !order.customerId
  const isCash = String(payment || '').toLowerCase() === 'cash'
  const isDraft = pending || order.id === 'DRAFT'

  const handleDone = async () => {
    if (pending) {
      await onPunch?.({ print: false })
      return
    }
    onOpenChange(false)
  }

  const handlePrint = async () => {
    if (pending) {
      await onPunch?.({ print: true })
      return
    }
    window.print()
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm print:max-w-none print:border-0 print:shadow-none">
        <DialogHeader className="print:hidden">
          <DialogTitle>{pending ? 'Confirm receipt' : 'Receipt'}</DialogTitle>
          {pending ? (
            <DialogDescription>
              Review the receipt, then click Done or Print to punch this order to the kitchen.
            </DialogDescription>
          ) : null}
        </DialogHeader>

        <div id="pos-receipt" className="space-y-3 font-mono text-sm">
          <div className="border-b border-dashed pb-3 text-center">
            <p className="text-base font-bold tracking-wide">RECEIPT</p>
            <p className="text-xs text-muted-foreground">Counter / POS</p>
          </div>

          <div className="space-y-1 text-xs">
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">Order</span>
              <span className="font-semibold">
                {isDraft ? 'Pending punch' : formatOrderId(order.id)}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">Date</span>
              <span>{formatDateTime(order.createdAt)}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">Customer</span>
              <span>{isWalkIn ? 'Walk-in' : order.customerName || '—'}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">Email</span>
              <span>{displayContact(order.customerEmail)}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">Phone</span>
              <span>{displayContact(order.customerPhone)}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">Payment</span>
              <span>{payment || 'Cash'}</span>
            </div>
          </div>

          <div className="border-y border-dashed py-2">
            <div className="mb-1 grid grid-cols-[1fr_2rem_4.5rem] gap-1 text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
              <span>Item</span>
              <span className="text-center">Qty</span>
              <span className="text-right">Amt</span>
            </div>
            {(order.items || []).map((item) => {
              const hasTax = Number(item.taxRate) > 0 || item.taxCode || item.taxName
              const mode = item.taxMode === 'exclusive' ? 'excl' : 'incl'
              return (
                <div key={item.id || `${item.name}-${item.qty}-${item.price}`} className="py-0.5">
                  <div className="grid grid-cols-[1fr_2rem_4.5rem] gap-1 text-xs">
                    <span className="truncate">{item.name}</span>
                    <span className="text-center tabular-nums">{item.qty}</span>
                    <span className="text-right tabular-nums">
                      {formatCurrency(Number(item.price) * Number(item.qty))}
                    </span>
                  </div>
                  {hasTax ? (
                    <p className="truncate text-[10px] text-muted-foreground">
                      {item.taxCode || item.taxName || 'Tax'} {Number(item.taxRate) || ''}%
                      {item.taxRate ? ` · ${mode}` : ''}
                    </p>
                  ) : null}
                </div>
              )
            })}
          </div>

          <div className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Subtotal</span>
              <span className="tabular-nums">{formatCurrency(order.subtotal ?? order.total)}</span>
            </div>
            {Number(order.discountAmount) > 0 && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Discount</span>
                <span className="tabular-nums">−{formatCurrency(order.discountAmount)}</span>
              </div>
            )}
            {Number(order.taxInclusive) > 0 && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Tax incl. (in price)</span>
                <span className="tabular-nums">{formatCurrency(order.taxInclusive)}</span>
              </div>
            )}
            {Number(order.taxExclusive) > 0 && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Tax excl. (added)</span>
                <span className="tabular-nums">+{formatCurrency(order.taxExclusive)}</span>
              </div>
            )}
            {Number(order.taxAmount) > 0 &&
            !Number(order.taxInclusive) &&
            !Number(order.taxExclusive) ? (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Tax</span>
                <span className="tabular-nums">{formatCurrency(order.taxAmount)}</span>
              </div>
            ) : null}
            {(order.taxBreakdown || []).map((row) => (
              <div
                key={`${row.taxCodeId || row.code}-${row.mode}`}
                className="flex justify-between text-[10px] text-muted-foreground"
              >
                <span className="truncate pr-2">
                  {row.code || row.name} {row.rate}% · {row.mode}
                </span>
                <span className="tabular-nums shrink-0">{formatCurrency(row.tax)}</span>
              </div>
            ))}
            {Number(order.shippingFee) > 0 && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Shipping</span>
                <span className="tabular-nums">{formatCurrency(order.shippingFee)}</span>
              </div>
            )}
            <div className="flex justify-between border-t pt-1 text-sm font-bold">
              <span>TOTAL</span>
              <span className="tabular-nums">{formatCurrency(order.total)}</span>
            </div>
            {isCash && tendered != null ? (
              <>
                <div className="flex justify-between pt-1">
                  <span className="text-muted-foreground">Paid</span>
                  <span className="tabular-nums">{formatCurrency(tendered)}</span>
                </div>
                <div className="flex justify-between font-semibold">
                  <span>Change</span>
                  <span className="tabular-nums text-primary">{formatCurrency(change || 0)}</span>
                </div>
              </>
            ) : null}
          </div>

          <p className="pt-2 text-center text-[10px] text-muted-foreground">
            {pending
              ? 'Not punched yet — press Done or Print to send to kitchen'
              : 'Thank you — order sent to kitchen'}
          </p>
        </div>

        <DialogFooter className="print:hidden gap-2 sm:justify-between">
          {pending ? (
            <Button
              type="button"
              variant="outline"
              disabled={punching}
              onClick={() => onOpenChange(false)}
            >
              Back
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={handlePrint} disabled={punching}>
              <Printer className="mr-1.5 h-4 w-4" />
              {punching ? 'Punching…' : 'Print'}
            </Button>
            <Button type="button" onClick={handleDone} disabled={punching}>
              {punching ? 'Punching…' : pending ? 'Done · Punch order' : 'Done'}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
