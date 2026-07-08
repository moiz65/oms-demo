import { configureStore, combineReducers } from '@reduxjs/toolkit'
import {
  persistStore,
  persistReducer,
  FLUSH,
  REHYDRATE,
  PAUSE,
  PERSIST,
  PURGE,
  REGISTER,
} from 'redux-persist'
import { persistStorage as storage } from './persistStorage'
import ordersReducer from './slices/ordersSlice'
import customersReducer from './slices/customersSlice'
import productsReducer from './slices/productsSlice'
import categoriesReducer from './slices/categoriesSlice'
import brandsReducer from './slices/brandsSlice'
import reviewsReducer from './slices/reviewsSlice'
import cartsReducer from './slices/cartsSlice'
import marketingReducer from './slices/marketingSlice'
import settingsReducer from './slices/settingsSlice'
import authReducer from './slices/authSlice'
import uiReducer from './slices/uiSlice'
import { mockData } from '@/mock'
import { setOrders } from './slices/ordersSlice'
import { setCustomers } from './slices/customersSlice'
import { setProducts } from './slices/productsSlice'
import { setCategories } from './slices/categoriesSlice'
import { setBrands } from './slices/brandsSlice'
import { setReviews } from './slices/reviewsSlice'
import { setCarts } from './slices/cartsSlice'
import { setMarketing } from './slices/marketingSlice'
import { setSettings } from './slices/settingsSlice'

const rootReducer = combineReducers({
  auth: authReducer,
  orders: ordersReducer,
  customers: customersReducer,
  products: productsReducer,
  categories: categoriesReducer,
  brands: brandsReducer,
  reviews: reviewsReducer,
  carts: cartsReducer,
  marketing: marketingReducer,
  settings: settingsReducer,
  ui: uiReducer,
})

const persistConfig = {
  key: 'restaurant-admin-store',
  version: 1,
  storage,
  whitelist: ['auth', 'orders', 'customers', 'products', 'categories', 'brands', 'reviews', 'carts', 'marketing', 'settings'],
  migrate: (state) => Promise.resolve({
    ...state,
    auth: state?.auth ?? { isAuthenticated: false, user: null, token: null },
  }),
}

const persistedReducer = persistReducer(persistConfig, rootReducer)

export const store = configureStore({
  reducer: persistedReducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: [FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER],
      },
    }),
})

export const persistor = persistStore(store)

export function seedMockData(dispatch) {
  dispatch(setCustomers([]))
  dispatch(setOrders([]))
  dispatch(setProducts(mockData.products))
  dispatch(setCategories(mockData.categories))
  dispatch(setBrands(mockData.brands))
  dispatch(setReviews(mockData.reviews))
  dispatch(setCarts(mockData.carts))
  dispatch(setMarketing({
    coupons: mockData.coupons,
    discounts: mockData.discounts,
    offers: mockData.offers,
  }))
  dispatch(setSettings(mockData.settings))
}

export function resetDemoData(dispatch) {
  seedMockData(dispatch)
}
