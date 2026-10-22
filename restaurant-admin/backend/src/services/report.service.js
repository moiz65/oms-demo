import { ApiError } from '../utils/response.js'
import { findAllOrders } from '../models/order.model.js'
import { findAllBranches } from '../models/catalog.model.js'
import { findAllExpenses } from '../models/expense.model.js'
import {
  getShiftWindowForDate,
  karachiDateString,
  formatHoursRange,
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
    confirmed: 0,
    preparing: 0,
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
  for (const e of expenses) {
    const method = e.paymentMethod || 'cash'
    byMethod[method] = (byMethod[method] || 0) + num(e.amount)
  }
  return {
    count: expenses.length,
    total,
    byMethod,
  }
}

function buildBranchClosing(branch, window, orders, expenses) {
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
    expenses: { ...emptyExpenses, byMethod: {} },
    netSalesAfterExpenses: 0,
    orderIds: [],
    branchCount: branches.length,
  }

  const itemMap = new Map()

  for (const b of branches) {
    const s = b.sales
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
    closings.push(buildBranchClosing(branch, window, orders, expenses))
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
