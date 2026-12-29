import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { ArrowDownUp, FileSpreadsheet, MoreHorizontal, Pencil, Plus, Search, Trash2, X } from 'lucide-react'
import { PageHeader } from '@/components/shared/PageHeader'
import { DataTable } from '@/components/shared/DataTable'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { FormDialog, FormSection } from '@/components/shared/FormDialog'
import { AiImageField } from '@/components/shared/AiImageField'
import { TaxFields } from '@/components/shared/TaxFields'
import { AddonScopeFields } from '@/components/shared/AddonScopeFields'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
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
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { addProduct, updateProduct, deleteProduct } from '@/store/slices/productsSlice'
import { selectBranchProducts, selectCategories, selectBrands, selectAuth, selectDiscounts, selectIsAllBranches, selectSelectedBranchId, selectBranchNameById } from '@/store/selectors'
import { formatCurrency } from '@/lib/formatters'
import { filterByBranch } from '@/lib/branches'
import {
  applyDiscountToPrice,
  discountAppliesToCategory,
  findMatchingDiscount,
  formatDiscountLabel,
} from '@/lib/discounts'
import { BranchBadge } from '@/components/shared/BranchBadge'
import {
  BranchScopeField,
  branchScopeFromRecord,
  branchScopeToApi,
  useDefaultBranchScope,
} from '@/components/shared/BranchScopeField'
import {
  createProductRequest,
  updateProductRequest,
  deleteProductRequest,
  fetchCatalogAddons,
  fetchCatalogBrands,
  fetchCatalogCategories,
  fetchCatalogProducts,
  resolveMediaUrl,
} from '@/lib/api'
import { apiBranchParams } from '@/lib/branches'
import { setProducts } from '@/store/slices/productsSlice'
import { setCategories } from '@/store/slices/categoriesSlice'
import { setBrands } from '@/store/slices/brandsSlice'
import { setAddons } from '@/store/slices/addonsSlice'
import { useCatalogForBranchScope } from '@/hooks/useCatalogForBranchScope'
import { usePermission } from '@/hooks/usePermission'
import { ProductImportDialog } from '@/features/products/ProductImportDialog'

/** Backend uses -1 for unlimited stock (shown as ∞) */
const UNLIMITED_STOCK = -1

const NONE = '__none__'
const PRODUCT_CHANNELS = [
  { id: 'pos', label: 'POS / On call' },
  { id: 'website', label: 'Website' },
  { id: 'foodpanda', label: 'Foodpanda' },
]

function channelFormSettings(settings) {
  return Object.fromEntries(PRODUCT_CHANNELS.map(({ id }) => [id, {
    enabled: settings?.[id]?.enabled !== false,
    price: settings?.[id]?.price != null ? String(settings[id].price) : '',
  }]))
}

function channelPriceForm(prices) {
  return Object.fromEntries(PRODUCT_CHANNELS.map(({ id }) => [id, prices?.[id] != null ? String(prices[id]) : '']))
}

const emptyForm = {
  name: '',
  categoryId: '',
  brandId: '',
  price: '',
  channelSettings: channelFormSettings(null),
  costPrice: '',
  discountId: '',
  discountedPrice: '',
  stock: '',
  stockUnlimited: true,
  status: 'active',
  image: '',
  description: '',
  tag: '',
  isFeatured: false,
  sortOrder: '0',
  addonIds: [],
  addonMode: 'all',
  mealIds: [],
  mealMode: 'all',  variations: [],
  taxCodeId: '',
  taxMode: 'inclusive',
  branchScope: 'all',
}

function formatStock(stock) {
  const n = Number(stock)
  if (!Number.isFinite(n) || n < 0) {
    return <span title="Unlimited stock" className="text-lg leading-none">∞</span>
  }
  return n
}

const SORT_OPTIONS = [
  { value: 'sortOrder', label: 'Menu order' },
  { value: 'name', label: 'Name' },
  { value: 'price', label: 'Price' },
  { value: 'stock', label: 'Stock' },
  { value: 'sales', label: 'Sales' },
  { value: 'status', label: 'Status' },
]

const defaultFilters = {
  search: '',
  categoryId: 'all',
  brandId: 'all',
  status: 'all',
  featured: 'all',
  sortBy: 'sortOrder',
  sortDir: 'asc',
}

function effectivePrice(product) {
  return product.discountedPrice != null ? Number(product.discountedPrice) : Number(product.price ?? 0)
}

