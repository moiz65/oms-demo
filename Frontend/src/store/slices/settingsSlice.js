import { createSlice } from '@reduxjs/toolkit'

const settingsSlice = createSlice({
  name: 'settings',
  initialState: {
    paymentGateways: [],
    shippingMethods: [],
    users: [],
  },
  reducers: {
    setSettings: (state, action) => {
      state.paymentGateways = action.payload.paymentGateways
      state.shippingMethods = action.payload.shippingMethods
      state.users = action.payload.users
    },
    togglePaymentGateway: (state, action) => {
      const gw = state.paymentGateways.find((p) => p.id === action.payload)
      if (gw) gw.enabled = !gw.enabled
    },
    updateShippingMethod: (state, action) => {
      const idx = state.shippingMethods.findIndex((s) => s.id === action.payload.id)
      if (idx !== -1) state.shippingMethods[idx] = action.payload
    },
    toggleShippingMethod: (state, action) => {
      const sm = state.shippingMethods.find((s) => s.id === action.payload)
      if (sm) sm.enabled = !sm.enabled
    },
    addUser: (state, action) => {
      state.users.push(action.payload)
    },
    updateUser: (state, action) => {
      const idx = state.users.findIndex((u) => u.id === action.payload.id)
      if (idx !== -1) state.users[idx] = action.payload
    },
    deleteUser: (state, action) => {
      state.users = state.users.filter((u) => u.id !== action.payload)
    },
  },
})

export const {
  setSettings,
  togglePaymentGateway,
  updateShippingMethod,
  toggleShippingMethod,
  addUser,
  updateUser,
  deleteUser,
} = settingsSlice.actions
export default settingsSlice.reducer
