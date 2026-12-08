import { useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { fetchTrackingSettings } from '@/lib/api'
import {
  SLIP_CSS,
  buildKotHtml,
  buildReceiptHtml,
  buildSlipData,
  printHtmlInIframe,
} from '@/lib/receiptPrint'
import { useAppSelector } from '@/store/hooks'
import {
  selectAuth,
  selectBranches,
  selectWriteBranchId,
} from '@/store/selectors'
import { cn } from '@/lib/utils'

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
  const branch = useMemo(() => {
    const list = Array.isArray(branches) ? branches : []
    return list.find((b) => b && b.id === writeBranchId) || null
  }, [branches, writeBranchId])
  const [branding, setBranding] = useState(null)

  // ✅ Print options — dono default checked
  const [printCustomer, setPrintCustomer] = useState(true)
  const [printKOT, setPrintKOT] = useState(true)
  const [printing, setPrinting] = useState(false)

  useEffect(() => {
    if (!open || !token) return
    let active = true
    fetchTrackingSettings(token)
      .then((settings) => {
        if (active) {
          const b =
            settings && typeof settings === 'object' && !Array.isArray(settings)
              ? settings
              : null
          setBranding(b)
        }
      })
      .catch(() => {
        if (active) setBranding(null)
      })
    return () => {
      active = false
    }
  }, [open, token])

  const autoPrintRef = useRef(false)
  useEffect(() => {
    if (order && !pending && autoPrintRef.current) {
      autoPrintRef.current = false
      printSlips()
    }
  })

  const slip = order
    ? buildSlipData(order, { branding, branch, payment, tendered, change })
    : null
  if (!slip) return null

  const printSlips = async () => {
    if (!printCustomer && !printKOT) return
    setPrinting(true)
    try {
      if (printCustomer) await printHtmlInIframe(buildReceiptHtml(slip))
      if (printKOT) {
        await new Promise((r) => setTimeout(r, 500))
        await printHtmlInIframe(buildKotHtml(slip))
      }
    } finally {
      setPrinting(false)
    }
  }

  const handlePrint = async () => {
    if (punching || printing) return
    if (!printCustomer && !printKOT) return

    // Pending mode: punch karo, parent punched order se receipt set karega, phir effect print karega
    if (pending) {
      autoPrintRef.current = true
      const punched = await onPunch?.({ print: true })
      if (!punched) autoPrintRef.current = false
      return
    }

    await printSlips()
  }

  const handleDone = async () => {
    if (pending) {
      await onPunch?.({ print: false })
      return
    }
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          'max-h-[92vh] max-w-[420px] gap-3 overflow-y-auto p-4 sm:max-w-[420px]',
          'print:hidden',
        )}
      >
        <DialogHeader className="space-y-1">
          <DialogTitle>Invoice POS</DialogTitle>
          {pending ? (
            <DialogDescription>
              Review the slip, choose copies, then Print or Close to punch.
            </DialogDescription>
          ) : (
            <DialogDescription>Dynamic POS sale invoice</DialogDescription>
          )}
        </DialogHeader>

        {/* ===== PREVIEW (screen only) — same markup as the printed slip ===== */}
        <div className="mx-auto w-full max-w-[360px] rounded-md border border-black bg-white px-3 py-3 text-black shadow-sm">
          <style>{SLIP_CSS}</style>
          <div dangerouslySetInnerHTML={{ __html: buildReceiptHtml(slip) }} />
        </div>

        {/* ===== PRINT OPTIONS ===== */}
        <div className="space-y-2 rounded-md border p-3">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
            Print Options
          </p>
          <label className="flex items-center justify-between gap-2 cursor-pointer">
            <span className="text-sm font-medium">Customer Copy</span>
            <input
              type="checkbox"
              checked={printCustomer}
              onChange={(e) => setPrintCustomer(e.target.checked)}
              className="h-4 w-4 accent-primary"
            />
          </label>
          <label className="flex items-center justify-between gap-2 cursor-pointer">
            <span className="text-sm font-medium">KOT (Kitchen Copy)</span>
            <input
              type="checkbox"
              checked={printKOT}
              onChange={(e) => setPrintKOT(e.target.checked)}
              className="h-4 w-4 accent-primary"
            />
          </label>
          {!printCustomer && !printKOT && (
            <p className="text-[11px] text-destructive">
              Select at least one copy, otherwise the Print button will not work.
            </p>
          )}
        </div>

        <DialogFooter className="grid grid-cols-2 gap-3 sm:grid-cols-2">
          <Button
            type="button"
            className="h-11 w-full bg-black text-white hover:bg-gray-800"
            onClick={handlePrint}
            disabled={punching || printing || (!printCustomer && !printKOT)}
          >
            {punching || printing ? 'Printing…' : 'Print'}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-11 w-full"
            onClick={handleDone}
            disabled={punching || printing}
          >
            {punching ? 'Punching…' : pending ? 'Close · Punch' : 'Close'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