export default function ProductsPage() {
  const dispatch = useAppDispatch()
  const { canManage } = usePermission()
  const canEdit = canManage('products')

  const products = useAppSelector(selectBranchProducts)
  const allCategories = useAppSelector(selectCategories)
  const allBrands = useAppSelector(selectBrands)
  const allDiscounts = useAppSelector(selectDiscounts)
  const selectedBranchId = useAppSelector(selectSelectedBranchId)
  const branchNames = useAppSelector(selectBranchNameById)
  const taxCodes = useAppSelector((s) => s.settings.taxCodes || [])
  const { token } = useAppSelector(selectAuth)
  const allMode = useAppSelector(selectIsAllBranches)
  const defaultBranchScope = useDefaultBranchScope()
  const [open, setOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [deleteId, setDeleteId] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [filters, setFilters] = useState(defaultFilters)
  const { addons: formAddons, meals: formMeals } = useCatalogForBranchScope(form.branchScope)

  const categories = useMemo(
    () => filterByBranch(allCategories, selectedBranchId, { includeAllScoped: true }),
    [allCategories, selectedBranchId],
  )

  const brands = useMemo(
    () => filterByBranch(allBrands, selectedBranchId, { includeAllScoped: true }),
    [allBrands, selectedBranchId],
  )

  const formCategories = useMemo(
    () => filterByBranch(allCategories, form.branchScope || 'all', { includeAllScoped: true }),
    [allCategories, form.branchScope],
  )

  const formBrands = useMemo(
    () => filterByBranch(allBrands, form.branchScope || 'all', { includeAllScoped: true }),
    [allBrands, form.branchScope],
  )

  const discountsFor = (branchScope, categoryId) => {
    const scoped = filterByBranch(allDiscounts, branchScope || 'all', { includeAllScoped: true })
    const categoryName = allCategories.find((c) => c.id === categoryId)?.name
    return scoped.filter((d) => discountAppliesToCategory(d, categoryName || null))
  }

  const formDiscounts = useMemo(
    () => discountsFor(form.branchScope, form.categoryId),
    [allDiscounts, allCategories, form.branchScope, form.categoryId],
  )

  const autoDiscounts = useMemo(() => {
    const now = new Date()
    return formDiscounts.filter(
      (d) =>
        d.active !== false &&
        Number(d.value) > 0 &&
        (!d.startDate || new Date(d.startDate) <= now) &&
        (!d.endDate || new Date(d.endDate) >= now),
    )
  }, [formDiscounts])

  const resetAndClose = () => {
    setOpen(false)
    setEditing(null)
    setForm(emptyForm)
  }

  const handleOpenChange = (next) => {
    if (!next) resetAndClose()
    else setOpen(true)
  }

  const getCategoryName = (id) => categories.find((c) => c.id === id)?.name || '—'
  const getBrandName = (id) => brands.find((b) => b.id === id)?.name || '—'

  const setFilter = (key, value) => setFilters((prev) => ({ ...prev, [key]: value }))

  const hasActiveFilters =
    filters.search.trim() !== '' ||
    filters.categoryId !== 'all' ||
    filters.brandId !== 'all' ||
    filters.status !== 'all' ||
    filters.featured !== 'all' ||
    filters.sortBy !== defaultFilters.sortBy ||
    filters.sortDir !== defaultFilters.sortDir

  const filteredProducts = useMemo(() => {
    const q = filters.search.trim().toLowerCase()
    let list = products.filter((p) => {
      if (filters.categoryId !== 'all' && p.categoryId !== filters.categoryId) return false
      if (filters.brandId !== 'all' && p.brandId !== filters.brandId) return false
      if (filters.status !== 'all' && p.status !== filters.status) return false
      if (filters.featured === 'yes' && !p.isFeatured) return false
      if (filters.featured === 'no' && p.isFeatured) return false
      if (!q) return true
      const haystack = [p.name, p.description, p.tag, getCategoryName(p.categoryId), getBrandName(p.brandId)]
        .join(' ')
        .toLowerCase()
      return haystack.includes(q)
    })

    const dir = filters.sortDir === 'desc' ? -1 : 1
    list = [...list].sort((a, b) => {
      switch (filters.sortBy) {
        case 'name':
          return a.name.localeCompare(b.name) * dir
        case 'price':
          return (effectivePrice(a) - effectivePrice(b)) * dir
        case 'stock': {
          const as = Number(a.stock ?? 0) < 0 ? Number.POSITIVE_INFINITY : Number(a.stock ?? 0)
          const bs = Number(b.stock ?? 0) < 0 ? Number.POSITIVE_INFINITY : Number(b.stock ?? 0)
          return (as - bs) * dir
        }
        case 'sales':
          return (Number(a.sales ?? 0) - Number(b.sales ?? 0)) * dir
        case 'status':
          return String(a.status).localeCompare(String(b.status)) * dir
        case 'sortOrder':
        default: {
          const order = (Number(a.sortOrder ?? 0) - Number(b.sortOrder ?? 0)) * dir
          return order !== 0 ? order : a.name.localeCompare(b.name)
        }
      }
    })
    return list
  }, [products, filters, categories, brands])

  const openCreate = () => {
    setEditing(null)
    setForm({ ...emptyForm, branchScope: defaultBranchScope })
    setOpen(true)
  }

  const openEdit = (product) => {
    setEditing(product)
    const price = String(product.price ?? '')
    const storedSale =
      product.discountedPrice != null ? String(product.discountedPrice) : ''
    // Only keep a sale price when it matches an active discount rule.
    // Otherwise "No discount" must mean list price (no leftover sale).
    const discountId = findMatchingDiscount(
      price,
      storedSale,
      discountsFor(branchScopeFromRecord(product.branchId), product.categoryId),
    )
    const sale = discountId ? storedSale : ''
    setForm({
      name: product.name,
      categoryId: product.categoryId || '',
      brandId: product.brandId || '',
      price,
      channelSettings: channelFormSettings(product.channelSettings),
      costPrice: product.costPrice != null ? String(product.costPrice) : '',
      discountId,
      discountedPrice: sale,
      stock: Number(product.stock) < 0 ? '' : String(product.stock ?? 0),
      stockUnlimited: Number(product.stock) < 0,
      status: product.status,
      image: product.image || '',
      description: product.description || '',
      tag: product.tag || '',
      isFeatured: Boolean(product.isFeatured),
      sortOrder: String(product.sortOrder ?? 0),
      addonIds: (product.addons || []).map((a) => a.id),
      addonMode: product.addonMode || (product.addons?.length ? 'selected' : 'all'),
      mealIds: (product.meals || []).map((m) => m.id),
      mealMode: product.mealMode || (product.meals?.length ? 'selected' : 'none'),
      variations: Array.isArray(product.variations)
        ? product.variations.map((v) => ({
            id: v.id || `var_${Math.random().toString(36).slice(2, 9)}`,
            name: v.name || '',
            price: String(v.price ?? ''),
            costPrice: v.costPrice != null ? String(v.costPrice) : '',
            channelPrices: channelPriceForm(v.channelPrices),
          }))
        : [],
      taxCodeId: product.taxCodeId || '',
      taxMode: product.taxMode || 'inclusive',
      branchScope: branchScopeFromRecord(product.branchId),
    })
    setOpen(true)
  }

  const setPrice = (price) => {
    setForm((prev) => {
      const discount = formDiscounts.find((d) => d.id === prev.discountId)
      const sale = applyDiscountToPrice(price, discount)
      return {
        ...prev,
        price,
        discountedPrice: sale != null ? String(sale) : '',
      }
    })
  }

  const setDiscountId = (discountId) => {
    setForm((prev) => {
      const id = discountId === NONE ? '' : discountId
      const discount = formDiscounts.find((d) => d.id === id)
      const sale = applyDiscountToPrice(prev.price, discount)
      return {
        ...prev,
        discountId: id,
        discountedPrice: sale != null ? String(sale) : '',
      }
    })
  }

  const handleSave = async () => {
    if (!form.name.trim()) {
      toast.error('Name is required')
      return
    }
    const costs = [form.costPrice, ...form.variations.map((v) => v.costPrice)]
    if (costs.some((value) => value !== '' && (!Number.isFinite(Number(value)) || Number(value) < 0 || Number(value) > 9999999999.99))) {
      toast.error('Cost prices must be non-negative amounts')
      return
    }
    const channelPrices = [
      ...PRODUCT_CHANNELS.map(({ id }) => form.channelSettings[id].price),
      ...form.variations.flatMap((v) => PRODUCT_CHANNELS.map(({ id }) => v.channelPrices?.[id] ?? '')),
    ]
    if (channelPrices.some((value) => value !== '' && (!Number.isFinite(Number(value)) || Number(value) < 0 || Number(value) > 9999999999.99))) {
      toast.error('Channel prices must be non-negative amounts')
      return
    }
    if (!token) return
    setSaving(true)
    const payload = {
      name: form.name.trim(),
      categoryId: form.categoryId || null,
      brandId: form.brandId || null,
      price: parseFloat(form.price) || 0,
      channelSettings: form.channelSettings,
      costPrice: form.costPrice === '' ? null : Number(form.costPrice),
      // No discount selected → never keep a stale sale price
      discountedPrice:
        form.discountId && form.discountedPrice !== ''
          ? parseFloat(form.discountedPrice)
          : null,
      stock: form.stockUnlimited ? UNLIMITED_STOCK : Math.max(0, parseInt(form.stock, 10) || 0),
      status: form.status,
      image: form.image,
      description: form.description,
      tag: form.tag,
      isFeatured: form.isFeatured,
      sortOrder: parseInt(form.sortOrder, 10) || 0,
      addonMode: form.addonMode || 'all',
      taxCodeId: form.taxCodeId || null,
      taxMode: form.taxMode || 'inclusive',
      branchId: branchScopeToApi(form.branchScope),
      variations: (form.variations || [])
        .filter((v) => String(v.name || '').trim())
        .map((v) => ({
          id: v.id || undefined,
          name: String(v.name).trim(),
          price: parseFloat(v.price) || 0,
          costPrice: v.costPrice === '' ? null : Number(v.costPrice),
          channelPrices: v.channelPrices || {},
        })),
    }
    if (form.addonMode === 'selected') {
      payload.addonIds = form.addonIds || []
    }
    payload.mealMode = form.mealMode || 'all'
    payload.mealIds = form.mealMode === 'selected' ? form.mealIds || [] : []
    try {
      if (editing) {
        const product = await updateProductRequest(token, editing.id, payload)
        dispatch(updateProduct(product))
        toast.success('Product updated')
      } else {
        const product = await createProductRequest(token, payload)
        dispatch(addProduct(product))
        toast.success('Product created')
      }
      resetAndClose()
    } catch (err) {
      toast.error(err.message || 'Failed to save product')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteId || !token) return
    try {
      await deleteProductRequest(token, deleteId)
      dispatch(deleteProduct(deleteId))
      toast.success('Product deleted')
      setDeleteId(null)
    } catch (err) {
      toast.error(err.message || 'Failed to delete product')
    }
  }

  const handleBulkDelete = async (product) => {
    if (!token) throw new Error('Please sign in again')
    await deleteProductRequest(token, product.id)
    dispatch(deleteProduct(product.id))
  }

  const handleBulkStatusChange = async (product, status) => {
    if (!token) throw new Error('Please sign in again')
    if (status === 'active' && Number(product.stock) === 0) {
      throw new Error('Add stock before marking an out-of-stock product active')
    }
    const updated = await updateProductRequest(token, product.id, {
      status,
      ...(status === 'out_of_stock' ? { stock: 0 } : {}),
    })
    dispatch(updateProduct(updated))
  }

  const columns = [
    {
      header: '',
      render: (r) => {
        const src = resolveMediaUrl(r.image)
        return src ? (
          <img src={src} alt="" className="h-10 w-10 rounded object-cover" />
        ) : (
          <span className="text-xl">🍽️</span>
        )
      },
    },
    { header: 'Name', key: 'name' },
    ...(allMode
      ? [{ header: 'Branch', render: (r) => <BranchBadge branchId={r.branchId} /> }]
      : []),
    { header: 'Category', render: (r) => getCategoryName(r.categoryId) },
    { header: 'Brand', render: (r) => getBrandName(r.brandId) },
    {
      header: 'Selling price',
      render: (r) =>
        r.discountedPrice != null ? (
          <span>
            <span className="text-muted-foreground line-through mr-1">{formatCurrency(r.price)}</span>
            {formatCurrency(r.discountedPrice)}
          </span>
        ) : (
          formatCurrency(r.price)
        ),
    },
    { header: 'Cost price', render: (r) => r.costPrice == null ? '—' : formatCurrency(r.costPrice) },
    {
      header: 'Profit',
      render: (r) => r.costPrice == null ? '—' : formatCurrency(effectivePrice(r) - Number(r.costPrice)),
    },
    { header: 'Stock', render: (r) => formatStock(r.stock) },
    { header: 'Featured', render: (r) => (r.isFeatured ? 'Yes' : '—') },
    { header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    ...(canEdit
      ? [
          {
            header: 'Actions',
            render: (r) => (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => openEdit(r)}>
                    <Pencil className="mr-2 h-4 w-4" /> Edit
                  </DropdownMenuItem>
                  <DropdownMenuItem className="text-destructive" onClick={() => setDeleteId(r.id)}>
                    <Trash2 className="mr-2 h-4 w-4" /> Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ),
          },
        ]
      : []),
  ]

  return (
    <div>
      <PageHeader
        title="All Products"
        description="Manage your menu items and products — add one by one or bulk import from Excel"
        action={
          canEdit ? (
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" onClick={() => setImportOpen(true)}>
                <FileSpreadsheet className="mr-2 h-4 w-4" />
                Import Excel
              </Button>
              <Button type="button" onClick={openCreate}>
                <Plus className="mr-2 h-4 w-4" />
                Add Product
              </Button>
            </div>
          ) : undefined
        }
      />

      <ProductImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        token={token}
        branchId={selectedBranchId}
        branchLabel={
          selectedBranchId && selectedBranchId !== 'all'
            ? branchNames[selectedBranchId] || selectedBranchId
            : 'All Branches'
        }
        onImported={async () => {
          try {
            const branchParams = apiBranchParams(selectedBranchId)
            const [products, categories, brands, addons] = await Promise.all([
              fetchCatalogProducts(token, branchParams),
              fetchCatalogCategories(token, branchParams),
              fetchCatalogBrands(token, branchParams),
              fetchCatalogAddons(token, branchParams),
            ])
            dispatch(setProducts(products))
            dispatch(setCategories(categories))
            dispatch(setBrands(brands))
            dispatch(setAddons(addons))
          } catch (err) {
            toast.error(err.message || 'Imported, but failed to refresh product list')
          }
        }}
      />

      <div className="mb-4 rounded-md border border-dashed bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
        Combo deals and timed promos are created in the{' '}
        <Link to="/marketing/deals" className="font-medium text-foreground underline underline-offset-2 hover:text-primary">
          Deals
        </Link>{' '}
        module under Marketing — not as regular products here.
      </div>

      <div className="mb-4 rounded-lg border bg-card p-4 space-y-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search name, tag, category..."
              value={filters.search}
              onChange={(e) => setFilter('search', e.target.value)}
              className="pl-9"
            />
          </div>
          <div className="flex flex-wrap gap-2 items-center">
            <Select value={filters.categoryId} onValueChange={(v) => setFilter('categoryId', v)}>
              <SelectTrigger className="w-[150px]"><SelectValue placeholder="Category" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                {categories.map((c) => (
                  <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filters.brandId} onValueChange={(v) => setFilter('brandId', v)}>
              <SelectTrigger className="w-[150px]"><SelectValue placeholder="Brand" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All brands</SelectItem>
                {brands.map((b) => (
                  <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filters.status} onValueChange={(v) => setFilter('status', v)}>
              <SelectTrigger className="w-[140px]"><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All status</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
                <SelectItem value="out_of_stock">Out of stock</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filters.featured} onValueChange={(v) => setFilter('featured', v)}>
              <SelectTrigger className="w-[140px]"><SelectValue placeholder="Featured" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All items</SelectItem>
                <SelectItem value="yes">Featured</SelectItem>
                <SelectItem value="no">Not featured</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-muted-foreground inline-flex items-center gap-1.5">
              <ArrowDownUp className="h-3.5 w-3.5" /> Sort
            </span>
            <Select value={filters.sortBy} onValueChange={(v) => setFilter('sortBy', v)}>
              <SelectTrigger className="w-[150px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                {SORT_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filters.sortDir} onValueChange={(v) => setFilter('sortDir', v)}>
              <SelectTrigger className="w-[130px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="asc">Ascending</SelectItem>
                <SelectItem value="desc">Descending</SelectItem>
              </SelectContent>
            </Select>
            {hasActiveFilters && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setFilters(defaultFilters)}
                className="text-muted-foreground"
              >
                <X className="h-4 w-4 mr-1" /> Clear
              </Button>
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            Showing <span className="font-medium text-foreground">{filteredProducts.length}</span>
            {' '}of {products.length} products
          </p>
        </div>
      </div>

      <DataTable
        data={filteredProducts}
        columns={columns}
        bulkStatusOptions={canEdit ? [
          { value: 'active', label: 'Active' },
          { value: 'inactive', label: 'Inactive' },
          { value: 'out_of_stock', label: 'Out of stock' },
        ] : undefined}
        onBulkStatusChange={canEdit ? handleBulkStatusChange : undefined}
        onBulkDelete={canEdit ? handleBulkDelete : undefined}
        emptyMessage={hasActiveFilters ? 'No products match your filters.' : 'No products yet. Add your first menu item.'}
      />

      <FormDialog
        open={open}
        onOpenChange={handleOpenChange}
        title={editing ? 'Edit Product' : 'Add Product'}
        description="Set pricing, tax, stock, and optional add-ons for the menu."
        size="lg"
        footer={
          <>
            <Button type="button" variant="outline" onClick={resetAndClose} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving || !canEdit}>
              {saving ? 'Saving…' : 'Save product'}
            </Button>
          </>
        }
      >
        <FormSection title="Basics">
          <BranchScopeField
            value={form.branchScope}
            onChange={(v) => setForm({ ...form, branchScope: v })}
          />
          <div className="grid gap-2">
            <Label>Name</Label>
            <Input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Zinger Burger"
            />
          </div>
          <div className="grid gap-2">
            <Label>Description</Label>
            <Textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              rows={2}
              placeholder="Short menu description"
            />
          </div>
          <AiImageField
            label="Image"
            value={form.image}
            title={form.name}
            description={form.description}
            kind="product"
            onChange={(url) => setForm((prev) => ({ ...prev, image: url }))}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label>Category</Label>
                <Select
                value={form.categoryId || NONE}
                onValueChange={(v) => {
                  const categoryId = v === NONE ? '' : v
                  setForm((prev) => {
                    const categoryName = formCategories.find((c) => c.id === categoryId)?.name
                    const discountStillValid =
                      !prev.discountId ||
                      discountAppliesToCategory(
                        formDiscounts.find((d) => d.id === prev.discountId) ||
                          allDiscounts.find((d) => d.id === prev.discountId),
                        categoryName || null,
                      )
                    if (discountStillValid) return { ...prev, categoryId }
                    return { ...prev, categoryId, discountId: '', discountedPrice: '' }
                  })
                }}
              >
                <SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>None</SelectItem>
                  {formCategories.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                      {c.branchId ? '' : ' (all branches)'}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label>Brand</Label>
              <Select
                value={form.brandId || NONE}
                onValueChange={(v) => setForm({ ...form, brandId: v === NONE ? '' : v })}
              >
                <SelectTrigger><SelectValue placeholder="Select brand" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>None</SelectItem>
                  {formBrands.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.name}
                      {b.branchId ? '' : ' (all branches)'}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </FormSection>

        <FormSection title="Sales channels" description="Choose where this product is available. Leave a channel price blank to use the selling price above. The main status and stock still apply everywhere.">
          <div className="space-y-3">
            {PRODUCT_CHANNELS.map(({ id, label }) => (
              <div key={id} className="flex flex-wrap items-center gap-3 rounded-lg border p-3">
                <Switch
                  checked={form.channelSettings[id].enabled}
                  onCheckedChange={(enabled) => setForm((prev) => ({
                    ...prev,
                    channelSettings: { ...prev.channelSettings, [id]: { ...prev.channelSettings[id], enabled } },
                  }))}
                  aria-label={`Enable ${label}`}
                />
                <Label className="min-w-28 flex-1">{label}</Label>
                <Input
                  type="number" min="0" step="0.01"
                  className="w-36"
                  aria-label={`${label} price`}
                  placeholder="Default price"
                  value={form.channelSettings[id].price}
                  onChange={(e) => setForm((prev) => ({
                    ...prev,
                    channelSettings: { ...prev.channelSettings, [id]: { ...prev.channelSettings[id], price: e.target.value } },
                  }))}
                />
              </div>
            ))}
          </div>
        </FormSection>

        <FormSection
          title="Pricing"
          description="Create discounts under Marketing → Discounts, then pick one here."
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label>Selling price (list)</Label>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={form.price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="0"
              />
            </div>
            <div className="grid gap-2">
              <Label>Cost price</Label>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={form.costPrice}
                onChange={(e) => setForm({ ...form, costPrice: e.target.value })}
                placeholder="Unknown"
              />
            </div>
            <div className="grid gap-2">
              <Label>Discount</Label>
              <Select
                value={form.discountId || NONE}
                onValueChange={setDiscountId}
              >
                <SelectTrigger>
                  <SelectValue placeholder="No discount">
                    {form.discountId || !autoDiscounts.length
                      ? undefined
                      : `Auto: ${formatDiscountLabel(autoDiscounts[0])}`}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>
                    {autoDiscounts.length ? 'Auto (category discount from Discounts page)' : 'No discount'}
                  </SelectItem>
                  {formDiscounts.filter((d) => d.active !== false).map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {formatDiscountLabel(d)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="rounded-lg border bg-muted/40 px-3 py-2.5 text-sm flex items-center justify-between gap-3">
            <span className="text-muted-foreground">
              {form.discountId || autoDiscounts.length ? 'Sale price' : 'Price'}
            </span>
            <span className="font-semibold tabular-nums">
              {form.discountId && form.discountedPrice !== ''
                ? formatCurrency(parseFloat(form.discountedPrice) || 0)
                : !form.discountId && autoDiscounts.length && form.price !== ''
                  ? formatCurrency(applyDiscountToPrice(form.price, autoDiscounts[0]) ?? (parseFloat(form.price) || 0))
                  : form.price !== ''
                  ? formatCurrency(parseFloat(form.price) || 0)
                  : '—'}
            </span>
          </div>
          {!form.discountId && autoDiscounts.length > 0 ? (
            <div className="rounded-lg border border-primary/30 bg-primary/5 px-3 py-2.5 text-sm space-y-1">
              <p className="font-medium">Category discounts applied automatically</p>
              {autoDiscounts.map((d) => {
                const sale = applyDiscountToPrice(form.price, d)
                return (
                  <p key={d.id} className="text-xs text-muted-foreground">
                    {formatDiscountLabel(d)} ·{' '}
                    {{ pos: 'POS', website: 'Website', all: 'POS + Website' }[d.channel] || 'POS + Website'}
                    {sale != null ? ` · ${formatCurrency(sale)}` : ''}
                  </p>
                )
              })}
            </div>
          ) : null}
          {formDiscounts.filter((d) => d.active !== false).length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No active discounts yet.{' '}
              <Link to="/marketing/discounts" className="text-primary underline-offset-2 hover:underline">
                Create a discount
              </Link>{' '}
              first.
            </p>
          ) : null}
          <TaxFields
            taxCodes={taxCodes}
            taxCodeId={form.taxCodeId}
            taxMode={form.taxMode}
            listPrice={parseFloat(form.price) || 0}
            listedPrice={
              form.discountId && form.discountedPrice !== ''
                ? parseFloat(form.discountedPrice) || 0
                : parseFloat(form.price) || 0
            }
            label="Total shown on ordering website"
            onChange={(patch) => setForm({ ...form, ...patch })}
          />
        </FormSection>

        <FormSection title="Availability">
          <div className="grid gap-2">
            <div className="flex items-center justify-between">
              <Label>Stock</Label>
              <label className="flex items-center gap-2 text-sm text-muted-foreground cursor-pointer">
                <Switch
                  checked={form.stockUnlimited}
                  onCheckedChange={(v) =>
                    setForm({
                      ...form,
                      stockUnlimited: v,
                      stock: v ? '' : form.stock || '0',
                      // Unlimited stock cannot be out of stock
                      status: v && form.status === 'out_of_stock' ? 'active' : form.status,
                    })
                  }
                />
                <span>Unlimited (∞)</span>
              </label>
            </div>
            {form.stockUnlimited ? (
              <div className="flex h-9 items-center rounded-md border px-3 text-muted-foreground text-sm">
                <span className="text-xl mr-2 leading-none">∞</span>
                No stock limit — always available
              </div>
            ) : (
              <Input
                type="number"
                min="0"
                value={form.stock}
                onChange={(e) => {
                  const stock = e.target.value
                  const n = Number(stock)
                  setForm({
                    ...form,
                    stock,
                    status:
                      stock !== '' && Number.isFinite(n) && n === 0 && form.status === 'active'
                        ? 'out_of_stock'
                        : stock !== '' && Number.isFinite(n) && n > 0 && form.status === 'out_of_stock'
                          ? 'active'
                          : form.status,
                  })
                }}
                placeholder="e.g. 50"
              />
            )}
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label>Status</Label>
              <Select
                value={form.status}
                onValueChange={(v) => {
                  if (v === 'out_of_stock' && form.stockUnlimited) {
                    toast.error('Unlimited stock cannot be marked out of stock')
                    return
                  }
                  setForm({ ...form, status: v })
                }}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                  <SelectItem value="out_of_stock" disabled={form.stockUnlimited}>
                    Out of Stock
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label>Sort order</Label>
              <Input
                type="number"
                value={form.sortOrder}
                onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
              />
            </div>
          </div>
          <div className="grid gap-2">
            <Label>Tag</Label>
            <Input
              value={form.tag}
              onChange={(e) => setForm({ ...form, tag: e.target.value })}
              placeholder="Bestseller"
            />
          </div>
          <div className="flex items-center justify-between rounded-lg border px-3 py-2.5">
            <div>
              <Label htmlFor="featured">Featured on website</Label>
              <p className="text-xs text-muted-foreground">Show in featured section</p>
            </div>
            <Switch
              id="featured"
              checked={form.isFeatured}
              onCheckedChange={(v) => setForm({ ...form, isFeatured: v })}
            />
          </div>
        </FormSection>

        <FormSection
          title="Variations"
          description="Optional sizes/portions (Half, Full, Quarter…). When set, customers pick one; list price stays as default/min."
        >
          <div className="space-y-2">
            {(form.variations || []).map((v, idx) => (
              <div key={v.id || idx} className="grid grid-cols-2 sm:grid-cols-3 gap-2 items-end rounded-lg border p-3">
                <div className="grid gap-1">
                  <Label className="text-xs text-muted-foreground">Name</Label>
                  <Input
                    value={v.name}
                    onChange={(e) => {
                      const next = [...(form.variations || [])]
                      next[idx] = { ...next[idx], name: e.target.value }
                      setForm({ ...form, variations: next })
                    }}
                    placeholder="e.g. Full"
                  />
                </div>
                <div className="grid gap-1">
                  <Label className="text-xs text-muted-foreground">Selling price</Label>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={v.price}
                    onChange={(e) => {
                      const next = [...(form.variations || [])]
                      next[idx] = { ...next[idx], price: e.target.value }
                      setForm({ ...form, variations: next })
                    }}
                    placeholder="0"
                  />
                </div>
                <div className="grid gap-1">
                  <Label className="text-xs text-muted-foreground">Cost price</Label>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={v.costPrice}
                    onChange={(e) => {
                      const next = [...(form.variations || [])]
                      next[idx] = { ...next[idx], costPrice: e.target.value }
                      setForm({ ...form, variations: next })
                    }}
                    placeholder="Unknown"
                  />
                </div>
                {PRODUCT_CHANNELS.map(({ id, label }) => (
                  <div key={id} className="grid gap-1">
                    <Label className="text-xs text-muted-foreground">{label} price</Label>
                    <Input
                      type="number" min="0" step="0.01"
                      value={v.channelPrices?.[id] ?? ''}
                      placeholder="Default price"
                      onChange={(e) => {
                        const next = [...form.variations]
                        next[idx] = { ...next[idx], channelPrices: { ...next[idx].channelPrices, [id]: e.target.value } }
                        setForm({ ...form, variations: next })
                      }}
                    />
                  </div>
                ))}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() =>
                    setForm({
                      ...form,
                      variations: (form.variations || []).filter((_, i) => i !== idx),
                    })
                  }
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setForm({
                  ...form,
                  variations: [
                    ...(form.variations || []),
                    {
                      id: `var_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                      name: '',
                      price: '',
                      costPrice: '',
                      channelPrices: channelPriceForm(null),
                    },
                  ],
                })
              }
            >
              <Plus className="h-4 w-4 mr-1" />
              Add variation
            </Button>
          </div>
        </FormSection>

        <FormSection title="Add-ons" description="Choose what extras appear when customers customize this product.">
          <AddonScopeFields
            addons={formAddons}
            addonMode={form.addonMode || 'all'}
            addonIds={form.addonIds || []}
            onChange={(patch) => setForm({ ...form, ...patch })}
          />
        </FormSection>

        <FormSection title="Make it Meal" description="Optional meal upgrades (drinks, fries, etc.) customers can add to this product.">
          <div className="mb-3 flex flex-wrap gap-2">
            {[
              { value: 'none', label: 'No items' },
              { value: 'all', label: 'All items' },
              { value: 'selected', label: 'Selected items' },
            ].map((opt) => (
              <Button
                key={opt.value}
                type="button"
                size="sm"
                variant={(form.mealMode || 'all') === opt.value ? 'default' : 'outline'}
                onClick={() => setForm({ ...form, mealMode: opt.value })}
              >
                {opt.label}
              </Button>
            ))}
          </div>
          {(form.mealMode || 'all') === 'none' ? (
            <p className="text-sm text-muted-foreground">Make it Meal is off for this product.</p>
          ) : (form.mealMode || 'all') === 'all' ? (
            <p className="text-sm text-muted-foreground">All active meals for this branch will be offered.</p>
          ) : formMeals.filter((m) => m.status === 'active' || !m.status).length === 0 ? (
            <p className="text-sm text-muted-foreground">No active meals in catalog yet. Add them under Products → Make it Meal.</p>
          ) : (
            <div className="max-h-40 overflow-y-auto rounded-lg border p-3 space-y-2">
              {formMeals
                .filter((m) => m.status === 'active' || !m.status)
                .map((meal) => (
                  <label key={meal.id} className="flex items-center gap-2 text-sm cursor-pointer">
                    <Checkbox
                      checked={(form.mealIds || []).includes(meal.id)}
                      onCheckedChange={(checked) =>
                        setForm((prev) => {
                          const current = prev.mealIds || []
                          const next = checked
                            ? [...new Set([...current, meal.id])]
                            : current.filter((id) => id !== meal.id)
                          return { ...prev, mealIds: next }
                        })
                      }
                    />
                    <span className="flex-1 truncate">{meal.name}</span>
                    <span className="text-muted-foreground tabular-nums shrink-0">
                      {formatCurrency(meal.price)}
                    </span>
                  </label>
                ))}
            </div>
          )}
        </FormSection>
      </FormDialog>

      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={() => setDeleteId(null)}
        title="Delete Product"
        description="Are you sure you want to delete this product?"
        onConfirm={handleDelete}
      />
    </div>
  )
}
