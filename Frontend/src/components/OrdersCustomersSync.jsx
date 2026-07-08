import { useEffect } from 'react'
import { toast } from 'sonner'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { setOrders } from '@/store/slices/ordersSlice'
import { setCustomers } from '@/store/slices/customersSlice'
import { selectAuth } from '@/store/selectors'
import { fetchCustomers, fetchOrders } from '@/lib/api'

export function OrdersCustomersSync() {
  const dispatch = useAppDispatch()
  const { token, isAuthenticated } = useAppSelector(selectAuth)

  useEffect(() => {
    if (!isAuthenticated || !token) return

    let active = true

    async function load() {
      try {
        const [orders, customers] = await Promise.all([
          fetchOrders(token),
          fetchCustomers(token),
        ])
        if (!active) return
        dispatch(setOrders(orders))
        dispatch(setCustomers(customers))
      } catch {
        if (active) toast.error('Failed to load orders and customers')
      }
    }

    load()
    return () => { active = false }
  }, [dispatch, isAuthenticated, token])

  return null
}
