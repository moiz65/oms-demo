import { Outlet } from 'react-router-dom'
import { SidebarProvider, SidebarInset } from '@/components/ui/sidebar'
import { AppSidebar } from './AppSidebar'
import { AppHeader } from './AppHeader'
import { OrdersCustomersSync } from '@/components/OrdersCustomersSync'
import { NewOrderAlerts } from '@/components/NewOrderAlerts'
import { CatalogSync } from '@/components/CatalogSync'

export function AdminLayout() {
  return (
    <SidebarProvider>
      <OrdersCustomersSync />
      <CatalogSync />
      <AppSidebar />
      <SidebarInset>
        <NewOrderAlerts />
        <AppHeader />
        <div className="flex-1 p-4 md:p-6 overflow-auto min-h-0">
          <Outlet />
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
