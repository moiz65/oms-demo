import { toast } from 'sonner'
import { PageHeader } from '@/components/shared/PageHeader'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { togglePaymentGateway } from '@/store/slices/settingsSlice'

export default function PaymentPage() {
  const dispatch = useAppDispatch()
  const gateways = useAppSelector((s) => s.settings.paymentGateways)

  const handleToggle = (id) => {
    dispatch(togglePaymentGateway(id))
    toast.success('Payment gateway updated')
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
              <Switch checked={gw.enabled} onCheckedChange={() => handleToggle(gw.id)} />
            </CardHeader>
          </Card>
        ))}
      </div>
    </div>
  )
}
