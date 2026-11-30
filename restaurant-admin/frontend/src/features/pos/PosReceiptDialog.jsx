import { useEffect, useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { formatCurrency, formatDate, formatOrderId } from '@/lib/formatters'
import { fetchTrackingSettings } from '@/lib/api'
import { useAppSelector } from '@/store/hooks'
import {
  selectAuth,
  selectBranches,
  selectWriteBranchId,
} from '@/store/selectors'
import { cn } from '@/lib/utils'

function displayContact(value) {
  const v = String(value || '').trim()
  if (!v) return ''
  if (/@(guest|saved|pos)\.local$/i.test(v)) return ''
  return v
}

function initialsFromName(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (!parts.length) return 'POS'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase()
}

function shortProductCode(item) {
  const raw = String(item?.productId || item?.id || '').trim()
  if (!raw) return ''
  const digits = raw.replace(/\D/g, '')
  if (digits.length >= 3) return digits.slice(-4)
  const parts = raw.split(/[_-]/).filter(Boolean)
  const last = parts[parts.length - 1] || raw
  return last.slice(0, 6).toUpperCase()
}

function receiptBarcodeValue(order) {
  const id = formatOrderId(order?.id)
  if (!id || id === '—' || order?.id === 'DRAFT') return 'PENDING'
  return id.replace(/\s+/g, '')
}

/** Visual Code39-style bars for print slip (not for industrial scanners). */
function ReceiptBarcode({ value }) {
  const pattern = useMemo(() => {
    const text = String(value || 'POS').toUpperCase()
    const bars = []
    for (let i = 0; i < text.length; i += 1) {
      const code = text.charCodeAt(i)
      bars.push(2 + (code % 3))
      bars.push(1 + ((code >> 2) % 2))
      bars.push(1 + ((code >> 3) % 3))
      bars.push(1)
    }
    return bars
  }, [value])

  let x = 0
  const rects = pattern.map((w, i) => {
    const el = i % 2 === 0 ? (
      <rect key={`${i}-${x}`} x={x} y={0} width={w} height={40} fill="#111" />
    ) : null
    x += w
    return el
  })

  return (
    <div className="flex flex-col items-center gap-1 pt-2">
      <svg
        viewBox={`0 0 ${Math.max(x, 1)} 40`}
        className="h-10 w-full max-w-[220px]"
        role="img"
        aria-label={`Barcode ${value}`}
      >
        {rects}
      </svg>
      <p className="font-mono text-[11px] tracking-wider text-neutral-900">{value}</p>
    </div>
  )
}

function MetaRow({ label, value }) {
  if (!value) return null
  return (
    <p className="text-[12px] leading-5 text-neutral-600">
      <span className="font-medium text-neutral-800">{label}:</span> {value}
    </p>
  )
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
  const { token } = useAppSelector(selectAuth)
  const writeBranchId = useAppSelector(selectWriteBranchId)
  const branches = useAppSelector(selectBranches)
  const branch = useMemo(
    () => (branches || []).find((b) => b.id === writeBranchId) || null,
    [branches, writeBranchId],
  )
  const [branding, setBranding] = useState(null)

  useEffect(() => {
    if (!open || !token) return
    let active = true
    fetchTrackingSettings(token)
      .then((settings) => {
        if (active) setBranding(settings || null)
      })
      .catch(() => {
        if (active) setBranding(null)
      })
    return () => {
      active = false
    }
  }, [open, token])

  const website = useMemo(() => {
    if (typeof window === 'undefined') return ''
    const host = window.location.hostname.replace(/^www\./, '')
    if (!host || host === 'localhost' || host === '127.0.0.1') return ''
    return host
  }, [])

  if (!order) return null

  const isWalkIn = !order.customerId
  const payLabel = payment || 'Cash'
  const isCash = String(payLabel).toLowerCase() === 'cash'
  const barcode = receiptBarcodeValue(order)

  // Restaurant-wide branding from tracking settings; location from the POS branch.
  const businessName =
    branding?.restaurantName?.trim() || branch?.name?.trim() || 'Restaurant'
  const branchName = branch?.name?.trim() || ''
  const address =
    [branch?.address, branch?.city].filter(Boolean).join(', ') ||
    branding?.address?.trim() ||
    ''
  const email = branding?.supportEmail?.trim() || ''
  const phone = branch?.phone?.trim() || branding?.phone?.trim() || ''
  const logoUrl = branding?.logoUrl?.trim() || ''

  const customerLabel = isWalkIn
    ? 'walk-in-customer'
    : order.customerName?.trim() || 'Customer'

  const items = (order.items || []).filter(
    (item) => item.name !== 'Shipping' && !String(item.name || '').startsWith('Card offer:'),
  )
  const cardDiscountAmount = Number(order.cardDiscountAmount) || 0
  const discountAmount =
    order.manualDiscountAmount != null
      ? Number(order.manualDiscountAmount) || 0
      : Math.max(0, (Number(order.discountAmount) || 0) - cardDiscountAmount)
  const totalAmount = Number(order.subtotal ?? order.total) || 0
  const grandTotal = Number(order.total) || 0
  const paidAmount = isCash
    ? Number(tendered ?? grandTotal) || 0
    : grandTotal
  const changeReturn = isCash ? Number(change) || 0 : 0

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
      <DialogContent
        className={cn(
          'max-h-[92vh] max-w-[420px] gap-3 overflow-y-auto p-4 sm:max-w-[420px]',
          'print:fixed print:inset-0 print:m-0 print:max-h-none print:max-w-none print:translate-x-0 print:translate-y-0',
          'print:overflow-visible print:rounded-none print:border-0 print:bg-white print:p-0 print:shadow-none',
        )}
      >
        <DialogHeader className="print:hidden space-y-1">
          <DialogTitle>Invoice POS</DialogTitle>
          {pending ? (
            <DialogDescription>
              Review the slip, then Print or Close to punch this order.
            </DialogDescription>
          ) : (
            <DialogDescription>Dynamic POS sale invoice</DialogDescription>
          )}
        </DialogHeader>

        <div
          id="pos-receipt"
          className="mx-auto w-full max-w-[360px] space-y-3 rounded-md border border-neutral-200 bg-white px-3 py-3 text-neutral-900 shadow-sm print:max-w-[80mm] print:rounded-none print:border-0 print:shadow-none"
        >
          <div className="flex flex-col items-center gap-2 text-center">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={businessName}
                className="h-14 w-14 rounded-full object-cover"
              />
            ) : (
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-orange-500 text-lg font-bold tracking-wide text-white">
                {initialsFromName(businessName)}
              </div>
            )}
            <p className="text-xl font-bold tracking-tight text-neutral-900">{businessName}</p>
          </div>

          <div className="space-y-0.5 text-left">
            <MetaRow label="Date" value={formatDate(order.createdAt)} />
            <MetaRow label="Branch" value={branchName} />
            <MetaRow label="Address" value={address} />
            <MetaRow label="Email" value={email} />
            <MetaRow label="Phone" value={phone} />
            <MetaRow label="Customer" value={customerLabel} />
            {!isWalkIn ? (
              <>
                <MetaRow label="Cust. email" value={displayContact(order.customerEmail)} />
                <MetaRow label="Cust. phone" value={displayContact(order.customerPhone)} />
              </>
            ) : null}
          </div>

          <div className="border-t border-dashed border-neutral-300 pt-1">
            {items.map((item, index) => {
              const qty = Number(item.qty) || 0
              const unit = Number(item.price) || 0
              const lineTotal = qty * unit
              const code = shortProductCode(item)
              const title = code ? `${item.name} (${code})` : item.name
              return (
                <div
                  key={item.id || `${item.name}-${index}`}
                  className="border-b border-dashed border-neutral-300 py-2"
                >
                  <p className="text-[13px] font-medium leading-snug text-neutral-900">{title}</p>
                  <div className="mt-1 flex items-start justify-between gap-3 text-[12px] text-neutral-600">
                    <span className="tabular-nums">
                      {qty.toFixed(2)} Pc X {unit.toFixed(2)}
                    </span>
                    <span className="shrink-0 tabular-nums font-medium text-neutral-900">
                      {formatCurrency(lineTotal)}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>

          <div className="space-y-1 border-b border-dashed border-neutral-300 pb-2 text-[13px] text-neutral-900">
            <div className="flex justify-between gap-3">
              <span className="text-neutral-600">Total Amount :</span>
              <span className="tabular-nums font-medium">{formatCurrency(totalAmount)}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-neutral-600">Discount :</span>
              <span className="tabular-nums font-medium">{formatCurrency(discountAmount)}</span>
            </div>
            {cardDiscountAmount > 0 ? (
              <div className="flex justify-between gap-3">
                <span className="truncate pr-2 text-neutral-600">
                  Card offer
                  {order.cardOfferName ? ` (${order.cardOfferName})` : ''} :
                </span>
                <span className="shrink-0 tabular-nums font-medium">
                  {formatCurrency(cardDiscountAmount)}
                </span>
              </div>
            ) : null}
            {Number(order.taxExclusive) > 0 ? (
              <div className="flex justify-between gap-3">
                <span className="text-neutral-600">Tax (excl.) :</span>
                <span className="tabular-nums font-medium">
                  {formatCurrency(order.taxExclusive)}
                </span>
              </div>
            ) : null}
            {Number(order.shippingFee) > 0 ? (
              <div className="flex justify-between gap-3">
                <span className="text-neutral-600">Shipping :</span>
                <span className="tabular-nums font-medium">
                  {formatCurrency(order.shippingFee)}
                </span>
              </div>
            ) : null}
            <div className="flex justify-between gap-3 pt-0.5 text-[14px] font-semibold text-neutral-900">
              <span>Grand Total :</span>
              <span className="tabular-nums">{formatCurrency(grandTotal)}</span>
            </div>
            {order.bankRrn ? (
              <div className="flex justify-between gap-3 text-[12px] text-neutral-600">
                <span>Bank RRN :</span>
                <span className="font-mono">{order.bankRrn}</span>
              </div>
            ) : null}
            {order.binPrefix ? (
              <div className="flex justify-between gap-3 text-[12px] text-neutral-600">
                <span>BIN :</span>
                <span className="font-mono">{order.binPrefix}****</span>
              </div>
            ) : null}
          </div>

          <div className="overflow-hidden rounded-sm border border-neutral-300 bg-white">
            <div className="grid grid-cols-3 bg-slate-600 px-2 py-1.5 text-center text-[10px] font-semibold tracking-wide text-white uppercase">
              <span>Paid By</span>
              <span>Amount</span>
              <span>Change Return</span>
            </div>
            <div className="grid grid-cols-3 bg-white px-2 py-2 text-center text-[12px] text-neutral-900">
              <span className="font-medium">{payLabel}</span>
              <span className="tabular-nums">{formatCurrency(paidAmount)}</span>
              <span className="tabular-nums">{formatCurrency(changeReturn)}</span>
            </div>
          </div>

          <div className="space-y-1 pt-1 text-center text-[11px] leading-relaxed text-neutral-600">
            <p>Thank You For Shopping With Us. Please visit again.</p>
            {website ? <p className="font-medium text-neutral-700">{website}</p> : null}
          </div>

          <ReceiptBarcode value={barcode} />

          <p className="pt-1 text-center text-[10px] text-neutral-500">
            Developed and maintained by Digious Solution
          </p>
        </div>

        <DialogFooter className="print:hidden grid grid-cols-2 gap-3 sm:grid-cols-2">
          <Button
            type="button"
            className="h-11 w-full bg-orange-500 text-white hover:bg-orange-600"
            onClick={handlePrint}
            disabled={punching}
          >
            {punching ? 'Punching…' : 'Print'}
          </Button>
          <Button
            type="button"
            variant="secondary"
            className="h-11 w-full"
            onClick={handleDone}
            disabled={punching}
          >
            {punching ? 'Punching…' : pending ? 'Close · Punch' : 'Close'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
