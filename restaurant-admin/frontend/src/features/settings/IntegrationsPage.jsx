import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { CheckCircle2, ExternalLink, Loader2, PlugZap, Trash2 } from 'lucide-react'
import { PageHeader } from '@/components/shared/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { useAppSelector } from '@/store/hooks'
import { selectAuth } from '@/store/selectors'
import { usePermission } from '@/hooks/usePermission'
import {
  connectMetaPixel,
  disconnectMetaPixel,
  fetchMetaPixelIntegration,
  setMetaPixelEnabled,
} from '@/lib/api'

export default function IntegrationsPage() {
  const { token } = useAppSelector(selectAuth)
  const { canManage } = usePermission()
  const canEdit = canManage('settings')
  const [integration, setIntegration] = useState(null)
  const [pixelId, setPixelId] = useState('')
  const [accessToken, setAccessToken] = useState('')
  const [testEventCode, setTestEventCode] = useState('')
  const [testEventConfirmed, setTestEventConfirmed] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let cancelled = false
    fetchMetaPixelIntegration(token)
      .then((result) => {
        if (cancelled) return
        setIntegration(result)
        setPixelId(result.pixelId || '')
      })
      .catch((error) => {
        if (!cancelled) toast.error(error.message || 'Failed to load integration settings')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [token])

  const handleConnect = async (event) => {
    event.preventDefault()
    if (!testEventConfirmed) {
      toast.error('Confirm the Meta test event before connecting')
      return
    }
    setSaving(true)
    try {
      const result = await connectMetaPixel(token, {
        pixelId,
        accessToken,
        testEventCode: testEventCode.trim(),
      })
      setIntegration(result)
      setPixelId(result.pixelId)
      setAccessToken('')
      setTestEventCode('')
      setTestEventConfirmed(false)
      toast.success('Meta Pixel verified and connected')
    } catch (error) {
      toast.error(error.message || 'Could not connect Meta Pixel')
    } finally {
      setSaving(false)
    }
  }

  const handleEnabledChange = async (enabled) => {
    setSaving(true)
    try {
      setIntegration(await setMetaPixelEnabled(token, enabled))
      toast.success(enabled ? 'Meta Pixel enabled' : 'Meta Pixel disabled')
    } catch (error) {
      toast.error(error.message || 'Could not update Meta Pixel')
    } finally {
      setSaving(false)
    }
  }

  const handleDisconnect = async () => {
    if (!window.confirm('Disconnect Meta Pixel and remove its saved access token?')) return
    setSaving(true)
    try {
      setIntegration(await disconnectMetaPixel(token))
      setPixelId('')
      setAccessToken('')
      toast.success('Meta Pixel disconnected')
    } catch (error) {
      toast.error(error.message || 'Could not disconnect Meta Pixel')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <div className="flex items-center justify-center py-24"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>
  }

  return (
    <div>
      <PageHeader
        title="Integration Settings"
        description="Connect third-party services used by your restaurant website and marketing"
      />
      <Card className="max-w-3xl">
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1.5">
              <CardTitle className="flex items-center gap-2"><PlugZap className="h-5 w-5" /> Meta Pixel</CardTitle>
              <CardDescription>
                Verify your Pixel ID and Conversions API token. The token is encrypted and never returned to the browser.
              </CardDescription>
            </div>
            {integration?.connected ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4" /> Connected
              </span>
            ) : (
              <span className="rounded-full bg-muted px-3 py-1 text-xs text-muted-foreground">Not connected</span>
            )}
          </div>
        </CardHeader>
        <CardContent className="grid gap-6">
          <form onSubmit={handleConnect} className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="meta-pixel-id">Meta Pixel ID</Label>
              <Input
                id="meta-pixel-id"
                inputMode="numeric"
                autoComplete="off"
                value={pixelId}
                onChange={(event) => setPixelId(event.target.value)}
                placeholder="e.g. 123456789012345"
                disabled={!canEdit || saving}
                required
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="meta-access-token">Conversions API access token</Label>
              <Input
                id="meta-access-token"
                type="password"
                autoComplete="new-password"
                value={accessToken}
                onChange={(event) => setAccessToken(event.target.value)}
                placeholder={integration?.tokenConfigured ? 'Saved securely — leave blank to keep current token' : 'Paste the token from Events Manager'}
                disabled={!canEdit || saving}
                required={!integration?.tokenConfigured || pixelId !== integration.pixelId}
              />
              <p className="text-xs text-muted-foreground">
                Generate this in Meta Events Manager → your Pixel → Settings → Conversions API. The browser sends it only to the backend, which uses it for the test event.
              </p>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="meta-test-event-code">Test Event Code</Label>
              <Input
                id="meta-test-event-code"
                autoComplete="off"
                value={testEventCode}
                onChange={(event) => setTestEventCode(event.target.value)}
                placeholder="Copy from Events Manager → Test Events"
                disabled={!canEdit || saving}
                required
              />
              <p className="text-xs text-muted-foreground">
                Connecting sends a synthetic <code>MetaPixelConnectionTest</code> event using this code.
                Meta says test-code events are not dropped and may be used for Ads measurement.
              </p>
            </div>
            <label className="flex items-start gap-2 text-sm">
              <Checkbox
                checked={testEventConfirmed}
                onCheckedChange={(checked) => setTestEventConfirmed(checked === true)}
                disabled={!canEdit || saving}
              />
              <span>
                I understand Meta may use this test event for Ads measurement. It includes a synthetic hashed email identifier; no real customer or visitor information is sent.
              </span>
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" disabled={!canEdit || saving || !testEventConfirmed}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <PlugZap className="h-4 w-4" />}
                Verify &amp; connect
              </Button>
              <a
                href="https://business.facebook.com/events_manager"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
              >
                Open Events Manager <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </form>

          {integration?.connected ? (
            <div className="flex flex-wrap items-center justify-between gap-4 border-t pt-5">
              <div>
                <p className="font-medium">{integration.pixelName || 'Meta Pixel'} · {integration.pixelId}</p>
                <p className="text-sm text-muted-foreground">Verified {integration.verifiedAt ? new Date(integration.verifiedAt).toLocaleString() : ''}</p>
              </div>
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <Label htmlFor="meta-enabled">Enabled</Label>
                  <Switch
                    id="meta-enabled"
                    checked={integration.enabled}
                    onCheckedChange={handleEnabledChange}
                    disabled={!canEdit || saving || !testEventConfirmed}
                  />
                </div>
                <Button type="button" variant="outline" onClick={handleDisconnect} disabled={!canEdit || saving}>
                  <Trash2 className="h-4 w-4" /> Disconnect
                </Button>
              </div>
            </div>
          ) : null}
          <p className="text-xs text-muted-foreground">
            Before connecting, set <code>META_CREDENTIALS_ENCRYPTION_KEY</code> in the admin backend environment and run database migrations.
          </p>
          <div>
            <Button asChild variant="link" className="px-0">
              <Link to="/marketing/integrations">View enabled marketing integrations</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
