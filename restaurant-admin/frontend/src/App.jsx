import { RouterProvider } from 'react-router-dom'
import { router } from '@/routes'
import { useEffect } from 'react'
import { useAppSelector } from '@/store/hooks'
import { fetchTrackingSettings } from '@/lib/api'

export default function App() {
  const token = useAppSelector((state) => state.auth.token)

  useEffect(() => {
    if (!token) return

    let active = true

    // Set the meta <title> dynamically from the restaurant branding
    // configured under Admin Panel → Order Tracking → Branding (restaurantName).
    fetchTrackingSettings(token)
      .then((settings) => {
        if (!active) return
        const restaurantName = settings?.restaurantName?.trim()
        if (restaurantName) {
          document.title = `${restaurantName} - Restaurant Portal`
        }
      })
      .catch(() => {
        // Keep the default title from index.html if fetching fails
      })

    return () => {
      active = false
    }
  }, [token])

  return <RouterProvider router={router} />
}

