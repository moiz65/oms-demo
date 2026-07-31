import { toast } from 'sonner'
import { PageHeader } from '@/components/shared/PageHeader'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { setSettings } from '@/store/slices/settingsSlice'
import { selectAuth } from '@/store/selectors'
import { updatePaymentGatewayRequest } from '@/lib/api'

export default function PaymentPage() {
  const dispatch = useAppDispatch()
  const { token } = useAppSelector(selectAuth)
  const settings = useAppSelector((s) => s.settings)
  const gateways = settings.paymentGateways

  const handleToggle = async (gw) => {
    if (!token) return
    try {
      const updated = await updatePaymentGatewayRequest(token, gw.id, {
        name: gw.name,
        description: gw.description,
        icon: gw.icon,
        enabled: !gw.enabled,
      })
      dispatch(
        setSettings({
          ...settings,
          paymentGateways: gateways.map((g) => (g.id === gw.id ? updated : g)),
        })
      )
      toast.success('Payment gateway updated')
    } catch (err) {
      toast.error(err.message || 'Failed to update gateway')
    }
  }

  return (
    <div>
      <PageHeader title="Payment Gateways" description="Configure accepted payment methods" />
      <div className="grid gap-4 md:grid-cols-2">
        {gateways.map((gw) => (
          <Card key={gw.id}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <div className="flex items-center gap-3">
                <span className="text-2xl">{gw.icon}</span>
                <div>
                  <CardTitle className="text-base">{gw.name}</CardTitle>
                  <CardDescription>{gw.description}</CardDescription>
                </div>
              </div>
              <Switch checked={gw.enabled} onCheckedChange={() => handleToggle(gw)} />
            </CardHeader>
          </Card>
        ))}
        {gateways.length === 0 && (
          <p className="text-sm text-muted-foreground col-span-2 py-8 text-center">
            No payment gateways loaded yet.
          </p>
        )}
      </div>
    </div>
  )
}
