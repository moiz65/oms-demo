import { useEffect } from 'react'
import { toast } from 'sonner'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { setProducts } from '@/store/slices/productsSlice'
import { setCategories } from '@/store/slices/categoriesSlice'
import { setBrands } from '@/store/slices/brandsSlice'
import { setAddons } from '@/store/slices/addonsSlice'
import { setDrinks } from '@/store/slices/drinksSlice'
import { setMarketing } from '@/store/slices/marketingSlice'
import { setSettings } from '@/store/slices/settingsSlice'
import { selectAuth } from '@/store/selectors'
import {
  fetchAdminUsers,
  fetchCatalogAddons,
  fetchCatalogBrands,
  fetchCatalogCategories,
  fetchCatalogCoupons,
  fetchCatalogDeals,
  fetchCatalogDiscounts,
  fetchCatalogDrinks,
  fetchCatalogOffers,
  fetchCatalogProducts,
  fetchPaymentGateways,
  fetchShippingMethods,
  isUnauthorizedError,
} from '@/lib/api'
import { logout } from '@/store/slices/authSlice'

export function CatalogSync() {
  const dispatch = useAppDispatch()
  const { token, isAuthenticated } = useAppSelector(selectAuth)

  useEffect(() => {
    if (!isAuthenticated || !token) return

    let active = true

    async function load(showError = false) {
      try {
        const [
          products,
          categories,
          brands,
          addons,
          drinks,
          coupons,
          discounts,
          offers,
          deals,
          paymentGateways,
          shippingMethods,
          users,
        ] = await Promise.all([
          fetchCatalogProducts(token),
          fetchCatalogCategories(token),
          fetchCatalogBrands(token),
          fetchCatalogAddons(token),
          fetchCatalogDrinks(token),
          fetchCatalogCoupons(token),
          fetchCatalogDiscounts(token),
          fetchCatalogOffers(token),
          fetchCatalogDeals(token),
          fetchPaymentGateways(token),
          fetchShippingMethods(token),
          fetchAdminUsers(token),
        ])
        if (!active) return
        dispatch(setProducts(products))
        dispatch(setCategories(categories))
        dispatch(setBrands(brands))
        dispatch(setAddons(addons))
        dispatch(setDrinks(drinks))
        dispatch(setMarketing({ coupons, discounts, offers, deals }))
        dispatch(setSettings({ paymentGateways, shippingMethods, users }))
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
  }, [dispatch, isAuthenticated, token])

  return null
}
