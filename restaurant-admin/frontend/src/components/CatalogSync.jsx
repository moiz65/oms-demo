import { onLiveChange } from '@/lib/liveEvents'
import { useEffect } from 'react'
import { toast } from 'sonner'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { setProducts } from '@/store/slices/productsSlice'
import { setCategories } from '@/store/slices/categoriesSlice'
import { setBrands } from '@/store/slices/brandsSlice'
import { setAddons } from '@/store/slices/addonsSlice'
import { setMeals } from '@/store/slices/mealsSlice'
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
  fetchCatalogMeals,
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

        // Each group is dispatched as soon as it resolves, so the menu (products,
        // categories) does not wait for slower marketing/settings requests.
        const apply = (promise, fn) =>
          promise.then((value) => {
            if (active) fn(value)
          })

        const branchesTask = fetchBranches(token).then(
          (list) => {
            if (active && Array.isArray(list)) dispatch(setBranches(list))
          },
          (err) => {
            if (isUnauthorizedError(err)) throw err
          },
        )

        const marketingTask = Promise.all([
          safe(fetchCatalogCoupons(token, branchParams)),
          safe(fetchCatalogDiscounts(token, branchParams)),
          safe(fetchCatalogOffers(token, branchParams)),
          safe(fetchCatalogDeals(token, branchParams)),
          safe(fetchCatalogWebsiteSections(token, branchParams)),
          safe(fetchCatalogCardOffers(token, branchParams)),
        ]).then(([coupons, discounts, offers, deals, sections, cardOffers]) => {
          if (active) dispatch(setMarketing({ coupons, discounts, offers, deals, sections, cardOffers }))
        })

        const settingsTask = Promise.all([
          safe(fetchTaxCodes(token)),
          safe(fetchPaymentGateways(token)),
          safe(fetchShippingMethods(token)),
          safe(fetchAdminUsers(token)),
        ]).then(([taxCodes, paymentGateways, shippingMethods, users]) => {
          if (active) {
            dispatch(
              setSettings({
                paymentGateways: paymentGateways || [],
                shippingMethods: shippingMethods || [],
                users: users || [],
                taxCodes: taxCodes || [],
              }),
            )
          }
        })

        await Promise.all([
          branchesTask,
          apply(safe(fetchCatalogProducts(token, branchParams)), (v) => dispatch(setProducts(v))),
          apply(safe(fetchCatalogCategories(token, branchParams)), (v) => dispatch(setCategories(v))),
          apply(safe(fetchCatalogBrands(token, branchParams)), (v) => dispatch(setBrands(v))),
          apply(safe(fetchCatalogAddons(token, branchParams)), (v) => dispatch(setAddons(v))),
          apply(safe(fetchCatalogMeals(token, branchParams)), (v) => dispatch(setMeals(v))),
          apply(safe(fetchCatalogDrinks(token, branchParams)), (v) => dispatch(setDrinks(v))),
          apply(safe(fetchCatalogCarts(token, branchParams)), (v) => dispatch(setCarts(v || []))),
          marketingTask,
          settingsTask,
        ])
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
