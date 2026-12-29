import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { ArrowLeft, ClipboardList, Plus, Trash2 } from 'lucide-react'
import { PageHeader } from '@/components/shared/PageHeader'
import { ProductSearchSelect } from '@/components/shared/ProductSearchSelect'
import { CustomerSearchSelect } from '@/components/shared/CustomerSearchSelect'
import {
  OrderStatusSelect,
  MANUAL_ORDER_STATUS_OPTIONS,
} from '@/components/shared/OrderStatusSelect'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { addOrder, setOrders } from '@/store/slices/ordersSlice'
import {
  selectAuth,
  selectBranchAddons,
  selectBranchDrinks,
  selectBranchMeals,
  selectBranchProducts,
  selectCustomers,
  selectIsAllBranches,
  selectSelectedBranchId,
  selectWriteBranchId,
} from '@/store/selectors'
import { createOrder, fetchOrders, validateCouponRequest } from '@/lib/api'
import { apiBranchParams } from '@/lib/branches'
import {
  calcAddonsTotal,
  getAddonById,
  getAddonNames,
  menuItemsForPicker,
  resolveOrderAddons,
} from '@/lib/orderAddons'
import { buildManualOrderNotes } from '@/lib/orderNotes'
import { formatCurrency } from '@/lib/formatters'
import { usePermission } from '@/hooks/usePermission'

const emptyItem = {
  productId: '',
  name: '',
  qty: '1',
  price: '',
  basePrice: '',
  addons: [],
  meals: [],
  itemNote: '',
}

const emptyForm = {
  customerId: '',
  customerName: '',
  customerEmail: '',
  customerPhone: '',
  status: 'delivered',
  notes: '',
  couponCode: '',
  items: [{ ...emptyItem }],
}

