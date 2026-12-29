import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import {
  Search,
  Minus,
  Plus,
  Trash2,
  Hand,
  RotateCcw,
  Banknote,
  Package,
  UserPlus,
  User,
  Check,
  MapPin,
  ArrowLeft,
  LogOut,
  ChevronDown,
  Printer,
} from 'lucide-react'
import { CustomerSearchSelect } from '@/components/shared/CustomerSearchSelect'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import {
  selectAuth,
  selectAccessibleActiveBranches,
  selectBranchBrands,
  selectBranchCategories,
  selectBranchProducts,
  selectCustomers,
  selectIsAllBranches,
  selectCurrentBranch,
  selectWriteBranchId,
  selectBranchCardOffers,
  selectBranchDiscounts,
  selectBranchAddons,
  selectBranchMeals,
  selectBranchDeals,
} from '@/store/selectors'
import { applyChannelDiscounts } from '@/lib/discounts'
import { resolveOrderAddons } from '@/lib/orderAddons'
import { setSelectedBranchId } from '@/store/slices/branchesSlice'
import { addOrder } from '@/store/slices/ordersSlice'
import { setCustomers } from '@/store/slices/customersSlice'
import { ApiError, createOrder, fetchCustomers, reserveOrderToken, resolveMediaUrl } from '@/lib/api'
import { newClientOrderId, queueOrder } from '@/lib/offlineQueue'
import { formatCurrency, formatOrderId } from '@/lib/formatters'
import { buildKotHtml, buildSlipData, printHtmlInIframe } from '@/lib/receiptPrint'
import { usePermission } from '@/hooks/usePermission'
import { PosOnlineOrders } from './PosOnlineOrders'
import { getPosExitPath } from '@/lib/permissions'
import { logout } from '@/store/slices/authSlice'
import { cn } from '@/lib/utils'
import { addHold, loadHolds, removeHold } from './posHold'
import { computePosCartTax, taxFieldsFromProduct } from './posTax'
import { PosReceiptDialog } from './PosReceiptDialog'
import { PosCheckoutDialog } from './PosCheckoutDialog'
import { isDealEnabledForChannel, priceProductForChannel } from '@/lib/channelProducts'

const WALK_IN = {
  customerId: '',
  customerName: 'Walk-in Customer',
  customerEmail: '',
  customerPhone: '',
  customerAddress: '',
  channel: 'walk-in',
}

const CUSTOMER_CHANNELS = [
  { value: 'walk-in', label: 'Walk-in / POS' },
  { value: 'on-call', label: 'On call' },
  { value: 'foodpanda', label: 'Foodpanda' },
]

function channelLabelOf(value) {
  return CUSTOMER_CHANNELS.find((c) => c.value === value)?.label || CUSTOMER_CHANNELS[0].label
}

/** POS item amounts: > .50 rounds up, otherwise rounds down. */
function roundPosAmount(amount) {
  const n = Number(amount)
  if (!Number.isFinite(n) || n === 0) return 0
  const sign = n < 0 ? -1 : 1
  const abs = Math.abs(n)
  const whole = Math.floor(abs)
  const fraction = abs - whole
  return sign * (fraction > 0.5 ? whole + 1 : whole)
}

function productUnitPrice(product) {
  if (product.discountedPrice != null && product.discountedPrice !== '') {
    return roundPosAmount(product.discountedPrice)
  }
  return roundPosAmount(product.price ?? 0)
}

/** List / comparison price when higher than the POS selling price. */
function productComparePrice(product) {
  const sell = productUnitPrice(product)
  const list = roundPosAmount(product.price ?? 0)
  if (list > sell) return list
  return null
}

function isSellable(product) {
  if (!product) return false
  if (product.status === 'inactive' || product.status === 'out_of_stock') return false
  const stock = Number(product.stock)
  if (Number.isFinite(stock) && stock === 0) return false
  return true
}

function stockLabel(product) {
  const stock = Number(product.stock)
  if (!Number.isFinite(stock) || stock < 0) return '∞'
  return `${stock} pc`
}

/** Deal list price vs original (struck-through) price, mirroring productComparePrice. */
function dealUnitPrice(deal) {
  return roundPosAmount(deal.price ?? 0)
}

function dealComparePrice(deal) {
  const sell = dealUnitPrice(deal)
  const list = roundPosAmount(deal.originalPrice ?? 0)
  return list > sell ? list : null
}

function optionsSignature(addons = [], meals = []) {
  return `${addons.map((a) => a.id).sort().join(',')}|${meals.map((m) => m.id).sort().join(',')}`
}

const DEALS_FILTER = '__deals__'

// Lines with different add-ons or meals must not merge into one cart row.
function cartLineKey(line) {
  return `${line.productId}:${line.variationId || ''}:${optionsSignature(line.selectedAddons, line.selectedMeals)}`
}

function lineOptionsLabel(line) {
  const meals = (line.selectedMeals || []).map((m) => `Meal: ${m.name}`)
  const addons = (line.selectedAddons || []).map((a) => `+ ${a.name}`)
  return [...meals, ...addons].join(', ')
}

function applyDiscountToItems(items, discount) {
  if (!discount || discount <= 0) {
    return items.map((i) => ({ ...i, price: roundPosAmount(i.price) }))
  }
  const copy = items.map((i) => ({ ...i, price: roundPosAmount(i.price) }))
  let remaining = roundPosAmount(discount)
  for (let i = copy.length - 1; i >= 0 && remaining > 0; i--) {
    const lineTotal = Number(copy[i].price) * Number(copy[i].qty)
    if (lineTotal <= remaining) {
      remaining -= lineTotal
      copy[i].price = 0
    } else {
      const newLine = lineTotal - remaining
      copy[i].price = roundPosAmount(newLine / copy[i].qty)
      remaining = 0
    }
  }
  return copy
}

