import { createSlice } from '@reduxjs/toolkit'

const mealsSlice = createSlice({
  name: 'meals',
  initialState: { items: [] },
  reducers: {
    setMeals: (state, action) => {
      state.items = action.payload
    },
    addMeal: (state, action) => {
      state.items.unshift(action.payload)
    },
    updateMeal: (state, action) => {
      const idx = state.items.findIndex((m) => m.id === action.payload.id)
      if (idx !== -1) state.items[idx] = action.payload
    },
    deleteMeal: (state, action) => {
      state.items = state.items.filter((m) => m.id !== action.payload)
    },
  },
})

export const { setMeals, addMeal, updateMeal, deleteMeal } = mealsSlice.actions
export default mealsSlice.reducer
