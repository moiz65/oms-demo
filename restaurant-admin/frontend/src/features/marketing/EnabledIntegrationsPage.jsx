import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { CheckCircle2, Loader2, Mail, PlugZap } from 'lucide-react'
import { PageHeader } from '@/components/shared/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useAppSelector } from '@/store/hooks'
import { selectAuth } from '@/store/selectors'
import { fetchEnabledIntegrations } from '@/lib/api'

export default function EnabledIntegrationsPage() {
  const { token } = useAppSelector(selectAuth)
  const [integrations, setIntegrations] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    fetchEnabledIntegrations(token)
      .then((result) => {
        if (!cancelled) setIntegrations(result)
      })
      .catch((error) => {
        if (!cancelled) toast.error(error.message || 'Failed to load enabled integrations')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [token])

  return (
    <div>
      <PageHeader
        title="Enabled Integrations"
        description="Services currently connected and active"
      />
      {loading ? (
        <div className="flex justify-center py-24"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>
      ) : integrations.length ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {integrations.map((integration) => {
            const isEmail = integration.provider === 'email'
            const Icon = isEmail ? Mail : PlugZap
            return (
              <Card key={integration.provider}>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2"><Icon className="h-5 w-5" /> {integration.name}</CardTitle>
                  <CardDescription>
                    {isEmail
                      ? 'Used for order and abandoned cart emails.'
                      : 'Marketing integration is connected and enabled.'}
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex items-center justify-between gap-3">
                  <span className="text-sm text-muted-foreground">
                    {isEmail
                      ? `${integration.configName} · ${integration.senderEmail}`
                      : `Pixel ID: ${integration.pixelId}`}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="h-4 w-4" /> Enabled
                  </span>
                </CardContent>
              </Card>
            )
          })}
        </div>
      ) : (
        <Card className="max-w-2xl">
          <CardHeader>
            <CardTitle>No enabled integrations</CardTitle>
            <CardDescription>Connect and enable a marketing integration in Settings to show it here.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline"><Link to="/settings/integrations">Open Integration Settings</Link></Button>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
