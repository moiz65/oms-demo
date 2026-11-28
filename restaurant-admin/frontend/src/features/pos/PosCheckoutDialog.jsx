import { useEffect, useMemo, useState } from 'react'
import { Banknote, CheckCircle2, CreditCard, Landmark, Percent } from 'lucide-react'
import { toast } from 'sonner'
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { formatCurrency } from '@/lib/formatters'
import {
  computeCardOfferDiscount,
  findOffersByBin,
  isCardOfferAvailable,
  matchCardOffer,
  offerMatchesBin,
} from '@/lib/cardOffers'

const QUICK_AMOUNTS = [500, 1000, 2000, 5000]

function SegmentButton({ active, onClick, children, className }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex h-11 flex-1 items-center justify-center gap-2 rounded-lg border text-sm font-medium transition-colors',
        active
          ? 'border-primary bg-primary text-primary-foreground shadow-sm'
          : 'border-border bg-background text-muted-foreground hover:bg-muted/60 hover:text-foreground',
        className,
      )}
    >
      {children}
    </button>
  )
}

function SoftSegmentButton({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex h-10 flex-1 items-center justify-center rounded-md border text-sm font-medium transition-colors',
        active
          ? 'border-primary/50 bg-primary/15 text-foreground'
          : 'border-transparent bg-muted/40 text-muted-foreground hover:bg-muted/70 hover:text-foreground',
      )}
    >
      {children}
    </button>
  )
}

