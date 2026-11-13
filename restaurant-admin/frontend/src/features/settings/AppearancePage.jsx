import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { CaseSensitive, Loader2, Palette, RotateCcw } from 'lucide-react'
import { useTheme } from 'next-themes'
import { PageHeader } from '@/components/shared/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useAppearance } from '@/components/layout/appearanceContext'
import { useAppSelector } from '@/store/hooks'
import { selectAuth } from '@/store/selectors'
import { fetchAppearanceSettings, updateAppearanceSettings } from '@/lib/api'
import { usePermission } from '@/hooks/usePermission'

const COLOR_OPTIONS = [
  { key: 'background', label: 'Page background', fallback: { light: '#f8fafc', dark: '#1c202e' } },
  { key: 'text', label: 'Body text', fallback: { light: '#1f2937', dark: '#f4f4f5' } },
  { key: 'heading', label: 'Headings', fallback: { light: '#1f2937', dark: '#f4f4f5' } },
  { key: 'card', label: 'Cards and popovers', fallback: { light: '#ffffff', dark: '#252938' } },
  { key: 'cardText', label: 'Card text', fallback: { light: '#1f2937', dark: '#f4f4f5' } },
  { key: 'primary', label: 'Primary actions', fallback: { light: '#f28a13', dark: '#f59e0b' } },
  { key: 'primaryText', label: 'Primary action text', fallback: { light: '#fffdf5', dark: '#20202a' } },
  { key: 'secondary', label: 'Secondary elements', fallback: { light: '#f1f2f5', dark: '#343847' } },
  { key: 'secondaryText', label: 'Secondary text', fallback: { light: '#454a56', dark: '#f4f4f5' } },
  { key: 'accent', label: 'Highlights and selection', fallback: { light: '#f7edcf', dark: '#3d392b' } },
  { key: 'accentText', label: 'Highlight text', fallback: { light: '#454a56', dark: '#f4f4f5' } },
  { key: 'muted', label: 'Muted surfaces', fallback: { light: '#f1f2f5', dark: '#343847' } },
  { key: 'mutedText', label: 'Muted text', fallback: { light: '#737783', dark: '#adadba' } },
  { key: 'destructive', label: 'Destructive actions', fallback: { light: '#dc3e2d', dark: '#e64f42' } },
  { key: 'border', label: 'Borders and inputs', fallback: { light: '#e4e6eb', dark: '#4b4e5a' } },
  { key: 'sidebar', label: 'Sidebar background', fallback: { light: '#f7f8fa', dark: '#202331' } },
  { key: 'sidebarText', label: 'Sidebar text', fallback: { light: '#454a56', dark: '#ebebef' } },
  { key: 'chart2', label: 'Chart color 2', fallback: { light: '#18a875', dark: '#2ab98a' } },
  { key: 'chart3', label: 'Chart color 3', fallback: { light: '#3882cc', dark: '#5599e0' } },
  { key: 'chart4', label: 'Chart color 4', fallback: { light: '#e6bc24', dark: '#eacb4b' } },
]

