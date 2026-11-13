import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import {
  MoreHorizontal,
  Eye,
  Plus,
  Trash2,
  Download,
  X,
  DollarSign,
  ShoppingBag,
  TrendingUp,
  Calendar,
  CreditCard,
  Banknote,
  Receipt,
  Package,
  ArrowRightLeft,
} from 'lucide-react'
import { PageHeader } from '@/components/shared/PageHeader'
import { DataTable } from '@/components/shared/DataTable'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ProductSearchSelect } from '@/components/shared/ProductSearchSelect'
import { CustomerSearchSelect } from '@/components/shared/CustomerSearchSelect'
import {
  OrderStatusSelect,
  getUpcomingStatusOptions,
  MANUAL_ORDER_STATUS_OPTIONS,
} from '@/components/shared/OrderStatusSelect'
import { FormDialog, FormSection } from '@/components/shared/FormDialog'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { addOrder, setOrders, updateOrderStatus, updateOrder, deleteOrder } from '@/store/slices/ordersSlice'
import { addDemoOrder, updateDemoOrderStatus, deleteDemoOrder } from '@/store/slices/branchesSlice'
import {
  selectAccessibleBranches,
  selectAccessibleActiveBranches,
  selectBranchAddons,
  selectAuth,
  selectBranchDrinks,
  selectBranchProducts,
  selectBranchNameById,
  selectCustomers,
  selectIsAllBranches,
  selectOrders,
  selectSalesMetrics,
  selectSelectedBranchId,
  selectWriteBranchId,
} from '@/store/selectors'
import { formatCurrency, formatDate, formatDateTime, formatOrderId } from '@/lib/formatters'
import { apiBranchParams, isDemoRecord } from '@/lib/branches'
import { BranchBadge } from '@/components/shared/BranchBadge'
import {
  createOrder,
  deleteOrderRequest,
  fetchOrders,
  transferOrderRequest,
  updateOrderStatusRequest,
  validateCouponRequest,
} from '@/lib/api'
import {
  calcAddonsTotal,
  getAddonNames,
  menuItemsForPicker,
  resolveOrderAddons,
} from '@/lib/orderAddons'
import { buildManualOrderNotes, getItemExtras, parseOrderNotes } from '@/lib/orderNotes'
import { usePermission } from '@/hooks/usePermission'
import { cn } from '@/lib/utils'

const ORDER_TABS = [
  { id: 'all', label: 'All Orders' },
  { id: 'pending', label: 'Pending' },
  { id: 'accepted', label: 'Accepted' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'delivered', label: 'Delivered' },
]

const TAB_STATUSES = {
  all: null,
  pending: ['pending'],
  accepted: ['confirmed', 'preparing'],
  rejected: ['rejected', 'cancelled'],
  delivered: ['delivered'],
}

const businessDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Karachi',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

function parseClockToMinutes(value) {
  const match = String(value || '').trim().match(/^(\d{1,2}):(\d{2})$/)
  if (!match) return null
  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (hours > 23 || minutes > 59) return null
  return hours * 60 + minutes
}

