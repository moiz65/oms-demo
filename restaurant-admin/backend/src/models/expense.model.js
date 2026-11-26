import pool from '../config/database.js'

function mapCategory(row) {
  if (!row) return null
  return {
    id: row.id,
    name: row.name,
    description: row.description || '',
    sortOrder: Number(row.sort_order) || 0,
    isActive: row.is_active !== 0 && row.is_active !== false,
    branchId: row.branch_id || null,
    expenseCount: row.expense_count != null ? Number(row.expense_count) : undefined,
    createdAt: row.created_at || null,
    updatedAt: row.updated_at || null,
  }
}

function mapExpense(row) {
  if (!row) return null
  return {
    id: row.id,
    categoryId: row.category_id || null,
    categoryName: row.category_name || null,
    title: row.title,
    amount: Number(row.amount) || 0,
    expenseDate: row.expense_date
      ? (row.expense_date instanceof Date
          ? row.expense_date.toISOString().slice(0, 10)
          : String(row.expense_date).slice(0, 10))
      : null,
    paymentMethod: row.payment_method || 'cash',
    notes: row.notes || '',
    branchId: row.branch_id || null,
    createdBy: row.created_by || null,
    createdAt: row.created_at || null,
    updatedAt: row.updated_at || null,
  }
}

export async function findAllCategories({ branchId } = {}) {
  let sql = `
    SELECT c.*,
      (SELECT COUNT(*) FROM expenses e WHERE e.category_id = c.id) AS expense_count
    FROM expense_categories c
    WHERE 1=1`
  const params = {}
  if (branchId) {
    sql += ' AND (c.branch_id = :branchId OR c.branch_id IS NULL)'
    params.branchId = branchId
  }
  sql += ' ORDER BY c.sort_order ASC, c.name ASC'
  const [rows] = await pool.query(sql, params)
  return rows.map(mapCategory)
}

export async function findCategoryById(id) {
  const [rows] = await pool.query(
    `SELECT c.*,
      (SELECT COUNT(*) FROM expenses e WHERE e.category_id = c.id) AS expense_count
     FROM expense_categories c
     WHERE c.id = :id LIMIT 1`,
    { id },
  )
  return mapCategory(rows[0])
}

export async function insertCategory(data) {
  await pool.query(
    `INSERT INTO expense_categories
      (id, name, description, sort_order, is_active, branch_id)
     VALUES
      (:id, :name, :description, :sortOrder, :isActive, :branchId)`,
    {
      id: data.id,
      name: data.name,
      description: data.description || null,
      sortOrder: data.sortOrder ?? 0,
      isActive: data.isActive === false ? 0 : 1,
      branchId: data.branchId || null,
    },
  )
  return findCategoryById(data.id)
}

export async function updateCategoryRecord(id, data) {
  await pool.query(
    `UPDATE expense_categories
     SET name = :name,
         description = :description,
         sort_order = :sortOrder,
         is_active = :isActive,
         branch_id = :branchId
     WHERE id = :id`,
    {
      id,
      name: data.name,
      description: data.description || null,
      sortOrder: data.sortOrder ?? 0,
      isActive: data.isActive === false ? 0 : 1,
      branchId: data.branchId ?? null,
    },
  )
  return findCategoryById(id)
}

export async function deleteCategoryRecord(id) {
  const [result] = await pool.query(
    'DELETE FROM expense_categories WHERE id = :id',
    { id },
  )
  return result.affectedRows > 0
}

export async function findAllExpenses({
  branchId,
  categoryId,
  from,
  to,
  paymentMethod,
} = {}) {
  let sql = `
    SELECT e.*, c.name AS category_name
    FROM expenses e
    LEFT JOIN expense_categories c ON c.id = e.category_id
    WHERE 1=1`
  const params = {}
  if (branchId) {
    sql += ' AND e.branch_id = :branchId'
    params.branchId = branchId
  }
  if (categoryId) {
    sql += ' AND e.category_id = :categoryId'
    params.categoryId = categoryId
  }
  if (from) {
    sql += ' AND e.expense_date >= :from'
    params.from = from
  }
  if (to) {
    sql += ' AND e.expense_date <= :to'
    params.to = to
  }
  if (paymentMethod) {
    sql += ' AND e.payment_method = :paymentMethod'
    params.paymentMethod = paymentMethod
  }
  sql += ' ORDER BY e.expense_date DESC, e.created_at DESC'
  const [rows] = await pool.query(sql, params)
  return rows.map(mapExpense)
}

export async function findExpenseById(id) {
  const [rows] = await pool.query(
    `SELECT e.*, c.name AS category_name
     FROM expenses e
     LEFT JOIN expense_categories c ON c.id = e.category_id
     WHERE e.id = :id LIMIT 1`,
    { id },
  )
  return mapExpense(rows[0])
}

export async function insertExpense(data) {
  await pool.query(
    `INSERT INTO expenses
      (id, category_id, title, amount, expense_date, payment_method, notes, branch_id, created_by)
     VALUES
      (:id, :categoryId, :title, :amount, :expenseDate, :paymentMethod, :notes, :branchId, :createdBy)`,
    {
      id: data.id,
      categoryId: data.categoryId || null,
      title: data.title,
      amount: data.amount,
      expenseDate: data.expenseDate,
      paymentMethod: data.paymentMethod || 'cash',
      notes: data.notes || null,
      branchId: data.branchId || null,
      createdBy: data.createdBy || null,
    },
  )
  return findExpenseById(data.id)
}

export async function updateExpenseRecord(id, data) {
  await pool.query(
    `UPDATE expenses
     SET category_id = :categoryId,
         title = :title,
         amount = :amount,
         expense_date = :expenseDate,
         payment_method = :paymentMethod,
         notes = :notes,
         branch_id = :branchId
     WHERE id = :id`,
    {
      id,
      categoryId: data.categoryId || null,
      title: data.title,
      amount: data.amount,
      expenseDate: data.expenseDate,
      paymentMethod: data.paymentMethod || 'cash',
      notes: data.notes || null,
      branchId: data.branchId ?? null,
    },
  )
  return findExpenseById(id)
}

export async function deleteExpenseRecord(id) {
  const [result] = await pool.query(
    'DELETE FROM expenses WHERE id = :id',
    { id },
  )
  return result.affectedRows > 0
}
