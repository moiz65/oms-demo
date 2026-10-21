import { Navigate } from 'react-router-dom'

/** @deprecated Use OrdersPage Walk-in channel filter. */
export default function WalkinOrdersPage() {
  return <Navigate to="/orders?tab=all&channel=walkin" replace />
}
