import { createContext, useContext } from 'react'

export const AppearanceContext = createContext(null)

export function useAppearance() {
  const appearance = useContext(AppearanceContext)
  if (!appearance) throw new Error('useAppearance must be used within AppearanceProvider')
  return appearance
}
