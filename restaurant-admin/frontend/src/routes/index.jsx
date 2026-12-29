import { createBrowserRouter, Navigate } from 'react-router-dom'
import { AdminLayout } from '@/components/layout/AdminLayout'
import { ProtectedRoute, GuestRoute } from '@/components/auth/ProtectedRoute'
import LoginPage from '@/features/auth/LoginPage'
import DashboardPage from '@/features/dashboard/DashboardPage'
import RidesPage from '@/features/rides/RidesPage'
import OrdersPage from '@/features/orders/OrdersPage'
import ManualOrderPage from '@/features/orders/ManualOrderPage'
import OrderTransferPage from '@/features/orders/OrderTransferPage'
import UpcomingOrdersPage from '@/features/orders/UpcomingOrdersPage'
import SalesOrdersPage from '@/features/orders/SalesOrdersPage'
import RejectedOrdersPage from '@/features/orders/RejectedOrdersPage'
import WalkinOrdersPage from '@/features/orders/WalkinOrdersPage'
import CustomersPage from '@/features/customers/CustomersPage'
import ProductsPage from '@/features/products/ProductsPage'
import CategoriesPage from '@/features/products/CategoriesPage'
import AddonsPage from '@/features/products/AddonsPage'
import MealsPage from '@/features/products/MealsPage'
import DrinksPage from '@/features/products/DrinksPage'
import BrandsPage from '@/features/products/BrandsPage'
import ReviewsPage from '@/features/products/ReviewsPage'
import AbandonedCartsPage from '@/features/abandoned-carts/AbandonedCartsPage'
import ReportsPage from '@/features/reports/ReportsPage'
import CouponsPage from '@/features/marketing/CouponsPage'
import DiscountsPage from '@/features/marketing/DiscountsPage'
import OffersPage from '@/features/marketing/OffersPage'
import CardOffersPage from '@/features/marketing/CardOffersPage'
import DealsPage from '@/features/marketing/DealsPage'
import SectionsPage from '@/features/marketing/SectionsPage'
import PaymentPage from '@/features/settings/PaymentPage'
import ShippingPage from '@/features/settings/ShippingPage'
import UsersPage from '@/features/settings/UsersPage'
import TaxCodesPage from '@/features/settings/TaxCodesPage'
import OrderTrackingPage from '@/features/settings/OrderTrackingPage'
import ThemePage from '@/features/settings/ThemePage'
import ReviewSettingsPage from '@/features/settings/ReviewSettingsPage'
import AbandonedCartEmailTemplatePage from '@/features/settings/AbandonedCartEmailTemplatePage'
import RolesPage from '@/features/settings/RolesPage'
import BranchesPage from '@/features/settings/BranchesPage'
import IntegrationsPage from '@/features/settings/IntegrationsPage'
import EnabledIntegrationsPage from '@/features/marketing/EnabledIntegrationsPage'
import PosPage from '@/features/pos/PosPage'
import ExpensesPage from '@/features/expenses/ExpensesPage'
import ExpenseCategoriesPage from '@/features/expenses/ExpenseCategoriesPage'
import AppearancePage from '@/features/settings/AppearancePage'

export const router = createBrowserRouter([
  {
    path: '/login',
    element: (
      <GuestRoute>
        <LoginPage />
      </GuestRoute>
    ),
  },
  {
    path: '/',
    element: (
      <ProtectedRoute>
        <AdminLayout />
      </ProtectedRoute>
    ),
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'pos', element: <PosPage /> },
      { path: 'rides', element: <RidesPage /> },
      { path: 'orders', element: <OrdersPage /> },
      { path: 'orders/new', element: <ManualOrderPage /> },
      { path: 'orders/upcoming', element: <UpcomingOrdersPage /> },
      { path: 'orders/sales', element: <SalesOrdersPage /> },
      { path: 'orders/walkin', element: <WalkinOrdersPage /> },
      { path: 'orders/rejected', element: <RejectedOrdersPage /> },
      { path: 'orders/:orderId/transfer', element: <OrderTransferPage /> },
      { path: 'customers', element: <CustomersPage /> },
      { path: 'expenses', element: <ExpensesPage /> },
      { path: 'expenses/categories', element: <ExpenseCategoriesPage /> },
      { path: 'products', element: <ProductsPage /> },
      { path: 'products/categories', element: <CategoriesPage /> },
      { path: 'products/drinks', element: <DrinksPage /> },
      { path: 'products/addons', element: <AddonsPage /> },
      { path: 'products/meals', element: <MealsPage /> },
      { path: 'products/brands', element: <BrandsPage /> },
      { path: 'products/reviews', element: <ReviewsPage /> },
      { path: 'abandoned-carts', element: <AbandonedCartsPage /> },
      { path: 'reports', element: <ReportsPage /> },
      { path: 'reports/combined', element: <Navigate to="/reports?tab=combined" replace /> },
      { path: 'reports/shift-closing', element: <Navigate to="/reports?tab=shift" replace /> },
      { path: 'reports/pnl', element: <Navigate to="/reports?tab=pnl" replace /> },
      { path: 'marketing/deals', element: <DealsPage /> },
      { path: 'marketing/sections', element: <SectionsPage /> },
      { path: 'marketing/coupons', element: <CouponsPage /> },
      { path: 'marketing/discounts', element: <DiscountsPage /> },
      { path: 'marketing/offers', element: <OffersPage /> },
      { path: 'marketing/card-offers', element: <CardOffersPage /> },
      { path: 'marketing/integrations', element: <EnabledIntegrationsPage /> },
      { path: 'settings/integrations', element: <IntegrationsPage /> },
      { path: 'settings/payment', element: <PaymentPage /> },
      { path: 'settings/shipping', element: <ShippingPage /> },
      { path: 'settings/tax-codes', element: <TaxCodesPage /> },
      { path: 'settings/tracking', element: <OrderTrackingPage /> },
      { path: 'settings/theme', element: <ThemePage /> },
      { path: 'settings/reviews', element: <ReviewSettingsPage /> },
      { path: 'settings/abandoned-cart-email', element: <AbandonedCartEmailTemplatePage /> },
      {
        path: 'settings/order-update-email',
        element: <AbandonedCartEmailTemplatePage templateType="order-update" />,
      },
      { path: 'settings/users', element: <UsersPage /> },
      { path: 'settings/roles', element: <RolesPage /> },
      { path: 'settings/branches', element: <BranchesPage /> },
      { path: 'settings/appearance', element: <AppearancePage /> },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
  // Outside the admin shell — hard fallback for unknown top-level URLs
  { path: '*', element: <Navigate to="/" replace /> },
])
