# Code Changes Summary - Discount Channel Feature

## File 1: src/database/migrations/039_discount_channel.sql (NEW)
```sql
-- Add channel support to discounts: separate POS and Website discounts
ALTER TABLE discounts
  ADD COLUMN channel VARCHAR(20) NULL DEFAULT 'all' AFTER active,
  ADD INDEX idx_discounts_channel (channel);

-- channel values: 'pos', 'website', 'all' (default for backward compatibility)
```

## File 2: src/models/catalog.model.js (MODIFIED)

### Change 1: Updated mapDiscount function
```javascript
// BEFORE:
export function mapDiscount(row) {
  if (!row) return null
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    value: toNumber(row.value),
    category: row.category ?? 'All',
    active: Boolean(row.active),
    startDate: row.start_date,
    endDate: row.end_date,
    branchId: row.branch_id ?? null,
  }
}

// AFTER:
export function mapDiscount(row) {
  if (!row) return null
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    value: toNumber(row.value),
    category: row.category ?? 'All',
    channel: row.channel ?? 'all',  // ← ADDED
    active: Boolean(row.active),
    startDate: row.start_date,
    endDate: row.end_date,
    branchId: row.branch_id ?? null,
  }
}
```

### Change 2: Updated insertDiscount function
```javascript
// BEFORE:
export async function insertDiscount(data) {
  await pool.query(
    `INSERT INTO discounts (id, name, type, value, category, active, start_date, end_date, branch_id)
     VALUES (:id, :name, :type, :value, :category, :active, :startDate, :endDate, :branchId)`,
    { ...data, branchId: data.branchId ?? null }
  )
  return findDiscountById(data.id)
}

// AFTER:
export async function insertDiscount(data) {
  await pool.query(
    `INSERT INTO discounts (id, name, type, value, category, channel, active, start_date, end_date, branch_id)
     VALUES (:id, :name, :type, :value, :category, :channel, :active, :startDate, :endDate, :branchId)`,
    { ...data, channel: data.channel ?? 'all', branchId: data.branchId ?? null }  // ← ADDED
  )
  return findDiscountById(data.id)
}
```

### Change 3: Updated updateDiscountRecord function
```javascript
// BEFORE:
export async function updateDiscountRecord(id, data) {
  await pool.query(
    `UPDATE discounts
     SET name = :name, type = :type, value = :value, category = :category,
         active = :active, start_date = :startDate, end_date = :endDate, branch_id = :branchId
     WHERE id = :id`,
    { id, ...data, branchId: data.branchId ?? null }
  )
  return findDiscountById(id)
}

// AFTER:
export async function updateDiscountRecord(id, data) {
  await pool.query(
    `UPDATE discounts
     SET name = :name, type = :type, value = :value, category = :category,
         channel = :channel, active = :active, start_date = :startDate, end_date = :endDate, branch_id = :branchId
     WHERE id = :id`,
    { id, ...data, channel: data.channel ?? 'all', branchId: data.branchId ?? null }  // ← ADDED
  )
  return findDiscountById(id)
}
```

## File 3: src/services/catalog.service.js (MODIFIED)

### Change 1: Updated createDiscount function
```javascript
// BEFORE:
export async function createDiscount(body) {
  return catalog.insertDiscount({
    id: body.id || newId('disc'),
    name: requireString(body.name, 'name'),
    type: body.type === 'fixed' ? 'fixed' : 'percentage',
    value: Number(body.value ?? 0),
    category: body.category || 'All',
    active: body.active === false ? 0 : 1,
    startDate: normalizeDateTime(body.startDate),
    endDate: normalizeDateTime(body.endDate),
    branchId: resolveBranchId(body),
  })
}

// AFTER:
export async function createDiscount(body) {
  return catalog.insertDiscount({
    id: body.id || newId('disc'),
    name: requireString(body.name, 'name'),
    type: body.type === 'fixed' ? 'fixed' : 'percentage',
    value: Number(body.value ?? 0),
    category: body.category || 'All',
    channel: body.channel || 'all',  // ← ADDED
    active: body.active === false ? 0 : 1,
    startDate: normalizeDateTime(body.startDate),
    endDate: normalizeDateTime(body.endDate),
    branchId: resolveBranchId(body),
  })
}
```

