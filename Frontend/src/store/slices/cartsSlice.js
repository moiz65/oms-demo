import { createSlice } from '@reduxjs/toolkit'

const cartsSlice = createSlice({
  name: 'carts',
  initialState: { items: [] },
  reducers: {
    setCarts: (state, action) => {
      state.items = action.payload
    },
    markCartRecovered: (state, action) => {
      const cart = state.items.find((c) => c.id === action.payload)
      if (cart) cart.recovered = true
    },
    deleteCart: (state, action) => {
      state.items = state.items.filter((c) => c.id !== action.payload)
    },
  },
})

export const { setCarts, markCartRecovered, deleteCart } = cartsSlice.actions
export default cartsSlice.reducer
