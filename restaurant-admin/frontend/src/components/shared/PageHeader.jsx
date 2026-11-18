import { Button } from '@/components/ui/button'

export function PageHeader({ title, description, action, actionLabel, onAction }) {
  return (
    <div className="mb-6 flex min-w-0 flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {description && (
          <p className="text-muted-foreground text-sm mt-1">{description}</p>
        )}
      </div>
      {(action || onAction) && (
        <div className="mt-4 min-w-0 max-w-full sm:mt-0">
          {action || (
            <Button onClick={onAction}>{actionLabel}</Button>
          )}
        </div>
      )}
    </div>
  )
}
