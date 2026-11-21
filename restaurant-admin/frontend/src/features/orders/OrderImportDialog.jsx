import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { Download, FileSpreadsheet, Loader2, Upload } from 'lucide-react'
import { FormDialog } from '@/components/shared/FormDialog'
import { Button } from '@/components/ui/button'
import {
  downloadOrderImportTemplate,
  exportOrdersExcel,
  importOrdersExcel,
} from '@/lib/api'

export function OrderImportDialog({
  open,
  onOpenChange,
  token,
  branchId,
  branchLabel,
  onImported,
}) {
  const inputRef = useRef(null)
  const [file, setFile] = useState(null)
  const [busy, setBusy] = useState('')
  const [result, setResult] = useState(null)

  const reset = () => {
    setFile(null)
    setBusy('')
    setResult(null)
    if (inputRef.current) inputRef.current.value = ''
  }

  const handleOpenChange = (next) => {
    if (!next) reset()
    onOpenChange?.(next)
  }

  const handleDownloadTemplate = async () => {
    if (!token) return
    setBusy('template')
    try {
      await downloadOrderImportTemplate(token)
      toast.success('Template downloaded')
    } catch (err) {
      toast.error(err.message || 'Failed to download template')
    } finally {
      setBusy('')
    }
  }

  const handleExport = async () => {
    if (!token) return
    setBusy('export')
    try {
      await exportOrdersExcel(token, { branchId })
      toast.success(
        branchId && branchId !== 'all'
          ? `Orders exported for ${branchLabel || 'selected branch'}`
          : 'Orders exported for all branches',
      )
    } catch (err) {
      toast.error(err.message || 'Failed to export orders')
    } finally {
      setBusy('')
    }
  }

  const handleImport = async () => {
    if (!token || !file) {
      toast.error('Choose an Excel file first')
      return
    }
    setBusy('import')
    setResult(null)
    try {
      const data = await importOrdersExcel(token, file, { branchId })
      setResult(data)
      const created = data?.summary?.created || 0
      const failed = data?.summary?.failed || 0
      if (created) {
        toast.success(
          `Import finished: ${created} created${failed ? `, ${failed} failed` : ''}`,
        )
        onImported?.(data)
      } else if (failed) {
        toast.error(`Import finished with ${failed} failed row${failed === 1 ? '' : 's'}`)
      } else {
        toast.message('No order rows found to import')
      }
    } catch (err) {
      toast.error(err.message || 'Import failed')
    } finally {
      setBusy('')
    }
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={handleOpenChange}
      size="lg"
      title="Import orders from Excel"
      description={
        branchId && branchId !== 'all'
          ? `Scoped to ${branchLabel || 'selected branch'}. Rows without branch_code use this branch.`
          : 'All Branches mode. Set branch_code on each row so sales map to the right branch.'
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={() => handleOpenChange(false)} disabled={Boolean(busy)}>
            Close
          </Button>
          <Button type="button" onClick={handleImport} disabled={!file || Boolean(busy)}>
            {busy === 'import' ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Importing…
              </>
            ) : (
              <>
                <Upload className="mr-2 h-4 w-4" />
                Import file
              </>
            )}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-3">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 grid h-9 w-9 place-items-center rounded-lg bg-primary/10 text-primary">
              <FileSpreadsheet className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">1. Download the blank template</p>
              <p className="text-xs text-muted-foreground mt-1">
                Headers only — no sample rows. Fill order data under those headers, then upload.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleDownloadTemplate}
              disabled={Boolean(busy)}
            >
              {busy === 'template' ? (
                <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="mr-2 h-3.5 w-3.5" />
              )}
              Download template
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleExport}
              disabled={Boolean(busy)}
            >
              {busy === 'export' ? (
                <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="mr-2 h-3.5 w-3.5" />
              )}
              Export current orders
            </Button>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-3">
          <div>
            <p className="text-sm font-medium">2. How to fill the columns</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Keep the header row exactly as downloaded. One order per row.
            </p>
            <div className="mt-3 overflow-hidden rounded-lg border border-border/70">
              <table className="w-full text-left text-xs">
                <thead className="bg-muted/50 text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 font-medium">Column</th>
                    <th className="px-3 py-2 font-medium">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {[
                    ['branch_code', 'Preferred. 2-digit code (01, 02…). Blank uses selected admin branch.'],
                    ['customer_name', 'Optional. Use Walk-in for guest orders. Creates/links customer when email or phone is set.'],
                    ['customer_email', 'Optional. Required with phone for saving a customer (unless Walk-in).'],
                    ['customer_phone', 'Optional. Required with email for saving a customer (unless Walk-in).'],
                    ['items', 'Required. Name:qty:price e.g. Burger:2:500|Fries:1:200. Price is required per item.'],
                    ['status', 'Optional. Blank = delivered. Also: pending, confirmed, preparing, rejected, cancelled.'],
                    ['payment_method', 'Optional. cash / card / online — stored in notes.'],
                    ['delivery_type', 'Optional. Blank = pickup (no delivery fee). Use delivery only when needed.'],
                    ['shipping_fee', 'Optional. Only charged if you enter a number. Blank never invents ₹100.'],
                    ['notes', 'Optional. Free text.'],
                    ['created_at', 'Optional. Order date/time. Blank = now.'],
                    ['source', 'Optional. admin (default) or website.'],
                    ['branch_name', 'Optional fallback if branch_code is blank.'],
                  ].map(([col, detail]) => (
                    <tr key={col}>
                      <td className="px-3 py-2 font-medium text-foreground whitespace-nowrap">{col}</td>
                      <td className="px-3 py-2 text-muted-foreground">{detail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="mt-3 space-y-1 text-xs text-muted-foreground list-disc pl-4">
              <li>Export / import respect the branch selected in the admin header.</li>
              <li>Blank status → delivered. Blank delivery_type → pickup (no auto delivery fee).</li>
              <li>Blank shipping_fee never adds the catalog delivery amount (e.g. ₹100).</li>
              <li>See the Examples sheet in the template for multi-scenario sample rows.</li>
              <li>Import only reads the Orders sheet (Examples is guidance only).</li>
            </ul>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-3">
          <div>
            <p className="text-sm font-medium">3. Upload filled Excel</p>
            <p className="text-xs text-muted-foreground mt-1">Accepts .xlsx files up to 8MB.</p>
          </div>
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
            className="block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-primary-foreground hover:file:opacity-90"
            onChange={(e) => {
              setFile(e.target.files?.[0] || null)
              setResult(null)
            }}
          />
          {file ? (
            <p className="text-xs text-muted-foreground">
              Selected: <span className="font-medium text-foreground">{file.name}</span>
            </p>
          ) : null}
        </div>

        {result ? (
          <div className="rounded-xl border border-border p-4 space-y-3">
            <p className="text-sm font-medium">Import result</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
              <div className="rounded-lg bg-muted/40 p-2">
                <div className="text-lg font-semibold">{result.summary?.total || 0}</div>
                <div className="text-[11px] text-muted-foreground">Processed</div>
              </div>
              <div className="rounded-lg bg-muted/40 p-2">
                <div className="text-lg font-semibold text-emerald-600 dark:text-emerald-400">
                  {result.summary?.created || 0}
                </div>
                <div className="text-[11px] text-muted-foreground">Created</div>
              </div>
              <div className="rounded-lg bg-muted/40 p-2">
                <div className="text-lg font-semibold">
                  {result.summary?.relationsCreated || 0}
                </div>
                <div className="text-[11px] text-muted-foreground">New products</div>
              </div>
              <div className="rounded-lg bg-muted/40 p-2">
                <div className="text-lg font-semibold text-destructive">
                  {result.summary?.failed || 0}
                </div>
                <div className="text-[11px] text-muted-foreground">Failed</div>
              </div>
            </div>
            {result.createdRelations?.products?.length ? (
              <div className="rounded-lg border border-border/70 bg-muted/20 p-3 text-xs text-muted-foreground">
                New products:{' '}
                <span className="text-foreground">
                  {result.createdRelations.products.map((p) => p.name).join(', ')}
                </span>
              </div>
            ) : null}
            {result.errors?.length ? (
              <div className="max-h-40 overflow-y-auto rounded-lg border border-border/70 bg-muted/20 p-3 space-y-1">
                {result.errors.slice(0, 40).map((err) => (
                  <p key={`${err.row}-${err.message}`} className="text-xs text-muted-foreground">
                    Row {err.row}: <span className="text-foreground">{err.message}</span>
                  </p>
                ))}
                {result.errors.length > 40 ? (
                  <p className="text-xs text-muted-foreground">
                    …and {result.errors.length - 40} more
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </FormDialog>
  )
}
