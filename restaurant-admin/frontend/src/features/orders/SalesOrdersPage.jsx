import { Navigate } from 'react-router-dom'

/** @deprecated Use OrdersPage Delivered tab. */
export default function SalesOrdersPage() {
  return <Navigate to="/orders?tab=delivered" replace />
}
