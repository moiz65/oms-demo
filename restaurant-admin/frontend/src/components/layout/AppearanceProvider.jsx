import { useCallback, useEffect, useState } from 'react'
import { useTheme } from 'next-themes'
import { AppearanceContext } from './appearanceContext'

const STORAGE_KEY = 'restaurant-admin-appearance'

const COLOR_VARIABLES = {
  background: ['--background'],
  text: ['--foreground'],
  heading: ['--heading'],
  card: ['--card', '--popover'],
  cardText: ['--card-foreground', '--popover-foreground'],
  primary: ['--primary', '--ring', '--sidebar-primary', '--sidebar-ring', '--chart-1'],
  primaryText: ['--primary-foreground', '--sidebar-primary-foreground'],
  secondary: ['--secondary'],
  secondaryText: ['--secondary-foreground'],
  accent: ['--accent', '--sidebar-accent'],
  accentText: ['--accent-foreground', '--sidebar-accent-foreground'],
  muted: ['--muted'],
  mutedText: ['--muted-foreground'],
  destructive: ['--destructive', '--chart-5'],
  border: ['--border', '--input', '--sidebar-border'],
  sidebar: ['--sidebar'],
  sidebarText: ['--sidebar-foreground'],
  chart2: ['--chart-2'],
  chart3: ['--chart-3'],
  chart4: ['--chart-4'],
}

function isColor(value) {
  return typeof value === 'string' && /^#[\da-f]{6}$/i.test(value)
}

function readAppearance() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')
    return {
      light: sanitizePalette(saved.light),
      dark: sanitizePalette(saved.dark),
      fontSize: sanitizeFontSize(saved.fontSize),
    }
  } catch (error) {
    console.error('Unable to load saved appearance settings', error)
    return { light: {}, dark: {}, fontSize: 16 }
  }
}

function sanitizeFontSize(value) {
  return Number.isInteger(value) && value >= 14 && value <= 20 ? value : 16
}

function sanitizePalette(palette) {
  if (!palette || typeof palette !== 'object' || Array.isArray(palette)) return {}
  return Object.fromEntries(
    Object.entries(palette).filter(([key, value]) => COLOR_VARIABLES[key] && isColor(value)),
  )
}

export function AppearanceProvider({ children }) {
  const { resolvedTheme } = useTheme()
  const [palettes, setPalettes] = useState(readAppearance)
  const activeMode = resolvedTheme === 'dark' ? 'dark' : 'light'

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(palettes))
    } catch (error) {
      console.error('Unable to save appearance settings', error)
    }
  }, [palettes])

  useEffect(() => {
    const root = document.documentElement
    root.style.fontSize = `${palettes.fontSize}px`
    Object.values(COLOR_VARIABLES).flat().forEach((variable) => root.style.removeProperty(variable))
    Object.entries(palettes[activeMode]).forEach(([key, value]) => {
      COLOR_VARIABLES[key].forEach((variable) => root.style.setProperty(variable, value))
    })
  }, [activeMode, palettes])

  const setFontSize = (fontSize) => {
    setPalettes((current) => ({ ...current, fontSize: sanitizeFontSize(fontSize) }))
  }

  const setColor = (mode, key, value) => {
    setPalettes((current) => ({
      ...current,
      [mode]: { ...current[mode], [key]: value },
    }))
  }

  const setPalette = useCallback((mode, palette) => {
    setPalettes((current) => ({ ...current, [mode]: sanitizePalette(palette) }))
  }, [])

  const resetPalette = (mode) => {
    setPalettes((current) => ({ ...current, [mode]: {} }))
  }

  return (
    <AppearanceContext.Provider value={{ palettes, setColor, setPalette, resetPalette, setFontSize }}>
      {children}
    </AppearanceContext.Provider>
  )
}
