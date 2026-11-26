import { Loader2, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

export function BulkStatusToolbar({
  count,
  options,
  value,
  onValueChange,
  onApply,
  onClear,
  onDelete,
  busy = false,
}) {
  if (!count) return null

  return (
    <div className="fixed bottom-4 left-1/2 z-50 flex w-[calc(100%-2rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-3 rounded-lg border bg-background/95 p-3 shadow-lg backdrop-blur sm:w-auto sm:max-w-[calc(100vw-2rem)]">
      <span className="text-sm text-muted-foreground">{count} selected</span>
      {options?.length ? (
        <>
          <Select value={value} onValueChange={onValueChange} disabled={busy}>
            <SelectTrigger className="w-44">
              <SelectValue placeholder="Choose status" />
            </SelectTrigger>
            <SelectContent>
              {options.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button size="sm" disabled={busy || !value} onClick={onApply}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Apply
          </Button>
        </>
      ) : null}
      {onDelete ? (
        <Button size="sm" variant="destructive" disabled={busy} onClick={onDelete}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
          Delete
        </Button>
      ) : null}
      <Button variant="outline" size="sm" disabled={busy} onClick={onClear}>
        Clear selection
      </Button>
    </div>
  )
}
