import { useState } from 'react'
import { toast } from 'sonner'
import { Loader2, Mail, Trash2 } from 'lucide-react'
import { PageHeader } from '@/components/shared/PageHeader'
import { DataTable } from '@/components/shared/DataTable'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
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
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { deleteCart } from '@/store/slices/cartsSlice'
import { deleteDemoCart } from '@/store/slices/branchesSlice'
import { addCoupon, addOffer } from '@/store/slices/marketingSlice'
import { selectAuth, selectCarts, selectCoupons, selectIsAllBranches, selectOffers } from '@/store/selectors'
import {
  createCouponRequest,
  createOfferRequest,
  deleteCartRequest,
  sendCartOfferEmailRequest,
  updateCartRequest,
} from '@/lib/api'
import { formatCurrency, formatRelative } from '@/lib/formatters'
import { isDemoRecord } from '@/lib/branches'
import { BranchBadge } from '@/components/shared/BranchBadge'
import { usePermission } from '@/hooks/usePermission'

const CAMPAIGN_DURATION_MS = 7 * 24 * 60 * 60 * 1000
const FREE_DELIVERY_MIN_ORDER = 5000.01
const CAMPAIGN_OFFER_TITLE = 'Abandoned Cart Free Delivery'
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function localDateKey(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}

function isEligibleForOfferEmail(cart) {
  return (
    !isDemoRecord(cart) &&
    Boolean(cart.branchId) &&
    EMAIL_PATTERN.test(String(cart.email || '').trim())
  )
}