export default function PosPage() {
  const navigate = useNavigate()
  const dispatch = useAppDispatch()
  const { can, canManage, permissions } = usePermission()
  const canPunch = canManage('pos')
  const { token } = useAppSelector(selectAuth)
  const exitPath = getPosExitPath(permissions)

  const baseProducts = useAppSelector(selectBranchProducts)
  const menuLoaded = useAppSelector((s) => s.products.loaded)
  const categories = useAppSelector(selectBranchCategories)
  const discountRules = useAppSelector(selectBranchDiscounts)
  const brands = useAppSelector(selectBranchBrands)
  const customers = useAppSelector(selectCustomers)
  const taxCodes = useAppSelector((s) => s.settings.taxCodes || [])
  const writeBranchId = useAppSelector(selectWriteBranchId)
  const allLocations = useAppSelector(selectIsAllBranches)
  const currentBranch = useAppSelector(selectCurrentBranch)
  const branches = useAppSelector(selectAccessibleActiveBranches)
  const cardOffers = useAppSelector(selectBranchCardOffers)
  const catalogAddons = useAppSelector(selectBranchAddons)
  const catalogMeals = useAppSelector(selectBranchMeals)
  // const catalogDeals = useAppSelector(selectBranchDeals)
  // const products = useMemo(
  //   () => applyChannelDiscounts(baseProducts || [], categories || [], discountRules || [], 'pos', writeBranchId),
  //   [baseProducts, categories, discountRules, writeBranchId],
  // )

  const branchDeals = useAppSelector(selectBranchDeals)
  const [search, setSearch] = useState('')
  const [categoryId, setCategoryId] = useState('all')
  const [brandId, setBrandId] = useState('all')
  const [cart, setCart] = useState([])
  const [variationProduct, setVariationProduct] = useState(null)
  // { product, variation, addonIds, mealIds } while the add-on/meal picker is open
  const [optionsDraft, setOptionsDraft] = useState(null)
  const [customer, setCustomer] = useState({ ...WALK_IN })
  const productChannel = customer.channel === 'foodpanda' ? 'foodpanda' : 'pos'
  const catalogDeals = useMemo(() => {
    const productsById = new Map((baseProducts || []).map((product) => [product.id, product]))
    return (branchDeals || []).filter((deal) => isDealEnabledForChannel(deal, productsById, productChannel))
  }, [baseProducts, branchDeals, productChannel])
  const products = useMemo(() => {
    const channelProducts = (baseProducts || [])
      .filter((product) => product.channelSettings?.[productChannel]?.enabled !== false)
      .map((product) => priceProductForChannel(product, productChannel))
    return applyChannelDiscounts(channelProducts, categories || [], discountRules || [], 'pos', writeBranchId)
  }, [baseProducts, categories, discountRules, writeBranchId, productChannel])
  const [discount, setDiscount] = useState('')
  const [discountType, setDiscountType] = useState('fixed') // 'fixed' | 'percent'
  const [shipping, setShipping] = useState('')
  const [instructions, setInstructions] = useState('')
  const [payment, setPayment] = useState('Cash')
  const [punching, setPunching] = useState(false)
  const [printingKot, setPrintingKot] = useState(false)
  const [kotReservation, setKotReservation] = useState(null)
  const cartSession = useRef(0)
  const [holdsOpen, setHoldsOpen] = useState(false)
  const [holds, setHolds] = useState(() => loadHolds())
  const [saveCustomer, setSaveCustomer] = useState(false)
  const [customerDialogOpen, setCustomerDialogOpen] = useState(false)
  const [receipt, setReceipt] = useState(null) // { order, payment, tendered, change }
  const [checkoutOpen, setCheckoutOpen] = useState(false)

  const handleLogout = () => {
    dispatch(logout())
    toast.success('Logged out successfully')
    navigate('/login', { replace: true })
  }

  const handleExitPos = () => {
    if (exitPath) {
      navigate(exitPath)
      return
    }
    handleLogout()
  }

  const switchPosBranch = (branchId) => {
    if (!branchId || branchId === writeBranchId) return
    const branch = branches.find((b) => b.id === branchId)
    if (cart.length > 0) {
      const ok = window.confirm(
        `Switch to ${branch?.name || 'another branch'}? The current cart will be cleared.`,
      )
      if (!ok) return
    }
    dispatch(setSelectedBranchId(branchId))
    toast.success(`POS ready · ${branch?.name || 'branch'}`)
  }

  const canSwitchBranch = branches.length > 1

  const clearKotReservation = () => {
    cartSession.current += 1
    setKotReservation(null)
  }

  // When location changes, show that branch menu cleanly (reset filters + cart)
  useEffect(() => {
    if (allLocations || !writeBranchId) return
    clearKotReservation()
    setSearch('')
    setCategoryId('all')
    setBrandId('all')
    setCart([])
    setVariationProduct(null)
    setCustomer({ ...WALK_IN })
    setSaveCustomer(false)
    setDiscount('')
    setDiscountType('fixed')
    setShipping('')
    setInstructions('')
    setPayment('Cash')
    setCheckoutOpen(false)
    setReceipt(null)
  }, [writeBranchId, allLocations])

  const menuProductCount = useMemo(
    () => (products || []).filter(isSellable).length,
    [products],
  )



  const visibleProducts = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (products || []).filter((p) => {
      if (!isSellable(p)) return false
      if (categoryId !== 'all' && p.categoryId !== categoryId) return false
      if (brandId !== 'all' && p.brandId !== brandId) return false
      if (!q) return true
      const hay = `${p.name || ''} ${p.id || ''} ${p.tag || ''}`.toLowerCase()
      return hay.includes(q)
    })
  }, [products, search, categoryId, brandId])

  const visibleDeals = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (catalogDeals || []).filter((d) => {
      if (d.active === false) return false
      if (!q) return true
      return `${d.title || ''} ${d.id || ''}`.toLowerCase().includes(q)
    })
  }, [catalogDeals, search])

  const cartSubtotal = useMemo(
    () => cart.reduce((sum, line) => sum + Number(line.price) * Number(line.qty), 0),
    [cart],
  )
  const totalQty = useMemo(() => cart.reduce((sum, line) => sum + Number(line.qty), 0), [cart])
  const discountInput = Math.max(0, Number(discount) || 0)
  const discountAmt = useMemo(() => {
    if (discountInput <= 0 || cartSubtotal <= 0) return 0
    if (discountType === 'percent') {
      const pct = Math.min(100, discountInput)
      return Math.min(cartSubtotal, roundPosAmount((cartSubtotal * pct) / 100))
    }
    return Math.min(cartSubtotal, roundPosAmount(discountInput))
  }, [discountInput, discountType, cartSubtotal])
  const shippingAmt = Math.max(0, roundPosAmount(Number(shipping) || 0))
  const cartWithTax = useMemo(() => {
    const byId = new Map((products || []).map((p) => [p.id, p]))
    return (cart || []).map((line) => {
      // Already stamped when added (or resumed with tax fields)
      if (line.taxCodeId != null || line._taxResolved) return line
      const product = byId.get(line.productId)
      if (!product) return { ...line, _taxResolved: true }
      return { ...line, ...taxFieldsFromProduct(product, taxCodes), _taxResolved: true }
    })
  }, [cart, products, taxCodes])

  const taxTotals = useMemo(
    () => computePosCartTax(cartWithTax, discountAmt, shippingAmt),
    [cartWithTax, discountAmt, shippingAmt],
  )
  const subtotal = taxTotals.subtotal
  const taxAmount = taxTotals.taxAmount
  const taxExclusive = taxTotals.taxExclusive
  const taxInclusive = taxTotals.taxInclusive
  const total = taxTotals.total

  const addProduct = (product, variation = null) => {
    if (!canPunch) {
      toast.error('You do not have permission to use POS')
      return
    }
    if (allLocations) {
      toast.error('Select a branch location before using POS')
      return
    }
    if (!isSellable(product)) {
      toast.error('Product is not available')
      return
    }
    if (!variation && product.variations?.length) {
      setVariationProduct(product)
      return
    }
    const addons = resolveOrderAddons(catalogAddons, product)
    const mealIds = new Set((product.meals || []).map((m) => m.id))
    const meals = catalogMeals.filter((m) => mealIds.has(m.id) && m.status !== 'inactive')
    if (addons.length || meals.length) {
      setOptionsDraft({ product, variation, addonIds: [], mealIds: [], addons, meals })
      return
    }
    addLine(product, variation, [], [])
  }

  /** Adds a line or bumps qty when an identical product+variation+options line exists. */
  const addLine = (product, variation, addons, meals) => {
    const selectedAddons = addons.map((a) => ({ id: a.id, name: a.name, price: roundPosAmount(a.price) }))
    const selectedMeals = meals.map((m) => ({ id: m.id, name: m.name, price: roundPosAmount(m.price) }))
    const extras = [...selectedAddons, ...selectedMeals].reduce((sum, o) => sum + Number(o.price || 0), 0)
    const base = productUnitPrice(variation || product)
    const compare = productComparePrice(variation || product)
    const probe = { productId: product.id, variationId: variation?.id || null, selectedAddons, selectedMeals }
    const key = cartLineKey(probe)
    setCart((prev) => {
      const idx = prev.findIndex((l) => cartLineKey(l) === key)
      if (idx === -1) {
        const tax = taxFieldsFromProduct(product, taxCodes)
        return [
          ...prev,
          {
            productId: product.id,
            variationId: variation?.id || null,
            name: variation ? `${product.name} (${variation.name})` : product.name,
            qty: 1,
            price: roundPosAmount(base + extras),
            comparePrice: compare != null ? roundPosAmount(compare + extras) : null,
            image: product.image || null,
            selectedAddons,
            selectedMeals,
            ...tax,
          },
        ]
      }
      const next = [...prev]
      next[idx] = { ...next[idx], qty: next[idx].qty + 1 }
      return next
    })
  }

  const addDeal = (deal) => {
    if (!canPunch) return
    if (allLocations) {
      toast.error('Select a branch location before using POS')
      return
    }
    const key = cartLineKey({ productId: `deal:${deal.id}`, variationId: null, selectedAddons: [], selectedMeals: [] })
    const tax = taxFieldsFromProduct(deal, taxCodes)
    setCart((prev) => {
      const idx = prev.findIndex((l) => cartLineKey(l) === key)
      if (idx === -1) {
        return [
          ...prev,
          {
            productId: `deal:${deal.id}`,
            dealId: deal.id,
            variationId: null,
            name: deal.title,
            qty: 1,
            price: dealUnitPrice(deal),
            comparePrice: dealComparePrice(deal),
            image: null,
            selectedAddons: [],
            selectedMeals: [],
            dealItems: (deal.items || []).map((i) => ({ name: i.name, qty: Number(i.qty) || 1 })),
            ...tax,
          },
        ]
      }
      const next = [...prev]
      next[idx] = { ...next[idx], qty: next[idx].qty + 1 }
      return next
    })
  }

  const confirmOptions = () => {
    if (!optionsDraft) return
    const { product, variation, addons, meals, addonIds, mealIds } = optionsDraft
    const pickedAddons = addons.filter((a) => addonIds.includes(a.id))
    const pickedMeals = meals.filter((m) => mealIds.includes(m.id))
    addLine(product, variation, pickedAddons, pickedMeals)
    setOptionsDraft(null)
  }

  const setQty = (key, qty) => {
    const n = Math.max(0, Math.floor(Number(qty) || 0))
    if (n <= 0 && cart.length === 1 && cartLineKey(cart[0]) === key) clearKotReservation()
    setCart((prev) => {
      if (n <= 0) return prev.filter((l) => cartLineKey(l) !== key)
      return prev.map((l) => (cartLineKey(l) === key ? { ...l, qty: n } : l))
    })
  }

  const removeLine = (key) => {
    if (cart.length === 1 && cartLineKey(cart[0]) === key) clearKotReservation()
    setCart((prev) => prev.filter((l) => cartLineKey(l) !== key))
  }

  const resetCart = () => {
    if (!canPunch) return
    clearKotReservation()
    setCart([])
    setCustomer({ ...WALK_IN })
    setSaveCustomer(false)
    setDiscount('')
    setDiscountType('fixed')
    setShipping('')
    setInstructions('')
    setPayment('Cash')
    toast.success('Cart cleared')
  }

  /** Returns the cart's token reservation, reserving one first if the cart has none. */
  const ensureKotReservation = async () => {
    if (kotReservation) return kotReservation
    const session = cartSession.current
    const reservation = await reserveOrderToken(token, writeBranchId)
    if (!reservation?.id || !reservation.tokenNumber || reservation.branchId !== writeBranchId) {
      throw new Error('Invalid KOT token reservation')
    }
    if (session !== cartSession.current) {
      throw new Error('Cart changed while reserving the token; try again')
    }
    setKotReservation(reservation)
    return reservation
  }

  const printCartKot = async () => {
    if (!canPunch || !cart.length || printingKot) return
    setPrintingKot(true)
    try {
      const reservation = await ensureKotReservation()
      const slip = buildSlipData({
        id: reservation.trackId || undefined,
        items: cart.map((l) => ({
          ...l,
          addons: l.selectedAddons || [],
          meals: l.selectedMeals || [],
          dealItems: l.dealItems || [],
        })),
        tokenNumber: reservation.tokenNumber,
        customerId: customer.customerId || null,
        customerName: customer.customerName?.trim() || 'Walk-in Customer',
        createdAt: new Date().toISOString(),
        notes: [
          `Channel: ${channelLabelOf(customer.channel)}`,
          instructions.trim() ? `Instructions: ${instructions.trim()}` : null,
        ].filter(Boolean).join('\n'),
      }, { includeAllItems: true, products, categories })
      await printHtmlInIframe(buildKotHtml(slip))
    } catch (err) {
      toast.error(err.message || 'KOT print failed')
    } finally {
      setPrintingKot(false)
    }
  }

  const cartIds = useMemo(() => new Set(cart.map((l) => l.productId)), [cart])

  const handleHold = async () => {
    if (!canPunch || printingKot) return
    if (allLocations) {
      toast.error('Select a branch location before holding an order')
      return
    }
    if (!cart.length) {
      toast.error('Cart is empty — add products before holding')
      return
    }
    setPrintingKot(true)
    let reservation
    try {
      reservation = await ensureKotReservation()
    } catch (err) {
      toast.error(err.message || 'Could not reserve a token for this hold')
      return
    } finally {
      setPrintingKot(false)
    }
    const entry = addHold({
      cart,
      customer,
      discount,
      discountType,
      shipping,
      instructions,
      payment,
      saveCustomer,
      branchId: writeBranchId,
      kotReservation: reservation,
    })
    setHolds(loadHolds())
    clearKotReservation()
    setCart([])
    setCustomer({ ...WALK_IN })
    setSaveCustomer(false)
    setDiscount('')
    setDiscountType('fixed')
    setShipping('')
    setInstructions('')
    setPayment('Cash')
    toast.success('Order held', {
      description: `${entry.cart?.length || 0} item(s) parked. Open Holds to resume.`,
      action: {
        label: 'View Holds',
        onClick: () => {
          setHolds(loadHolds())
          setHoldsOpen(true)
        },
      },
    })
  }

  const resumeHold = (hold) => {
    if (!canPunch) return
    if (cart.length > 0) {
      toast.error('Clear or hold the current cart before resuming another')
      return
    }
    if (hold.kotReservation && hold.kotReservation.branchId !== writeBranchId) {
      toast.error('Switch to the original branch before resuming this held order')
      return
    }
    clearKotReservation()
    setKotReservation(hold.kotReservation || null)
    setCart(hold.cart || [])
    setCustomer(hold.customer || { ...WALK_IN })
    setDiscount(hold.discount ?? '')
    setDiscountType(hold.discountType === 'percent' ? 'percent' : 'fixed')
    setShipping(hold.shipping ?? '')
    setInstructions(hold.instructions ?? '')
    setPayment(hold.payment || 'Cash')
    setSaveCustomer(Boolean(hold.saveCustomer))
    removeHold(hold.id)
    setHolds(loadHolds())
    setHoldsOpen(false)
    toast.success('Held order restored to cart')
  }

  const openCheckout = () => {
    if (!canPunch) {
      toast.error('You do not have permission to punch orders')
      return
    }
    if (allLocations || !writeBranchId) {
      toast.error('Select a branch location before taking payment')
      return
    }
    if (!cart.length) {
      toast.error('Add at least one product')
      return
    }

    const isExisting = Boolean(customer.customerId)
    const wantsSave = saveCustomer && !isExisting

    if (wantsSave) {
      if (!customer.customerName?.trim() || customer.customerName === 'Walk-in Customer') {
        toast.error('Enter the customer name')
        return
      }
      if (!customer.customerPhone?.trim() && !customer.customerEmail?.trim()) {
        toast.error('Enter phone or email to save the customer')
        return
      }
    }

    if (customer.channel === 'on-call' && !customer.customerAddress?.trim()) {
      toast.error('On call orders ke liye address zaroori hai')
      return
    }

    if (discountType === 'percent' && discountInput > 100) {
      toast.error('Discount cannot exceed 100%')
      return
    }
    if (discountType === 'fixed' && discountInput > subtotal) {
      toast.error('Discount cannot exceed subtotal')
      return
    }

    setCheckoutOpen(true)
  }

  const prepareReceipt = ({
    method,
    tendered,
    change,
    cardOffer = null,
    cardDiscount = 0,
    binPrefix = null,
    bankRrn = null,
  }) => {
    if (!canPunch || !cart.length) return

    const isExisting = Boolean(customer.customerId)
    const wantsSave = saveCustomer && !isExisting
    const walkIn = !isExisting && !wantsSave
    const payLabel = method || payment
    const cardDisc = Math.max(0, roundPosAmount(Number(cardDiscount) || 0))
    const billDiscount = roundPosAmount(discountAmt + cardDisc)
    const dueTotal = Math.max(0, roundPosAmount(total - cardDisc))

    let items = applyDiscountToItems(
      cartWithTax.map((l) => ({
        productId: l.productId,
        variationId: l.variationId,
        dealId: l.dealId || undefined,
        name: l.name,
        qty: l.qty,
        price: l.price,
        selectedAddons: l.selectedAddons || [],
        selectedMeals: l.selectedMeals || [],
        dealItems: l.dealItems || [],
        taxCodeId: l.taxCodeId,
        taxName: l.taxName,
        taxRate: l.taxRate,
        taxMode: l.taxMode,
      })),
      discountAmt,
    )
    // Re-attach tax meta after discount (applyDiscountToItems only keeps price fields)
    items = items.map((item, i) => {
      const src = cartWithTax[i]
      if (!src || item.name === 'Shipping') return item
      return {
        ...item,
        taxCodeId: src.taxCodeId,
        taxCode: src.taxCode,
        taxName: src.taxName,
        taxRate: src.taxRate,
        taxMode: src.taxMode,
      }
    })
    if (shippingAmt > 0) {
      items = [...items, { name: 'Shipping', qty: 1, price: shippingAmt }]
    }

    const draftOrder = {
      id: 'DRAFT',
      tokenNumber: kotReservation?.tokenNumber || null,
      customerId: walkIn ? null : customer.customerId || null,
      customerName: walkIn
        ? 'Walk-in Customer'
        : customer.customerName.trim() || 'Walk-in Customer',
      customerEmail: walkIn ? null : customer.customerEmail?.trim() || null,
      customerPhone: walkIn ? null : customer.customerPhone?.trim() || null,
      items,
      subtotal,
      discountAmount: billDiscount,
      manualDiscountAmount: discountAmt,
      cardDiscountAmount: cardDisc,
      cardOfferId: cardOffer?.id || null,
      cardOfferName: cardOffer?.name || null,
      cardOfferBank: cardOffer?.bankName || null,
      binPrefix: binPrefix || null,
      bankRrn: bankRrn || null,
      taxAmount,
      taxExclusive,
      taxInclusive,
      taxBreakdown: taxTotals.byCode,
      shippingFee: shippingAmt,
      notes: [
        `Channel: ${channelLabelOf(customer.channel)}`,
        instructions.trim() ? `Instructions: ${instructions.trim()}` : null,
      ]
        .filter(Boolean)
        .join('\n'),
      total: dueTotal,
      createdAt: new Date().toISOString(),
      status: 'pending',
    }

    setCheckoutOpen(false)
    setReceipt({
      pending: true,
      order: draftOrder,
      payment: payLabel,
      tendered: payLabel === 'Cash' ? tendered : undefined,
      change: payLabel === 'Cash' ? change : undefined,
      walkIn,
      payLabel,
      tenderedAmt: payLabel === 'Cash' ? tendered : undefined,
      changeAmt: payLabel === 'Cash' ? change : undefined,
      cardOffer,
      cardDiscount: cardDisc,
      binPrefix,
      bankRrn,
      dueTotal,
    })
  }

  const confirmPunch = async ({ print = false } = {}) => {
    if (!canPunch || !receipt?.pending) return
    if (allLocations || !writeBranchId) {
      toast.error('Select a branch location before punching')
      return
    }
    if (!cart.length) {
      toast.error('Cart is empty')
      return
    }

    const payLabel = receipt.payLabel || receipt.payment || payment
    const walkIn = Boolean(receipt.walkIn)

    setPunching(true)
    try {
      let items = applyDiscountToItems(
        cartWithTax.map((l) => ({
          productId: l.productId,
          variationId: l.variationId,
          dealId: l.dealId || undefined,
          name: l.name,
          qty: l.qty,
          price: l.price,
          selectedAddons: l.selectedAddons || [],
          selectedMeals: l.selectedMeals || [],
        })),
        discountAmt,
      )
      // Bake card-offer discount into a single adjustment line so punch total matches slip.
      const cardDiscPunch = Math.max(
        0,
        roundPosAmount(Number(receipt.cardDiscount ?? receipt.order?.cardDiscountAmount) || 0),
      )
      if (cardDiscPunch > 0) {
        items = [
          ...items,
          {
            name: `Card offer: ${receipt.cardOffer?.name || receipt.order?.cardOfferName || 'Bank'}`,
            qty: 1,
            price: -cardDiscPunch,
          },
        ]
      }
      const noteParts = [
        `Channel: ${channelLabelOf(customer.channel)}`,
        `Payment: ${payLabel}`,
        'Source: POS',
        'Delivery type: pickup',
      ]
      if (customer.channel === 'on-call' && customer.customerAddress?.trim()) {
        noteParts.push(`Address: ${customer.customerAddress.trim()}`)
      }
      if (String(payLabel).toLowerCase() === 'cash') {
        noteParts.push(`Tendered: ${receipt.tenderedAmt ?? receipt.tendered}`)
        noteParts.push(`Change: ${receipt.changeAmt ?? receipt.change}`)
      }
      if (discountAmt > 0) {
        noteParts.push(
          discountType === 'percent'
            ? `Discount: ${discountInput}% (−${discountAmt})`
            : `Discount: ${discountAmt}`,
        )
      }
      if (receipt.cardOffer || Number(receipt.cardDiscount) > 0) {
        noteParts.push(
          `Card offer: ${receipt.cardOffer?.name || receipt.order?.cardOfferName || 'Bank offer'} (−${receipt.cardDiscount || receipt.order?.cardDiscountAmount || 0})`,
        )
        if (receipt.cardOffer?.bankName || receipt.order?.cardOfferBank) {
          noteParts.push(
            `Card bank: ${receipt.cardOffer?.bankName || receipt.order?.cardOfferBank}`,
          )
        }
        if (receipt.binPrefix || receipt.order?.binPrefix) {
          noteParts.push(`BIN: ${receipt.binPrefix || receipt.order?.binPrefix}`)
        }
        if (receipt.bankRrn || receipt.order?.bankRrn) {
          noteParts.push(`Bank RRN: ${receipt.bankRrn || receipt.order?.bankRrn}`)
        }
      }
      if (instructions.trim()) noteParts.push(`Instructions: ${instructions.trim()}`)
      if (shippingAmt > 0) noteParts.push(`Shipping: ${shippingAmt}`)
      if (taxExclusive > 0) noteParts.push(`Tax exclusive: ${taxExclusive}`)
      if (taxInclusive > 0) noteParts.push(`Tax inclusive: ${taxInclusive}`)
      for (const row of taxTotals.byCode || []) {
        noteParts.push(
          `Tax ${row.code || row.name} ${row.rate}% (${row.mode}): ${row.tax}`,
        )
      }

      const payload = {
        customerId: walkIn ? undefined : customer.customerId || undefined,
        customerName: walkIn
          ? 'Walk-in Customer'
          : customer.customerName.trim() || 'Walk-in Customer',
        customerEmail: walkIn ? undefined : customer.customerEmail?.trim() || undefined,
        customerPhone: walkIn ? undefined : customer.customerPhone?.trim() || undefined,
        walkIn,
        channel: customer.channel || 'walk-in',
        status: 'received',
        source: 'admin',
        branchId: writeBranchId || undefined,
        tokenReservationId: kotReservation?.id || undefined,
        deliveryType: 'pickup',
        shippingFee: shippingAmt,
        notes: noteParts.join('\n'),
        items,
        id: newClientOrderId(),
      }

      let order
      try {
        order = await createOrder(token, payload)
      } catch (err) {
        if (err instanceof ApiError) throw err
        // No connection: keep the sale on this device and send it when back online.
        queueOrder(payload)
        order = { ...receipt.order, id: payload.id, status: payload.status }
        toast.info('Offline — order saved on this device and will sync automatically')
      }
      dispatch(addOrder(order))

      if (!walkIn) {
        try {
          const list = await fetchCustomers(token)
          dispatch(setCustomers(list))
        } catch {
          /* ignore */
        }
      }

      toast.success(`Order punched · ${formatOrderId(order.id)}`)
      clearKotReservation()
      setCart([])
      setCustomer({ ...WALK_IN })
      setSaveCustomer(false)
      setDiscount('')
      setDiscountType('fixed')
      setShipping('')
      setInstructions('')
      setPayment('Cash')

      if (print) {
        setReceipt({
          pending: false,
          order: {
            ...order,
            discountAmount: order.discountAmount ?? discountAmt,
            taxInclusive: order.taxInclusive ?? taxInclusive,
            taxExclusive: order.taxExclusive ?? taxExclusive,
            taxBreakdown: order.taxBreakdown || receipt.order?.taxBreakdown || taxTotals.byCode,
            shippingFee: order.shippingFee ?? shippingAmt,
            items: (order.items || []).map((item, i) => {
              const draft = receipt.order?.items?.[i]
              if (!draft || item.name === 'Shipping') return item
              return {
                ...item,
                dealItems: draft.dealItems,
                taxCodeId: item.taxCodeId ?? draft.taxCodeId,
                taxCode: item.taxCode ?? draft.taxCode,
                taxName: item.taxName ?? draft.taxName,
                taxRate: item.taxRate ?? draft.taxRate,
                taxMode: item.taxMode ?? draft.taxMode,
              }
            }),
          },
          payment: payLabel,
          tendered: receipt.tendered,
          change: receipt.change,
        })
        // ✅ Ab yahan koi print call NAHI
      } else {
        setReceipt(null)
      }
      return order
    } catch (err) {
      toast.error(err.message || 'Failed to punch order')
    } finally {
      setPunching(false)
    }
  }

  if (!can('pos.view')) {
    return (
      <div className="flex h-40 items-center justify-center text-muted-foreground">
        You do not have permission to view POS.
      </div>
    )
  }

  if (allLocations) {
    return (
      <div className="flex h-full w-full min-w-0 flex-col overflow-y-auto">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <Button type="button" variant="outline" size="sm" onClick={handleExitPos}>
              <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
              {exitPath ? 'Exit POS' : 'Log out'}
            </Button>
            <div className="min-w-0">
              <h1 className="text-lg font-bold tracking-tight">POS</h1>
              <p className="text-xs text-muted-foreground">
                Counter sales require a single branch location
              </p>
            </div>
          </div>
          {exitPath ? (
            <Button type="button" variant="ghost" size="sm" onClick={handleLogout}>
              <LogOut className="mr-1.5 h-3.5 w-3.5" />
              Log out
            </Button>
          ) : null}
        </div>
        <div className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <MapPin className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <p className="text-lg font-semibold">Select a location</p>
            <p className="text-sm text-muted-foreground">
              “All locations” cannot be used for POS. Choose the branch where this counter is running.
            </p>
          </div>
          <div className="w-full space-y-2">
            {branches.length === 0 ? (
              <p className="text-sm text-muted-foreground">No branches available.</p>
            ) : (
              branches.map((branch) => (
                <Button
                  key={branch.id}
                  type="button"
                  variant="outline"
                  className="h-auto w-full justify-start gap-3 px-3 py-3 text-left"
                  onClick={() => {
                    dispatch(setSelectedBranchId(branch.id))
                    toast.success(`POS ready · ${branch.name}`)
                  }}
                >
                  <MapPin className="h-4 w-4 shrink-0 text-primary" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{branch.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {[branch.city, branch.address].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                </Button>
              ))
            )}
          </div>
        </div>
      </div>
    )
  }

  const isWalkIn = !saveCustomer && !customer.customerId
  const customerLabel = isWalkIn
    ? 'Walk-in'
    : customer.customerName?.trim() || 'Saved customer'

  const switchToWalkIn = () => {
    setSaveCustomer(false)
    setCustomer({ ...WALK_IN })
    setCustomerDialogOpen(false)
  }

  const selectChannel = (channel) => {
    if (channel !== (customer.channel || 'walk-in') && cart.length) {
      toast.error('Clear or hold the current cart before changing the order channel')
      return
    }
    if (channel !== (customer.channel || 'walk-in')) {
      setCategoryId('all')
      setBrandId('all')
    }
    if (channel === 'walk-in') {
      selectChannel('walk-in')
      return
    }
    setSaveCustomer(true)
    setCustomer((prev) => {
      const isPlaceholder = !prev.customerId && prev.customerName === WALK_IN.customerName
      return {
        ...(isPlaceholder
          ? { customerId: '', customerName: '', customerEmail: '', customerPhone: '', customerAddress: '' }
          : prev),
        channel,
      }
    })
    setCustomerDialogOpen(true)
  }

  return (
    <div className="flex h-full w-full min-w-0 flex-col overflow-hidden">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b bg-card px-3 py-2.5 sm:gap-3 sm:px-4">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <Button type="button" variant="outline" size="sm" onClick={handleExitPos}>
            <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
            {exitPath ? 'Exit POS' : 'Log out'}
          </Button>
          <div className="min-w-0">
            <h1 className="truncate text-base font-bold tracking-tight sm:text-lg">POS</h1>
            <p className="truncate text-xs text-muted-foreground">
              {currentBranch?.name
                ? `${menuProductCount} item${menuProductCount === 1 ? '' : 's'} on menu`
                : 'Counter sales'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canPunch ? <PosOnlineOrders /> : null}
          {canSwitchBranch ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="outline" size="sm" className="h-8 max-w-[220px] gap-1.5">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" />
                  <span className="truncate">{currentBranch?.name || 'Switch branch'}</span>
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-60" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-72">
                <DropdownMenuLabel className="font-normal">
                  <p className="text-sm font-medium">POS location</p>
                  <p className="text-xs text-muted-foreground">
                    Switch branch without leaving POS
                  </p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <div className="max-h-72 overflow-auto p-1">
                  {branches.map((branch) => {
                    const active = writeBranchId === branch.id
                    return (
                      <button
                        key={branch.id}
                        type="button"
                        onClick={() => switchPosBranch(branch.id)}
                        className="flex w-full items-start gap-2 rounded-md px-2 py-2 text-left text-sm hover:bg-accent"
                      >
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">{branch.name}</span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {[branch.city, branch.address].filter(Boolean).join(' · ')}
                          </span>
                        </span>
                        {active ? <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" /> : null}
                      </button>
                    )
                  })}
                </div>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : currentBranch ? (
            <div className="flex h-8 max-w-[220px] items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" />
              <span className="truncate">{currentBranch.name}</span>
            </div>
          ) : null}
          {exitPath ? (
            <Button type="button" variant="ghost" size="sm" onClick={handleLogout}>
              <LogOut className="mr-1.5 h-3.5 w-3.5" />
              Log out
            </Button>
          ) : null}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setHolds(loadHolds())
              setHoldsOpen(true)
            }}
            disabled={!canPunch}
          >
            <Hand className="mr-1.5 h-3.5 w-3.5" />
            Holds
            {holds.length > 0 ? (
              <Badge className="ml-1.5 h-5 min-w-5 justify-center px-1">{holds.length}</Badge>
            ) : null}
          </Button>
        </div>
      </div>

      <div className="grid min-h-0 flex-1 gap-3 overflow-y-auto p-3 sm:p-4 lg:grid-cols-[minmax(340px,420px)_minmax(0,1fr)] lg:items-stretch lg:overflow-hidden">
        {/* Cart */}
        <aside className="flex min-h-[420px] w-full min-w-0 flex-col overflow-hidden rounded-xl border bg-card shadow-sm lg:min-h-0">
          <div className="shrink-0 border-b px-4 py-3">
            <p className="text-sm font-semibold">Current order</p>
            <p className="text-xs text-muted-foreground">Add items from the menu</p>
          </div>

          <div className="shrink-0 space-y-2 border-b px-4 py-3">
            <div className="grid grid-cols-3 gap-1 rounded-lg border bg-muted/30 p-1">
              {CUSTOMER_CHANNELS.map((channel) => {
                const active = (customer.channel || 'walk-in') === channel.value
                return (
                  <Button
                    key={channel.value}
                    type="button"
                    size="sm"
                    variant={active ? 'default' : 'ghost'}
                    className="h-9 px-2 text-sm"
                    onClick={() => selectChannel(channel.value)}
                    disabled={!canPunch}
                  >
                    {channel.label}
                  </Button>
                )
              })}
            </div>
            <button
              type="button"
              className="flex w-full items-center justify-between gap-2 rounded-lg border bg-muted/30 px-3 py-2 text-left transition-colors hover:bg-muted/50 disabled:opacity-60"
              onClick={!isWalkIn ? () => setCustomerDialogOpen(true) : undefined}
              disabled={!canPunch || isWalkIn}
            >
              <span className="flex min-w-0 items-center gap-2">
                {isWalkIn ? (
                  <User className="h-4 w-4 shrink-0 text-muted-foreground" />
                ) : (
                  <UserPlus className="h-4 w-4 shrink-0 text-primary" />
                )}
                <span className="min-w-0">
                  <span className="block truncate text-base font-medium">{customerLabel}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {isWalkIn
                      ? 'No Customers record · receipt shows — for contact'
                      : customer.customerPhone || customer.customerEmail || 'Tap to edit details'}
                  </span>
                </span>
              </span>
              {!isWalkIn ? (
                <Badge variant="secondary" className="shrink-0">
                  Edit
                </Badge>
              ) : null}
            </button>
          </div>

          <div className="grid shrink-0 grid-cols-[minmax(0,1fr)_4rem_4.75rem_4.75rem_1.75rem] gap-1 border-b bg-muted/40 px-3 py-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            <span>Product</span>
            <span className="text-center">Qty</span>
            <span className="text-right">Price</span>
            <span className="text-right">Sub</span>
            <span />
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {cart.length === 0 ? (
              <div className="flex h-full min-h-40 flex-col items-center justify-center gap-2 px-4 text-center text-sm text-muted-foreground">
                <Package className="h-8 w-8 opacity-40" />
                No items yet — tap a product to add
              </div>
            ) : (
              <ul className="divide-y">
                {cart.map((line) => (
                  <li
                    key={cartLineKey(line)}
                    className="grid grid-cols-[minmax(0,1fr)_4rem_4.75rem_4.75rem_1.75rem] items-center gap-1 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-base font-medium">{line.name}</p>
                      {lineOptionsLabel(line) ? (
                        <p className="truncate text-xs text-muted-foreground">{lineOptionsLabel(line)}</p>
                      ) : null}
                    </div>
                    <div className="flex items-center justify-center gap-0.5">
                      <button
                        type="button"
                        className="rounded p-0.5 text-muted-foreground hover:bg-muted disabled:opacity-40"
                        onClick={() => setQty(cartLineKey(line), line.qty - 1)}
                        disabled={!canPunch}
                        aria-label="Decrease qty"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-4 text-center text-sm tabular-nums">{line.qty}</span>
                      <button
                        type="button"
                        className="rounded p-0.5 text-muted-foreground hover:bg-muted disabled:opacity-40"
                        onClick={() => setQty(cartLineKey(line), line.qty + 1)}
                        disabled={!canPunch}
                        aria-label="Increase qty"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <span className="text-right text-sm tabular-nums text-muted-foreground">
                      {line.comparePrice != null && line.comparePrice > line.price ? (
                        <span className="mr-1 line-through opacity-70">
                          {formatCurrency(line.comparePrice)}
                        </span>
                      ) : null}
                      {formatCurrency(line.price)}
                    </span>
                    <span className="text-right text-base font-medium tabular-nums">
                      {formatCurrency(line.price * line.qty)}
                    </span>
                    <button
                      type="button"
                      className="justify-self-end rounded p-1 text-muted-foreground hover:text-destructive disabled:opacity-40"
                      onClick={() => removeLine(cartLineKey(line))}
                      disabled={!canPunch}
                      aria-label="Remove item"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="shrink-0 space-y-3 border-t px-4 py-3">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <div className="mb-1 flex items-center justify-between gap-1">
                  <label className="text-sm font-semibold text-foreground">
                    Discount {discountType === 'percent' ? '%' : 'Rs'}
                  </label>
                  <div className="flex rounded-md border bg-muted/40 p-0.5">
                    <button
                      type="button"
                      className={cn(
                        'rounded px-2.5 py-1 text-xs font-semibold leading-none',
                        discountType === 'fixed'
                          ? 'bg-background text-foreground shadow-sm'
                          : 'text-muted-foreground',
                      )}
                      onClick={() => setDiscountType('fixed')}
                      disabled={!canPunch}
                    >
                      Rs
                    </button>
                    <button
                      type="button"
                      className={cn(
                        'rounded px-2.5 py-1 text-xs font-semibold leading-none',
                        discountType === 'percent'
                          ? 'bg-background text-foreground shadow-sm'
                          : 'text-muted-foreground',
                      )}
                      onClick={() => setDiscountType('percent')}
                      disabled={!canPunch}
                    >
                      %
                    </button>
                  </div>
                </div>
                <Input
                  type="number"
                  min="0"
                  max={discountType === 'percent' ? 100 : undefined}
                  step={discountType === 'percent' ? '0.1' : '0.01'}
                  value={discount}
                  onChange={(e) => setDiscount(e.target.value)}
                  disabled={!canPunch}
                  className="h-10 text-base font-medium"
                  placeholder="0"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-semibold text-foreground">
                  Shipping Rs
                </label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={shipping}
                  onChange={(e) => setShipping(e.target.value)}
                  disabled={!canPunch}
                  className="h-10 text-base font-medium"
                  placeholder="0"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                Instructions (kitchen / delivery)
              </label>
              <Input
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                disabled={!canPunch}
                className="h-9"
                placeholder="e.g. less spicy, extra sauce"
              />
            </div>

            <div className="space-y-1 rounded-lg bg-muted/50 px-3 py-2 text-sm">
              <div className="flex justify-between text-muted-foreground">
                <span>Total qty</span>
                <span className="tabular-nums">{totalQty}</span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>Sub total</span>
                <span className="tabular-nums">{formatCurrency(subtotal)}</span>
              </div>
              {discountAmt > 0 && (
                <div className="flex justify-between text-muted-foreground">
                  <span>
                    Discount
                    {discountType === 'percent' ? ` (${discountInput}%)` : ''}
                  </span>
                  <span className="tabular-nums">−{formatCurrency(discountAmt)}</span>
                </div>
              )}
              {taxInclusive > 0 && (
                <div className="flex justify-between text-muted-foreground">
                  <span>Tax incl. (in price)</span>
                  <span className="tabular-nums">{formatCurrency(taxInclusive)}</span>
                </div>
              )}
              {taxExclusive > 0 && (
                <div className="flex justify-between text-muted-foreground">
                  <span>Tax excl. (added)</span>
                  <span className="tabular-nums">+{formatCurrency(taxExclusive)}</span>
                </div>
              )}
              {(taxTotals.byCode || []).map((row) => (
                <div
                  key={`${row.taxCodeId || row.code}-${row.mode}`}
                  className="flex justify-between text-[11px] text-muted-foreground"
                >
                  <span className="truncate pr-2">
                    {row.code || row.name} {row.rate}% · {row.mode}
                  </span>
                  <span className="tabular-nums shrink-0">{formatCurrency(row.tax)}</span>
                </div>
              ))}
              {shippingAmt > 0 && (
                <div className="flex justify-between text-muted-foreground">
                  <span>Shipping</span>
                  <span className="tabular-nums">{formatCurrency(shippingAmt)}</span>
                </div>
              )}
              <div className="flex justify-between border-t pt-1 text-base font-semibold">
                <span>Total</span>
                <span className="tabular-nums text-primary">{formatCurrency(total)}</span>
              </div>
            </div>

            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto_minmax(0,1.2fr)] gap-2">
              <Button
                type="button"
                variant="secondary"
                className="h-10 min-w-0 px-1 text-xs"
                onClick={handleHold}
                disabled={!canPunch || !cart.length}
              >
                <Hand className="h-4 w-4" />
                Hold
              </Button>
              <Button
                type="button"
                variant="outline"
                className="h-10 min-w-0 px-1 text-xs"
                onClick={resetCart}
                disabled={!canPunch}
              >
                <RotateCcw className="h-4 w-4" />
                Reset
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-10 w-10"
                onClick={printCartKot}
                disabled={!canPunch || !cart.length || printingKot || punching}
                aria-label="Print cart KOT"
                title="Print cart KOT"
              >
                <Printer className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                className="h-10 min-w-0 px-1 text-xs"
                onClick={openCheckout}
                disabled={!canPunch || punching || printingKot || !cart.length}
              >
                <Banknote className="h-4 w-4" />
                Pay Now
              </Button>
            </div>
          </div>
        </aside>

        {/* Catalog */}
        <section className="flex min-h-[420px] w-full min-w-0 flex-col gap-3 overflow-hidden rounded-xl border bg-card p-4 shadow-sm lg:min-h-0">
          <p className="shrink-0 text-sm font-medium">{productChannel === 'foodpanda' ? 'Foodpanda products' : 'POS products'}</p>
          <div className="relative shrink-0">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search product by name or id…"
              className="h-10 pl-10"
            />
          </div>

          <DraggableScrollRow className="shrink-0 pb-1">
            <div className="flex w-max gap-2">
              <FilterPill
                active={categoryId === 'all'}
                onClick={() => setCategoryId('all')}
                className="px-4 py-2 text-sm"
              >
                All Categories
              </FilterPill>
              {catalogDeals.some((d) => d.active !== false) ? (
                <FilterPill
                  active={categoryId === DEALS_FILTER}
                  onClick={() => setCategoryId(DEALS_FILTER)}
                  className="px-4 py-2 text-sm"
                >
                  Deals
                </FilterPill>
              ) : null}
              {categories.map((c) => (
                <FilterPill
                  key={c.id}
                  active={categoryId === c.id}
                  onClick={() => setCategoryId(c.id)}
                  className="px-4 py-2 text-sm"
                >
                  {c.name}
                </FilterPill>
              ))}
            </div>
          </DraggableScrollRow>

          {brands.length > 0 ? (
            <div className="shrink-0 overflow-x-auto pb-1">
              <div className="flex w-max gap-2">
                <FilterPill active={brandId === 'all'} onClick={() => setBrandId('all')}>
                  All Brands
                </FilterPill>
                {brands.map((b) => (
                  <FilterPill
                    key={b.id}
                    active={brandId === b.id}
                    onClick={() => setBrandId(b.id)}
                  >
                    {b.name}
                  </FilterPill>
                ))}
              </div>
            </div>
          ) : null}

          <div className="min-h-0 flex-1 overflow-y-auto pr-1">
            {categoryId === DEALS_FILTER ? (
              visibleDeals.length === 0 ? (
                <div className="flex h-48 items-center justify-center text-sm text-muted-foreground">
                  No deals for this branch
                </div>
              ) : (
                <div className="grid grid-cols-5 gap-2">
                  {visibleDeals.map((deal) => {
                    const price = dealUnitPrice(deal)
                    const compare = dealComparePrice(deal)
                    const inCart = cart.some((l) => l.dealId === deal.id)
                    const cartQty = cart.filter((l) => l.dealId === deal.id).reduce((s, l) => s + l.qty, 0)
                    return (
                      <button
                        key={deal.id}
                        type="button"
                        onClick={() => addDeal(deal)}
                        disabled={!canPunch}
                        className={cn(
                          'relative flex flex-col overflow-hidden rounded-lg border bg-background text-left transition-colors',
                          'hover:border-primary/50 hover:bg-primary/5',
                          inCart && 'border-primary ring-1 ring-primary/40',
                          'disabled:cursor-not-allowed disabled:opacity-60',
                        )}
                      >
                        <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden bg-muted/40 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                          {deal.image ? (
                            <img
                              src={resolveMediaUrl(deal.image)}
                              alt={deal.title}
                              loading="lazy"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            'Deal'
                          )}
                          {inCart ? (
                            <span className="absolute right-2 bottom-2 rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold text-primary-foreground shadow">
                              ×{cartQty}
                            </span>
                          ) : null}
                        </div>
                        <div className="space-y-1 p-2.5">
                          <p className="line-clamp-2 text-sm leading-snug font-medium">{deal.title}</p>
                          <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                            {compare != null ? (
                              <span className="text-xs tabular-nums text-muted-foreground line-through">
                                {formatCurrency(compare)}
                              </span>
                            ) : null}
                            <p className="text-sm font-semibold text-primary tabular-nums">{formatCurrency(price)}</p>
                          </div>
                        </div>
                      </button>
                    )
                  })}
                </div>
              )
            ) : visibleProducts.length === 0 ? (
              <div className="flex h-48 flex-col items-center justify-center gap-1 px-4 text-center text-sm text-muted-foreground">
                {!menuLoaded ? (
                  <p>Loading menu…</p>
                ) : (
                  <>
                    <p>No menu items for this branch</p>
                    <p className="text-xs">
                      Check products are assigned to {currentBranch?.name || 'this location'}, or clear
                      filters.
                    </p>
                  </>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-5 gap-2">
                {visibleProducts.map((product) => {
                  const price = productUnitPrice(product)
                  const compare = productComparePrice(product)
                  const stock = Number(product.stock)
                  const showStock = Number.isFinite(stock) && stock >= 0
                  const inCart = cartIds.has(product.id)
                  const cartQty = cart.filter((l) => l.productId === product.id).reduce((sum, line) => sum + line.qty, 0)
                  return (
                    <button
                      key={product.id}
                      type="button"
                      onClick={() => addProduct(product)}
                      disabled={!canPunch}
                      className={cn(
                        'relative flex flex-col overflow-hidden rounded-lg border bg-background text-left transition-colors',
                        'hover:border-primary/50 hover:bg-primary/5',
                        inCart && 'border-primary ring-1 ring-primary/40',
                        'disabled:cursor-not-allowed disabled:opacity-60',
                      )}
                    >
                      <span
                        className={cn(
                          'absolute top-2 left-2 z-10 flex h-6 w-6 items-center justify-center rounded-md border shadow-sm',
                          inCart
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-border bg-background/90 text-transparent',
                        )}
                        aria-hidden
                      >
                        <Check className="h-3.5 w-3.5" />
                      </span>
                      <div className="relative aspect-[4/3] overflow-hidden bg-muted/40">
                        {product.image ? (
                          <img
                            src={resolveMediaUrl(product.image)}
                            alt=""
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                            No image
                          </div>
                        )}
                        {compare != null ? (
                          <span className="absolute bottom-2 left-2 rounded-md bg-destructive px-1.5 py-0.5 text-[10px] font-semibold text-white shadow">
                            {Math.round(((compare - price) / compare) * 100)}% OFF
                          </span>
                        ) : null}
                        {showStock ? (
                          <span className="absolute top-2 right-2 rounded-md bg-background/90 px-1.5 py-0.5 text-[10px] font-medium shadow-sm">
                            {stockLabel(product)}
                          </span>
                        ) : null}
                        {inCart ? (
                          <span className="absolute right-2 bottom-2 rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold text-primary-foreground shadow">
                            ×{cartQty}
                          </span>
                        ) : null}
                      </div>
                      <div className="space-y-1 p-2.5">
                        <p className="line-clamp-2 text-sm leading-snug font-medium">
                          {product.name}
                        </p>
                        <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                          {compare != null ? (
                            <span className="text-xs tabular-nums text-muted-foreground line-through">
                              {formatCurrency(compare)}
                            </span>
                          ) : null}
                          <p className="text-sm font-semibold text-primary tabular-nums">
                            {formatCurrency(price)}
                          </p>
                        </div>
                      </div>
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        </section>
      </div>

      <Dialog open={Boolean(variationProduct)} onOpenChange={(open) => { if (!open) setVariationProduct(null) }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Choose a variation</DialogTitle>
            <DialogDescription>{variationProduct?.name}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            {(variationProduct?.variations || []).map((variation) => (
              <Button key={variation.id} variant="outline" className="justify-between" onClick={() => {
                addProduct(variationProduct, variation)
                setVariationProduct(null)
              }}>
                <span>{variation.name}</span>
                <span>{formatCurrency(productUnitPrice(variation))}</span>
              </Button>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(optionsDraft)} onOpenChange={(open) => { if (!open) setOptionsDraft(null) }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Customize item</DialogTitle>
            <DialogDescription>{optionsDraft?.product?.name}</DialogDescription>
          </DialogHeader>
          <div className="grid max-h-[60vh] gap-4 overflow-y-auto">
            {optionsDraft?.meals?.length ? (
              <div className="grid gap-2">
                <Label>Make it meal</Label>
                {optionsDraft.meals.map((meal) => {
                  const checked = optionsDraft.mealIds.includes(meal.id)
                  return (
                    <Button
                      key={meal.id}
                      type="button"
                      variant={checked ? 'default' : 'outline'}
                      className="justify-between"
                      onClick={() => setOptionsDraft((d) => ({
                        ...d,
                        mealIds: checked ? d.mealIds.filter((id) => id !== meal.id) : [...d.mealIds, meal.id],
                      }))}
                    >
                      <span>{meal.name}</span>
                      <span>+{formatCurrency(Number(meal.price) || 0)}</span>
                    </Button>
                  )
                })}
              </div>
            ) : null}
            {optionsDraft?.addons?.length ? (
              <div className="grid gap-2">
                <Label>Add-ons</Label>
                {optionsDraft.addons.map((addon) => {
                  const checked = optionsDraft.addonIds.includes(addon.id)
                  return (
                    <Button
                      key={addon.id}
                      type="button"
                      variant={checked ? 'default' : 'outline'}
                      className="justify-between"
                      onClick={() => setOptionsDraft((d) => ({
                        ...d,
                        addonIds: checked ? d.addonIds.filter((id) => id !== addon.id) : [...d.addonIds, addon.id],
                      }))}
                    >
                      <span>{addon.name}</span>
                      <span>+{formatCurrency(Number(addon.price) || 0)}</span>
                    </Button>
                  )
                })}
              </div>
            ) : null}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOptionsDraft(null)}>Cancel</Button>
            <Button onClick={confirmOptions}>Add to cart</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={customerDialogOpen}
        onOpenChange={(open) => {
          setCustomerDialogOpen(open)
          if (!open && saveCustomer && !customer.customerId && !customer.customerName?.trim()) {
            // Closed without filling — stay on save mode with empty form, or revert to walk-in
            setSaveCustomer(true)
          }
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Save customer</DialogTitle>
            <DialogDescription>
              Pick an existing customer or enter details to create one with this sale.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <CustomerSearchSelect
              customers={customers}
              customerId={customer.customerId}
              customerName={customer.customerName}
              onSelect={(c) => {
                setSaveCustomer(true)
                setCustomer((prev) => ({
                  ...prev,
                  customerId: c.id,
                  customerName: c.name || '',
                  customerEmail: c.email || '',
                  customerPhone: c.phone || '',
                }))
              }}
              onClear={() =>
                setCustomer((prev) => ({
                  ...prev,
                  customerId: '',
                  customerName: '',
                  customerEmail: '',
                  customerPhone: '',
                }))
              }
              placeholder="Search existing customer…"
            />

            {!customer.customerId ? (
              <div className="grid gap-3">
                <div className="grid gap-1.5">
                  <Label>Name *</Label>
                  <Input
                    value={customer.customerName}
                    onChange={(e) =>
                      setCustomer((prev) => ({ ...prev, customerName: e.target.value }))
                    }
                    placeholder="Customer name"
                    disabled={!canPunch}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-1.5">
                    <Label>Phone</Label>
                    <Input
                      value={customer.customerPhone}
                      onChange={(e) =>
                        setCustomer((prev) => ({ ...prev, customerPhone: e.target.value }))
                      }
                      placeholder="03xx…"
                      disabled={!canPunch}
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>Email</Label>
                    <Input
                      type="email"
                      value={customer.customerEmail}
                      onChange={(e) =>
                        setCustomer((prev) => ({ ...prev, customerEmail: e.target.value }))
                      }
                      placeholder="optional"
                      disabled={!canPunch}
                    />
                  </div>
                </div>
                {customer.channel === 'on-call' ? (
                  <div className="grid gap-1.5">
                    <Label>Address *</Label>
                    <Input
                      value={customer.customerAddress || ''}
                      onChange={(e) =>
                        setCustomer((prev) => ({ ...prev, customerAddress: e.target.value }))
                      }
                      placeholder="Delivery address (required for On call)"
                      disabled={!canPunch}
                    />
                  </div>
                ) : null}
                <p className="text-xs text-muted-foreground">
                  Phone or email is required to save into Customers.
                </p>
              </div>
            ) : (
              <div className="rounded-lg border bg-muted/30 px-3 py-2 text-sm">
                <p className="font-medium">{customer.customerName}</p>
                <p className="text-muted-foreground">
                  {[customer.customerPhone, customer.customerEmail].filter(Boolean).join(' · ') ||
                    'No contact on file'}
                </p>
                {customer.channel === 'on-call' ? (
                  <div className="mt-2 grid gap-1.5">
                    <Label>Address *</Label>
                    <Input
                      value={customer.customerAddress || ''}
                      onChange={(e) =>
                        setCustomer((prev) => ({ ...prev, customerAddress: e.target.value }))
                      }
                      placeholder="Delivery address (required for On call)"
                      disabled={!canPunch}
                    />
                  </div>
                ) : null}
              </div>
            )}
          </div>

          <DialogFooter className="gap-2 sm:justify-between">
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                switchToWalkIn()
              }}
            >
              Use walk-in instead
            </Button>
            <Button
              type="button"
              onClick={() => {
                if (
                  !customer.customerId &&
                  (!customer.customerName?.trim() ||
                    (!customer.customerPhone?.trim() && !customer.customerEmail?.trim()))
                ) {
                  toast.error('Enter name and phone or email to save the customer')
                  return
                }
                if (
                  customer.channel === 'on-call' &&
                  !customer.customerAddress?.trim()
                ) {
                  toast.error('Address is required for On call')
                  return
                }
                setSaveCustomer(true)
                setCustomerDialogOpen(false)
                toast.success(
                  customer.customerId
                    ? `Customer: ${customer.customerName}`
                    : `Will save ${customer.customerName.trim()} with this order`,
                )
              }}
              disabled={!canPunch}
            >
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={holdsOpen} onOpenChange={setHoldsOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Held orders</DialogTitle>
            <DialogDescription>
              Resume a parked cart on this device. Holds are stored in this browser only.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-72 space-y-2 overflow-y-auto">
            {holds.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No held orders. Tap Hold on a cart to park it here.
              </p>
            ) : (
              holds.map((hold) => {
                const qty = (hold.cart || []).reduce((s, l) => s + Number(l.qty || 0), 0)
                const name = hold.customer?.customerName || 'Walk-in'
                const holdTotal = (hold.cart || []).reduce(
                  (s, l) => s + Number(l.price || 0) * Number(l.qty || 0),
                  0,
                )
                return (
                  <div
                    key={hold.id}
                    className="flex items-center gap-2 rounded-lg border px-3 py-2"
                  >

                    <button
                      type="button"
                      className="min-w-0 flex-1 text-left hover:opacity-90"
                      onClick={() => resumeHold(hold)}
                    >
                      <p className="truncate text-sm font-medium">Token # {hold.kotReservation?.tokenNumber || '—'}</p>
                      <p className="truncate text-sm font-medium">Order # {formatOrderId(hold.kotReservation?.trackId)}</p>
                      <p className="truncate text-sm font-medium">Type: {name}</p>
                      <ul className="mt-1 space-y-0.5 text-xs">
                        {(hold.cart || []).map((l, idx) => (
                          <li key={`${l.id || l.name}-${idx}`} className="flex justify-between gap-2">
                            <span className="truncate">{Number(l.qty || 0)} × {l.name}</span>
                            <span className="shrink-0">{formatCurrency(Number(l.price || 0) * Number(l.qty || 0))}</span>
                          </li>
                        ))}
                      </ul>
                      <p className="text-xs text-muted-foreground">
                        {qty} items · {formatCurrency(holdTotal)} ·{' '}
                        {new Date(hold.createdAt).toLocaleString()}
                      </p>
                    </button>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => resumeHold(hold)}
                      disabled={!canPunch}
                    >
                      Resume
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="text-destructive"
                      onClick={() => {
                        removeHold(hold.id)
                        setHolds(loadHolds())
                        toast.success('Hold discarded')
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                )
              })
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setHoldsOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PosCheckoutDialog
        open={checkoutOpen}
        onOpenChange={setCheckoutOpen}
        total={total}
        initialMethod={payment}
        confirming={false}
        onConfirm={prepareReceipt}
        cardOffers={cardOffers}
        branchId={writeBranchId}
      />

      <PosReceiptDialog
        open={Boolean(receipt?.order)}
        onOpenChange={(open) => {
          if (!open) {
            if (receipt?.pending) {
              // Closing without Done/Print keeps the cart so staff can edit
              setReceipt(null)
            } else {
              setReceipt(null)
            }
          }
        }}
        order={receipt?.order}
        payment={receipt?.payment}
        tendered={receipt?.tendered}
        change={receipt?.change}
        pending={Boolean(receipt?.pending)}
        punching={punching}
        onPunch={(opts) => confirmPunch(opts)}
      />
    </div>
  )
}

function FilterPill({ active, onClick, children, className }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors',
        active
          ? 'border-primary bg-primary text-primary-foreground'
          : 'border-border bg-background text-foreground hover:border-primary/40 hover:bg-primary/5',
        className,
      )}
    >
      {children}
    </button>
  )
}

// Mouse drag se horizontal scroll; touch par native scroll chalta hai.
function DraggableScrollRow({ children, className }) {
  const ref = useRef(null)
  const drag = useRef({ active: false, startX: 0, startLeft: 0, moved: false })

  function onPointerDown(e) {
    if (e.pointerType !== 'mouse') return
    drag.current = { active: true, startX: e.clientX, startLeft: ref.current.scrollLeft, moved: false }
  }

  function onPointerMove(e) {
    const d = drag.current
    if (!d.active) return
    const dx = e.clientX - d.startX
    if (Math.abs(dx) > 4) d.moved = true
    ref.current.scrollLeft = d.startLeft - dx
  }

  function endDrag() {
    drag.current.active = false
  }

  function onClickCapture(e) {
    if (drag.current.moved) {
      e.preventDefault()
      e.stopPropagation()
    }
  }

  return (
    <div
      ref={ref}
      className={cn('cursor-grab overflow-x-auto select-none active:cursor-grabbing', className)}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerLeave={endDrag}
      onClickCapture={onClickCapture}
    >
      {children}
    </div>
  )
}
