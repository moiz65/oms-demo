import { Navigate } from 'react-router-dom'

/** @deprecated Use OrdersPage Rejected tab. */
export default function RejectedOrdersPage() {
  return <Navigate to="/orders?tab=rejected" replace />
}
