import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { Download, FileSpreadsheet, Loader2, Upload } from 'lucide-react'
import { FormDialog } from '@/components/shared/FormDialog'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import {
  downloadProductImportTemplate,
  exportProductsExcel,
  importProductsExcel,
} from '@/lib/api'
import { DataPackPanel } from '@/features/imports/DataPackPanel'

export function ProductImportDialog({
  open,
  onOpenChange,
  token,
  branchId,
  branchLabel,
  onImported,
}) {
  const inputRef = useRef(null)
  const [file, setFile] = useState(null)
  const [updateExisting, setUpdateExisting] = useState(false)
  const [busy, setBusy] = useState('')
  const [result, setResult] = useState(null)

  const reset = () => {
    setFile(null)
    setUpdateExisting(false)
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
      await downloadProductImportTemplate(token)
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
      await exportProductsExcel(token, { branchId })
      toast.success(
        branchId && branchId !== 'all'
          ? `Products exported for ${branchLabel || 'selected branch'}`
          : 'Products exported for all branches',
      )
    } catch (err) {
      toast.error(err.message || 'Failed to export products')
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
      const data = await importProductsExcel(token, file, { updateExisting, branchId })
      setResult(data)
      const created = data?.summary?.created || 0
      const updated = data?.summary?.updated || 0
      const failed = data?.summary?.failed || 0
      if (created || updated) {
        toast.success(
          `Import finished: ${created} created${updated ? `, ${updated} updated` : ''}${
            failed ? `, ${failed} failed` : ''
          }`,
        )
        onImported?.(data)
      } else if (failed) {
        toast.error(`Import finished with ${failed} failed row${failed === 1 ? '' : 's'}`)
      } else {
        toast.message('No product rows found to import')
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
      title="Import products from Excel"
      description={
        branchId && branchId !== 'all'
          ? `Scoped to ${branchLabel || 'selected branch'}. Rows without branch_code use this branch.`
          : 'All Branches mode. Set branch_code on each row, or leave blank for every branch.'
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
        <DataPackPanel
          token={token}
          branchId={branchId}
          branchLabel={branchLabel}
          onImported={onImported}
        />

        <details className="rounded-xl border border-border bg-muted/10 p-4 group">
          <summary className="cursor-pointer text-sm font-medium list-none flex items-center justify-between">
            Advanced: products-only import
            <span className="text-xs font-normal text-muted-foreground group-open:hidden">Show</span>
            <span className="text-xs font-normal text-muted-foreground hidden group-open:inline">Hide</span>
          </summary>
          <div className="mt-4 space-y-5">
        <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-3">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 grid h-9 w-9 place-items-center rounded-lg bg-primary/10 text-primary">
              <FileSpreadsheet className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">1. Download products-only template</p>
              <p className="text-xs text-muted-foreground mt-1">
                The Excel file has column headers only — no sample rows. Fill your product data
                under those headers, then upload it here.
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
              Export current products
            </Button>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-3">
          <div>
            <p className="text-sm font-medium">2. How to fill the columns</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Keep the header row exactly as downloaded. One product per row.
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
                    ['name', 'Required. Product title.'],
                    ['branch_code', 'Preferred. 2-digit branch code (01, 02…). Blank uses selected admin branch, or all branches.'],
                    ['category_name', 'Optional. Uses existing category, or creates it if missing.'],
                    ['brand_name', 'Optional. Uses existing brand, or creates it if missing.'],
                    ['price', 'Optional. Blank = 0 (never invents another amount).'],
                    ['discounted_price', 'Optional. Sale price; leave blank if none.'],
                    ['stock', 'Optional. Number, or unlimited. Blank = unlimited.'],
                    ['status', 'Optional. active, inactive, or out_of_stock. Blank = active.'],
                    ['description', 'Optional. Short product description.'],
                    ['tag', 'Optional. Badge text, e.g. Offer / Best Seller.'],
                    ['is_featured', 'Optional. yes / no (or true / false / 1 / 0). Blank = no.'],
                    ['sort_order', 'Optional. Menu order number. Blank = 0.'],
                    ['image_url', 'Optional. Public image URL.'],
                    ['tax_code', 'Optional. Blank = no tax. If set, uses/creates that tax code.'],
                    ['tax_mode', 'Optional. inclusive or exclusive. Only applies when tax_code is set.'],
                    ['addon_mode', 'Optional. none, all, or selected. Blank = none.'],
                    ['addon_names', 'Optional. Addon A; Addon B — missing addons are created at price 0.'],
                    ['branch_name', 'Optional fallback if branch_code is blank. all = every branch.'],
                    ['variations', 'Optional. Half:500|Full:900 or Half:500:450|Full:900.'],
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
              <li>Export / import respect the branch currently selected in the admin header.</li>
              <li>Use branch_code (2-digit) so each row maps to the correct branch.</li>
              <li>Blank tax_code never invents tax. Blank price is 0 — not a guessed amount.</li>
              <li>See the Examples sheet in the template for multi-scenario sample rows.</li>
              <li>Import only reads the Products sheet (Examples is guidance only).</li>
            </ul>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-3">
          <div>
            <p className="text-sm font-medium">3. Upload filled Excel</p>
            <p className="text-xs text-muted-foreground mt-1">
              Accepts .xlsx files up to 8MB.
            </p>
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
          <label className="flex items-start gap-2 text-sm">
            <Checkbox
              checked={updateExisting}
              onCheckedChange={(v) => setUpdateExisting(Boolean(v))}
              className="mt-0.5"
            />
            <span>
              <span className="font-medium">Update existing products</span>
              <span className="block text-xs text-muted-foreground">
                Match by product name + branch. If unchecked, every row creates a new product.
              </span>
            </span>
          </label>
        </div>

        {result ? (
          <div className="rounded-xl border border-border p-4 space-y-3">
            <p className="text-sm font-medium">Import result</p>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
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
                <div className="text-lg font-semibold">{result.summary?.updated || 0}</div>
                <div className="text-[11px] text-muted-foreground">Updated</div>
              </div>
              <div className="rounded-lg bg-muted/40 p-2">
                <div className="text-lg font-semibold">
                  {result.summary?.relationsCreated || 0}
                </div>
                <div className="text-[11px] text-muted-foreground">Linked new</div>
              </div>
              <div className="rounded-lg bg-muted/40 p-2">
                <div className="text-lg font-semibold text-destructive">
                  {result.summary?.failed || 0}
                </div>
                <div className="text-[11px] text-muted-foreground">Failed</div>
              </div>
            </div>
            {result.createdRelations &&
            (result.createdRelations.categories?.length ||
              result.createdRelations.brands?.length ||
              result.createdRelations.addons?.length ||
              result.createdRelations.taxCodes?.length) ? (
              <div className="rounded-lg border border-border/70 bg-muted/20 p-3 space-y-1 text-xs text-muted-foreground">
                {result.createdRelations.categories?.length ? (
                  <p>
                    New categories:{' '}
                    <span className="text-foreground">
                      {result.createdRelations.categories.map((c) => c.name).join(', ')}
                    </span>
                  </p>
                ) : null}
                {result.createdRelations.brands?.length ? (
                  <p>
                    New brands:{' '}
                    <span className="text-foreground">
                      {result.createdRelations.brands.map((b) => b.name).join(', ')}
                    </span>
                  </p>
                ) : null}
                {result.createdRelations.addons?.length ? (
                  <p>
                    New addons:{' '}
                    <span className="text-foreground">
                      {result.createdRelations.addons.map((a) => a.name).join(', ')}
                    </span>
                  </p>
                ) : null}
                {result.createdRelations.taxCodes?.length ? (
                  <p>
                    New tax codes:{' '}
                    <span className="text-foreground">
                      {result.createdRelations.taxCodes.map((t) => t.name).join(', ')}
                    </span>
                  </p>
                ) : null}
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
        </details>
      </div>
    </FormDialog>
  )
}