export default function AppearancePage() {
  const { theme, resolvedTheme, setTheme } = useTheme()
  const { palettes, setColor, setPalette, resetPalette, setFontSize } = useAppearance()
  const { token } = useAppSelector(selectAuth)
  const { canManage } = usePermission()
  const canEdit = canManage('settings')
  const [loadingWebsiteTheme, setLoadingWebsiteTheme] = useState(true)
  const [savingWebsiteTheme, setSavingWebsiteTheme] = useState(false)
  const [websiteThemeRouteMissing, setWebsiteThemeRouteMissing] = useState(false)
  const mode = resolvedTheme === 'dark' ? 'dark' : 'light'

  useEffect(() => {
    let cancelled = false
    fetchAppearanceSettings(token)
      .then((settings) => {
        if (!cancelled && settings.configured) setPalette('dark', settings.darkPalette)
      })
      .catch((error) => {
        if (cancelled) return
        if (error.status === 404) {
          setWebsiteThemeRouteMissing(true)
          toast.error('Appearance API route is missing. Deploy or restart the latest backend.')
        } else {
          toast.error(error.message || 'Failed to load website theme')
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingWebsiteTheme(false)
      })
    return () => {
      cancelled = true
    }
  }, [setPalette, token])

  const publishWebsiteTheme = async () => {
    if (!token) return
    setSavingWebsiteTheme(true)
    try {
      const settings = await updateAppearanceSettings(token, palettes.dark)
      setPalette('dark', settings.darkPalette)
      setWebsiteThemeRouteMissing(false)
      toast.success('Website colors published')
    } catch (error) {
      if (error.status === 404) {
        setWebsiteThemeRouteMissing(true)
        toast.error('Appearance API route is missing. Deploy or restart the latest backend.')
      } else {
        toast.error(error.message || 'Failed to publish website colors')
      }
    } finally {
      setSavingWebsiteTheme(false)
    }
  }

  return (
    <div>
      <PageHeader
        title="Appearance"
        description="Choose a light or dark theme and customize colors used throughout the admin."
      />

      <div className="grid max-w-4xl gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CaseSensitive className="size-4 text-primary" />
              Global font size
            </CardTitle>
            <CardDescription>
              Adjust text and the overall interface scale across the admin. This setting applies to both themes.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-3">
            <Select
              value={String(palettes.fontSize)}
              onValueChange={(value) => setFontSize(Number(value))}
            >
              <SelectTrigger aria-label="Global font size" className="w-full max-w-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[14, 15, 16, 17, 18, 19, 20].map((size) => (
                  <SelectItem key={size} value={String(size)}>
                    {size}px{size === 16 ? ' (Default)' : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setFontSize(16)}
              disabled={palettes.fontSize === 16}
            >
              <RotateCcw className="mr-2 size-4" />
              Reset font size
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Palette className="size-4 text-primary" />
              Theme mode
            </CardTitle>
            <CardDescription>
              Theme mode and font size are saved in this browser. Published dark colors are shared with the public website.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Select value={theme || 'system'} onValueChange={setTheme}>
              <SelectTrigger aria-label="Theme mode" className="w-full max-w-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="light">Light</SelectItem>
                <SelectItem value="dark">Dark</SelectItem>
                <SelectItem value="system">Follow system</SelectItem>
              </SelectContent>
            </Select>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-4">
            <div className="grid gap-2">
              <CardTitle className="text-base">Color palette</CardTitle>
              <CardDescription>
                Customize the {mode} palette. Publish dark colors to update the public website.
              </CardDescription>
              {websiteThemeRouteMissing && (
                <p role="alert" className="text-sm text-destructive">
                  The API server does not have the appearance route yet. Deploy or restart the latest
                  backend, then refresh this page before publishing.
                </p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => resetPalette(mode)}
              >
                <RotateCcw className="mr-2 size-4" />
                Reset {mode} colors
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={publishWebsiteTheme}
                disabled={!canEdit || loadingWebsiteTheme || savingWebsiteTheme || websiteThemeRouteMissing}
              >
                {savingWebsiteTheme || loadingWebsiteTheme
                  ? <Loader2 className="mr-2 size-4 animate-spin" />
                  : null}
                Publish website colors
              </Button>
            </div>
          </CardHeader>
          <CardContent className="grid gap-5">
            <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
              {COLOR_OPTIONS.map(({ key, label, fallback }) => {
                const id = `appearance-${mode}-${key}`
                return (
                  <div key={key} className="flex items-center justify-between gap-3">
                    <label htmlFor={id} className="text-sm font-medium">{label}</label>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-muted-foreground">
                        {(palettes[mode][key] || fallback[mode]).toUpperCase()}
                      </span>
                      <input
                        id={id}
                        type="color"
                        aria-label={label}
                        value={palettes[mode][key] || fallback[mode]}
                        onChange={(event) => setColor(mode, key, event.target.value)}
                        className="h-9 w-12 cursor-pointer rounded-md border border-input bg-background p-1"
                      />
                    </div>
                  </div>
                )
              })}
            </div>

            <div className="rounded-lg border bg-background p-4">
              <h2 className="text-lg font-semibold">Preview</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Headings, text, surfaces, borders, and actions use your selected colors.
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <Button type="button">Primary action</Button>
                <Button type="button" variant="secondary">Secondary action</Button>
                <span className="rounded-md border bg-card px-3 py-2 text-sm text-card-foreground">
                  Card surface
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
