import { onLiveChange } from '@/lib/liveEvents'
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
  fetchCatalogCardOffers,
  fetchCatalogCoupons,
  fetchCatalogDeals,
  fetchCatalogDiscounts,
  fetchCatalogDrinks,
  fetchCatalogOffers,
  fetchCatalogProducts,
  fetchCatalogWebsiteSections,
  fetchPaymentGateways,
  fetchShippingMethods,
  fetchTaxCodes,
  isUnauthorizedError,
} from '@/lib/api'
import { apiBranchParams } from '@/lib/branches'
import { logout } from '@/store/slices/authSlice'

export function CatalogSync() {
  const dispatch = useAppDispatch()
  const { token, isAuthenticated, user } = useAppSelector(selectAuth)
  const selectedBranchId = useAppSelector(selectSelectedBranchId)

  useEffect(() => {
    if (!isAuthenticated || !token) return
    if (user?.permissions?.every((p) => p.startsWith('rides.'))) return // rider-only account

    let active = true
    const branchParams = apiBranchParams(selectedBranchId)

    async function load(showError = false) {
      try {
        const safe = (p, fallback = []) =>
          p.catch((err) => {
            if (isUnauthorizedError(err)) throw err
            return fallback
          })

        let branchList = null
        try {
          branchList = await fetchBranches(token)
        } catch (err) {
          if (isUnauthorizedError(err)) throw err
        }

        const [
          products,
          categories,
          brands,
          addons,
          drinks,
          carts,
          coupons,
          discounts,
          offers,
          deals,
          sections,
          cardOffers,
          taxCodes,
          paymentGateways,
          shippingMethods,
          users,
        ] = await Promise.all([
          safe(fetchCatalogProducts(token, branchParams)),
          safe(fetchCatalogCategories(token, branchParams)),
          safe(fetchCatalogBrands(token, branchParams)),
          safe(fetchCatalogAddons(token, branchParams)),
          safe(fetchCatalogDrinks(token, branchParams)),
          safe(fetchCatalogCarts(token, branchParams)),
          safe(fetchCatalogCoupons(token, branchParams)),
          safe(fetchCatalogDiscounts(token, branchParams)),
          safe(fetchCatalogOffers(token, branchParams)),
          safe(fetchCatalogDeals(token, branchParams)),
          safe(fetchCatalogWebsiteSections(token, branchParams)),
          safe(fetchCatalogCardOffers(token, branchParams)),
          safe(fetchTaxCodes(token)),
          safe(fetchPaymentGateways(token)),
          safe(fetchShippingMethods(token)),
          safe(fetchAdminUsers(token)),
        ])

        if (!active) return
        dispatch(setProducts(products))
        dispatch(setCategories(categories))
        dispatch(setBrands(brands))
        dispatch(setAddons(addons))
        dispatch(setDrinks(drinks))
        dispatch(setCarts(carts || []))
        dispatch(setMarketing({ coupons, discounts, offers, deals, sections, cardOffers }))
        dispatch(
          setSettings({
            paymentGateways: paymentGateways || [],
            shippingMethods: shippingMethods || [],
            users: users || [],
            taxCodes: taxCodes || [],
          }),
        )
        if (Array.isArray(branchList)) {
          dispatch(setBranches(branchList))
        }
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

    const stopLive = onLiveChange('catalog', () => load(false))

    return () => {
      active = false
      stopLive()
      window.clearInterval(intervalId)
    }
  }, [dispatch, isAuthenticated, token, selectedBranchId])

  return null
}
