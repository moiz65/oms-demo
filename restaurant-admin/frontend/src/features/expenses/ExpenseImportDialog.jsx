import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { Download, FileSpreadsheet, Loader2, Upload } from 'lucide-react'
import { FormDialog } from '@/components/shared/FormDialog'
import { Button } from '@/components/ui/button'
import {
  downloadExpenseImportTemplate,
  exportExpensesExcel,
  importExpensesExcel,
} from '@/lib/api'

export function ExpenseImportDialog({
  open,
  onOpenChange,
  token,
  branchId,
  exportFilters = {},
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

  const handleTemplate = async () => {
    if (!token) return
    setBusy('template')
    try {
      await downloadExpenseImportTemplate(token)
      toast.success('Expense template downloaded')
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
      await exportExpensesExcel(token, { branchId, ...exportFilters })
      toast.success('Expenses exported (current filters applied)')
    } catch (err) {
      toast.error(err.message || 'Export failed')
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
      const data = await importExpensesExcel(token, file, { branchId })
      setResult(data)
      const created = data?.summary?.created || 0
      const failed = data?.summary?.failed || 0
      if (created) {
        toast.success(`Imported ${created} expense(s)${failed ? `, ${failed} failed` : ''}`)
        onImported?.(data)
      } else if (failed) {
        toast.error(`Import finished with ${failed} failed row(s)`)
      } else {
        toast.message('No expense rows found')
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
      title="Import / export expenses"
      description="Excel template uses current filter scope on export. Import creates categories when missing."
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
      <div className="space-y-4">
        <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-3">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 grid h-9 w-9 place-items-center rounded-lg bg-primary/10 text-primary">
              <FileSpreadsheet className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">Template & filtered export</p>
              <p className="text-xs text-muted-foreground mt-1">
                Columns: title, amount, expense_date, category_name, payment_method, branch_code,
                notes.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={handleTemplate} disabled={Boolean(busy)}>
              {busy === 'template' ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : <Download className="mr-2 h-3.5 w-3.5" />}
              Download template
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={handleExport} disabled={Boolean(busy)}>
              {busy === 'export' ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : <Download className="mr-2 h-3.5 w-3.5" />}
              Export with filters
            </Button>
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-sm font-medium">Upload filled Excel</p>
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
            className="block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-primary-foreground"
            onChange={(e) => {
              setFile(e.target.files?.[0] || null)
              setResult(null)
            }}
          />
        </div>

        {result ? (
          <div className="rounded-lg border border-border p-3 text-xs space-y-2">
            <p className="font-medium text-sm">Result</p>
            <p>
              Created {result.summary?.created || 0} · Failed {result.summary?.failed || 0}
              {result.summary?.categoriesCreated
                ? ` · New categories ${result.summary.categoriesCreated}`
                : ''}
            </p>
            {result.errors?.length ? (
              <div className="max-h-28 overflow-auto space-y-1 text-muted-foreground">
                {result.errors.slice(0, 20).map((err) => (
                  <p key={`${err.row}-${err.message}`}>
                    Row {err.row}: <span className="text-foreground">{err.message}</span>
                  </p>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </FormDialog>
  )
}
