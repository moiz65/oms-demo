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
import addonsReducer from './slices/addonsSlice'
import drinksReducer from './slices/drinksSlice'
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
import { setDrinks } from './slices/drinksSlice'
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
  addons: addonsReducer,
  drinks: drinksReducer,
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
  whitelist: ['auth', 'orders', 'customers', 'products', 'categories', 'brands', 'addons', 'drinks', 'reviews', 'carts', 'marketing', 'settings'],
  migrate: (state) => Promise.resolve({
    ...state,
    auth: state?.auth ?? { isAuthenticated: false, user: null, token: null },
    drinks: state?.drinks ?? { items: [] },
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
  // Catalog is loaded from API via CatalogSync; keep empty until sync
  dispatch(setProducts([]))
  dispatch(setCategories([]))
  dispatch(setBrands([]))
  dispatch(setDrinks([]))
  dispatch(setReviews(mockData.reviews))
  dispatch(setCarts(mockData.carts))
  dispatch(setMarketing({
    coupons: [],
    discounts: [],
    offers: [],
    deals: [],
  }))
  dispatch(setSettings(mockData.settings))
}

export function resetDemoData(dispatch) {
  seedMockData(dispatch)
}
