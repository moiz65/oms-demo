import { createSelector } from '@reduxjs/toolkit'
import { parseISO, isToday, subDays, format, startOfDay } from 'date-fns'

export const selectOrders = (state) => state.orders.items
export const selectCustomers = (state) => state.customers.items
export const selectProducts = (state) => state.products.items
export const selectCategories = (state) => state.categories.items
export const selectBrands = (state) => state.brands.items
export const selectAddons = (state) => state.addons.items
export const selectDrinks = (state) => state.drinks?.items || []
export const selectCoupons = (state) => state.marketing.coupons || []
export const selectDiscounts = (state) => state.marketing.discounts || []
export const selectOffers = (state) => state.marketing.offers || []
export const selectDeals = (state) => state.marketing.deals || []
export const selectAuth = (state) => state.auth
export const selectIsAuthenticated = (state) => state.auth.isAuthenticated
export const selectCurrentUser = (state) => state.auth.user

export const selectUpcomingOrders = createSelector([selectOrders], (orders) =>
  orders.filter((o) => ['pending', 'confirmed', 'preparing'].includes(o.status))
)

/** Orders placed but not yet received/confirmed by admin */
export const selectPendingOrders = createSelector([selectOrders], (orders) =>
  orders.filter((o) => o.status === 'pending')
)

export const selectRejectedOrders = createSelector([selectOrders], (orders) =>
  orders.filter((o) => ['rejected', 'cancelled'].includes(o.status))
)

export const selectDashboardStats = createSelector(
  [selectOrders, selectCustomers],
  (orders, customers) => {
    const todayOrders = orders.filter((o) => isToday(parseISO(o.createdAt)))
    const todayRevenue = todayOrders.reduce((sum, o) => sum + o.total, 0)
    const deliveredOrders = orders.filter((o) => o.status === 'delivered')
    const avgOrderValue = deliveredOrders.length
      ? deliveredOrders.reduce((sum, o) => sum + o.total, 0) / deliveredOrders.length
      : 0

    return {
      todayRevenue,
      todayOrders: todayOrders.length,
      totalCustomers: customers.length,
      avgOrderValue,
    }
  }
)

export const selectRevenueChartData = createSelector([selectOrders], (orders) => {
  const days = 7
  const data = []
  for (let i = days - 1; i >= 0; i--) {
    const date = subDays(new Date(), i)
    const dayStart = startOfDay(date)
    const dayEnd = new Date(dayStart)
    dayEnd.setHours(23, 59, 59, 999)
    const dayOrders = orders.filter((o) => {
      const d = parseISO(o.createdAt)
      return d >= dayStart && d <= dayEnd
    })
    data.push({
      date: format(date, 'MMM d'),
      revenue: dayOrders.reduce((sum, o) => sum + o.total, 0),
      orders: dayOrders.length,
    })
  }
  return data
})

export const selectOrdersByStatus = createSelector([selectOrders], (orders) => {
  const statuses = ['pending', 'confirmed', 'preparing', 'delivered', 'rejected', 'cancelled']
  return statuses.map((status) => ({
    status,
    count: orders.filter((o) => o.status === status).length,
  })).filter((s) => s.count > 0)
})

export const selectRecentOrders = createSelector([selectOrders], (orders) =>
  [...orders].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 10)
)

export const selectTopProducts = createSelector([selectProducts], (products) =>
  [...products].sort((a, b) => b.sales - a.sales).slice(0, 5)
)

export const selectSalesByCategory = createSelector(
  [selectProducts, selectCategories],
  (products, categories) =>
    categories.map((cat) => ({
      name: cat.name,
      value: products
        .filter((p) => p.categoryId === cat.id)
        .reduce((sum, p) => sum + p.sales * p.price, 0),
    })).filter((c) => c.value > 0)
)
