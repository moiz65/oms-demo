import { useEffect } from 'react'
import { toast } from 'sonner'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { setProducts } from '@/store/slices/productsSlice'
import { setCategories } from '@/store/slices/categoriesSlice'
import { setBrands } from '@/store/slices/brandsSlice'
import { setAddons } from '@/store/slices/addonsSlice'
import { setDrinks } from '@/store/slices/drinksSlice'
import { setCarts } from '@/store/slices/cartsSlice'
import { setMarketing } from '@/store/slices/marketingSlice'
import { setSettings } from '@/store/slices/settingsSlice'
import { setBranches } from '@/store/slices/branchesSlice'
import { selectAuth, selectSelectedBranchId } from '@/store/selectors'
import {
  fetchAdminUsers,
  fetchBranches,
  fetchCatalogAddons,
  fetchCatalogBrands,
  fetchCatalogCarts,
  fetchCatalogCategories,
  fetchCatalogCoupons,
  fetchCatalogDeals,
  fetchCatalogDiscounts,
  fetchCatalogDrinks,
  fetchCatalogOffers,
  fetchCatalogProducts,
  fetchPaymentGateways,
  fetchShippingMethods,
  fetchTaxCodes,
  isUnauthorizedError,
} from '@/lib/api'
import { apiBranchParams } from '@/lib/branches'
import { isSuperAdmin } from '@/lib/permissions'
import { logout } from '@/store/slices/authSlice'

export function CatalogSync() {
  const dispatch = useAppDispatch()
  const { token, isAuthenticated, user } = useAppSelector(selectAuth)
  const selectedBranchId = useAppSelector(selectSelectedBranchId)
  const superAdmin = isSuperAdmin(user)

  useEffect(() => {
    if (!isAuthenticated || !token) return

    let active = true
    const branchParams = apiBranchParams(selectedBranchId)

    async function load(showError = false) {
      try {
        // Always load full category/brand catalogs so "All branches" forms can pick any branch's items.
        const catalogPromise = Promise.all([
          fetchCatalogProducts(token, branchParams),
          fetchCatalogCategories(token),
          fetchCatalogBrands(token),
          fetchCatalogAddons(token, branchParams),
          fetchCatalogDrinks(token, branchParams),
          fetchCatalogCarts(token, branchParams),
          fetchCatalogCoupons(token, branchParams),
          fetchCatalogDiscounts(token, branchParams),
          fetchCatalogOffers(token, branchParams),
          fetchCatalogDeals(token, branchParams),
          fetchBranches(token),
          fetchTaxCodes(token),
        ])

        const settingsPromise = superAdmin
          ? Promise.all([
              fetchPaymentGateways(token),
              fetchShippingMethods(token),
              fetchAdminUsers(token),
            ])
          : Promise.resolve([[], [], []])

        const [
          [products, categories, brands, addons, drinks, carts, coupons, discounts, offers, deals, branchList, taxCodes],
          [paymentGateways, shippingMethods, users],
        ] = await Promise.all([catalogPromise, settingsPromise])

        if (!active) return
        dispatch(setProducts(products))
        dispatch(setCategories(categories))
        dispatch(setBrands(brands))
        dispatch(setAddons(addons))
        dispatch(setDrinks(drinks))
        dispatch(setCarts(carts || []))
        dispatch(setMarketing({ coupons, discounts, offers, deals }))
        dispatch(
          setSettings({
            paymentGateways: superAdmin ? paymentGateways : [],
            shippingMethods: superAdmin ? shippingMethods : [],
            users: superAdmin ? users : [],
            taxCodes: taxCodes || [],
          }),
        )
        dispatch(setBranches(branchList || []))
      } catch (err) {
        if (!active) return
        if (isUnauthorizedError(err)) {
          dispatch(logout())
          toast.error('Session expired. Please sign in again.')
          return
        }
        if (showError) toast.error('Failed to load catalog')
      }
    }

    load(true)
    const intervalId = window.setInterval(() => load(false), 60_000)

    return () => {
      active = false
      window.clearInterval(intervalId)
    }
  }, [dispatch, isAuthenticated, token, selectedBranchId, superAdmin])

  return null
}
