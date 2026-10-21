import { Navigate } from 'react-router-dom'
import OrdersPage from './OrdersPage'

/** @deprecated Use OrdersPage tabs — kept for old bookmarks. */
export default function UpcomingOrdersPage() {
  return <Navigate to="/orders?tab=pending" replace />
}

export { OrdersPage }
