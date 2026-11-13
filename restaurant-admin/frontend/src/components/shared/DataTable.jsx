import { useState } from 'react'
import { toast } from 'sonner'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { BulkStatusToolbar } from '@/components/shared/BulkStatusToolbar'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { settleConcurrent } from '@/lib/bulkUpdates'
import { Search, ChevronLeft, ChevronRight } from 'lucide-react'

export function DataTable({
  data = [],
  columns = [],
  searchKey,
  searchPlaceholder = 'Search...',
  pageSize = 10,
  emptyMessage = 'No data found.',
  bulkStatusOptions,
  onBulkStatusChange,
  bulkStatusCanSelect,
  onBulkDelete,
  bulkDeleteCanSelect,
}) {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [selectedIds, setSelectedIds] = useState(() => new Set())
  const [bulkStatus, setBulkStatus] = useState('')
  const [bulkBusy, setBulkBusy] = useState(false)
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false)

  const filtered = searchKey
    ? data.filter((row) =>
        String(row[searchKey] ?? '').toLowerCase().includes(search.toLowerCase())
      )
    : data

  const canBulkEdit = Array.isArray(bulkStatusOptions) &&
    bulkStatusOptions.length > 0 &&
    typeof onBulkStatusChange === 'function'
  const canBulkDelete = typeof onBulkDelete === 'function'
  const canBulkSelectRow = (row) =>
    (!canBulkEdit || bulkStatusCanSelect?.(row) !== false) &&
    (!canBulkDelete || bulkDeleteCanSelect?.(row) !== false)
  const selectableFiltered = canBulkEdit || canBulkDelete
    ? filtered.filter(canBulkSelectRow)
    : []
  const selectedRows = filtered.filter(
    (row) => selectedIds.has(row.id) && canBulkSelectRow(row),
  )
  const allFilteredSelected =
    selectableFiltered.length > 0 &&
    selectableFiltered.every((row) => selectedIds.has(row.id))
  const someFilteredSelected =
    selectableFiltered.some((row) => selectedIds.has(row.id)) && !allFilteredSelected
  const visibleColumns = canBulkEdit || canBulkDelete
    ? [
        {
          key: '__bulk_select__',
          header: (
            <Checkbox
              aria-label="Select all filtered rows"
              checked={allFilteredSelected ? true : someFilteredSelected ? 'indeterminate' : false}
              disabled={bulkBusy || selectableFiltered.length === 0}
              onCheckedChange={(checked) => {
                setSelectedIds((current) => {
                  const next = new Set(current)
                  for (const row of selectableFiltered) {
                    if (checked) next.add(row.id)
                    else next.delete(row.id)
                  }
                  return next
                })
              }}
            />
          ),
          render: (row) => (
            <Checkbox
              aria-label={`Select ${row.name || row.title || row.code || row.id}`}
              checked={selectedIds.has(row.id)}
              disabled={bulkBusy || !canBulkSelectRow(row)}
              onCheckedChange={(checked) => {
                setSelectedIds((current) => {
                  const next = new Set(current)
                  if (checked) next.add(row.id)
                  else next.delete(row.id)
                  return next
                })
              }}
            />
          ),
        },
        ...columns,
      ]
    : columns

  const totalPages = Math.ceil(filtered.length / pageSize) || 1
  const paginated = filtered.slice(page * pageSize, (page + 1) * pageSize)

  const applyBulkStatus = async () => {
    if (!bulkStatus || selectedRows.length === 0) return
    setBulkBusy(true)
    const results = await settleConcurrent(
      selectedRows,
      (row) => onBulkStatusChange(row, bulkStatus),
    )
    const succeededIds = new Set(
      selectedRows
        .filter((_, index) => results[index].status === 'fulfilled')
        .map((row) => row.id),
    )
    const failures = results.filter((result) => result.status === 'rejected')
    setSelectedIds((current) => new Set([...current].filter((id) => !succeededIds.has(id))))
    if (succeededIds.size > 0) {
      toast.success(`Updated ${succeededIds.size} row${succeededIds.size === 1 ? '' : 's'}`)
    }
    if (failures.length > 0) {
      const firstError = failures.find((result) => result.reason)?.reason
      toast.error(
        firstError?.message
          ? `Failed to update ${failures.length} row${failures.length === 1 ? '' : 's'}: ${firstError.message}`
          : `Failed to update ${failures.length} row${failures.length === 1 ? '' : 's'}`,
      )
    }
    setBulkBusy(false)
  }

  const applyBulkDelete = async () => {
    if (selectedRows.length === 0) return
    setBulkBusy(true)
    const results = await settleConcurrent(selectedRows, onBulkDelete)
    const succeededIds = new Set(
      selectedRows
        .filter((_, index) => results[index].status === 'fulfilled')
        .map((row) => row.id),
    )
    const failures = results.filter((result) => result.status === 'rejected')
    setSelectedIds((current) => new Set([...current].filter((id) => !succeededIds.has(id))))
    if (succeededIds.size > 0) {
      toast.success(`Deleted ${succeededIds.size} row${succeededIds.size === 1 ? '' : 's'}`)
    }
    if (failures.length > 0) {
      const firstError = failures.find((result) => result.reason)?.reason
      toast.error(
        firstError?.message
          ? `Failed to delete ${failures.length} row${failures.length === 1 ? '' : 's'}: ${firstError.message}`
          : `Failed to delete ${failures.length} row${failures.length === 1 ? '' : 's'}`,
      )
    }
    setBulkBusy(false)
  }

  return (
    <div className="w-full min-w-0 max-w-full space-y-4">
      {searchKey && (
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={searchPlaceholder}
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(0) }}
            className="pl-9"
          />
        </div>
      )}
      <div className="w-full min-w-0 max-w-full rounded-md border overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              {visibleColumns.map((col) => (
                <TableHead key={col.key || col.header}>{col.header}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginated.length === 0 ? (
              <TableRow>
                <TableCell colSpan={visibleColumns.length} className="text-center py-8 text-muted-foreground">
                  {emptyMessage}
                </TableCell>
              </TableRow>
            ) : (
              paginated.map((row, i) => (
                <TableRow key={row.id || i}>
                  {visibleColumns.map((col) => (
                    <TableCell key={col.key || col.header}>
                      {col.render ? col.render(row) : row[col.key]}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      {filtered.length > pageSize && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Showing {page * pageSize + 1}–{Math.min((page + 1) * pageSize, filtered.length)} of {filtered.length}
          </p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(page - 1)}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="outline" size="sm" disabled={page >= totalPages - 1} onClick={() => setPage(page + 1)}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
      {canBulkEdit || canBulkDelete ? (
        <BulkStatusToolbar
          count={selectedRows.length}
          options={canBulkEdit ? bulkStatusOptions : undefined}
          value={bulkStatus}
          onValueChange={setBulkStatus}
          onApply={applyBulkStatus}
          onClear={() => setSelectedIds(new Set())}
          onDelete={canBulkDelete ? () => setBulkDeleteOpen(true) : undefined}
          busy={bulkBusy}
        />
      ) : null}
      <ConfirmDialog
        open={bulkDeleteOpen}
        onOpenChange={setBulkDeleteOpen}
        title="Delete selected rows?"
        description={`This will permanently delete ${selectedRows.length} selected row${selectedRows.length === 1 ? '' : 's'}.`}
        confirmLabel="Delete selected"
        onConfirm={applyBulkDelete}
      />
    </div>
  )
}
