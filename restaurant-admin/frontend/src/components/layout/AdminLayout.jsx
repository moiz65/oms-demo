import { Outlet, useLocation } from 'react-router-dom'
import { Layers, MapPin } from 'lucide-react'
import { SidebarProvider, SidebarInset } from '@/components/ui/sidebar'
import { AppSidebar } from './AppSidebar'
import { AppHeader } from './AppHeader'
import { OrdersCustomersSync } from '@/components/OrdersCustomersSync'
import { NewOrderAlerts } from '@/components/NewOrderAlerts'
import { CatalogSync } from '@/components/CatalogSync'
import { OfflineSync } from '@/components/OfflineSync'
import { useAppSelector } from '@/store/hooks'
import { selectCurrentBranch, selectIsAllBranches } from '@/store/selectors'
import { useScrollRestoration } from '@/hooks/useScrollRestoration'

function BranchScopeBanner() {
  const allMode = useAppSelector(selectIsAllBranches)
  const branch = useAppSelector(selectCurrentBranch)

  return (
    <div className="flex items-center gap-2 border-b bg-muted/40 px-4 py-1.5 text-xs text-muted-foreground">
      {allMode ? <Layers className="h-3.5 w-3.5 text-primary" /> : <MapPin className="h-3.5 w-3.5 text-primary" />}
      <span>
        {allMode
          ? 'All locations — orders, customers, products, and reports are combined.'
          : `${branch?.name || 'Branch'} · ${branch?.address || ''}`}
      </span>
    </div>
  )
}

export function AdminLayout() {
  const scrollRef = useScrollRestoration()
  const location = useLocation()
  const isPos = location.pathname === '/pos'

  // Full-screen POS: no sidebar, header, or chrome
  if (isPos) {
    return (
      <>
        <OrdersCustomersSync />
        <CatalogSync />
        <OfflineSync />
        <div className="flex h-dvh max-h-dvh w-full flex-col overflow-hidden bg-background">
          <Outlet />
        </div>
      </>
    )
  }

  return (
    <SidebarProvider>
      <OrdersCustomersSync />
      <CatalogSync />
      <OfflineSync />
      <AppSidebar />
      <SidebarInset>
        <AppHeader />
        <NewOrderAlerts />
        <BranchScopeBanner />
        <div
          ref={scrollRef}
          className="flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto p-4 md:p-6"
        >
          <Outlet />
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
