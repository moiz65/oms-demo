import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { ArrowDownUp, MoreHorizontal, Pencil, Search, Trash2, X } from 'lucide-react'
import { PageHeader } from '@/components/shared/PageHeader'
import { DataTable } from '@/components/shared/DataTable'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { AiImageField } from '@/components/shared/AiImageField'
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
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { addProduct, updateProduct, deleteProduct } from '@/store/slices/productsSlice'
import { selectProducts, selectCategories, selectBrands, selectAddons, selectAuth } from '@/store/selectors'
import { formatCurrency } from '@/lib/formatters'
import {
  createProductRequest,
  updateProductRequest,
  deleteProductRequest,
  resolveMediaUrl,
} from '@/lib/api'

/** Backend uses -1 for unlimited stock (shown as ∞) */
const UNLIMITED_STOCK = -1

const emptyForm = {
  name: '',
  categoryId: '',
  brandId: '',
  price: '',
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
  const products = useAppSelector(selectProducts)
  const categories = useAppSelector(selectCategories)
  const brands = useAppSelector(selectBrands)
  const addons = useAppSelector(selectAddons)
  const { token } = useAppSelector(selectAuth)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [deleteId, setDeleteId] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [filters, setFilters] = useState(defaultFilters)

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
    setForm(emptyForm)
    setOpen(true)
  }

  const openEdit = (product) => {
    setEditing(product)
    setForm({
      name: product.name,
      categoryId: product.categoryId || '',
      brandId: product.brandId || '',
      price: String(product.price ?? ''),
      discountedPrice: product.discountedPrice != null ? String(product.discountedPrice) : '',
      stock: Number(product.stock) < 0 ? '' : String(product.stock ?? 0),
      stockUnlimited: Number(product.stock) < 0,
      status: product.status,
      image: product.image || '',
      description: product.description || '',
      tag: product.tag || '',
      isFeatured: Boolean(product.isFeatured),
      sortOrder: String(product.sortOrder ?? 0),
      addonIds: (product.addons || []).map((a) => a.id),
    })
    setOpen(true)
  }

  const toggleAddon = (addonId, checked) => {
    setForm((prev) => ({
      ...prev,
      addonIds: checked
        ? [...prev.addonIds, addonId]
        : prev.addonIds.filter((id) => id !== addonId),
    }))
  }

  const handleSave = async () => {
    if (!form.name.trim()) {
      toast.error('Name is required')
      return
    }
    if (!token) return
    setSaving(true)
    const payload = {
      name: form.name.trim(),
      categoryId: form.categoryId || null,
      brandId: form.brandId || null,
      price: parseFloat(form.price) || 0,
      discountedPrice: form.discountedPrice === '' ? null : parseFloat(form.discountedPrice),
      stock: form.stockUnlimited ? UNLIMITED_STOCK : Math.max(0, parseInt(form.stock, 10) || 0),
      status: form.status,
      image: form.image,
      description: form.description,
      tag: form.tag,
      isFeatured: form.isFeatured,
      sortOrder: parseInt(form.sortOrder, 10) || 0,
      addonIds: form.addonIds,
    }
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
    { header: 'Category', render: (r) => getCategoryName(r.categoryId) },
    { header: 'Brand', render: (r) => getBrandName(r.brandId) },
    {
      header: 'Price',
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
    { header: 'Stock', render: (r) => formatStock(r.stock) },
    {
      header: 'Featured',
      render: (r) => (r.isFeatured ? 'Yes' : '—'),
    },
    { header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      header: 'Actions',
      render: (r) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon"><MoreHorizontal className="h-4 w-4" /></Button>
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

  return (
    <div>
      <PageHeader
        title="All Products"
        description="Manage your menu items and products"
        actionLabel="Add Product"
        onAction={openCreate}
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
        emptyMessage={hasActiveFilters ? 'No products match your filters.' : 'No products yet. Add your first menu item.'}
      />

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Product' : 'Add Product'}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label>Name</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="grid gap-2">
              <Label>Description</Label>
              <Textarea
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                rows={2}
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
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Category</Label>
                <Select value={form.categoryId} onValueChange={(v) => setForm({ ...form, categoryId: v })}>
                  <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>
                    {categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>Brand</Label>
                <Select value={form.brandId} onValueChange={(v) => setForm({ ...form, brandId: v })}>
                  <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>
                    {brands.map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Price</Label>
                <Input type="number" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
              </div>
              <div className="grid gap-2">
                <Label>Discounted Price</Label>
                <Input
                  type="number"
                  value={form.discountedPrice}
                  onChange={(e) => setForm({ ...form, discountedPrice: e.target.value })}
                  placeholder="Optional"
                />
              </div>
            </div>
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
                  onChange={(e) => setForm({ ...form, stock: e.target.value })}
                  placeholder="e.g. 50"
                />
              )}
            </div>
            <div className="grid gap-2">
              <Label>Tag</Label>
              <Input
                value={form.tag}
                onChange={(e) => setForm({ ...form, tag: e.target.value })}
                placeholder="Bestseller"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Status</Label>
                <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                    <SelectItem value="out_of_stock">Out of Stock</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>Sort Order</Label>
                <Input
                  type="number"
                  value={form.sortOrder}
                  onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
                />
              </div>
            </div>
            <div className="flex items-center justify-between rounded-md border px-3 py-2">
              <Label htmlFor="featured">Featured on website</Label>
              <Switch
                id="featured"
                checked={form.isFeatured}
                onCheckedChange={(v) => setForm({ ...form, isFeatured: v })}
              />
            </div>
            {addons.length > 0 && (
              <div className="grid gap-2">
                <Label>Addons</Label>
                <div className="max-h-36 overflow-y-auto rounded-md border p-3 space-y-2">
                  {addons.filter((a) => a.status === 'active').map((addon) => (
                    <label key={addon.id} className="flex items-center gap-2 text-sm cursor-pointer">
                      <Checkbox
                        checked={form.addonIds.includes(addon.id)}
                        onCheckedChange={(checked) => toggleAddon(addon.id, Boolean(checked))}
                      />
                      <span className="flex-1">{addon.name}</span>
                      <span className="text-muted-foreground">{formatCurrency(addon.price)}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={resetAndClose} disabled={saving}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