### Change 2: Updated updateDiscount function
```javascript
// BEFORE:
export async function updateDiscount(id, body) {
  const existing = await catalog.findDiscountById(id)
  if (!existing) throw new ApiError(404, 'Discount not found')
  return catalog.updateDiscountRecord(id, {
    name: requireString(body.name ?? existing.name, 'name'),
    type: body.type ?? existing.type,
    value: Number(body.value ?? existing.value),
    category: body.category ?? existing.category,
    active: body.active === false ? 0 : body.active === true ? 1 : existing.active ? 1 : 0,
    startDate: body.startDate !== undefined ? normalizeDateTime(body.startDate) : existing.startDate,
    endDate: body.endDate !== undefined ? normalizeDateTime(body.endDate) : existing.endDate,
    branchId: resolveBranchId(body, existing),
  })
}

// AFTER:
export async function updateDiscount(id, body) {
  const existing = await catalog.findDiscountById(id)
  if (!existing) throw new ApiError(404, 'Discount not found')
  return catalog.updateDiscountRecord(id, {
    name: requireString(body.name ?? existing.name, 'name'),
    type: body.type ?? existing.type,
    value: Number(body.value ?? existing.value),
    category: body.category ?? existing.category,
    channel: body.channel ?? existing.channel,  // ← ADDED
    active: body.active === false ? 0 : body.active === true ? 1 : existing.active ? 1 : 0,
    startDate: body.startDate !== undefined ? normalizeDateTime(body.startDate) : existing.startDate,
    endDate: body.endDate !== undefined ? normalizeDateTime(body.endDate) : existing.endDate,
    branchId: resolveBranchId(body, existing),
  })
}
```

## File 4: src/features/marketing/DiscountsPage.jsx (MODIFIED)

### Change 1: Updated emptyForm
```javascript
// BEFORE:
const emptyForm = {
  name: '',
  type: 'percentage',
  value: '',
  categories: [ALL],
  active: true,
  startDate: '',
  endDate: '',
  branchScope: 'all',
}

// AFTER:
const emptyForm = {
  name: '',
  type: 'percentage',
  value: '',
  categories: [ALL],
  channel: 'all',  // ← ADDED
  active: true,
  startDate: '',
  endDate: '',
  branchScope: 'all',
}
```

### Change 2: Updated openEdit function
```javascript
// BEFORE:
const openEdit = (d) => {
  setEditing(d)
  setForm({
    name: d.name,
    type: d.type,
    value: String(d.value),
    categories: parseDiscountCategories(d.category),
    active: d.active,
    startDate: d.startDate ? String(d.startDate).slice(0, 10) : '',
    endDate: d.endDate ? String(d.endDate).slice(0, 10) : '',
    branchScope: branchScopeFromRecord(d.branchId),
  })
  setOpen(true)
}

// AFTER:
const openEdit = (d) => {
  setEditing(d)
  setForm({
    name: d.name,
    type: d.type,
    value: String(d.value),
    categories: parseDiscountCategories(d.category),
    channel: d.channel || 'all',  // ← ADDED
    active: d.active,
    startDate: d.startDate ? String(d.startDate).slice(0, 10) : '',
    endDate: d.endDate ? String(d.endDate).slice(0, 10) : '',
    branchScope: branchScopeFromRecord(d.branchId),
  })
  setOpen(true)
}
```

### Change 3: Updated handleSave function
```javascript
// BEFORE (payload section):
const payload = {
  name: form.name.trim(),
  type: form.type,
  value: parseFloat(form.value) || 0,
  category: serializeDiscountCategories(form.categories),
  active: form.active,
  startDate: form.startDate ? new Date(form.startDate).toISOString() : null,
  endDate: form.endDate ? new Date(`${form.endDate}T23:59:59`).toISOString() : null,
  branchId: branchScopeToApi(form.branchScope),
}

// AFTER (payload section):
const payload = {
  name: form.name.trim(),
  type: form.type,
  value: parseFloat(form.value) || 0,
  category: serializeDiscountCategories(form.categories),
  channel: form.channel || 'all',  // ← ADDED
  active: form.active,
  startDate: form.startDate ? new Date(form.startDate).toISOString() : null,
  endDate: form.endDate ? new Date(`${form.endDate}T23:59:59`).toISOString() : null,
  branchId: branchScopeToApi(form.branchScope),
}
```

### Change 4: Updated columns array
```javascript
// ADDED new column to columns array:
{
  header: 'Channel',
  render: (r) => {
    const channel = r.channel || 'all'
    const labels = { pos: 'POS', website: 'Website', all: 'All Channels' }
    return labels[channel] || channel
  },
},
```

### Change 5: Added channel field to form UI
```jsx
// ADDED after the type field section:
<div className="grid gap-2">
  <Label>Channel</Label>
  <Select value={form.channel} onValueChange={(v) => setForm({ ...form, channel: v })}>
    <SelectTrigger>
      <SelectValue />
    </SelectTrigger>
    <SelectContent>
      <SelectItem value="all">All Channels</SelectItem>
      <SelectItem value="pos">POS Only</SelectItem>
      <SelectItem value="website">Website Only</SelectItem>
    </SelectContent>
  </Select>
  <p className="text-xs text-muted-foreground">
    Choose which sales channel(s) this discount applies to
  </p>
</div>
```

## Summary of Changes
- **1 new file**: Migration 039_discount_channel.sql
- **3 modified backend functions**: mapDiscount, insertDiscount, updateDiscountRecord in models
- **2 modified backend functions**: createDiscount, updateDiscount in services
- **5 modifications in frontend**: Form state, openEdit, handleSave, columns, form UI
- **Total lines changed**: ~60 lines across 4 files
- **Breaking changes**: None - fully backward compatible