export default function ManualOrderPage() {
  const navigate = useNavigate()
  const dispatch = useAppDispatch()
  const { token } = useAppSelector(selectAuth)
  const { canManage } = usePermission()
  const canEdit = canManage('orders')
  const customers = useAppSelector(selectCustomers)
  const products = useAppSelector(selectBranchProducts)
  const drinks = useAppSelector(selectBranchDrinks)
  const catalogAddons = useAppSelector(selectBranchAddons)
  const catalogMeals = useAppSelector(selectBranchMeals)
  const writeBranchId = useAppSelector(selectWriteBranchId)
  const selectedBranchId = useAppSelector(selectSelectedBranchId)
  const allMode = useAppSelector(selectIsAllBranches)

  const menuItems = useMemo(
    () => menuItemsForPicker(products, drinks),
    [products, drinks],
  )

  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [couponMsg, setCouponMsg] = useState('')
  const [couponDiscount, setCouponDiscount] = useState(0)

  const syncItemPrice = (item, next = {}) => {
    const merged = { ...item, ...next }
    const base = parseFloat(merged.basePrice) || 0
    const addonsTotal = calcAddonsTotal(catalogAddons, merged.addons || [])
    const mealsTotal = (merged.meals || []).reduce((sum, id) => {
      const meal = catalogMeals.find((m) => m.id === id)
      return sum + (meal ? Number(meal.price) || 0 : 0)
    }, 0)
    return {
      ...merged,
      price: String(base + addonsTotal + mealsTotal),
    }
  }

  const updateItem = (index, field, value) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((item, i) => {
        if (i !== index) return item
        if (field === 'price') {
          return { ...item, price: value, basePrice: value, addons: [], meals: [] }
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
          meals: [],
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

  const toggleMeal = (index, mealId) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((item, i) => {
        if (i !== index) return item
        const meals = (item.meals || []).includes(mealId)
          ? item.meals.filter((id) => id !== mealId)
          : [...(item.meals || []), mealId]
        return syncItemPrice(item, { meals })
      }),
    }))
  }

  const availableMealsForItem = (item) => {
    const selectedMenuItem = menuItems.find((p) => p.id === item.productId) || null
    const ids = new Set((selectedMenuItem?.meals || []).map((m) => m.id))
    return catalogMeals.filter((m) => ids.has(m.id) && m.status !== 'inactive')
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

  const estTotal = Math.max(0, itemsSubtotal - couponDiscount)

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
    if (!canEdit) {
      toast.error('You do not have permission to create orders')
      return
    }
    if (allMode || !writeBranchId) {
      toast.error('Select a branch location before creating a manual order')
      return
    }

    const prepared = form.items
      .filter((item) => item.name.trim())
      .map((item) => ({
        productId: item.productId || undefined,
        name: item.name.trim(),
        qty: parseInt(item.qty, 10) || 1,
        price: parseFloat(item.price) || 0,
        addonNames: getAddonNames(catalogAddons, item.addons),
        selectedAddons: item.addons.map((id) => getAddonById(catalogAddons, id)).filter(Boolean)
          .map(({ id, name, price }) => ({ id, name, price })),
        selectedMeals: (item.meals || []).map((id) => catalogMeals.find((m) => m.id === id))
          .filter(Boolean)
          .map(({ id, name, price }) => ({ id, name, price })),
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
        items: prepared.map(({ productId, name, qty, price, selectedAddons, selectedMeals }) => ({
          productId,
          name,
          qty,
          price,
          selectedAddons,
          selectedMeals,
        })),
      }

      const order = await createOrder(token, payload)
      dispatch(addOrder(order))
      try {
        const data = await fetchOrders(token, apiBranchParams(selectedBranchId))
        dispatch(setOrders(data))
      } catch {
        /* list refresh optional */
      }
      toast.success('Manual order created')
      navigate('/orders?tab=pending', { replace: true })
    } catch (err) {
      toast.error(err.message || 'Failed to create order')
    } finally {
      setSaving(false)
    }
  }

  if (!canEdit) {
    return (
      <div className="space-y-4">
        <PageHeader title="Add Manual Order" description="Create an order from the admin panel" />
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            You need order manage permission to create manual orders.
            <div className="mt-4">
              <Button type="button" variant="outline" asChild>
                <Link to="/orders">Back to orders</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="space-y-1">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="-ml-2 h-8 px-2 text-muted-foreground"
          onClick={() => navigate('/orders')}
        >
          <ArrowLeft className="mr-1.5 h-4 w-4" />
          Orders
        </Button>
        <PageHeader
          title="Add Manual Order"
          description="Build a phone / walk-up order for the current branch, then send it into the kitchen flow."
        />
      </div>

      {allMode || !writeBranchId ? (
        <Card className="border-amber-500/30 bg-amber-500/5">
          <CardContent className="py-4 text-sm text-amber-900 dark:text-amber-200">
            Select a specific branch in the header switcher before creating a manual order.
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(280px,0.85fr)] lg:items-start">
        <div className="space-y-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Customer</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-2">
                <Label>Existing customer</Label>
                <CustomerSearchSelect
                  customers={customers}
                  customerId={form.customerId}
                  customerName={form.customerName}
                  onSelect={handleCustomerPick}
                  onClear={handleCustomerClear}
                  placeholder="Search customer by name, email, or phone..."
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label>Customer name</Label>
                  <Input
                    value={form.customerName}
                    onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                    placeholder="Required if not selecting an existing customer"
                  />
                </div>
                <div className="grid gap-2">
                  <Label>Status</Label>
                  <OrderStatusSelect
                    value={form.status}
                    options={MANUAL_ORDER_STATUS_OPTIONS}
                    onChange={(status) => setForm({ ...form, status })}
                    className="h-9 w-full text-sm"
                  />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label>Email</Label>
                  <Input
                    type="email"
                    value={form.customerEmail}
                    onChange={(e) => setForm({ ...form, customerEmail: e.target.value })}
                  />
                </div>
                <div className="grid gap-2">
                  <Label>Phone</Label>
                  <Input
                    value={form.customerPhone}
                    onChange={(e) => setForm({ ...form, customerPhone: e.target.value })}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-3">
                <CardTitle className="text-base">Items</CardTitle>
                <Button type="button" variant="outline" size="sm" onClick={addItemRow}>
                  <Plus className="mr-1 h-4 w-4" /> Add item
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {form.items.map((item, index) => (
                <div key={index} className="space-y-3 rounded-xl border bg-muted/20 p-3 sm:p-4">
                  <div className="grid grid-cols-1 items-end gap-2 sm:grid-cols-[minmax(0,1fr)_5rem_7rem_2.5rem]">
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
                      <Input
                        type="number"
                        min="1"
                        value={item.qty}
                        onChange={(e) => updateItem(index, 'qty', e.target.value)}
                      />
                    </div>
                    <div className="grid gap-1">
                      <Label className="text-xs">Price (PKR)</Label>
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        value={item.price}
                        onChange={(e) => updateItem(index, 'price', e.target.value)}
                      />
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => removeItemRow(index)}
                      className="shrink-0"
                    >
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
                        <div className="grid gap-2 sm:grid-cols-2">
                          {itemAddons.map((addon) => (
                            <label
                              key={addon.id}
                              className="flex cursor-pointer items-center gap-2 text-sm"
                            >
                              <Checkbox
                                checked={item.addons.includes(addon.id)}
                                onCheckedChange={() => toggleAddon(index, addon.id)}
                              />
                              <span>{addon.name}</span>
                              <span className="text-muted-foreground">
                                +{formatCurrency(addon.price)}
                              </span>
                            </label>
                          ))}
                        </div>
                      </div>
                    )
                  })()}

                  {(() => {
                    const itemMeals = availableMealsForItem(item)
                    if (!itemMeals.length) return null
                    return (
                      <div className="space-y-2">
                        <Label className="text-xs">Make it Meal</Label>
                        <div className="grid gap-2 sm:grid-cols-2">
                          {itemMeals.map((meal) => (
                            <label
                              key={meal.id}
                              className="flex cursor-pointer items-center gap-2 text-sm"
                            >
                              <Checkbox
                                checked={(item.meals || []).includes(meal.id)}
                                onCheckedChange={() => toggleMeal(index, meal.id)}
                              />
                              <span>{meal.name}</span>
                              <span className="text-muted-foreground">
                                +{formatCurrency(meal.price)}
                              </span>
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
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Notes & coupon</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-2">
                <Label>Order notes</Label>
                <Input
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Optional notes for kitchen / rider"
                />
              </div>
              <div className="grid gap-2">
                <Label>Coupon code</Label>
                <div className="flex gap-2">
                  <Input
                    value={form.couponCode}
                    onChange={(e) => {
                      setForm({ ...form, couponCode: e.target.value.toUpperCase() })
                      setCouponMsg('')
                      setCouponDiscount(0)
                    }}
                    placeholder="e.g. WELCOME10"
                  />
                  <Button type="button" variant="outline" onClick={applyCoupon}>
                    Apply
                  </Button>
                </div>
                {couponMsg ? (
                  <p className="text-xs text-muted-foreground">
                    {couponMsg}
                    {couponDiscount > 0 ? ` (−${formatCurrency(couponDiscount)})` : ''}
                  </p>
                ) : null}
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="sticky top-4 border-primary/20 bg-primary/5 lg:top-6">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <ClipboardList className="h-4 w-4 text-primary" />
              Order preview
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between gap-3">
                <span className="text-muted-foreground">Customer</span>
                <span className="max-w-[60%] truncate text-right font-medium">
                  {form.customerName.trim() || '—'}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-muted-foreground">Status</span>
                <span className="capitalize font-medium">{form.status}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-muted-foreground">Lines</span>
                <span className="tabular-nums font-medium">
                  {form.items.filter((i) => i.name.trim()).length}
                </span>
              </div>
            </div>

            <div className="space-y-1 rounded-xl border bg-background/70 px-3 py-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Items subtotal</span>
                <span className="tabular-nums">{formatCurrency(itemsSubtotal)}</span>
              </div>
              {couponDiscount > 0 ? (
                <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                  <span>Coupon</span>
                  <span className="tabular-nums">−{formatCurrency(couponDiscount)}</span>
                </div>
              ) : null}
              <div className="flex justify-between border-t pt-2 text-base font-semibold">
                <span>Est. total</span>
                <span className="tabular-nums text-primary">{formatCurrency(estTotal)}</span>
              </div>
              <p className="pt-1 text-[11px] text-muted-foreground">
                Final total (offers + tax) is calculated by the server on create.
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <Button
                type="button"
                onClick={handleSave}
                disabled={saving || allMode || !writeBranchId}
              >
                {saving ? 'Creating…' : 'Create order'}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => navigate('/orders')}
                disabled={saving}
              >
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
