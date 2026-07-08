import { useEffect } from 'react'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { seedMockData } from '@/store/index'

export function DataSeeder({ children }) {
  const dispatch = useAppDispatch()
  const orders = useAppSelector((s) => s.orders.items)

  useEffect(() => {
    if (orders.length === 0) {
      seedMockData(dispatch)
    }
  }, [dispatch, orders.length])

  return children
}