function orderBusinessDate(order, branchesById) {
  if (!order?.createdAt) return ''
  const createdAt = new Date(order.createdAt)
  if (!Number.isFinite(createdAt.getTime())) return ''

  const parts = Object.fromEntries(
    businessDateFormatter.formatToParts(createdAt).map(({ type, value }) => [type, value]),
  )
  const branch = branchesById.get(order.branchId)
  const openMins = parseClockToMinutes(branch?.opensAt)
  const closeMins = parseClockToMinutes(branch?.closesAt)
  const orderMins = Number(parts.hour) * 60 + Number(parts.minute)
  let year = Number(parts.year)
  let month = Number(parts.month)
  let day = Number(parts.day)

  if (openMins != null && closeMins != null && openMins > closeMins && orderMins < closeMins) {
    const previousDay = new Date(Date.UTC(year, month - 1, day - 1))
    year = previousDay.getUTCFullYear()
    month = previousDay.getUTCMonth() + 1
    day = previousDay.getUTCDate()
  }

  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

function isWalkInOrder(order) {
  if (!order) return false
  if (!order.customerId) return true
  const notes = String(order.notes || '')
  return notes.includes('Source: POS')
}

function orderSource(order) {
  const src = String(order?.source || '').toLowerCase()
  if (src === 'website' || src === 'admin') return src
  if (isWalkInOrder(order) || String(order?.notes || '').includes('Source: POS')) return 'pos'
  return src || 'admin'
}

function matchesTab(order, tab) {
  const statuses = TAB_STATUSES[tab]
  if (!statuses) return true
  return statuses.includes(order.status)
}

function csvEscape(value) {
  const s = String(value ?? '')
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`
  return s
}

const emptyItem = {
  productId: '',
  name: '',
  qty: '1',
  price: '',
  basePrice: '',
  addons: [],
  itemNote: '',
}

const emptyForm = {
  customerId: '',
  customerName: '',
  customerEmail: '',
  customerPhone: '',
  status: 'pending',
  notes: '',
  couponCode: '',
  items: [{ ...emptyItem }],
}

function DetailRow({ label, value, mono = false, capitalize = false }) {
  if (value == null || value === '') return null
  return (
    <div className="min-w-0">
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p
        className={`mt-0.5 text-sm font-medium break-words whitespace-pre-wrap ${
          mono ? 'font-mono text-xs' : ''
        } ${capitalize ? 'capitalize' : ''}`}
      >
        {value}
      </p>
    </div>
  )
}

function DetailSection({ title, children }) {
  return (
    <section className="rounded-xl border bg-card/40 p-3.5 space-y-3">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</h3>
      {children}
    </section>
  )
}

export default function OrdersPage() {
  const dispatch = useAppDispatch()
  const [searchParams, setSearchParams] = useSearchParams()
  const orders = useAppSelector(selectOrders)
  const customers = useAppSelector(selectCustomers)
  const products = useAppSelector(selectBranchProducts)
  const drinks = useAppSelector(selectBranchDrinks)
  const catalogAddons = useAppSelector(selectBranchAddons)
  const branchNames = useAppSelector(selectBranchNameById)
  const branches = useAppSelector(selectAccessibleActiveBranches)
  const businessDayBranches = useAppSelector(selectAccessibleBranches)
  const { token } = useAppSelector(selectAuth)
  const { canManage, permissions } = usePermission()
  const canEdit = canManage('orders')
  // Exact key only — orders.manage must NOT imply sales delete
  const canDeleteDelivered = permissions.includes('sales.delete')
  const allMode = useAppSelector(selectIsAllBranches)
  const writeBranchId = useAppSelector(selectWriteBranchId)
  const selectedBranchId = useAppSelector(selectSelectedBranchId)
  const [selected, setSelected] = useState(null)
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [couponMsg, setCouponMsg] = useState('')
  const [couponDiscount, setCouponDiscount] = useState(0)
  const [rejectOpen, setRejectOpen] = useState(false)
  const [rejectReason, setRejectReason] = useState('')
  const [rejectTarget, setRejectTarget] = useState(null)
  const [deleteId, setDeleteId] = useState(null)
  const [transferOrder, setTransferOrder] = useState(null)
  const [transferBranchId, setTransferBranchId] = useState('')
  const [transferNote, setTransferNote] = useState('')
  const [transferring, setTransferring] = useState(false)
  const [search, setSearch] = useState('')
  const [sourceFilter, setSourceFilter] = useState('all')
  const [channelFilter, setChannelFilter] = useState('all')
  const [deliveryFilter, setDeliveryFilter] = useState('all')
  const [paymentFilter, setPaymentFilter] = useState('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [minTotal, setMinTotal] = useState('')
  const [maxTotal, setMaxTotal] = useState('')
  const [deliveredView, setDeliveredView] = useState('orders') // orders | items | payments
  const salesMetrics = useAppSelector(selectSalesMetrics)

  const tabParam = searchParams.get('tab')
  const activeTab = ORDER_TABS.some((t) => t.id === tabParam) ? tabParam : 'all'

  const setActiveTab = (id) => {
    const next = new URLSearchParams(searchParams)
    if (id === 'all') next.delete('tab')
    else next.set('tab', id)
    setSearchParams(next, { replace: true })
  }

  useEffect(() => {
    if (tabParam && !ORDER_TABS.some((t) => t.id === tabParam)) {
      setActiveTab('all')
    }
  }, [tabParam])

  useEffect(() => {
    const channel = searchParams.get('channel')
    if (channel === 'walkin' || channel === 'customer') {
      setChannelFilter(channel)
    }
  }, [searchParams])

  const menuItems = useMemo(
    () => menuItemsForPicker(products, drinks),
    [products, drinks],
  )
  const branchesById = useMemo(
    () => new Map(businessDayBranches.map((branch) => [branch.id, branch])),
    [businessDayBranches],
  )

  const tabCounts = useMemo(() => {
    const counts = { all: orders.length, pending: 0, accepted: 0, rejected: 0, delivered: 0 }
    for (const o of orders) {
      if (matchesTab(o, 'pending')) counts.pending += 1
      if (matchesTab(o, 'accepted')) counts.accepted += 1
      if (matchesTab(o, 'rejected')) counts.rejected += 1
      if (matchesTab(o, 'delivered')) counts.delivered += 1
    }
    return counts
  }, [orders])

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase()
    const min = minTotal !== '' ? Number(minTotal) : null
    const max = maxTotal !== '' ? Number(maxTotal) : null
    return [...orders]
      .filter((o) => matchesTab(o, activeTab))
      .filter((o) => {
        if (sourceFilter !== 'all' && orderSource(o) !== sourceFilter) return false
        if (channelFilter === 'walkin' && !isWalkInOrder(o)) return false
        if (channelFilter === 'customer' && isWalkInOrder(o)) return false

        const notes = parseOrderNotes(o.notes)
        const delivery = String(notes.deliveryType || o.deliveryType || '').toLowerCase()
        if (deliveryFilter !== 'all') {
          if (deliveryFilter === 'pickup' && !delivery.includes('pickup')) return false
          if (deliveryFilter === 'delivery' && !delivery.includes('deliver')) return false
        }
        if (paymentFilter !== 'all') {
          const pay = String(notes.payment || '').toLowerCase()
          if (!pay.includes(paymentFilter)) return false
        }

        const businessDate = orderBusinessDate(o, branchesById)
        if (dateFrom && businessDate && businessDate < dateFrom) return false
        if (dateTo && businessDate && businessDate > dateTo) return false

        const total = Number(o.total) || 0
        if (min != null && Number.isFinite(min) && total < min) return false
        if (max != null && Number.isFinite(max) && total > max) return false

        if (!q) return true
        const hay = [
          o.id,
          formatOrderId(o.id),
          o.customerName,
          o.customerEmail,
          o.customerPhone,
          o.status,
          o.source,
          o.rejectionReason,
          o.notes,
        ]
          .join(' ')
          .toLowerCase()
        return hay.includes(q)
      })
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
  }, [
    orders,
    activeTab,
    search,
    sourceFilter,
    channelFilter,
    deliveryFilter,
    paymentFilter,
    dateFrom,
    dateTo,
    branchesById,
    minTotal,
    maxTotal,
  ])

  const hasActiveFilters =
    Boolean(search.trim()) ||
    sourceFilter !== 'all' ||
    channelFilter !== 'all' ||
    deliveryFilter !== 'all' ||
    paymentFilter !== 'all' ||
    Boolean(dateFrom) ||
    Boolean(dateTo) ||
    minTotal !== '' ||
    maxTotal !== ''

  const clearFilters = () => {
    setSearch('')
    setSourceFilter('all')
    setChannelFilter('all')
    setDeliveryFilter('all')
    setPaymentFilter('all')
    setDateFrom('')
    setDateTo('')
    setMinTotal('')
    setMaxTotal('')
  }

  const filteredSummary = useMemo(() => {
    const revenue = filteredOrders.reduce((sum, o) => sum + (Number(o.total) || 0), 0)
    return {
      count: filteredOrders.length,
      revenue,
      avg: filteredOrders.length ? revenue / filteredOrders.length : 0,
    }
  }, [filteredOrders])

  const itemSales = useMemo(() => {
    const source =
      activeTab === 'delivered'
        ? filteredOrders
        : filteredOrders.filter((o) => o.status === 'delivered')
    const map = new Map()
    for (const order of source) {
      for (const item of order.items || []) {
        const key = item.name || 'Unknown Item'
        const qty = Number(item.qty || 1)
        const price = Number(item.price || 0)
        if (!map.has(key)) map.set(key, { name: key, qty: 0, revenue: 0, orderCount: 0 })
        const curr = map.get(key)
        curr.qty += qty
        curr.revenue += qty * price
        curr.orderCount += 1
      }
    }
    return [...map.values()].sort((a, b) => b.revenue - a.revenue)
  }, [filteredOrders, activeTab])

  const downloadCsv = (filename, headers, rows) => {
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  const handleExportFiltered = () => {
    if (!filteredOrders.length) {
      toast.error('No orders to export for the current filters')
      return
    }
    const headers = [
      'Track ID',
      'Customer',
      'Email',
      'Phone',
      'Branch',
      'Source',
      'Channel',
      'Status',
      'Items',
      'Subtotal',
      'Tax',
      'Discount',
      'Total',
      'Delivery',
      'Payment',
      'Rejection Reason',
      'Business Date',
      'Created',
    ]
    const rows = filteredOrders.map((o) => {
      const notes = parseOrderNotes(o.notes)
      return [
        formatOrderId(o.id),
        o.customerName || '',
        o.customerEmail || '',
        o.customerPhone || '',
        branchNames[o.branchId] || o.branchId || '',
        orderSource(o),
        isWalkInOrder(o) ? 'walk-in' : 'customer',
        o.status,
        o.items?.length || 0,
        o.subtotal ?? '',
        o.taxAmount ?? '',
        o.couponDiscount ?? o.offerDiscount ?? '',
        o.total,
        notes.deliveryType || o.deliveryType || '',
        notes.payment || '',
        o.rejectionReason || '',
        orderBusinessDate(o, branchesById),
        o.createdAt ? formatDateTime(o.createdAt) : '',
      ].map(csvEscape)
    })
    downloadCsv(
      `orders-${activeTab}-${new Date().toISOString().slice(0, 10)}.csv`,
      headers,
      rows,
    )
    toast.success(`Exported ${filteredOrders.length} order${filteredOrders.length === 1 ? '' : 's'}`)
  }

  const handleExportSalesReport = () => {
    const delivered = filteredOrders.filter((o) => o.status === 'delivered')
    if (!delivered.length) {
      toast.error('No delivered orders to export')
      return
    }
    const headers = [
      'Order Track ID',
      'Customer Name',
      'Email',
      'Phone',
      'Branch',
      'Items Count',
      'Subtotal',
      'Tax',
      'Discount',
      'Total Revenue',
      'Business Date',
      'Delivered Date',
    ]
    const rows = delivered.map((o) =>
      [
        formatOrderId(o.id),
        o.customerName || '',
        o.customerEmail || '',
        o.customerPhone || '',
        branchNames[o.branchId] || o.branchId || 'Main',
        o.items?.length || 0,
        o.subtotal || o.total,
        o.taxAmount || 0,
        o.couponDiscount || 0,
        o.total,
        orderBusinessDate(o, branchesById),
        o.createdAt ? formatDateTime(o.createdAt) : '',
      ].map(csvEscape),
    )
    downloadCsv(
      `sales-delivered-orders-${new Date().toISOString().slice(0, 10)}.csv`,
      headers,
      rows,
    )
    toast.success('Sales report exported to CSV')
  }

  const handleExportItemSales = () => {
    if (!itemSales.length) {
      toast.error('No item sales to export')
      return
    }
    const headers = ['Product / Item', 'Units Sold', 'Orders Appeared In', 'Revenue']
    const rows = itemSales.map((item) =>
      [item.name, item.qty, item.orderCount, item.revenue].map(csvEscape),
    )
    downloadCsv(
      `item-sales-${new Date().toISOString().slice(0, 10)}.csv`,
      headers,
      rows,
    )
    toast.success('Item sales exported to CSV')
  }

  const parsedNotes = selected ? parseOrderNotes(selected.notes) : null

  const canInlineStatus = (status) =>
    ['pending', 'confirmed', 'preparing'].includes(status)

  const refreshOrders = async () => {
    const data = await fetchOrders(token, apiBranchParams(selectedBranchId))
    dispatch(setOrders(data))
  }

  const handleStatus = async (id, status, rejectionReason) => {
    const existing = orders.find((o) => o.id === id) || filteredOrders.find((o) => o.id === id)
    if (existing && isDemoRecord(existing)) {
      dispatch(updateDemoOrderStatus({
        id,
        status,
        rejectionReason: rejectionReason ?? null,
      }))
      toast.success('Demo order updated')
      return
    }
    try {
      const order = await updateOrderStatusRequest(token, id, status, rejectionReason)
      dispatch(updateOrderStatus({
        id,
        status,
        rejectionReason: order.rejectionReason ?? null,
      }))
      const label =
        status === 'confirmed'
          ? 'Received'
          : status === 'pending'
            ? 'New (unreceived)'
            : status
      toast.success(`Order updated to ${label}`)
    } catch (err) {
      toast.error(err.message || 'Failed to update order')
    }
  }

  const handleBulkStatusChange = async (order, status) => {
    if (!getUpcomingStatusOptions(order.status).some((option) => option.value === status)) {
      throw new Error(`Cannot change an order from ${order.status} to ${status}`)
    }
    if (isDemoRecord(order)) {
      dispatch(updateDemoOrderStatus({ id: order.id, status, rejectionReason: null }))
      return
    }
    if (!token) throw new Error('Please sign in again')
    const updated = await updateOrderStatusRequest(token, order.id, status)
    dispatch(updateOrderStatus({
      id: order.id,
      status,
      rejectionReason: updated.rejectionReason ?? null,
    }))
  }

  const handleStatusChange = (order, status) => {
    if (status === order.status) return
    if (status === 'rejected' || status === 'cancelled') {
      setRejectTarget({ id: order.id, status })
      setRejectReason('')
      setRejectOpen(true)
      return
    }
    handleStatus(order.id, status)
  }

  const confirmReject = async () => {
    if (!rejectTarget) return
    if (!rejectReason.trim()) {
      toast.error('Please enter a rejection reason')
      return
    }
    await handleStatus(rejectTarget.id, rejectTarget.status, rejectReason.trim())
    setRejectOpen(false)
    setRejectTarget(null)
    setRejectReason('')
  }

  const handleDeleteDelivered = async () => {
    if (!deleteId || !canDeleteDelivered) return
    const existing = orders.find((o) => o.id === deleteId)
    if (existing && existing.status !== 'delivered') {
      toast.error('Only delivered sales orders can be deleted here')
      setDeleteId(null)
      return
    }
    if (existing && isDemoRecord(existing)) {
      dispatch(deleteDemoOrder(deleteId))
      if (selected?.id === deleteId) setSelected(null)
      setDeleteId(null)
      toast.success('Demo delivered order deleted')
      return
    }
    try {
      await deleteOrderRequest(token, deleteId)
      dispatch(deleteOrder(deleteId))
      if (selected?.id === deleteId) setSelected(null)
      toast.success('Delivered order deleted')
    } catch (err) {
      toast.error(err.message || 'Failed to delete order')
    } finally {
      setDeleteId(null)
    }
  }

  const openTransfer = (order) => {
    if (!canEdit) return
    if (order.status !== 'pending') {
      toast.error('Only pending orders can be transferred')
      return
    }
    setTransferOrder(order)
    setTransferBranchId('')
    setTransferNote('')
  }

  const transferTargets = useMemo(() => {
    const fromId = transferOrder?.branchId || null
    return (branches || []).filter((b) => b.id !== fromId)
  }, [branches, transferOrder])

  const confirmTransfer = async () => {
    if (!transferOrder || !canEdit) return
    if (!transferBranchId) {
      toast.error('Select the branch to transfer to')
      return
    }
    if (isDemoRecord(transferOrder)) {
      toast.error('Demo orders cannot be transferred')
      return
    }
    setTransferring(true)
    try {
      const data = await transferOrderRequest(token, transferOrder.id, {
        branchId: transferBranchId,
        note: transferNote.trim() || undefined,
      })
      const order = data.order
      const toName = data.transfer?.toBranchName || branchNames[transferBranchId] || 'branch'
      // If viewing a single branch and order left it, drop from local list; else update.
      if (!allMode && order.branchId && order.branchId !== selectedBranchId && order.branchId !== writeBranchId) {
        dispatch(deleteOrder(order.id))
      } else {
        dispatch(updateOrder(order))
      }
      if (selected?.id === order.id) setSelected(order)
      toast.success(`Order transferred to ${toName}`)
      setTransferOrder(null)
      setTransferBranchId('')
      setTransferNote('')
    } catch (err) {
      toast.error(err.message || 'Failed to transfer order')
    } finally {
      setTransferring(false)
    }
  }

  const syncItemPrice = (item, next = {}) => {
    const merged = { ...item, ...next }
    const base = parseFloat(merged.basePrice) || 0
    const addonsTotal = calcAddonsTotal(catalogAddons, merged.addons || [])
    return {
      ...merged,
      price: String(base + addonsTotal),
    }
  }

  const updateItem = (index, field, value) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((item, i) => {
        if (i !== index) return item
        if (field === 'price') {
          return { ...item, price: value, basePrice: value, addons: [] }
        }
        if (field === 'name') {
          return { ...item, name: value, productId: '', itemKind: '' }
        }
        return { ...item, [field]: value }
      }),
    }))
  }

  const handleProductSelect = (index, product) => {
    const unit =
      product.discountedPrice != null ? product.discountedPrice : product.price
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((item, i) => {
        if (i !== index) return item
        return syncItemPrice(item, {
          productId: product.id,
          name: product.name,
          basePrice: String(unit ?? 0),
          itemKind: product.kind || product.itemType || 'product',
          addons: [],
        })
      }),
    }))
  }

  const toggleAddon = (index, addonId) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((item, i) => {
        if (i !== index) return item
        const addons = item.addons.includes(addonId)
          ? item.addons.filter((id) => id !== addonId)
          : [...item.addons, addonId]
        return syncItemPrice(item, { addons })
      }),
    }))
  }

  const availableAddonsForItem = (item) => {
    const selectedMenuItem = menuItems.find((p) => p.id === item.productId) || null
    return resolveOrderAddons(catalogAddons, selectedMenuItem)
  }

  const addItemRow = () => {
    setForm((prev) => ({ ...prev, items: [...prev.items, { ...emptyItem }] }))
  }

  const removeItemRow = (index) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.length > 1 ? prev.items.filter((_, i) => i !== index) : prev.items,
    }))
  }

  const handleCustomerPick = (customer) => {
    setForm((prev) => ({
      ...prev,
      customerId: customer.id,
      customerName: customer.name || '',
      customerEmail: customer.email || '',
      customerPhone: customer.phone || '',
    }))
  }

  const handleCustomerClear = () => {
    setForm((prev) => ({
      ...prev,
      customerId: '',
      customerName: '',
      customerEmail: '',
      customerPhone: '',
    }))
  }

  const itemsSubtotal = form.items.reduce((sum, item) => {
    const qty = parseInt(item.qty, 10) || 1
    const price = parseFloat(item.price) || 0
    return sum + qty * price
  }, 0)

  const applyCoupon = async () => {
    const code = form.couponCode.trim()
    if (!code) {
      setCouponMsg('')
      setCouponDiscount(0)
      return
    }
    try {
      const result = await validateCouponRequest(token, { code, subtotal: itemsSubtotal })
      if (result.valid) {
        setCouponDiscount(Number(result.discount) || 0)
        setCouponMsg(result.message || 'Coupon applied')
        toast.success('Coupon valid')
      } else {
        setCouponDiscount(0)
        setCouponMsg(result.message || 'Invalid coupon')
        toast.error(result.message || 'Invalid coupon')
      }
    } catch (err) {
      setCouponDiscount(0)
      setCouponMsg(err.message || 'Validation failed')
      toast.error(err.message || 'Failed to validate coupon')
    }
  }

  const handleSave = async () => {
    const prepared = form.items
      .filter((item) => item.name.trim())
      .map((item) => ({
        productId: item.productId || undefined,
        name: item.name.trim(),
        qty: parseInt(item.qty, 10) || 1,
        price: parseFloat(item.price) || 0,
        addonNames: getAddonNames(catalogAddons, item.addons),
        itemNote: item.itemNote,
      }))

    if (!prepared.length) {
      toast.error('Add at least one item')
      return
    }

    if (!form.customerId && !form.customerName.trim()) {
      toast.error('Select a customer or enter a customer name')
      return
    }

    setSaving(true)
    try {
      const notes = buildManualOrderNotes({
        freeNotes: form.notes,
        items: prepared,
      })

      const payload = {
        customerId: form.customerId || undefined,
        customerName: form.customerName.trim(),
        customerEmail: form.customerEmail.trim() || undefined,
        customerPhone: form.customerPhone.trim() || undefined,
        status: form.status,
        notes,
        couponCode: form.couponCode.trim() || undefined,
        source: 'admin',
        branchId: writeBranchId,
        items: prepared.map(({ productId, name, qty, price }) => ({
          productId,
          name,
          qty,
          price,
        })),
      }

      const order = await createOrder(token, payload)
      dispatch(addOrder(order))
      await refreshOrders()
      toast.success('Manual order created')
      setOpen(false)
      setForm(emptyForm)
      setCouponMsg('')
      setCouponDiscount(0)
    } catch (err) {
      toast.error(err.message || 'Failed to create order')
    } finally {
      setSaving(false)
    }
  }

  const columns = [
    {
      header: 'Track ID',
      key: 'id',
      render: (r) => (
        <button
          type="button"
          className="font-mono text-xs font-semibold tracking-wide text-primary hover:underline"
          title="Click to copy track ID"
          onClick={() => {
            navigator.clipboard?.writeText(String(r.id || '')).then(
              () => toast.success(`Copied track ID: ${formatOrderId(r.id)}`),
              () => {},
            )
          }}
        >
          {formatOrderId(r.id)}
        </button>
      ),
    },
    { header: 'Customer', key: 'customerName' },
    ...(allMode
      ? [{ header: 'Branch', render: (r) => <BranchBadge branchId={r.branchId} /> }]
      : []),
    { header: 'Source', render: (r) => <StatusBadge status={r.source || 'admin'} /> },
    {
      header: 'Items',
      render: (r) => (
        <span
          className="text-xs font-medium"
          title={(r.items || []).map((i) => `${i.qty}× ${i.name}`).join(', ')}
        >
          {r.items?.length || 0} item{(r.items?.length || 0) !== 1 ? 's' : ''}
        </span>
      ),
    },
    {
      header: activeTab === 'delivered' ? 'Total Sales' : 'Total',
      render: (r) => (
        <span
          className={cn(
            'font-semibold tabular-nums',
            r.status === 'delivered' && 'text-emerald-600 dark:text-emerald-400',
          )}
        >
          {formatCurrency(r.total)}
        </span>
      ),
    },
    {
      header: 'Channel',
      render: (r) => (
        <span className="text-xs text-muted-foreground">
          {isWalkInOrder(r) ? 'Walk-in / POS' : 'Customer'}
        </span>
      ),
    },
    {
      header: 'Status',
      render: (r) =>
        canEdit && canInlineStatus(r.status) ? (
          <OrderStatusSelect
            key={`${r.id}-${r.status}`}
            value={r.status}
            options={getUpcomingStatusOptions(r.status)}
            onChange={(status) => handleStatusChange(r, status)}
          />
        ) : (
          <StatusBadge status={r.status} />
        ),
    },
    ...(activeTab === 'rejected' || activeTab === 'all'
      ? [
          {
            header: 'Reason',
            render: (r) =>
              r.rejectionReason ? (
                <span
                  className="block max-w-[160px] truncate text-sm text-muted-foreground"
                  title={r.rejectionReason}
                >
                  {r.rejectionReason}
                </span>
              ) : (
                <span className="text-muted-foreground">—</span>
              ),
          },
        ]
      : []),
    {
      header: 'Business Date',
      render: (r) => {
        const businessDate = orderBusinessDate(r, branchesById)
        return (
          <span title={r.createdAt ? `Created ${formatDateTime(r.createdAt)}` : undefined}>
            {businessDate ? formatDate(businessDate) : '—'}
          </span>
        )
      },
    },
    {
      header: 'Actions',
      render: (r) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon"><MoreHorizontal className="h-4 w-4" /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => setSelected(r)}>
              <Eye className="mr-2 h-4 w-4" /> View Full Details
            </DropdownMenuItem>
            {canEdit && r.status === 'pending' ? (
              <DropdownMenuItem onClick={() => openTransfer(r)}>
                <ArrowRightLeft className="mr-2 h-4 w-4" /> Transfer to branch
              </DropdownMenuItem>
            ) : null}
            {canDeleteDelivered && r.status === 'delivered' ? (
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onClick={() => setDeleteId(r.id)}
              >
                <Trash2 className="mr-2 h-4 w-4" /> Delete sales order
              </DropdownMenuItem>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ]

  const tabDescriptions = {
    all: 'Every order across statuses — search, filter, and export from one place',
    pending: 'New orders waiting to be received',
    accepted: 'Received and preparing orders in the kitchen flow',
    rejected: 'Cancelled and rejected orders with reasons',
    delivered: 'Delivered sales record, revenue analytics, and item performance',
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Orders"
        description={tabDescriptions[activeTab] || tabDescriptions.all}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="outline" className="gap-2">
                  <Download className="h-4 w-4" />
                  Export
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={handleExportFiltered}>
                  Export filtered orders (CSV)
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleExportSalesReport}>
                  Export sales / delivered report
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleExportItemSales}>
                  Export item sales breakdown
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            {canEdit ? (
              <Button
                type="button"
                onClick={() => {
                  setForm(emptyForm)
                  setCouponMsg('')
                  setCouponDiscount(0)
                  setOpen(true)
                }}
              >
                Add Manual Order
              </Button>
            ) : null}
          </div>
        }
      />

      <div className="flex flex-wrap items-center gap-1 rounded-xl border bg-muted/30 p-1">
        {ORDER_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              'inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
              activeTab === tab.id
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {tab.label}
            <span
              className={cn(
                'inline-flex min-w-5 items-center justify-center rounded-md px-1.5 py-0.5 text-[10px] font-semibold',
                activeTab === tab.id
                  ? 'bg-primary/15 text-primary'
                  : 'bg-background/80 text-muted-foreground',
              )}
            >
              {tabCounts[tab.id] ?? 0}
            </span>
          </button>
        ))}
      </div>

      {activeTab === 'delivered' ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="border-emerald-500/20 bg-emerald-500/5">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Total Sales Revenue
              </CardTitle>
              <TrendingUp className="h-4 w-4 text-emerald-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-emerald-700 dark:text-emerald-400">
                {formatCurrency(salesMetrics.totalRevenue)}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                From {salesMetrics.deliveredCount} delivered order
                {salesMetrics.deliveredCount !== 1 ? 's' : ''}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Delivered Orders
              </CardTitle>
              <ShoppingBag className="h-4 w-4 text-blue-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{salesMetrics.deliveredCount}</div>
              <p className="mt-1 text-xs text-muted-foreground">Successfully fulfilled</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Average Order Value
              </CardTitle>
              <Receipt className="h-4 w-4 text-amber-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{formatCurrency(salesMetrics.avgOrderValue)}</div>
              <p className="mt-1 text-xs text-muted-foreground">Per delivered sale</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Today&apos;s Sales Cash
              </CardTitle>
              <Calendar className="h-4 w-4 text-purple-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-purple-700 dark:text-purple-400">
                {formatCurrency(salesMetrics.todayRevenue)}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {salesMetrics.todayCount} order{salesMetrics.todayCount !== 1 ? 's' : ''} today
              </p>
            </CardContent>
          </Card>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-3">
          <Card>
            <CardContent className="flex items-center justify-between gap-3 p-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">In view</p>
                <p className="mt-1 text-xl font-bold tabular-nums">{filteredSummary.count}</p>
              </div>
              <ShoppingBag className="h-5 w-5 text-muted-foreground" />
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex items-center justify-between gap-3 p-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Total value</p>
                <p className="mt-1 text-xl font-bold tabular-nums">{formatCurrency(filteredSummary.revenue)}</p>
              </div>
              <DollarSign className="h-5 w-5 text-muted-foreground" />
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex items-center justify-between gap-3 p-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Average</p>
                <p className="mt-1 text-xl font-bold tabular-nums">{formatCurrency(filteredSummary.avg)}</p>
              </div>
              <Receipt className="h-5 w-5 text-muted-foreground" />
            </CardContent>
          </Card>
        </div>
      )}

      <div className="space-y-3 rounded-xl border bg-card/40 p-3">
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-[200px] flex-1 space-y-1">
            <Label className="text-xs text-muted-foreground">Search</Label>
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Track ID, customer, phone, email…"
            />
          </div>
          <div className="w-[140px] space-y-1">
            <Label className="text-xs text-muted-foreground">Source</Label>
            <Select value={sourceFilter} onValueChange={setSourceFilter}>
              <SelectTrigger className="h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All sources</SelectItem>
                <SelectItem value="website">Website</SelectItem>
                <SelectItem value="admin">Admin</SelectItem>
                <SelectItem value="pos">POS</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="w-[150px] space-y-1">
            <Label className="text-xs text-muted-foreground">Channel</Label>
            <Select value={channelFilter} onValueChange={setChannelFilter}>
              <SelectTrigger className="h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All channels</SelectItem>
                <SelectItem value="customer">Saved customer</SelectItem>
                <SelectItem value="walkin">Walk-in / POS</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="w-[140px] space-y-1">
            <Label className="text-xs text-muted-foreground">Delivery</Label>
            <Select value={deliveryFilter} onValueChange={setDeliveryFilter}>
              <SelectTrigger className="h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All types</SelectItem>
                <SelectItem value="pickup">Pickup</SelectItem>
                <SelectItem value="delivery">Delivery</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="w-[140px] space-y-1">
            <Label className="text-xs text-muted-foreground">Payment</Label>
            <Select value={paymentFilter} onValueChange={setPaymentFilter}>
              <SelectTrigger className="h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All payments</SelectItem>
                <SelectItem value="cash">Cash</SelectItem>
                <SelectItem value="card">Card</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <div className="w-[150px] space-y-1">
            <Label className="text-xs text-muted-foreground">From business date</Label>
            <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="h-9" />
          </div>
          <div className="w-[150px] space-y-1">
            <Label className="text-xs text-muted-foreground">To business date</Label>
            <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="h-9" />
          </div>
          <div className="w-[120px] space-y-1">
            <Label className="text-xs text-muted-foreground">Min total</Label>
            <Input
              type="number"
              min="0"
              step="0.01"
              value={minTotal}
              onChange={(e) => setMinTotal(e.target.value)}
              placeholder="0"
              className="h-9"
            />
          </div>
          <div className="w-[120px] space-y-1">
            <Label className="text-xs text-muted-foreground">Max total</Label>
            <Input
              type="number"
              min="0"
              step="0.01"
              value={maxTotal}
              onChange={(e) => setMaxTotal(e.target.value)}
              placeholder="∞"
              className="h-9"
            />
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {hasActiveFilters ? (
              <Button type="button" variant="ghost" size="sm" onClick={clearFilters}>
                <X className="mr-1 h-3.5 w-3.5" />
                Clear filters
              </Button>
            ) : null}
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          Showing {filteredOrders.length} of {tabCounts[activeTab] ?? 0} in this tab
          {hasActiveFilters ? ' · filters applied' : ''}
          {' · '}
          {formatCurrency(filteredSummary.revenue)} total
        </p>
      </div>

      {activeTab === 'delivered' ? (
        <Tabs value={deliveredView} onValueChange={setDeliveredView} className="space-y-4">
          <TabsList className="grid w-full max-w-lg grid-cols-3">
            <TabsTrigger value="orders" className="gap-1.5">
              <ShoppingBag className="h-3.5 w-3.5" />
              Orders ({filteredOrders.length})
            </TabsTrigger>
            <TabsTrigger value="items" className="gap-1.5">
              <Package className="h-3.5 w-3.5" />
              Item breakdown
            </TabsTrigger>
            <TabsTrigger value="payments" className="gap-1.5">
              <Banknote className="h-3.5 w-3.5" />
              Payments
            </TabsTrigger>
          </TabsList>

          <TabsContent value="orders" className="space-y-4">
            <DataTable
              data={filteredOrders}
              columns={columns}
              emptyMessage="No delivered orders match these filters."
            />
          </TabsContent>

          <TabsContent value="items" className="space-y-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-3">
                <CardTitle className="text-base font-semibold">
                  Itemized sales from delivered orders
                </CardTitle>
                <Button type="button" variant="outline" size="sm" onClick={handleExportItemSales}>
                  <Download className="mr-1.5 h-3.5 w-3.5" />
                  Export items
                </Button>
              </CardHeader>
              <CardContent>
                {itemSales.length === 0 ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">
                    No item sales data for the current filters.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b text-left text-xs uppercase tracking-wider text-muted-foreground">
                          <th className="pb-3 font-semibold">Product / Item</th>
                          <th className="pb-3 text-center font-semibold">Units</th>
                          <th className="pb-3 text-center font-semibold">In orders</th>
                          <th className="pb-3 text-right font-semibold">Revenue</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {itemSales.map((item, idx) => (
                          <tr key={item.name} className="transition-colors hover:bg-muted/50">
                            <td className="flex items-center gap-2 py-3 font-medium">
                              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                                {idx + 1}
                              </span>
                              {item.name}
                            </td>
                            <td className="py-3 text-center font-mono">{item.qty}</td>
                            <td className="py-3 text-center text-muted-foreground">{item.orderCount}</td>
                            <td className="py-3 text-right font-semibold text-emerald-600 dark:text-emerald-400">
                              {formatCurrency(item.revenue)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="payments" className="space-y-4">
            <div className="grid gap-4 md:grid-cols-3">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Cash on Delivery
                  </CardTitle>
                  <Banknote className="h-4 w-4 text-emerald-600" />
                </CardHeader>
                <CardContent>
                  <div className="text-xl font-bold">
                    {formatCurrency(salesMetrics.paymentBreakdown.cash)}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">Cash collected on fulfillment</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Card / POS
                  </CardTitle>
                  <CreditCard className="h-4 w-4 text-blue-600" />
                </CardHeader>
                <CardContent>
                  <div className="text-xl font-bold">
                    {formatCurrency(salesMetrics.paymentBreakdown.card)}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">Card reader / POS machine</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Online / Digital
                  </CardTitle>
                  <DollarSign className="h-4 w-4 text-purple-600" />
                </CardHeader>
                <CardContent>
                  <div className="text-xl font-bold">
                    {formatCurrency(salesMetrics.paymentBreakdown.online)}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">Online portal / mobile payments</p>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      ) : (
        <DataTable
          data={filteredOrders}
          columns={columns}
          bulkStatusOptions={canEdit
            ? MANUAL_ORDER_STATUS_OPTIONS.filter((option) => option.value !== 'pending')
            : undefined}
          bulkStatusCanSelect={(order) => canInlineStatus(order.status)}
          onBulkStatusChange={canEdit ? handleBulkStatusChange : undefined}
          emptyMessage="No orders match this tab and filters."
        />
      )}

      <FormDialog
        open={open}
        onOpenChange={setOpen}
        title="Add Manual Order"
        size="xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving || !canEdit}>{saving ? 'Saving...' : 'Create Order'}</Button>
          </>
        }
      >
        <FormSection title="Customer">
          <div className="grid gap-2">
            <Label>Existing Customer</Label>
            <CustomerSearchSelect
              customers={customers}
              customerId={form.customerId}
              customerName={form.customerName}
              onSelect={handleCustomerPick}
              onClear={handleCustomerClear}
              placeholder="Search customer by name, email, or phone..."
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label>Customer Name</Label>
              <Input value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} />
            </div>
            <div className="grid gap-2">
              <Label>Status</Label>
              <OrderStatusSelect
                value={form.status}
                options={MANUAL_ORDER_STATUS_OPTIONS}
                onChange={(status) => setForm({ ...form, status })}
                className="w-full h-9 text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label>Email</Label>
              <Input type="email" value={form.customerEmail} onChange={(e) => setForm({ ...form, customerEmail: e.target.value })} />
            </div>
            <div className="grid gap-2">
              <Label>Phone</Label>
              <Input value={form.customerPhone} onChange={(e) => setForm({ ...form, customerPhone: e.target.value })} />
            </div>
          </div>
        </FormSection>

        <FormSection title="Items">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label>Order Items</Label>
              <Button type="button" variant="outline" size="sm" onClick={addItemRow}>
                <Plus className="mr-1 h-4 w-4" /> Add Item
              </Button>
            </div>
            {form.items.map((item, index) => (
              <div key={index} className="rounded-lg border p-3 space-y-3">
                <div className="grid grid-cols-[1fr_80px_120px_40px] gap-2 items-end">
                  <div className="grid gap-1">
                    <Label className="text-xs">Menu item</Label>
                    <ProductSearchSelect
                      products={menuItems}
                      value={item.name}
                      productId={item.productId}
                      onSelect={(product) => handleProductSelect(index, product)}
                      onNameChange={(name) => updateItem(index, 'name', name)}
                      placeholder="Select product or drink..."
                      searchPlaceholder="Search products & drinks..."
                      emptyLabel="No menu items found"
                    />
                  </div>
                  <div className="grid gap-1">
                    <Label className="text-xs">Qty</Label>
                    <Input type="number" min="1" value={item.qty} onChange={(e) => updateItem(index, 'qty', e.target.value)} />
                  </div>
                  <div className="grid gap-1">
                    <Label className="text-xs">Price (PKR)</Label>
                    <Input type="number" min="0" step="0.01" value={item.price} onChange={(e) => updateItem(index, 'price', e.target.value)} />
                  </div>
                  <Button type="button" variant="ghost" size="icon" onClick={() => removeItemRow(index)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
                {(() => {
                  const itemAddons = availableAddonsForItem(item)
                  if (!itemAddons.length) {
                    return (
                      <p className="text-xs text-muted-foreground">
                        No catalog add-ons available for this item.
                      </p>
                    )
                  }
                  return (
                    <div className="space-y-2">
                      <Label className="text-xs">Add-ons</Label>
                      <div className="grid grid-cols-2 gap-2">
                        {itemAddons.map((addon) => (
                          <label key={addon.id} className="flex items-center gap-2 text-sm cursor-pointer">
                            <Checkbox
                              checked={item.addons.includes(addon.id)}
                              onCheckedChange={() => toggleAddon(index, addon.id)}
                            />
                            <span>{addon.name}</span>
                            <span className="text-muted-foreground">+{formatCurrency(addon.price)}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  )
                })()}
                <div className="grid gap-1">
                  <Label className="text-xs">Item note</Label>
                  <Input
                    placeholder="Special instructions for this item"
                    value={item.itemNote}
                    onChange={(e) => updateItem(index, 'itemNote', e.target.value)}
                  />
                </div>
              </div>
            ))}
          </div>
        </FormSection>

        <FormSection title="Notes & totals">
          <div className="grid gap-2">
            <Label>Notes</Label>
            <Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Optional notes" />
          </div>
          <div className="grid gap-2">
            <Label>Coupon code</Label>
            <div className="flex gap-2">
              <Input
                value={form.couponCode}
                maxLength={10}
                onChange={(e) => {
                  setForm({ ...form, couponCode: e.target.value.replace(/[^a-z0-9]/gi, '').toUpperCase().slice(0, 10) })
                  setCouponMsg('')
                  setCouponDiscount(0)
                }}
                placeholder="COUPON8716"
              />
              <Button type="button" variant="outline" onClick={applyCoupon}>
                Apply
              </Button>
            </div>
            {couponMsg && (
              <p className="text-xs text-muted-foreground">
                {couponMsg}
                {couponDiscount > 0 ? ` (−${formatCurrency(couponDiscount)})` : ''}
              </p>
            )}
          </div>
          <div className="rounded-md border px-3 py-2 text-sm space-y-1">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Items subtotal</span>
              <span className="tabular-nums">{formatCurrency(itemsSubtotal)}</span>
            </div>
            {couponDiscount > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Coupon</span>
                <span className="tabular-nums">−{formatCurrency(couponDiscount)}</span>
              </div>
            )}
            <div className="flex justify-between font-medium">
              <span>Est. total</span>
              <span className="tabular-nums">
                {formatCurrency(Math.max(0, itemsSubtotal - couponDiscount))}
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Final total (offers + tax) is calculated by the server on create.
            </p>
          </div>
        </FormSection>
      </FormDialog>

      <FormDialog
        open={rejectOpen}
        onOpenChange={setRejectOpen}
        title="Reject order"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setRejectOpen(false)}>Cancel</Button>
            <Button variant="destructive" onClick={confirmReject}>Confirm Reject</Button>
          </>
        }
      >
        <div className="grid gap-2">
          <Label htmlFor="reject-reason">Why is this order being rejected?</Label>
          <Textarea
            id="reject-reason"
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="e.g. Item out of stock, invalid address, customer request..."
            rows={4}
          />
        </div>
      </FormDialog>

      <Sheet open={!!selected} onOpenChange={() => setSelected(null)}>
        <SheetContent className="sm:max-w-md overflow-y-auto p-0">
          <SheetHeader className="border-b px-4 py-4 pr-12">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <SheetTitle className="text-lg">Order details</SheetTitle>
                <p className="mt-1 text-xs text-muted-foreground">Track ID</p>
                <button
                  type="button"
                  className="mt-0.5 font-mono text-sm font-semibold text-primary hover:underline"
                  title="Click to copy"
                  onClick={() => {
                    if (!selected?.id) return
                    navigator.clipboard?.writeText(String(selected.id)).then(
                      () => toast.success(`Copied: ${formatOrderId(selected.id)}`),
                      () => {},
                    )
                  }}
                >
                  {selected ? formatOrderId(selected.id) : ''}
                </button>
              </div>
              <div className="flex shrink-0 flex-wrap justify-end gap-1.5">
                {selected && <StatusBadge status={selected.status} />}
                {selected && <StatusBadge status={selected.source || 'admin'} />}
                {selected?.branchId ? <BranchBadge branchId={selected.branchId} /> : null}
              </div>
            </div>
          </SheetHeader>
          {selected && parsedNotes && (
            <div className="space-y-3 p-4">
              <DetailSection title="Order info">
                <div className="grid grid-cols-2 gap-3">
                  <DetailRow label="Created" value={formatDateTime(selected.createdAt)} />
                  <DetailRow label="Updated" value={formatDateTime(selected.updatedAt)} />
                </div>
              </DetailSection>

              <DetailSection title="Customer">
                <div className="grid grid-cols-2 gap-3">
                  <DetailRow label="Name" value={selected.customerName} />
                  <DetailRow label="Phone" value={selected.customerPhone} />
                  <DetailRow label="Email" value={selected.customerEmail} />
                  <DetailRow label="Alt. phone" value={parsedNotes.alternatePhone} />
                </div>
              </DetailSection>

              {(parsedNotes.deliveryType || parsedNotes.address || parsedNotes.branch || parsedNotes.payment) && (
                <DetailSection title="Delivery & payment">
                  <div className="grid grid-cols-2 gap-3">
                    <DetailRow label="Type" value={parsedNotes.deliveryType} capitalize />
                    <DetailRow label="Payment" value={parsedNotes.payment} capitalize />
                    <DetailRow label="Address" value={parsedNotes.address} />
                    <DetailRow label="Branch" value={parsedNotes.branch} />
                    <DetailRow label="Landmark" value={parsedNotes.landmark} />
                  </div>
                  {parsedNotes.instructions && (
                    <DetailRow label="Instructions" value={parsedNotes.instructions} />
                  )}
                </DetailSection>
              )}

              <DetailSection title="Items">
                <div className="space-y-2">
                  {selected.items.map((item, i) => {
                    const extras = getItemExtras(parsedNotes, item.name)
                    return (
                      <div
                        key={item.id || i}
                        className="rounded-lg border border-border/60 bg-background/50 px-3 py-2.5"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-medium leading-snug">
                              <span className="text-muted-foreground">{item.qty}×</span> {item.name}
                            </p>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {formatCurrency(item.price)} each
                            </p>
                            {extras.addons && (
                              <p className="mt-1 text-xs text-muted-foreground">+ {extras.addons}</p>
                            )}
                            {extras.note && (
                              <p className="mt-0.5 text-xs italic text-muted-foreground">{extras.note}</p>
                            )}
                          </div>
                          <span className="shrink-0 text-sm font-semibold tabular-nums">
                            {formatCurrency(item.qty * item.price)}
                          </span>
                        </div>
                      </div>
                    )
                  })}
                </div>
                <div className="flex items-center justify-between border-t pt-3">
                  <span className="text-sm font-medium text-muted-foreground">Total</span>
                  <span className="text-base font-bold tabular-nums">{formatCurrency(selected.total)}</span>
                </div>
                {(selected.subtotal != null || selected.couponCode || Number(selected.taxAmount) > 0) && (
                  <div className="mt-2 space-y-1 text-xs text-muted-foreground">
                    {selected.subtotal != null && (
                      <div className="flex justify-between">
                        <span>Subtotal</span>
                        <span>{formatCurrency(selected.subtotal)}</span>
                      </div>
                    )}
                    {Number(selected.offerDiscount) > 0 && (
                      <div className="flex justify-between">
                        <span>Offer</span>
                        <span>−{formatCurrency(selected.offerDiscount)}</span>
                      </div>
                    )}
                    {Number(selected.couponDiscount) > 0 && (
                      <div className="flex justify-between">
                        <span>Coupon {selected.couponCode ? `(${selected.couponCode})` : ''}</span>
                        <span>−{formatCurrency(selected.couponDiscount)}</span>
                      </div>
                    )}
                    {Number(selected.taxAmount) > 0 && (
                      <div className="flex justify-between">
                        <span>Tax</span>
                        <span>{formatCurrency(selected.taxAmount)}</span>
                      </div>
                    )}
                  </div>
                )}
              </DetailSection>

              {parsedNotes.other && (
                <DetailSection title="Other notes">
                  <p className="text-sm whitespace-pre-wrap text-muted-foreground">{parsedNotes.other}</p>
                </DetailSection>
              )}

              {!parsedNotes.deliveryType && !parsedNotes.other && selected.notes && (
                <DetailSection title="Notes">
                  <p className="text-sm whitespace-pre-wrap text-muted-foreground">{selected.notes}</p>
                </DetailSection>
              )}

              {selected.rejectionReason && (
                <DetailSection title="Rejection reason">
                  <p className="text-sm whitespace-pre-wrap text-destructive">{selected.rejectionReason}</p>
                </DetailSection>
              )}
            </div>
          )}
        </SheetContent>
      </Sheet>

      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={(o) => !o && setDeleteId(null)}
        title="Delete delivered order?"
        description="This permanently removes the sales record and cannot be undone. Revenue totals will update."
        confirmLabel="Delete"
        onConfirm={handleDeleteDelivered}
      />

      <FormDialog
        open={!!transferOrder}
        onOpenChange={(o) => {
          if (!o) {
            setTransferOrder(null)
            setTransferBranchId('')
            setTransferNote('')
          }
        }}
        title="Transfer order"
        description="Move this pending order to another branch. Status stays Pending."
        size="sm"
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => setTransferOrder(null)}
              disabled={transferring}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={confirmTransfer}
              disabled={transferring || !transferBranchId || transferTargets.length === 0}
            >
              {transferring ? 'Transferring…' : 'Transfer'}
            </Button>
          </>
        }
      >
        <FormSection title="Order">
          <div className="space-y-1 text-sm">
            <p>
              <span className="text-muted-foreground">Track ID: </span>
              <span className="font-mono font-semibold">
                {transferOrder ? formatOrderId(transferOrder.id) : '—'}
              </span>
            </p>
            <p>
              <span className="text-muted-foreground">Customer: </span>
              {transferOrder?.customerName || '—'}
            </p>
            <p>
              <span className="text-muted-foreground">Current branch: </span>
              <span className="font-medium">
                {transferOrder?.branchId
                  ? branchNames[transferOrder.branchId] || transferOrder.branchId
                  : 'Unassigned'}
              </span>
            </p>
          </div>
        </FormSection>
        <FormSection title="Transfer to">
          <div className="grid gap-2">
            <Label>Destination branch</Label>
            {transferTargets.length ? (
              <Select value={transferBranchId || undefined} onValueChange={setTransferBranchId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select branch…" />
                </SelectTrigger>
                <SelectContent>
                  {transferTargets.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.name}
                      {b.city ? ` · ${b.city}` : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <p className="text-sm text-muted-foreground">
                No other active branches available to transfer to.
              </p>
            )}
          </div>
          <div className="grid gap-2">
            <Label htmlFor="transfer-note">Note (optional)</Label>
            <Input
              id="transfer-note"
              value={transferNote}
              onChange={(e) => setTransferNote(e.target.value)}
              placeholder="Reason for transfer"
              maxLength={500}
            />
          </div>
        </FormSection>
      </FormDialog>
    </div>
  )
}