export function PosCheckoutDialog({
  open,
  onOpenChange,
  total = 0,
  initialMethod = 'Cash',
  confirming = false,
  onConfirm,
  cardOffers = [],
  branchId = null,
}) {
  const [method, setMethod] = useState(initialMethod === 'Cash' ? 'Cash' : 'Card')
  const [cardType, setCardType] = useState('Debit Card')
  const [tendered, setTendered] = useState('')
  const [offerId, setOfferId] = useState('none')
  const [binPrefix, setBinPrefix] = useState('')
  const [bankRrn, setBankRrn] = useState('')
  /** When true, next BIN sync may overwrite the dropdown. Cleared on manual offer pick. */
  const [binDrivesOffer, setBinDrivesOffer] = useState(true)

  const availableOffers = useMemo(
    () => (cardOffers || []).filter((o) => isCardOfferAvailable(o, { branchId })),
    [cardOffers, branchId],
  )

  useEffect(() => {
    if (!open) return
    setMethod(initialMethod === 'Cash' ? 'Cash' : 'Card')
    setCardType(initialMethod === 'Online' ? 'Credit Card' : 'Debit Card')
    setTendered(total > 0 ? String(Math.ceil(total)) : '')
    setOfferId('none')
    setBinPrefix('')
    setBankRrn('')
    setBinDrivesOffer(true)
  }, [open, initialMethod, total])

  const cleanBin = useMemo(() => binPrefix.replace(/\D/g, '').slice(0, 8), [binPrefix])
  const hasBinInput = cleanBin.length > 0

  const binMatches = useMemo(() => {
    if (method !== 'Card' || cleanBin.length < 4) return []
    return findOffersByBin(availableOffers, {
      bin: cleanBin,
      branchId,
      amount: total,
    })
  }, [method, cleanBin, availableOffers, branchId, total])

  const binMatchedOffer = binMatches[0] || null

  // Safe case: BIN hit → select that offer in the dropdown (don't leave "No offer").
  useEffect(() => {
    if (method !== 'Card') return
    if (cleanBin.length < 4) return
    if (!binMatchedOffer) return
    if (!binDrivesOffer && offerId !== 'none' && offerId !== binMatchedOffer.id) return
    if (offerId !== binMatchedOffer.id) {
      setOfferId(binMatchedOffer.id)
    }
  }, [method, cleanBin, binMatchedOffer, binDrivesOffer, offerId])

  const selectedOffer = useMemo(() => {
    if (method !== 'Card' || !offerId || offerId === 'none') return null
    return availableOffers.find((o) => o.id === offerId) || null
  }, [method, offerId, availableOffers])

  const offerRequiresBin = Boolean(
    selectedOffer &&
      Array.isArray(selectedOffer.binPrefixes) &&
      selectedOffer.binPrefixes.length > 0,
  )

  const selectedMatchesBin = Boolean(
    selectedOffer &&
      hasBinInput &&
      cleanBin.length >= 4 &&
      offerMatchesBin(selectedOffer, cleanBin),
  )

  // Conflict if:
  // 1. Offer has BIN rules, and user typed an invalid/incomplete/non-matching BIN.
  // 2. Offer has no BIN rules, but user typed a 4+ digit BIN that matches a DIFFERENT offer.
  const binConflictsWithSelection = Boolean(
    selectedOffer &&
      hasBinInput &&
      (offerRequiresBin
        ? !selectedMatchesBin
        : cleanBin.length >= 4 && binMatchedOffer && binMatchedOffer.id !== selectedOffer.id),
  )

  // An offer is ONLY active if it is either matched by BIN or satisfies all rules (including required BIN).
  const matchedOffer = useMemo(() => {
    if (method !== 'Card') return null
    if (selectedOffer) {
      if (offerRequiresBin) {
        return selectedMatchesBin ? selectedOffer : null
      }
      if (hasBinInput && cleanBin.length >= 4 && binMatchedOffer && binMatchedOffer.id !== selectedOffer.id) {
        return null
      }
      return selectedOffer
    }
    if (cleanBin.length >= 4 && binMatchedOffer) {
      return binMatchedOffer
    }
    return null
  }, [method, selectedOffer, offerRequiresBin, selectedMatchesBin, hasBinInput, cleanBin, binMatchedOffer])

  const cardDiscount = useMemo(() => {
    if (!matchedOffer) return 0
    return computeCardOfferDiscount(matchedOffer, total)
  }, [matchedOffer, total])

  const minOrderBlocked =
    Boolean(matchedOffer) &&
    Number(matchedOffer.minOrder || 0) > Number(total || 0) &&
    cardDiscount <= 0

  const handleOfferChange = (nextId) => {
    setOfferId(nextId)
    // Manual pick wins until cashier edits BIN again
    setBinDrivesOffer(false)
  }

  const handleBinChange = (raw) => {
    const next = raw.replace(/\D/g, '').slice(0, 8)
    setBinPrefix(next)
    if (next.length < 4) {
      // Safe case: clearing BIN drops auto-selected offer only
      if (binDrivesOffer) setOfferId('none')
      return
    }
    setBinDrivesOffer(true)
  }

  const amountDue = useMemo(
    () => Math.max(0, Math.round((Number(total || 0) - cardDiscount) * 100) / 100),
    [total, cardDiscount],
  )

  useEffect(() => {
    if (!open || method !== 'Cash') return
    setTendered(amountDue > 0 ? String(Math.ceil(amountDue)) : '')
  }, [open, method, amountDue])

  const tenderedAmt = Math.max(0, Number(tendered) || 0)
  const change = useMemo(
    () => Math.max(0, tenderedAmt - Number(amountDue || 0)),
    [tenderedAmt, amountDue],
  )
  const shortfall = useMemo(
    () => Math.max(0, Number(amountDue || 0) - tenderedAmt),
    [tenderedAmt, amountDue],
  )

  const canConfirm =
    method === 'Card' || (method === 'Cash' && tenderedAmt + 1e-9 >= Number(amountDue || 0))

  const handleConfirm = () => {
    if (!canConfirm || confirming) return
    if (binConflictsWithSelection) {
      toast.error('BIN prefix does not match the selected offer. Clear or fix the BIN before continuing.')
      return
    }
    if (selectedOffer && offerRequiresBin && cleanBin.length > 0 && cleanBin.length < 4) {
      toast.error('Enter at least 4 digits for BIN verification.')
      return
    }
    onConfirm?.({
      method: method === 'Cash' ? 'Cash' : cardType,
      tendered: method === 'Cash' ? tenderedAmt : Number(amountDue || 0),
      change: method === 'Cash' ? change : 0,
      cardOffer: matchedOffer || null,
      cardDiscount,
      amountDue,
      binPrefix: cleanBin || null,
      bankRrn: bankRrn.trim() || null,
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] gap-0 overflow-hidden p-0 sm:max-w-[440px]">
        <DialogHeader className="space-y-1 border-b px-5 py-4">
          <DialogTitle className="text-lg">Collect payment</DialogTitle>
          <DialogDescription className="text-sm">
            {method === 'Card'
              ? 'Apply a bank offer if needed, charge that amount on Kino, then confirm.'
              : 'Enter cash received to calculate change.'}
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[min(70vh,560px)] space-y-5 overflow-y-auto px-5 py-5">
          <div className="overflow-hidden rounded-xl border bg-gradient-to-b from-muted/50 to-muted/20">
            <div className="px-4 py-4 text-center">
              <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                Amount due
              </p>
              <p className="mt-1 text-3xl font-bold tracking-tight tabular-nums text-primary">
                {formatCurrency(amountDue)}
              </p>
            </div>
            {cardDiscount > 0 ? (
              <div className="flex items-center justify-between gap-3 border-t bg-emerald-500/10 px-4 py-2.5 text-xs">
                <span className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                  <Percent className="h-3.5 w-3.5" />
                  {matchedOffer?.name || 'Card offer'}
                </span>
                <span className="tabular-nums text-muted-foreground">
                  <span className="line-through">{formatCurrency(total)}</span>
                  <span className="ml-2 font-semibold text-emerald-700 dark:text-emerald-400">
                    −{formatCurrency(cardDiscount)}
                  </span>
                </span>
              </div>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Payment method
            </Label>
            <div className="flex gap-2">
              <SegmentButton active={method === 'Cash'} onClick={() => setMethod('Cash')}>
                <Banknote className="h-4 w-4" />
                Cash
              </SegmentButton>
              <SegmentButton active={method === 'Card'} onClick={() => setMethod('Card')}>
                <CreditCard className="h-4 w-4" />
                Card
              </SegmentButton>
            </div>
          </div>

          {method === 'Cash' ? (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="pos-tendered">Customer paid</Label>
                <Input
                  id="pos-tendered"
                  type="number"
                  min="0"
                  step="0.01"
                  autoFocus
                  className="h-12 text-lg tabular-nums"
                  value={tendered}
                  onChange={(e) => setTendered(e.target.value)}
                  placeholder="0"
                />
              </div>
              <div className="flex flex-wrap gap-2">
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
                  variant="outline"
                  onClick={() => setTendered(String(Math.ceil(Number(amountDue) || 0)))}
                >
                  Exact
                </Button>
              </div>
              <div
                className={cn(
                  'rounded-xl border px-4 py-3 text-sm',
                  shortfall > 0
                    ? 'border-destructive/30 bg-destructive/5'
                    : 'border-primary/20 bg-primary/5',
                )}
              >
                {shortfall > 0 ? (
                  <div className="flex justify-between font-medium text-destructive">
                    <span>Still due</span>
                    <span className="tabular-nums">{formatCurrency(shortfall)}</span>
                  </div>
                ) : (
                  <div className="flex justify-between font-semibold">
                    <span>Change to return</span>
                    <span className="tabular-nums text-primary">{formatCurrency(change)}</span>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  Card type
                </Label>
                <div className="flex gap-2 rounded-lg bg-muted/30 p-1">
                  {['Debit Card', 'Credit Card'].map((type) => (
                    <SoftSegmentButton
                      key={type}
                      active={cardType === type}
                      onClick={() => setCardType(type)}
                    >
                      {type.replace(' Card', '')}
                    </SoftSegmentButton>
                  ))}
                </div>
              </div>

              <div className="space-y-3.5 rounded-xl border bg-card/40 p-4">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/15 text-primary">
                    <Landmark className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold leading-none">Bank card offer</p>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      Optional · match by offer or BIN
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="pos-offer">Offer</Label>
                  <Select value={offerId} onValueChange={handleOfferChange}>
                    <SelectTrigger id="pos-offer" className="h-10">
                      <SelectValue placeholder="No offer" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No offer</SelectItem>
                      {availableOffers.map((o) => (
                        <SelectItem key={o.id} value={o.id}>
                          {o.name} · {o.bankName} ·{' '}
                          {o.type === 'percentage' ? `${o.value}%` : formatCurrency(o.value)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="pos-bin">BIN prefix</Label>
                  <Input
                    id="pos-bin"
                    inputMode="numeric"
                    maxLength={8}
                    className="h-10 font-mono tracking-wider"
                    value={binPrefix}
                    onChange={(e) => handleBinChange(e.target.value)}
                    placeholder="First 6–8 digits"
                  />
                </div>

                {matchedOffer && cardDiscount > 0 ? (
                  <div className="flex items-start gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-2.5 text-xs text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>
                      Matched <span className="font-semibold">{matchedOffer.name}</span>
                      {matchedOffer.bankName ? ` (${matchedOffer.bankName})` : ''} · save{' '}
                      <span className="font-semibold tabular-nums">
                        {formatCurrency(cardDiscount)}
                      </span>
                      {binMatches.length > 1 ? (
                        <span className="block mt-1 text-[11px] opacity-90">
                          {binMatches.length} offers match this BIN — applied the best discount.
                        </span>
                      ) : null}
                    </span>
                  </div>
                ) : minOrderBlocked ? (
                  <div className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2.5 text-xs text-amber-700 dark:text-amber-400">
                    Offer selected, but min order is {formatCurrency(matchedOffer?.minOrder || selectedOffer?.minOrder)}. Add
                    more items to unlock it.
                  </div>
                ) : selectedOffer && offerRequiresBin && !hasBinInput ? (
                  <div className="rounded-lg border border-blue-500/25 bg-blue-500/10 px-3 py-2.5 text-xs text-blue-700 dark:text-blue-400">
                    Enter card BIN prefix (first 4–8 digits, e.g.{' '}
                    <span className="font-mono font-semibold">
                      {selectedOffer.binPrefixes.slice(0, 3).join(', ')}
                    </span>
                    ) to verify card and activate this offer.
                  </div>
                ) : selectedOffer && offerRequiresBin && hasBinInput && cleanBin.length < 4 ? (
                  <div className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2.5 text-xs text-amber-700 dark:text-amber-400">
                    BIN prefix is incomplete. Enter at least 4 digits matching this offer (e.g.{' '}
                    <span className="font-mono font-semibold">
                      {selectedOffer.binPrefixes.slice(0, 3).join(', ')}
                    </span>
                    ). Offer is not active.
                  </div>
                ) : binConflictsWithSelection ? (
                  <div className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2.5 text-xs text-amber-700 dark:text-amber-400">
                    BIN prefix (<span className="font-mono font-semibold">{cleanBin}</span>) does not match the
                    selected offer (<span className="font-semibold">{selectedOffer?.name}</span>). Offer is not active.
                  </div>
                ) : hasBinInput && cleanBin.length < 4 && !selectedOffer ? (
                  <div className="rounded-lg border border-muted bg-muted/40 px-3 py-2.5 text-xs text-muted-foreground">
                    Enter at least 4 digits to match a bank card offer.
                  </div>
                ) : hasBinInput && cleanBin.length >= 4 && !binMatchedOffer && !selectedOffer ? (
                  <div className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2.5 text-xs text-amber-700 dark:text-amber-400">
                    No active offer matches this BIN for this branch.
                  </div>
                ) : null}
              </div>

              <div className="rounded-xl border border-dashed border-primary/30 bg-primary/5 px-4 py-3 text-center">
                <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                  Charge on bank POS
                </p>
                <p className="mt-1 text-xl font-bold tabular-nums text-foreground">
                  {formatCurrency(amountDue)}
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="pos-rrn">
                  Bank RRN / auth{' '}
                  <span className="font-normal text-muted-foreground">(optional)</span>
                </Label>
                <Input
                  id="pos-rrn"
                  className="h-10 font-mono"
                  value={bankRrn}
                  onChange={(e) => setBankRrn(e.target.value)}
                  placeholder="From Kino slip"
                />
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 border-t bg-muted/20 px-5 py-4 sm:justify-stretch">
          <Button
            type="button"
            variant="outline"
            className="h-11 flex-1"
            onClick={() => onOpenChange(false)}
            disabled={confirming}
          >
            Cancel
          </Button>
          <Button
            type="button"
            className="h-11 flex-1"
            onClick={handleConfirm}
            disabled={!canConfirm || confirming}
          >
            {confirming ? 'Please wait…' : 'Continue to receipt'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
