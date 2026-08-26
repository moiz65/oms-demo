import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useAppSelector } from '@/store/hooks'
import {
  selectActiveBranches,
  selectIsAllBranches,
  selectSelectedBranchId,
} from '@/store/selectors'
import { ALL_BRANCHES } from '@/lib/branches'

export const BRANCH_SCOPE_ALL = ALL_BRANCHES

/** Default scope when opening a create form. */
export function defaultBranchScopeValue() {
  // Read via hooks in the form; this helper is for non-hook defaults only.
  return BRANCH_SCOPE_ALL
}

export function useDefaultBranchScope() {
  const selected = useAppSelector(selectSelectedBranchId)
  const allMode = useAppSelector(selectIsAllBranches)
  return allMode ? BRANCH_SCOPE_ALL : selected
}

/** Convert form value → API branchId (null = all branches). */
export function branchScopeToApi(value) {
  if (!value || value === BRANCH_SCOPE_ALL) return null
  return value
}

/** Convert stored branchId → form select value. */
export function branchScopeFromRecord(branchId) {
  return branchId || BRANCH_SCOPE_ALL
}

export function BranchScopeField({ value, onChange, disabled = false }) {
  const branches = useAppSelector(selectActiveBranches)

  return (
    <div className="grid gap-2">
      <Label>Branch</Label>
      <Select
        value={value || BRANCH_SCOPE_ALL}
        onValueChange={onChange}
        disabled={disabled}
      >
        <SelectTrigger>
          <SelectValue placeholder="Select branch" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={BRANCH_SCOPE_ALL}>All branches</SelectItem>
          {branches.map((b) => (
            <SelectItem key={b.id} value={b.id}>
              {b.name}
              {b.isPrimary ? ' (primary)' : ''}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <p className="text-xs text-muted-foreground">
        All branches shows this item everywhere. Selected branch limits it to that location.
      </p>
    </div>
  )
}