export default function AbandonedCartsPage() {
  const dispatch = useAppDispatch()
  const { token } = useAppSelector(selectAuth)
  const { canManage } = usePermission()
  const canEdit = canManage('abandoned_carts')
  const canComposeOffers = canEdit && canManage('marketing')
  const carts = useAppSelector(selectCarts)
  const coupons = useAppSelector(selectCoupons)
  const offers = useAppSelector(selectOffers)
  const allMode = useAppSelector(selectIsAllBranches)
  const [busyId, setBusyId] = useState(null)
  const [selectedIds, setSelectedIds] = useState(() => new Set())
  const [bulkBusy, setBulkBusy] = useState(false)
  const [emailBusy, setEmailBusy] = useState(false)
  const [discountPercent, setDiscountPercent] = useState('20')
  const [offerTargets, setOfferTargets] = useState([])
  const [offerDialogOpen, setOfferDialogOpen] = useState(false)
  const [dateRange, setDateRange] = useState({ dateFrom: '', dateTo: '' })

  const hasDateFilter = Boolean(dateRange.dateFrom || dateRange.dateTo)
  const filteredCarts = carts.filter((cart) => {
    const abandonedDate = localDateKey(cart.abandonedAt)
    if (!abandonedDate) return !hasDateFilter
    return (
      (!dateRange.dateFrom || abandonedDate >= dateRange.dateFrom) &&
      (!dateRange.dateTo || abandonedDate <= dateRange.dateTo)
    )
  })
  const selectedCarts = filteredCarts.filter((cart) => selectedIds.has(cart.id))
  const allSelected = filteredCarts.length > 0 && selectedCarts.length === filteredCarts.length
  const someSelected = selectedCarts.length > 0 && !allSelected

  const handleDateChange = (event) => {
    setDateRange((current) => ({ ...current, [event.target.name]: event.target.value }))
    setSelectedIds(new Set())
  }

  const toggleCart = (id, checked) => {
    setSelectedIds((current) => {
      const next = new Set(current)
      if (checked) next.add(id)
      else next.delete(id)
      return next
    })
  }

  const dismissCart = async (cart) => {
    if (isDemoRecord(cart)) {
      dispatch(deleteDemoCart(cart.id))
      return
    }
    if (!token) {
      throw new Error('Please sign in again')
    }
    // recovered:true deletes on the server; DELETE also works
    try {
      await deleteCartRequest(token, cart.id)
    } catch {
      await updateCartRequest(token, cart.id, { recovered: true })
    }
    dispatch(deleteCart(cart.id))
  }

  const handleDismiss = async (cart) => {
    setBusyId(cart.id)
    try {
      await dismissCart(cart)
      toast.success(isDemoRecord(cart) ? 'Removed demo cart' : 'Removed from abandoned carts')
    } catch (err) {
      toast.error(err.message || 'Failed to remove cart')
    } finally {
      setBusyId(null)
    }
  }

  const handleBulkDismiss = async () => {
    if (!selectedCarts.length) return
    setBulkBusy(true)
    const results = await Promise.allSettled(selectedCarts.map(dismissCart))
    const removedIds = new Set(
      selectedCarts.filter((_, index) => results[index].status === 'fulfilled').map((cart) => cart.id),
    )
    const failed = results.filter((result) => result.status === 'rejected')
    setSelectedIds((current) => new Set([...current].filter((id) => !removedIds.has(id))))
    if (removedIds.size) {
      toast.success(`Dismissed ${removedIds.size} cart${removedIds.size === 1 ? '' : 's'}`)
    }
    if (failed.length) {
      toast.error(`Failed to dismiss ${failed.length} cart${failed.length === 1 ? '' : 's'}`)
    }
    setBulkBusy(false)
  }

  const openOfferDialog = (targetCarts) => {
    setOfferTargets(targetCarts)
    setOfferDialogOpen(true)
  }

  const ensureFreeDeliveryOffer = async (branchId, expiresAt, campaignOffers) => {
    if (!branchId) {
      throw new Error('A branch assignment is required to prepare branch-scoped offers')
    }
    if (campaignOffers.has(branchId)) return campaignOffers.get(branchId)

    const now = Date.now()
    const existing = offers.find((offer) => {
      if (
        offer.type !== 'free_delivery' ||
        offer.title !== CAMPAIGN_OFFER_TITLE ||
        !offer.active ||
        Number(offer.minOrder) < FREE_DELIVERY_MIN_ORDER ||
        offer.branchId !== branchId
      ) {
        return false
      }
      const start = offer.startDate ? new Date(offer.startDate).getTime() : 0
      const end = offer.endDate ? new Date(offer.endDate).getTime() : 0
      return start <= now && end > now
    })
    if (existing) {
      campaignOffers.set(branchId, existing)
      return existing
    }

    const offer = await createOfferRequest(token, {
      title: CAMPAIGN_OFFER_TITLE,
      description: 'Free delivery on delivery orders above Rs 5,000.',
      conditions: 'Free delivery on delivery orders above Rs 5,000.',
      type: 'free_delivery',
      minOrder: FREE_DELIVERY_MIN_ORDER,
      active: true,
      startDate: new Date().toISOString(),
      endDate: expiresAt.toISOString(),
      branchId,
    })
    dispatch(addOffer(offer))
    campaignOffers.set(branchId, offer)
    return offer
  }

  const handleSendOfferEmails = async (targetCarts) => {
    if (!token) {
      toast.error('Please sign in again')
      return
    }
    const recipients = targetCarts.filter(isEligibleForOfferEmail)
    const skippedCount = targetCarts.length - recipients.length
    if (!recipients.length) {
      toast.error('No selected carts have a valid email address and branch assignment.')
      return
    }

    const discount = Number(discountPercent)
    if (!Number.isInteger(discount) || discount < 1 || discount > 100) {
      toast.error('Discount must be a whole number between 1 and 100.')
      return
    }

    setEmailBusy(true)
    const expiresAt = new Date(Date.now() + CAMPAIGN_DURATION_MS)
    const campaignOffers = new Map()
    const generatedCouponCodes = new Set(
      coupons.map((coupon) => String(coupon.code || '').toUpperCase()),
    )
    let sentCount = 0
    const failures = []

    for (const cart of recipients) {
      try {
        const freeDeliveryOffer = await ensureFreeDeliveryOffer(cart.branchId, expiresAt, campaignOffers)
        let code
        for (let attempt = 0; attempt < 10000; attempt += 1) {
          const randomValue = new Uint16Array(1)
          window.crypto.getRandomValues(randomValue)
          const candidate = `COUPON${String(randomValue[0] % 10000).padStart(4, '0')}`
          if (!generatedCouponCodes.has(candidate)) {
            code = candidate
            break
          }
        }
        if (!code) throw new Error('No unused COUPON#### codes are available')
        generatedCouponCodes.add(code)
        const coupon = await createCouponRequest(token, {
          code,
          type: 'percentage',
          value: discount,
          minOrder: 0,
          maxUses: 1,
          usedCount: 0,
          expiry: expiresAt.toISOString(),
          active: true,
          branchId: cart.branchId,
        })
        dispatch(addCoupon(coupon))
        await sendCartOfferEmailRequest(token, cart.id, {
          couponCode: code,
          discountPercent: discount,
          expiresAt: freeDeliveryOffer.endDate || expiresAt.toISOString(),
        })
        sentCount += 1
      } catch (err) {
        failures.push(err.message || `Could not send an offer to ${cart.customerName || cart.email}`)
      }
    }

    setEmailBusy(false)
    if (sentCount) {
      toast.success(`Sent ${sentCount} offer email${sentCount === 1 ? '' : 's'}`)
    }
    if (skippedCount) {
      toast.error(`Skipped ${skippedCount} cart${skippedCount === 1 ? '' : 's'}: valid email and branch required; demo records excluded.`)
    }
    if (failures.length) {
      toast.error(`${failures.length} offer email${failures.length === 1 ? '' : 's'} could not be sent: ${failures[0]}`)
    }
    setOfferDialogOpen(false)
    setOfferTargets([])
  }

  const columns = [
    ...(canEdit
      ? [{
          key: 'select',
          header: (
            <Checkbox
              aria-label="Select all abandoned carts"
              checked={allSelected ? true : someSelected ? 'indeterminate' : false}
              disabled={bulkBusy}
              onCheckedChange={(checked) => {
                setSelectedIds(checked ? new Set(filteredCarts.map((cart) => cart.id)) : new Set())
              }}
            />
          ),
          render: (cart) => (
            <Checkbox
              aria-label={`Select cart for ${cart.customerName || cart.email || cart.id}`}
              checked={selectedIds.has(cart.id)}
              disabled={bulkBusy}
              onCheckedChange={(checked) => toggleCart(cart.id, checked)}
            />
          ),
        }]
      : []),
    {
      header: 'Customer',
      render: (r) => (
        <div className="min-w-[160px]">
          <p className="font-medium">{r.customerName || '—'}</p>
          {r.phone ? <p className="text-xs text-muted-foreground">{r.phone}</p> : null}
          {r.email ? (
            <p className="text-xs text-muted-foreground truncate max-w-[200px]">{r.email}</p>
          ) : null}
        </div>
      ),
    },
    {
      header: 'Delivery details',
      render: (r) => (
        <div className="min-w-[180px] max-w-[260px]">
          {r.deliveryType ? (
            <p className="text-xs uppercase tracking-wide text-muted-foreground mb-0.5">
              {r.deliveryType}
            </p>
          ) : null}
          <p className="text-sm truncate" title={r.address || ''}>
            {r.address || '—'}
          </p>
          {r.landmark ? (
            <p className="text-xs text-muted-foreground truncate">Near: {r.landmark}</p>
          ) : null}
        </div>
      ),
    },
    {
      header: 'Items',
      render: (r) => {
        const list = Array.isArray(r.items) ? r.items : []
        if (!list.length) return <span className="text-muted-foreground">0</span>
        return (
          <div className="max-w-[220px]">
            <p
              className="text-sm truncate"
              title={list.map((i) => `${i.qty}× ${i.name}`).join(', ')}
            >
              {list.map((i) => `${i.qty}× ${i.name}`).join(', ')}
            </p>
            <p className="text-xs text-muted-foreground">
              {list.length} item{list.length === 1 ? '' : 's'}
            </p>
          </div>
        )
      },
    },
    { header: 'Value', render: (r) => formatCurrency(r.value) },
    ...(allMode
      ? [{ header: 'Branch', render: (r) => <BranchBadge branchId={r.branchId} /> }]
      : []),
    { header: 'Last activity', render: (r) => formatRelative(r.abandonedAt) },
    {
      header: 'Status',
      render: (r) => {
        const details = r.details && typeof r.details === 'object' ? r.details : null
        const closedShift = Boolean(details?.shiftClosed || details?.reason === 'restaurant_closed')
        return (
          <div className="space-y-1">
            <StatusBadge status="abandoned" />
            {closedShift ? (
              <p className="text-[11px] font-medium text-amber-700 dark:text-amber-400">
                After hours lead
              </p>
            ) : null}
          </div>
        )
      },
    },
    ...(canEdit
      ? [{
          header: 'Actions',
          render: (r) => (
            <div className="flex gap-1">
              {canComposeOffers ? (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!isEligibleForOfferEmail(r) || busyId === r.id || bulkBusy || emailBusy}
                  onClick={() => openOfferDialog([r])}
                  title={isEligibleForOfferEmail(r) ? 'Send a personalized offer email' : 'A valid email and branch are required'}
                >
                  {emailBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
                  Send offer
                </Button>
              ) : null}
              <Button
                variant="outline"
                size="sm"
                disabled={busyId === r.id || bulkBusy || emailBusy}
                onClick={() => handleDismiss(r)}
              >
                {busyId === r.id ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Trash2 className="mr-2 h-4 w-4" />
                )}
                Dismiss
              </Button>
            </div>
          ),
        }]
      : []),
  ]

  return (
    <div>
      <PageHeader
        title="Abandoned Carts"
        description="Only incomplete checkouts — carts are removed automatically when an order is placed successfully."
      />
      <div className="mb-5 flex flex-wrap items-end gap-4 rounded-lg border bg-card p-4">
        <div className="grid gap-2">
          <Label htmlFor="abandoned-cart-date-from">From</Label>
          <Input
            id="abandoned-cart-date-from"
            name="dateFrom"
            type="date"
            value={dateRange.dateFrom}
            max={dateRange.dateTo || undefined}
            onChange={handleDateChange}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="abandoned-cart-date-to">To</Label>
          <Input
            id="abandoned-cart-date-to"
            name="dateTo"
            type="date"
            value={dateRange.dateTo}
            min={dateRange.dateFrom || undefined}
            onChange={handleDateChange}
          />
        </div>
        {hasDateFilter ? (
          <Button
            variant="outline"
            onClick={() => {
              setDateRange({ dateFrom: '', dateTo: '' })
              setSelectedIds(new Set())
            }}
          >
            Clear dates
          </Button>
        ) : null}
        <p className="text-sm text-muted-foreground">
          Filter carts by when they were abandoned. Leave dates blank to show all carts.
        </p>
      </div>
      {canEdit && selectedCarts.length > 0 ? (
        <div className="fixed bottom-4 left-1/2 z-50 flex w-[calc(100%-2rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-3 rounded-lg border bg-background/95 p-3 shadow-lg backdrop-blur sm:w-auto sm:max-w-[calc(100vw-2rem)]">
          <span className="text-sm text-muted-foreground">
            {selectedCarts.length} cart{selectedCarts.length === 1 ? '' : 's'} selected
          </span>
          {canComposeOffers ? (
            <Button
              variant="outline"
              size="sm"
              disabled={bulkBusy || emailBusy}
              onClick={() => openOfferDialog(selectedCarts)}
            >
              {emailBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
              Send offer emails
            </Button>
          ) : null}
          <Button
            variant="destructive"
            size="sm"
            disabled={bulkBusy || emailBusy}
            onClick={handleBulkDismiss}
          >
            {bulkBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
            Dismiss selected
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={bulkBusy || emailBusy}
            onClick={() => setSelectedIds(new Set())}
          >
            Clear selection
          </Button>
        </div>
      ) : null}
      <DataTable
        data={filteredCarts}
        columns={columns}
        searchKey="customerName"
        searchPlaceholder="Search customers..."
        emptyMessage={hasDateFilter ? 'No abandoned carts found for this date range.' : 'No abandoned carts found.'}
      />
      {canComposeOffers ? (
        <Dialog
          open={offerDialogOpen}
          onOpenChange={(open) => {
            if (!emailBusy) setOfferDialogOpen(open)
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Send abandoned cart offer</DialogTitle>
              <DialogDescription>
                Choose the coupon discount. Each eligible customer will receive a unique code.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-2">
              <Label htmlFor="abandoned-cart-discount">Coupon discount (%)</Label>
              <Input
                id="abandoned-cart-discount"
                type="number"
                min="1"
                max="100"
                step="1"
                value={discountPercent}
                onChange={(event) => setDiscountPercent(event.target.value)}
                disabled={emailBusy}
              />
            </div>
            {offerTargets.length > 1 ? (
              <div className="space-y-2">
                <p className="text-sm font-medium">
                  Selected carts ({offerTargets.length})
                </p>
                <div className="max-h-40 space-y-2 overflow-y-auto rounded-md border p-3">
                  {offerTargets.map((cart) => {
                    const eligible = isEligibleForOfferEmail(cart)
                    return (
                      <div key={cart.id} className="flex items-start justify-between gap-3 text-sm">
                        <div className="min-w-0">
                          <p className="truncate font-medium">{cart.customerName || 'Unnamed customer'}</p>
                          <p className="truncate text-muted-foreground">{cart.email || 'No email address'}</p>
                        </div>
                        <span className={eligible ? 'shrink-0 text-muted-foreground' : 'shrink-0 text-destructive'}>
                          {eligible ? 'Will receive offer' : 'Skipped'}
                        </span>
                      </div>
                    )
                  })}
                </div>
              </div>
            ) : offerTargets[0] ? (
              <p className="text-sm text-muted-foreground">
                Offer will be sent to {offerTargets[0].customerName || offerTargets[0].email}.
              </p>
            ) : null}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={emailBusy}
                onClick={() => setOfferDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                disabled={emailBusy || !offerTargets.length}
                onClick={() => handleSendOfferEmails(offerTargets)}
              >
                {emailBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
                Send offer{offerTargets.length > 1 ? 's' : ''}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      ) : null}
      {carts.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-6">
          No abandoned checkouts right now.
        </p>
      ) : null}
    </div>
  )
}
