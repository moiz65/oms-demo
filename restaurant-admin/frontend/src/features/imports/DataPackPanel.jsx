import { useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Download, Loader2, Search, Sparkles, Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  applySmartMapDataPackExcel,
  downloadDataPackTemplate,
  exportDataPackExcel,
  importDataPackExcel,
  previewDataPackExcel,
  smartMapDataPackExcel,
} from '@/lib/api'

/**
 * Primary migrate UI: linked Products + Orders pack with dry-run + unknown-product assist.
 */
export function DataPackPanel({
  token,
  branchId,
  branchLabel,
  onImported,
}) {
  const inputRef = useRef(null)
  const mapInputRef = useRef(null)
  const [file, setFile] = useState(null)
  const [updateExisting, setUpdateExisting] = useState(false)
  const [createMissing, setCreateMissing] = useState(false)
  const [busy, setBusy] = useState('')
  const [result, setResult] = useState(null)
  const [preview, setPreview] = useState(null)
  const [productMap, setProductMap] = useState({}) // unknownName -> catalog name or ''
  const [smartMap, setSmartMap] = useState(null)

  const unknownList = preview?.orders?.unknownProducts || []
  const unresolvedUnknowns = useMemo(
    () =>
      unknownList.filter((u) => {
        if (createMissing) return false
        const mapped = productMap[u.name]
        return !mapped
      }),
    [unknownList, productMap, createMissing],
  )

  const productNameMapPayload = useMemo(() => {
    const out = {}
    Object.entries(productMap).forEach(([from, to]) => {
      if (to) out[from] = to
    })
    return out
  }, [productMap])

  const resetPreviewState = () => {
    setPreview(null)
    setProductMap({})
    setResult(null)
    setSmartMap(null)
  }

  const handleDownload = async () => {
    if (!token) return
    setBusy('template')
    try {
      await downloadDataPackTemplate(token, { branchId, seedProducts: true })
      toast.success('Data pack downloaded')
    } catch (err) {
      toast.error(err.message || 'Failed to download data pack')
    } finally {
      setBusy('')
    }
  }

  const handleExport = async () => {
    if (!token) return
    setBusy('export')
    try {
      await exportDataPackExcel(token, { branchId })
      toast.success(
        branchId && branchId !== 'all'
          ? `Live pack exported for ${branchLabel || 'selected branch'}`
          : 'Live pack exported for all branches',
      )
    } catch (err) {
      toast.error(err.message || 'Failed to export data pack')
    } finally {
      setBusy('')
    }
  }

  const runPreview = async (selectedFile = file, mapOverride) => {
    if (!token || !selectedFile) {
      toast.error('Choose an Excel file first')
      return
    }
    setBusy('preview')
    setResult(null)
    try {
      const data = await previewDataPackExcel(token, selectedFile, {
        branchId,
        productNameMap: mapOverride ?? productNameMapPayload,
      })
      setPreview(data)
      setProductMap((prev) => {
        const next = { ...prev }
        for (const u of data?.orders?.unknownProducts || []) {
          if (next[u.name] == null) next[u.name] = u.suggestions?.[0] || ''
        }
        return next
      })
      const unknowns = data?.orders?.unknownProducts?.length || 0
      toast.success(
        unknowns
          ? `Preview ready — ${unknowns} unknown product name(s) to resolve`
          : 'Preview ready — looks good to import',
      )
    } catch (err) {
      toast.error(err.message || 'Preview failed')
    } finally {
      setBusy('')
    }
  }

  const handleImport = async () => {
    if (!token || !file) {
      toast.error('Choose a data pack Excel file first')
      return
    }
    if (unresolvedUnknowns.length) {
      toast.error(
        `Resolve ${unresolvedUnknowns.length} unknown product(s) or enable Create missing products`,
      )
      return
    }
    setBusy('import')
    setResult(null)
    try {
      const data = await importDataPackExcel(token, file, {
        updateExisting,
        branchId,
        createMissingProducts: createMissing,
        productNameMap: productNameMapPayload,
      })
      setResult(data)
      const pCreated = data?.products?.summary?.created || 0
      const pUpdated = data?.products?.summary?.updated || 0
      const oCreated = data?.orders?.summary?.created || 0
      const failed =
        (data?.products?.summary?.failed || 0) + (data?.orders?.summary?.failed || 0)
      if (pCreated || pUpdated || oCreated) {
        toast.success(
          `Imported: ${pCreated + pUpdated} product row(s), ${oCreated} order(s)${
            failed ? `, ${failed} failed` : ''
          }`,
        )
        onImported?.(data)
      } else if (failed) {
        toast.error(`Import finished with ${failed} failed row(s)`)
      } else {
        toast.message('No product or order rows imported')
      }
    } catch (err) {
      toast.error(err.message || 'Data pack import failed')
    } finally {
      setBusy('')
    }
  }

  const handleSmartMapSuggest = async (selected) => {
    if (!token || !selected) return
    setBusy('smart-map')
    setSmartMap(null)
    try {
      const data = await smartMapDataPackExcel(token, selected, { useGemini: true })
      setSmartMap(data)
      toast.success(
        data.geminiConfigured
          ? 'Column map suggested (Gemini + heuristics)'
          : 'Column map suggested (heuristics — set GEMINI_API_KEY for AI)',
      )
    } catch (err) {
      toast.error(err.message || 'Smart map failed')
    } finally {
      setBusy('')
    }
  }

  const handleSmartMapApply = async (selected) => {
    if (!token || !selected) return
    setBusy('smart-apply')
    try {
      const sheetMappings = (smartMap?.sheets || []).map((s) => ({
        sheetName: s.sheetName,
        kind: s.kind,
        mapping: s.mapping,
      }))
      const mappedFile = await applySmartMapDataPackExcel(token, selected, {
        useGemini: true,
        branchId,
        sheetMappings: sheetMappings.length ? sheetMappings : undefined,
      })
      setFile(mappedFile)
      resetPreviewState()
      toast.success('Mapped pack downloaded — running preview…')
      await runPreview(mappedFile, {})
    } catch (err) {
      toast.error(err.message || 'Smart map apply failed')
    } finally {
      setBusy('')
      if (mapInputRef.current) mapInputRef.current.value = ''
    }
  }

  return (
    <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 space-y-4">
      <div>
        <p className="text-sm font-medium">Migrate with data pack (recommended)</p>
        <p className="text-xs text-muted-foreground mt-1">
          One linked workbook: Products + Orders. Preview first, fix unknown products, then import
          (products run before orders).
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={handleDownload} disabled={Boolean(busy)}>
          {busy === 'template' ? (
            <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
          ) : (
            <Download className="mr-2 h-3.5 w-3.5" />
          )}
          Download pack
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={handleExport} disabled={Boolean(busy)}>
          {busy === 'export' ? (
            <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
          ) : (
            <Download className="mr-2 h-3.5 w-3.5" />
          )}
          Export live
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => mapInputRef.current?.click()}
          disabled={Boolean(busy)}
        >
          {busy === 'smart-map' || busy === 'smart-apply' ? (
            <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
          ) : (
            <Sparkles className="mr-2 h-3.5 w-3.5" />
          )}
          Smart map messy file
        </Button>
        <input
          ref={mapInputRef}
          type="file"
          accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
          className="hidden"
          onChange={async (e) => {
            const selected = e.target.files?.[0]
            if (!selected) return
            await handleSmartMapSuggest(selected)
            // Keep file around for Apply via smartMap + re-pick; store on input dataset
            mapInputRef.current._lastFile = selected
          }}
        />
      </div>

      {smartMap ? (
        <div className="rounded-lg border border-border/70 bg-background/60 p-3 space-y-2 text-xs">
          <p className="font-medium text-sm">
            Smart map{' '}
            <span className="font-normal text-muted-foreground">
              ({smartMap.geminiConfigured ? 'Gemini available' : 'heuristics only'})
            </span>
          </p>
          {(smartMap.sheets || []).map((sheet) => (
            <div key={sheet.sheetName}>
              <p className="font-medium">
                {sheet.sheetName}{' '}
                <span className="text-muted-foreground font-normal">
                  · {sheet.kind} · {sheet.source}
                </span>
              </p>
              <ul className="mt-1 grid gap-0.5 sm:grid-cols-2">
                {Object.entries(sheet.mapping || {})
                  .filter(([, v]) => v)
                  .slice(0, 8)
                  .map(([target, header]) => (
                    <li key={target}>
                      <span className="text-muted-foreground">{target}</span> → {header}
                    </li>
                  ))}
              </ul>
            </div>
          ))}
          <Button
            type="button"
            size="sm"
            onClick={() => {
              const selected = mapInputRef.current?._lastFile
              if (!selected) {
                toast.error('Re-select the messy file, then Apply')
                mapInputRef.current?.click()
                return
              }
              handleSmartMapApply(selected)
            }}
            disabled={Boolean(busy)}
          >
            {busy === 'smart-apply' ? (
              <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="mr-2 h-3.5 w-3.5" />
            )}
            Apply map → download official pack
          </Button>
        </div>
      ) : null}

      <div className="space-y-2">
        <input
          ref={inputRef}
          type="file"
          accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
          className="block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-primary-foreground hover:file:opacity-90"
          onChange={(e) => {
            setFile(e.target.files?.[0] || null)
            resetPreviewState()
          }}
        />
        {file ? (
          <p className="text-xs text-muted-foreground">
            Selected: <span className="font-medium text-foreground">{file.name}</span>
          </p>
        ) : null}

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => runPreview()}
            disabled={!file || Boolean(busy)}
          >
            {busy === 'preview' ? (
              <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
            ) : (
              <Search className="mr-2 h-3.5 w-3.5" />
            )}
            Preview (dry run)
          </Button>
          <Button type="button" size="sm" onClick={handleImport} disabled={!file || Boolean(busy)}>
            {busy === 'import' ? (
              <>
                <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                Importing…
              </>
            ) : (
              <>
                <Upload className="mr-2 h-3.5 w-3.5" />
                Confirm import
              </>
            )}
          </Button>
        </div>

        <label className="flex items-start gap-2 text-sm">
          <Checkbox
            checked={updateExisting}
            onCheckedChange={(v) => setUpdateExisting(Boolean(v))}
            className="mt-0.5"
          />
          <span>
            <span className="font-medium">Update existing products</span>
            <span className="block text-xs text-muted-foreground">
              Match by product name + branch before creating orders.
            </span>
          </span>
        </label>
        <label className="flex items-start gap-2 text-sm">
          <Checkbox
            checked={createMissing}
            onCheckedChange={(v) => setCreateMissing(Boolean(v))}
            className="mt-0.5"
          />
          <span>
            <span className="font-medium">Create missing products</span>
            <span className="block text-xs text-muted-foreground">
              Auto-create unknown order product names (uses unit_price when present).
            </span>
          </span>
        </label>
      </div>

      {preview ? (
        <div className="rounded-lg border border-border/70 bg-background/60 p-3 space-y-3 text-xs">
          <p className="font-medium text-sm">Preview</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
            <div className="rounded-md bg-muted/40 p-2">
              <div className="text-base font-semibold">{preview.products?.rows || 0}</div>
              <div className="text-[11px] text-muted-foreground">Product rows</div>
            </div>
            <div className="rounded-md bg-muted/40 p-2">
              <div className="text-base font-semibold">{preview.orders?.orderGroups || 0}</div>
              <div className="text-[11px] text-muted-foreground">Order groups</div>
            </div>
            <div className="rounded-md bg-muted/40 p-2">
              <div className="text-base font-semibold">{preview.orders?.lineRows || 0}</div>
              <div className="text-[11px] text-muted-foreground">Line items</div>
            </div>
            <div className="rounded-md bg-muted/40 p-2">
              <div
                className={`text-base font-semibold ${
                  unresolvedUnknowns.length ? 'text-destructive' : ''
                }`}
              >
                {unresolvedUnknowns.length}
              </div>
              <div className="text-[11px] text-muted-foreground">Unresolved names</div>
            </div>
          </div>

          {(preview.recommendations || []).length ? (
            <ul className="list-disc pl-4 text-muted-foreground space-y-0.5">
              {preview.recommendations.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          ) : null}

          {unknownList.length ? (
            <div className="space-y-2">
              <p className="font-medium text-foreground">Unknown products — map or create</p>
              <div className="max-h-48 overflow-auto space-y-2">
                {unknownList.map((u) => (
                  <div
                    key={u.name}
                    className="flex flex-col gap-1 rounded-md border border-border/60 p-2 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-foreground truncate">{u.name}</p>
                      <p className="text-[11px] text-muted-foreground">
                        Rows {u.rows?.slice(0, 8).join(', ')}
                        {u.rows?.length > 8 ? '…' : ''}
                        {u.sampleUnitPrice != null ? ` · sample price ${u.sampleUnitPrice}` : ''}
                      </p>
                    </div>
                    <select
                      className="h-8 max-w-full rounded-md border border-input bg-background px-2 text-xs sm:max-w-[220px]"
                      value={productMap[u.name] || ''}
                      onChange={(e) =>
                        setProductMap((prev) => ({ ...prev, [u.name]: e.target.value }))
                      }
                      disabled={createMissing}
                    >
                      <option value="">
                        {createMissing ? 'Will create new product' : '— Map to catalog —'}
                      </option>
                      {(u.suggestions || []).map((s) => (
                        <option key={`s-${s}`} value={s}>
                          Suggested: {s}
                        </option>
                      ))}
                      {(preview.orders?.catalogProductNames || [])
                        .filter((n) => !(u.suggestions || []).includes(n))
                        .slice(0, 200)
                        .map((n) => (
                          <option key={n} value={n}>
                            {n}
                          </option>
                        ))}
                    </select>
                  </div>
                ))}
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => runPreview(file, productNameMapPayload)}
                disabled={Boolean(busy)}
              >
                Re-check with mappings
              </Button>
            </div>
          ) : (
            <p className="text-muted-foreground">No unknown product names detected.</p>
          )}

          {(preview.orders?.issues || []).length ? (
            <div className="text-destructive space-y-1">
              <p className="font-medium">Issues</p>
              {preview.orders.issues.slice(0, 8).map((issue, idx) => (
                <p key={idx}>
                  {issue.row || issue.rows?.join(',') || '—'}: {issue.message}
                </p>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {result ? (
        <div className="rounded-lg border border-border/70 bg-background/60 p-3 space-y-2 text-xs">
          <p className="font-medium text-sm">Import result</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
            <div className="rounded-md bg-muted/40 p-2">
              <div className="text-base font-semibold">
                {(result.products?.summary?.created || 0) +
                  (result.products?.summary?.updated || 0)}
              </div>
              <div className="text-[11px] text-muted-foreground">Products ok</div>
            </div>
            <div className="rounded-md bg-muted/40 p-2">
              <div className="text-base font-semibold text-emerald-600 dark:text-emerald-400">
                {result.orders?.summary?.created || 0}
              </div>
              <div className="text-[11px] text-muted-foreground">Orders created</div>
            </div>
            <div className="rounded-md bg-muted/40 p-2">
              <div className="text-base font-semibold text-destructive">
                {result.products?.summary?.failed || 0}
              </div>
              <div className="text-[11px] text-muted-foreground">Product fails</div>
            </div>
            <div className="rounded-md bg-muted/40 p-2">
              <div className="text-base font-semibold text-destructive">
                {result.orders?.summary?.failed || 0}
              </div>
              <div className="text-[11px] text-muted-foreground">Order fails</div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
