import { ApiError } from '../utils/response.js'
import { findAllOrders } from '../models/order.model.js'
import { findAllBranches, findAllCarts } from '../models/catalog.model.js'
import { findAllCustomers } from '../models/customer.model.js'
import { findAllExpenses } from '../models/expense.model.js'
import { getProfitRows, getProfitSummary, summarizeProfit } from './profit.service.js'
import {
  getShiftWindowForDate,
  karachiDateString,
  formatHoursRange,
  getBusinessDateForOrder,
} from '../utils/branchHours.js'

function num(v) {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

function paymentFromNotes(notes) {
  const text = String(notes || '')
  const payLine = text.split('\n').find((l) => l.trim().toLowerCase().startsWith('payment:'))
  if (payLine) return payLine.replace(/^payment:\s*/i, '').trim() || 'Unknown'
  const lower = text.toLowerCase()
  if (lower.includes('card')) return 'Card'
  if (lower.includes('online') || lower.includes('stripe') || lower.includes('bank')) return 'Online'
  if (lower.includes('cash')) return 'Cash'
  return 'Cash / Unspecified'
}

function isWalkIn(order) {
  if (!order) return false
  if (!order.customerId) return true
  const notes = String(order.notes || '')
  return /source:\s*pos/i.test(notes) || /walk-?in/i.test(notes)
}

function buildItemBreakdown(orders) {
  const map = new Map()
  for (const order of orders) {
    for (const item of order.items || []) {
      const key = item.name || 'Unknown Item'
      if (!map.has(key)) map.set(key, { name: key, qty: 0, revenue: 0, orderCount: 0 })
      const row = map.get(key)
      const qty = num(item.qty) || 1
      row.qty += qty
      row.revenue += qty * num(item.price)
      row.orderCount += 1
    }
  }
  return [...map.values()].sort((a, b) => b.revenue - a.revenue)
}

function summarizeOrders(orders) {
  const byStatus = {
    pending: 0,
    received: 0,
    confirmed: 0,
    preparing: 0,
    on_the_way: 0,
    delivered: 0,
    rejected: 0,
    cancelled: 0,
  }
  const bySource = {}
  const byPayment = {}
  let walkInCount = 0
  let customerCount = 0
  let grossSales = 0
  let subtotal = 0
  let offerDiscount = 0
  let couponDiscount = 0
  let taxAmount = 0
  let shippingFee = 0
  let rejectedValue = 0

  for (const o of orders) {
    const status = String(o.status || '').toLowerCase()
    if (status in byStatus) byStatus[status] += 1
    else byStatus[status] = (byStatus[status] || 0) + 1

    const source = String(o.source || 'admin')
    bySource[source] = (bySource[source] || 0) + 1

    if (isWalkIn(o)) walkInCount += 1
    else customerCount += 1

    const total = num(o.total)
    if (status === 'delivered') {
      grossSales += total
      subtotal += num(o.subtotal)
      offerDiscount += num(o.offerDiscount)
      couponDiscount += num(o.couponDiscount)
      taxAmount += num(o.taxAmount)
      shippingFee += num(o.shippingFee)

      const pay = paymentFromNotes(o.notes)
      byPayment[pay] = (byPayment[pay] || 0) + total
    }
    if (status === 'rejected' || status === 'cancelled') {
      rejectedValue += total
    }
  }

  const deliveredCount = byStatus.delivered || 0
  const totalOrders = orders.length

  return {
    totalOrders,
    byStatus,
    bySource,
    byPayment,
    walkInCount,
    customerCount,
    deliveredCount,
    grossSales,
    avgTicket: deliveredCount ? grossSales / deliveredCount : 0,
    subtotal,
    offerDiscount,
    couponDiscount,
    taxAmount,
    shippingFee,
    rejectedValue,
    itemBreakdown: buildItemBreakdown(orders.filter((o) => o.status === 'delivered')),
  }
}

function summarizeExpenses(expenses) {
  const total = expenses.reduce((s, e) => s + num(e.amount), 0)
  const byMethod = {}
  const byCategory = {}
  for (const e of expenses) {
    const method = e.paymentMethod || 'cash'
    byMethod[method] = (byMethod[method] || 0) + num(e.amount)
    const cat = e.categoryName || 'Uncategorized'
    byCategory[cat] = (byCategory[cat] || 0) + num(e.amount)
  }
  return {
    count: expenses.length,
    total,
    byMethod,
    byCategory,
  }
}

function addDays(isoDate, days) {
  const d = new Date(`${isoDate}T12:00:00.000Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

/**
 * Period P&L MVP: delivered sales vs expenses for a date range.
 * Query: from, to (YYYY-MM-DD), branchId optional
 */
export async function getProfitAndLoss(query = {}, actor = null) {
  const to = String(query.to || '').trim() || karachiDateString()
  const from =
    String(query.from || '').trim() ||
    addDays(to, -29)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) {
    throw new ApiError(400, 'from and to must be YYYY-MM-DD')
  }
  if (from > to) throw new ApiError(400, 'from must be on or before to')

  let branches = await findAllBranches()
  branches = branches.filter((b) => b.status !== 'inactive')

  const assigned = Array.isArray(actor?.branchIds) ? actor.branchIds.filter(Boolean) : []
  const isHq = actor?.role === 'admin' || assigned.length === 0
  if (!isHq && assigned.length) {
    branches = branches.filter((b) => assigned.includes(b.id))
  }

  if (query.branchId && query.branchId !== 'all') {
    branches = branches.filter((b) => b.id === query.branchId)
    if (!branches.length) throw new ApiError(404, 'Branch not found or not accessible')
  }

  const orderFrom = new Date(`${from}T00:00:00+05:00`).toISOString().slice(0, 19).replace('T', ' ')
  const orderToExclusive = new Date(`${addDays(to, 1)}T00:00:00+05:00`).toISOString().slice(0, 19).replace('T', ' ')

  const byBranch = []
  const dailyMap = new Map()

  for (const branch of branches) {
    const [orders, expenses] = await Promise.all([
      findAllOrders({
        branchId: branch.id,
        from: orderFrom,
        to: orderToExclusive,
      }),
      findAllExpenses({
        branchId: branch.id,
        from,
        to,
      }),
    ])
    const sales = summarizeOrders(orders)
    const expenseSummary = summarizeExpenses(expenses)
    const profitRows = await getProfitRows(orders)
    const profit = summarizeProfit(orders, profitRows)
    const rowsByOrder = new Map()
    for (const item of profitRows) {
      if (!rowsByOrder.has(item.order_id)) rowsByOrder.set(item.order_id, [])
      rowsByOrder.get(item.order_id).push(item)
    }
    const net = profit.grossProfit == null ? null : profit.grossProfit - expenseSummary.total
    const marginPct = sales.grossSales > 0 && net != null ? (net / sales.grossSales) * 100 : null

    byBranch.push({
      branchId: branch.id,
      branchName: branch.name,
      branchCode: branch.code || '',
      revenue: sales.grossSales,
      deliveredOrders: sales.deliveredCount,
      avgTicket: sales.avgTicket,
      expenses: expenseSummary.total,
      cost: profit.cost,
      knownCost: profit.knownCost,
      grossProfit: profit.grossProfit,
      unknownItems: profit.unknownItems,
      estimatedItems: profit.estimatedItems,
      expenseCount: expenseSummary.count,
      net,
      marginPct,
      expensesByCategory: expenseSummary.byCategory,
      expensesByMethod: expenseSummary.byMethod,
      salesByPayment: sales.byPayment,
    })

    for (const o of orders) {
      if (String(o.status || '').toLowerCase() !== 'delivered') continue
      const timestamp = new Date(o.createdAt)
      const day = Number.isFinite(timestamp.getTime()) ? karachiDateString(timestamp) : ''
      if (!day) continue
      if (!dailyMap.has(day)) dailyMap.set(day, { date: day, revenue: 0, expenses: 0, knownCost: 0, unknownItems: 0 })
      const dailyProfit = summarizeProfit([o], rowsByOrder.get(o.id) || [])
      const dailyRow = dailyMap.get(day)
      dailyRow.revenue += num(o.total)
      dailyRow.knownCost += dailyProfit.knownCost
      dailyRow.unknownItems += dailyProfit.unknownItems
    }
    for (const e of expenses) {
      const day = e.expenseDate
      if (!day) continue
      if (!dailyMap.has(day)) dailyMap.set(day, { date: day, revenue: 0, expenses: 0, knownCost: 0, unknownItems: 0 })
      dailyMap.get(day).expenses += num(e.amount)
    }
  }

  const daily = [...dailyMap.values()]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((d) => ({ ...d, net: d.unknownItems ? null : d.revenue - d.knownCost - d.expenses }))

  const totals = byBranch.reduce(
    (acc, b) => {
      acc.revenue += b.revenue
      acc.expenses += b.expenses
      acc.knownCost += b.knownCost
      acc.unknownItems += b.unknownItems
      acc.estimatedItems += b.estimatedItems
      acc.deliveredOrders += b.deliveredOrders
      acc.expenseCount += b.expenseCount
      for (const [k, v] of Object.entries(b.expensesByCategory || {})) {
        acc.expensesByCategory[k] = (acc.expensesByCategory[k] || 0) + v
      }
      for (const [k, v] of Object.entries(b.expensesByMethod || {})) {
        acc.expensesByMethod[k] = (acc.expensesByMethod[k] || 0) + v
      }
      for (const [k, v] of Object.entries(b.salesByPayment || {})) {
        acc.salesByPayment[k] = (acc.salesByPayment[k] || 0) + v
      }
      return acc
    },
    {
      revenue: 0,
      expenses: 0,
      knownCost: 0,
      unknownItems: 0,
      estimatedItems: 0,
      deliveredOrders: 0,
      expenseCount: 0,
      expensesByCategory: {},
      expensesByMethod: {},
      salesByPayment: {},
    },
  )
  totals.cost = totals.unknownItems ? null : totals.knownCost
  totals.grossProfit = totals.cost == null ? null : totals.revenue - totals.cost
  totals.net = totals.grossProfit == null ? null : totals.grossProfit - totals.expenses
  totals.avgTicket = totals.deliveredOrders ? totals.revenue / totals.deliveredOrders : 0
  totals.marginPct = totals.revenue > 0 && totals.net != null ? (totals.net / totals.revenue) * 100 : null
  totals.expenseRatio =
    totals.revenue > 0 ? (totals.expenses / totals.revenue) * 100 : null

  return {
    from,
    to,
    timezone: 'Asia/Karachi',
    generatedAt: new Date().toISOString(),
    branchCount: byBranch.length,
    kpis: {
      revenue: totals.revenue,
      expenses: totals.expenses,
      cost: totals.cost,
      knownCost: totals.knownCost,
      grossProfit: totals.grossProfit,
      unknownItems: totals.unknownItems,
      estimatedItems: totals.estimatedItems,
      netProfit: totals.net,
      marginPct: totals.marginPct,
      expenseRatio: totals.expenseRatio,
      deliveredOrders: totals.deliveredOrders,
      avgTicket: totals.avgTicket,
      expenseCount: totals.expenseCount,
    },
    statement: [
      { label: 'Gross sales (delivered)', amount: totals.revenue, type: 'revenue' },
      { label: 'Product costs', amount: totals.cost == null ? null : -totals.cost, type: 'expense' },
      { label: 'Gross profit', amount: totals.grossProfit, type: 'net' },
      { label: 'Operating expenses', amount: -totals.expenses, type: 'expense' },
      { label: 'Net operating profit', amount: totals.net, type: 'net' },
    ],
    expensesByCategory: Object.entries(totals.expensesByCategory)
      .map(([name, amount]) => ({ name, amount }))
      .sort((a, b) => b.amount - a.amount),
    expensesByMethod: Object.entries(totals.expensesByMethod)
      .map(([name, amount]) => ({ name, amount }))
      .sort((a, b) => b.amount - a.amount),
    salesByPayment: Object.entries(totals.salesByPayment)
      .map(([name, amount]) => ({ name, amount }))
      .sort((a, b) => b.amount - a.amount),
    daily,
    branches: byBranch,
  }
}

function buildBranchClosing(branch, window, orders, expenses, profit) {
  const sales = summarizeOrders(orders)
  const expenseSummary = summarizeExpenses(expenses)
  return {
    branchId: branch.id,
    branchName: branch.name,
    branchCode: branch.code || '',
    city: branch.city || '',
    shift: {
      businessDate: window.businessDate,
      opensAt: window.opensAt,
      closesAt: window.closesAt,
      overnight: window.overnight,
      start: window.start,
      end: window.end,
      label: window.label,
      hoursLabel: window.hoursLabel || formatHoursRange(branch.opensAt, branch.closesAt) || 'Full day',
    },
    sales,
    profit,
    expenses: expenseSummary,
    netSalesAfterExpenses: sales.grossSales - expenseSummary.total,
    orderIds: orders.map((o) => o.id),
  }
}

function combineClosings(branches, businessDate) {
  const emptySales = summarizeOrders([])
  const emptyExpenses = summarizeExpenses([])
  const combined = {
    branchId: 'all',
    branchName: 'All branches (combined)',
    branchCode: 'ALL',
    city: '',
    shift: {
      businessDate,
      opensAt: null,
      closesAt: null,
      overnight: false,
      start: null,
      end: null,
      label: `${businessDate} · each branch uses its own shift hours`,
      hoursLabel: 'Per-branch shift windows',
    },
    sales: { ...emptySales, byStatus: { ...emptySales.byStatus }, bySource: {}, byPayment: {} },
    profit: { sales: 0, knownCost: 0, cost: 0, grossProfit: 0, unknownItems: 0, estimatedItems: 0 },
    expenses: { ...emptyExpenses, byMethod: {} },
    netSalesAfterExpenses: 0,
    orderIds: [],
    branchCount: branches.length,
  }

  const itemMap = new Map()

  for (const b of branches) {
    const s = b.sales
    combined.profit.sales += b.profit.sales
    combined.profit.knownCost += b.profit.knownCost
    combined.profit.unknownItems += b.profit.unknownItems
    combined.profit.estimatedItems += b.profit.estimatedItems
    combined.sales.totalOrders += s.totalOrders
    combined.sales.deliveredCount += s.deliveredCount
    combined.sales.walkInCount += s.walkInCount
    combined.sales.customerCount += s.customerCount
    combined.sales.grossSales += s.grossSales
    combined.sales.subtotal += s.subtotal
    combined.sales.offerDiscount += s.offerDiscount
    combined.sales.couponDiscount += s.couponDiscount
    combined.sales.taxAmount += s.taxAmount
    combined.sales.shippingFee += s.shippingFee
    combined.sales.rejectedValue += s.rejectedValue

    for (const [k, v] of Object.entries(s.byStatus || {})) {
      combined.sales.byStatus[k] = (combined.sales.byStatus[k] || 0) + v
    }
    for (const [k, v] of Object.entries(s.bySource || {})) {
      combined.sales.bySource[k] = (combined.sales.bySource[k] || 0) + v
    }
    for (const [k, v] of Object.entries(s.byPayment || {})) {
      combined.sales.byPayment[k] = (combined.sales.byPayment[k] || 0) + v
    }

    combined.expenses.count += b.expenses.count
    combined.expenses.total += b.expenses.total
    for (const [k, v] of Object.entries(b.expenses.byMethod || {})) {
      combined.expenses.byMethod[k] = (combined.expenses.byMethod[k] || 0) + v
    }

    for (const item of s.itemBreakdown || []) {
      if (!itemMap.has(item.name)) {
        itemMap.set(item.name, { name: item.name, qty: 0, revenue: 0, orderCount: 0 })
      }
      const row = itemMap.get(item.name)
      row.qty += item.qty
      row.revenue += item.revenue
      row.orderCount += item.orderCount
    }

    combined.orderIds.push(...(b.orderIds || []))
  }

  combined.sales.avgTicket = combined.sales.deliveredCount
    ? combined.sales.grossSales / combined.sales.deliveredCount
    : 0
  combined.sales.itemBreakdown = [...itemMap.values()].sort((a, b) => b.revenue - a.revenue)
  combined.profit.cost = combined.profit.unknownItems ? null : combined.profit.knownCost
  combined.profit.grossProfit = combined.profit.cost == null ? null : combined.profit.sales - combined.profit.cost
  combined.netSalesAfterExpenses = combined.sales.grossSales - combined.expenses.total
  return combined
}

/**
 * Daily shift closing for one branch or all accessible branches + combined.
 * Query: date=YYYY-MM-DD (Karachi business day), branchId=optional
 */
export async function getShiftClosing(query = {}, actor = null) {
  const businessDate = String(query.date || '').trim() || karachiDateString()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(businessDate)) {
    throw new ApiError(400, 'date must be YYYY-MM-DD')
  }

  let branches = await findAllBranches()
  branches = branches.filter((b) => b.status !== 'inactive')

  const assigned = Array.isArray(actor?.branchIds) ? actor.branchIds.filter(Boolean) : []
  const isHq = actor?.role === 'admin' || assigned.length === 0
  if (!isHq && assigned.length) {
    branches = branches.filter((b) => assigned.includes(b.id))
  }

  if (query.branchId && query.branchId !== 'all') {
    branches = branches.filter((b) => b.id === query.branchId)
    if (!branches.length) throw new ApiError(404, 'Branch not found or not accessible')
  }

  const closings = []
  for (const branch of branches) {
    const window = getShiftWindowForDate(branch.opensAt, branch.closesAt, businessDate)
    const orders = await findAllOrders({
      branchId: branch.id,
      from: window.start,
      to: window.end,
    })
    // Expenses on the Pakistan business calendar date for this branch
    const expenses = await findAllExpenses({
      branchId: branch.id,
      from: businessDate,
      to: businessDate,
    })
    closings.push(buildBranchClosing(branch, window, orders, expenses, await getProfitSummary(orders)))
  }

  const combined = combineClosings(closings, businessDate)

  return {
    businessDate,
    timezone: 'Asia/Karachi',
    generatedAt: new Date().toISOString(),
    branchCount: closings.length,
    branches: closings,
    combined,
  }
}

const REPORT_TYPES = new Set([
  'sales',
  'top-products',
  'best-customers',
  'new-customers',
  'vip-customers',
  'recurring-customers',
  'dormant-customers',
  'one-time-customers',
  'pos-sales',
  'on-call-sales',
  'foodpanda-sales',
  'customers',
  'abandoned-carts',
])

const CHANNEL_REPORT_TYPES = {
  'on-call-sales': 'on-call',
  'foodpanda-sales': 'foodpanda',
}

const CHANNEL_LABELS = {
  'walk-in': 'Walk-in / POS',
  'on-call': 'On call',
  foodpanda: 'Foodpanda',
}

function buildOrderSalesReport(type, period, orders, branchesById, rowSource) {
  const delivered = orders.filter((order) => order.status === 'delivered')
  const revenue = delivered.reduce((sum, order) => sum + num(order.total), 0)
  return makeReport(type, period, {
    orders: orders.length,
    deliveredOrders: delivered.length,
    revenue,
    averageOrderValue: delivered.length ? revenue / delivered.length : 0,
  }, orders.map((order) => ({
    id: order.id,
    date: getBusinessDateForOrder(
      order.createdAt,
      branchesById.get(order.branchId)?.opensAt,
      branchesById.get(order.branchId)?.closesAt,
    ),
    createdAt: order.createdAt,
    customer: order.customerName || 'Walk-in',
    status: order.status,
    total: num(order.total),
    source: rowSource(order),
  })))
}

function parseReportDate(value, field) {
  if (!value) return null
  const date = String(value).trim()
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  if (!match) throw new ApiError(400, `${field} must be YYYY-MM-DD`)
  const [, year, month, day] = match.map(Number)
  const parsed = new Date(Date.UTC(year, month - 1, day))
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    throw new ApiError(400, `${field} must be a valid date`)
  }
  return date
}

function nextDate(date) {
  if (!date) return null
  const next = new Date(`${date}T00:00:00.000Z`)
  next.setUTCDate(next.getUTCDate() + 1)
  return next.toISOString().slice(0, 10)
}

function dateQuery(query) {
  const dateFrom = parseReportDate(query.dateFrom, 'dateFrom')
  const dateTo = parseReportDate(query.dateTo, 'dateTo')
  if (dateFrom && dateTo && dateFrom > dateTo) {
    throw new ApiError(400, 'dateFrom must not be after dateTo')
  }
  return {
    dateFrom,
    dateTo,
    from: dateFrom ? `${addDays(dateFrom, -1)} 00:00:00` : undefined,
    // Include the following calendar day for orders after midnight in an overnight business day.
    to: dateTo ? `${nextDate(nextDate(dateTo))} 00:00:00` : undefined,
  }
}

async function reportBranchIds(query, actor) {
  const branches = (await findAllBranches()).filter((branch) => branch.status !== 'inactive')
  const requestedId = query.branchId && query.branchId !== 'all'
    ? String(query.branchId)
    : null
  const assignedIds = Array.isArray(actor?.branchIds) ? actor.branchIds.filter(Boolean) : []
  const unrestricted = !actor || actor.role === 'admin' || assignedIds.length === 0
  const availableBranches = unrestricted
    ? branches
    : branches.filter((branch) => assignedIds.includes(branch.id))

  if (requestedId) {
    const branch = availableBranches.find((item) => item.id === requestedId)
    if (!branch) throw new ApiError(404, 'Branch not found or not accessible')
    return { branchIds: [requestedId], branches: [branch], unrestricted: false }
  }

  return {
    branchIds: availableBranches.map((branch) => branch.id),
    branches: availableBranches,
    unrestricted,
  }
}

async function fetchScopedRows(fetchRows, scope) {
  if (scope.unrestricted) return fetchRows()
  const batches = await Promise.all(
    scope.branchIds.map((branchId) => fetchRows(branchId)),
  )
  return batches.flat()
}

function inReportDateRange(value, dateFrom, dateTo) {
  if (!value) return false
  const date = value instanceof Date ? value.toISOString().slice(0, 10) : String(value).slice(0, 10)
  return (!dateFrom || date >= dateFrom) && (!dateTo || date <= dateTo)
}

function orderCustomer(order) {
  return {
    id: order.customerId || order.customerEmail || order.customerPhone || order.customerName,
    name: order.customerName || 'Unknown customer',
    email: order.customerEmail || '',
    phone: order.customerPhone || '',
  }
}

function makeReport(type, query, summary, rows) {
  return {
    type,
    dateFrom: query.dateFrom,
    dateTo: query.dateTo,
    generatedAt: new Date().toISOString(),
    summary,
    rows,
  }
}

async function withProfit(report, orders) {
  report.profit = await getProfitSummary(orders)
  return report
}

export async function getReportData(type, query = {}, actor = null) {
  if (!REPORT_TYPES.has(type)) throw new ApiError(404, 'Report not found')
  const currentBusinessDay = query.currentBusinessDay === 'true'
  if (currentBusinessDay && (type !== 'sales' || query.dateFrom || query.dateTo)) {
    throw new ApiError(400, 'Current business day is only available for sales without a date range')
  }
  const now = new Date()
  const today = karachiDateString(now)
  const period = currentBusinessDay
    ? dateQuery({ dateFrom: addDays(today, -1), dateTo: today })
    : dateQuery(query)
  const branchScope = await reportBranchIds(query, actor)
  const orderFilters = { from: period.from, to: period.to }
  const orders = await fetchScopedRows(
    (branchId) => findAllOrders({ ...orderFilters, ...(branchId ? { branchId } : {}) }),
    branchScope,
  )
  const branchesById = new Map(branchScope.branches.map((branch) => [branch.id, branch]))
  const businessDateOrders = period.dateFrom || period.dateTo
    ? orders.filter((order) => {
        const branch = branchesById.get(order.branchId)
        const date = getBusinessDateForOrder(order.createdAt, branch?.opensAt, branch?.closesAt)
        if (currentBusinessDay) {
          return date === getBusinessDateForOrder(now, branch?.opensAt, branch?.closesAt)
        }
        return inReportDateRange(date, period.dateFrom, period.dateTo)
      })
    : orders
  const delivered = businessDateOrders.filter((order) => order.status === 'delivered')

  if (type === 'sales') {
    const days = new Map()
    for (const order of businessDateOrders) {
      const branch = branchesById.get(order.branchId)
      const date = getBusinessDateForOrder(order.createdAt, branch?.opensAt, branch?.closesAt)
      if (!date) continue
      if (!days.has(date)) days.set(date, { date, orders: 0, deliveredOrders: 0, revenue: 0 })
      const day = days.get(date)
      day.orders += 1
      if (order.status === 'delivered') {
        day.deliveredOrders += 1
        day.revenue += num(order.total)
      }
    }
    const revenue = delivered.reduce((sum, order) => sum + num(order.total), 0)
    const report = makeReport(type, period, {
      orders: businessDateOrders.length,
      deliveredOrders: delivered.length,
      revenue,
      averageOrderValue: delivered.length ? revenue / delivered.length : 0,
    }, [...days.values()].sort((a, b) => a.date.localeCompare(b.date)))
    if (currentBusinessDay) report.currentBusinessDay = true
    report.sales = delivered.map((order) => ({
      id: order.id,
      businessDate: getBusinessDateForOrder(
        order.createdAt,
        branchesById.get(order.branchId)?.opensAt,
        branchesById.get(order.branchId)?.closesAt,
      ),
      createdAt: order.createdAt,
      customer: order.customerName || 'Guest',
      items: (order.items || [])
        .map((item) => `${num(item.qty) || 1} × ${item.name || 'Item'}`)
        .join(', '),
      subtotal: num(order.subtotal),
      discounts: num(order.offerDiscount) + num(order.couponDiscount),
      tax: num(order.taxAmount),
      shipping: num(order.shippingFee),
      total: num(order.total),
      status: order.status,
    }))
    return withProfit(report, delivered)
  }

  if (type === 'top-products') {
    const products = new Map()
    for (const order of delivered) {
      for (const item of order.items || []) {
        const key = item.productId || item.name || 'unknown'
        if (!products.has(key)) {
          products.set(key, { id: key, name: item.name || 'Unknown product', quantity: 0, revenue: 0, orders: 0 })
        }
        const product = products.get(key)
        const quantity = num(item.qty) || 1
        product.quantity += quantity
        product.revenue += quantity * num(item.price)
        product.orders += 1
      }
    }
    const rows = [...products.values()].sort((a, b) => b.quantity - a.quantity)
    return withProfit(makeReport(type, period, {
      products: rows.length,
      quantitySold: rows.reduce((sum, row) => sum + row.quantity, 0),
      revenue: rows.reduce((sum, row) => sum + row.revenue, 0),
    }, rows), delivered)
  }

  if (type === 'best-customers') {
    const ordersByCustomer = new Map()
    const eligibleOrders = delivered.filter((order) => order.customerId)
    for (const order of eligibleOrders) {
      const customer = orderCustomer(order)
      if (!ordersByCustomer.has(customer.id)) {
        ordersByCustomer.set(customer.id, { ...customer, orders: 0, spent: 0, lastOrderAt: order.createdAt })
      }
      const row = ordersByCustomer.get(customer.id)
      row.orders += 1
      if (order.status === 'delivered') row.spent += num(order.total)
      if (String(order.createdAt) > String(row.lastOrderAt)) row.lastOrderAt = order.createdAt
    }
    const rows = [...ordersByCustomer.values()].sort((a, b) =>
      b.spent - a.spent,
    )
    return withProfit(makeReport(type, period, {
      customers: rows.length,
      orders: rows.reduce((sum, row) => sum + row.orders, 0),
      revenue: rows.reduce((sum, row) => sum + row.spent, 0),
    }, rows), eligibleOrders)
  }

  if (type === 'new-customers') {
    const ordersByCustomer = new Map()
    const eligibleOrders = delivered.filter((order) => order.customerId)
    const thirtyDaysAgo = new Date()
    thirtyDaysAgo.setUTCDate(thirtyDaysAgo.getUTCDate() - 30)
    
    for (const order of eligibleOrders) {
      const customer = orderCustomer(order)
      if (!ordersByCustomer.has(customer.id)) {
        ordersByCustomer.set(customer.id, { ...customer, orders: 0, spent: 0, lastOrderAt: order.createdAt, joinedAt: order.createdAt })
      }
      const row = ordersByCustomer.get(customer.id)
      row.orders += 1
      row.spent += num(order.total)
      if (String(order.createdAt) > String(row.lastOrderAt)) row.lastOrderAt = order.createdAt
      if (String(order.createdAt) < String(row.joinedAt)) row.joinedAt = order.createdAt
    }
    
    const thirtyDaysAgoStr = thirtyDaysAgo.toISOString().slice(0, 10)
    const rows = [...ordersByCustomer.values()]
      .filter((customer) => String(customer.joinedAt).slice(0, 10) >= thirtyDaysAgoStr)
      .sort((a, b) => String(b.joinedAt).localeCompare(String(a.joinedAt)))
    
    return withProfit(makeReport(type, period, {
      customers: rows.length,
      orders: rows.reduce((sum, row) => sum + row.orders, 0),
      revenue: rows.reduce((sum, row) => sum + row.spent, 0),
    }, rows), eligibleOrders)
  }

  if (type === 'vip-customers') {
    const ordersByCustomer = new Map()
    const eligibleOrders = delivered.filter((order) => order.customerId)
    
    for (const order of eligibleOrders) {
      const customer = orderCustomer(order)
      if (!ordersByCustomer.has(customer.id)) {
        ordersByCustomer.set(customer.id, { ...customer, orders: 0, spent: 0, lastOrderAt: order.createdAt })
      }
      const row = ordersByCustomer.get(customer.id)
      row.orders += 1
      row.spent += num(order.total)
      if (String(order.createdAt) > String(row.lastOrderAt)) row.lastOrderAt = order.createdAt
    }
    
    const rows = [...ordersByCustomer.values()]
      .filter((customer) => customer.spent >= 10000 || customer.orders >= 10)
      .sort((a, b) => b.spent - a.spent)
    
    return withProfit(makeReport(type, period, {
      customers: rows.length,
      orders: rows.reduce((sum, row) => sum + row.orders, 0),
      revenue: rows.reduce((sum, row) => sum + row.spent, 0),
    }, rows), eligibleOrders)
  }

  if (type === 'recurring-customers') {
    const ordersByCustomer = new Map()
    const allCustomerOrders = businessDateOrders.filter((order) => order.customerId && order.status === 'delivered')
    const ninetyDaysAgo = new Date()
    ninetyDaysAgo.setUTCDate(ninetyDaysAgo.getUTCDate() - 90)
    const ninetyDaysAgoStr = ninetyDaysAgo.toISOString().slice(0, 10)
    
    for (const order of allCustomerOrders) {
      const customer = orderCustomer(order)
      if (!ordersByCustomer.has(customer.id)) {
        ordersByCustomer.set(customer.id, { ...customer, orders: 0, spent: 0, lastOrderAt: order.createdAt })
      }
      const row = ordersByCustomer.get(customer.id)
      row.orders += 1
      row.spent += num(order.total)
      if (String(order.createdAt) > String(row.lastOrderAt)) row.lastOrderAt = order.createdAt
    }
    
    const rows = [...ordersByCustomer.values()]
      .filter((customer) => customer.orders >= 2 && String(customer.lastOrderAt).slice(0, 10) >= ninetyDaysAgoStr)
      .sort((a, b) => b.spent - a.spent)
    
    return withProfit(makeReport(type, period, {
      customers: rows.length,
      orders: rows.reduce((sum, row) => sum + row.orders, 0),
      revenue: rows.reduce((sum, row) => sum + row.spent, 0),
    }, rows), allCustomerOrders)
  }

  if (type === 'dormant-customers') {
    const ordersByCustomer = new Map()
    const allCustomerOrders = businessDateOrders.filter((order) => order.customerId && order.status === 'delivered')
    const ninetyDaysAgo = new Date()
    ninetyDaysAgo.setUTCDate(ninetyDaysAgo.getUTCDate() - 90)
    const ninetyDaysAgoStr = ninetyDaysAgo.toISOString().slice(0, 10)
    
    for (const order of allCustomerOrders) {
      const customer = orderCustomer(order)
      if (!ordersByCustomer.has(customer.id)) {
        ordersByCustomer.set(customer.id, { ...customer, orders: 0, spent: 0, lastOrderAt: order.createdAt })
      }
      const row = ordersByCustomer.get(customer.id)
      row.orders += 1
      row.spent += num(order.total)
      if (String(order.createdAt) > String(row.lastOrderAt)) row.lastOrderAt = order.createdAt
    }
    
    const rows = [...ordersByCustomer.values()]
      .filter((customer) => customer.orders >= 1 && String(customer.lastOrderAt).slice(0, 10) < ninetyDaysAgoStr)
      .sort((a, b) => String(b.lastOrderAt).localeCompare(String(a.lastOrderAt)))
    
    return withProfit(makeReport(type, period, {
      customers: rows.length,
      orders: rows.reduce((sum, row) => sum + row.orders, 0),
      revenue: rows.reduce((sum, row) => sum + row.spent, 0),
    }, rows), allCustomerOrders)
  }

 
if (type === 'one-time-customers') {
  const ordersByCustomer = new Map()

  // Only consider delivered orders with a registered customer.
  const eligibleOrders = delivered.filter(
    (order) => order.customerId
  )

  for (const order of eligibleOrders) {
    const customer = orderCustomer(order)

    // Skip invalid customer IDs.
    if (!customer.id) continue

    if (!ordersByCustomer.has(customer.id)) {
      ordersByCustomer.set(customer.id, {
        ...customer,
        orders: 0,
        spent: 0,
        lastOrderAt: order.createdAt || null,
      })
    }

    const row = ordersByCustomer.get(customer.id)

    // Count delivered orders and total spending.
    row.orders += 1
    row.spent += num(order.total)

    // Keep the latest order date.
    const currentDate = new Date(order.createdAt || 0).getTime()
    const previousDate = new Date(row.lastOrderAt || 0).getTime()

    if (
      Number.isFinite(currentDate) &&
      (!Number.isFinite(previousDate) || currentDate > previousDate)
    ) {
      row.lastOrderAt = order.createdAt
    }
  }

  // Customers with exactly one delivered order in the selected period.
  const rows = [...ordersByCustomer.values()]
    .filter((customer) => customer.orders === 1)
    .sort((a, b) => {
      const dateA = new Date(a.lastOrderAt || 0).getTime()
      const dateB = new Date(b.lastOrderAt || 0).getTime()

      return (
        (Number.isFinite(dateB) ? dateB : 0) -
        (Number.isFinite(dateA) ? dateA : 0)
      )
    })

  // Calculate report summary.
  const summary = {
    customers: rows.length,
    orders: rows.length,
    revenue: rows.reduce(
      (sum, customer) => sum + num(customer.spent),
      0
    ),
  }

  const report = makeReport(
    type,
    period,
    summary,
    rows
  )

  return withProfit(report, eligibleOrders)
}


  if (type === 'pos-sales') {
    const posOrders = businessDateOrders.filter((order) =>
      String(order.source || '').toLowerCase() === 'pos' ||
      !order.customerId ||
      /source:\s*pos|walk-?in/i.test(String(order.notes || '')),
    )
    return buildOrderSalesReport(type, period, posOrders, branchesById, (order) =>
      !order.customerId ? 'POS' : order.source || 'POS',
    )
  }

  if (CHANNEL_REPORT_TYPES[type]) {
    const channel = CHANNEL_REPORT_TYPES[type]
    const channelOrders = businessDateOrders.filter((order) => order.channel === channel)
    return buildOrderSalesReport(type, period, channelOrders, branchesById, () => CHANNEL_LABELS[channel])
    const posDelivered = posOrders.filter((order) => order.status === 'delivered')
    const revenue = posDelivered.reduce((sum, order) => sum + num(order.total), 0)
    return withProfit(makeReport(type, period, {
      orders: posOrders.length,
      deliveredOrders: posDelivered.length,
      revenue,
      averageOrderValue: posDelivered.length ? revenue / posDelivered.length : 0,
    }, posOrders.map((order) => ({
      id: order.id,
      date: getBusinessDateForOrder(
        order.createdAt,
        branchesById.get(order.branchId)?.opensAt,
        branchesById.get(order.branchId)?.closesAt,
      ),
      createdAt: order.createdAt,
      customer: order.customerName || 'Walk-in',
      status: order.status,
      total: num(order.total),
      source: !order.customerId ? 'POS' : order.source || 'POS',
    }))), posDelivered)
  }

  if (type === 'customers') {
    const customerScope = branchScope
    const customers = await fetchScopedRows(
      (branchId) => findAllCustomers(branchId ? { branchId } : {}),
      customerScope,
    )
    const rows = customers.filter((customer) =>
      inReportDateRange(customer.joinedAt, period.dateFrom, period.dateTo),
    ).map((customer) => ({
      id: customer.id,
      name: customer.name,
      email: customer.email,
      phone: customer.phone,
      orders: customer.totalOrders,
      spent: customer.spent,
      joinedAt: customer.joinedAt,
    }))
    return makeReport(type, period, {
      customers: rows.length,
      orders: rows.reduce((sum, row) => sum + num(row.orders), 0),
      revenue: rows.reduce((sum, row) => sum + num(row.spent), 0),
    }, rows)
  }

  const carts = await fetchScopedRows(
    (branchId) => findAllCarts(branchId ? { branchId } : {}),
    branchScope,
  )
  const rows = carts
    .filter((cart) => inReportDateRange(cart.abandonedAt, period.dateFrom, period.dateTo))
    .map((cart) => ({
      id: cart.id,
      customer: cart.customerName || 'Guest',
      email: cart.email,
      phone: cart.phone,
      items: (cart.items || []).map((item) => `${num(item.qty) || 1} × ${item.name || 'Item'}`).join(', '),
      value: num(cart.value),
      abandonedAt: cart.abandonedAt,
    }))
  return makeReport(type, period, {
    carts: rows.length,
    potentialRevenue: rows.reduce((sum, row) => sum + row.value, 0),
  }, rows)
}
