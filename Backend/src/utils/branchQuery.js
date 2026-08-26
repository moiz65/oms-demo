/** Parse optional branchId from query string (?branchId=...). */
export function parseBranchId(query = {}) {
  const id = query.branchId
  if (!id || id === 'all') return null
  return String(id)
}

/**
 * Normalize branch scope from create/update payloads.
 * null / '' / 'all' → all branches (stored as NULL).
 * undefined → leave unchanged (caller decides).
 */
export function parseBranchScope(value) {
  if (value === undefined) return undefined
  if (value === null || value === '' || value === 'all') return null
  return String(value)
}

/**
 * Catalog & marketing rows: NULL branch_id means the item is available on every branch.
 * Exact match only (orders/customers/carts) should not use this.
 */
export function catalogBranchClause(column, branchId, { leading = 'AND' } = {}) {
  if (!branchId) return { sql: '', params: {} }
  return {
    sql: ` ${leading} (${column} = :branchId OR ${column} IS NULL)`,
    params: { branchId },
  }
}
