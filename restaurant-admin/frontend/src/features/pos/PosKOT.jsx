import { formatDateTime, formatOrderId } from '@/lib/formatters'

function shortProductCode(item) {
  const raw = String(item?.productId || item?.id || '').trim()
  if (!raw) return ''
  const digits = raw.replace(/\D/g, '')
  if (digits.length >= 3) return digits.slice(-4)
  const parts = raw.split(/[_-]/).filter(Boolean)
  const last = parts[parts.length - 1] || raw
  return last.slice(0, 6).toUpperCase()
}

export function PosKOT({
  order,
  payment,
  tendered,
  change,
  branch,
  branding,
  logoUrl,
  businessName,
  branchName,
  address,
  phone,
}) {
  if (!order) return null

  const isWalkIn = !order.customerId

  const customerLabel = isWalkIn
    ? 'walk-in-customer'
    : order.customerName?.trim() || 'Customer'

  const rawItems = Array.isArray(order?.items) ? order.items : []
  const items = rawItems.filter(
    (item) =>
      item &&
      item.name !== 'Shipping' &&
      !String(item.name || '').startsWith('Card offer:'),
  )

  const orderTime = formatDateTime(order.createdAt)
  const kotNumber = `KOT-${formatOrderId(order.id)}`

  return (
    <div
      id="pos-kot"
      className="hidden print:block print:mt-2 print:max-w-[80mm] print:mb-2 mx-auto w-full max-w-[300px] space-y-2 border-b border-black bg-white px-2 py-2 text-black print:border-0 print:shadow-none print:rounded-none"
    >
      <div className="flex flex-col items-center gap-1 text-center border-b border-black pb-1 mb-1">
        {logoUrl ? (
          <img src={logoUrl} alt={businessName} className="w-[40%] object-contain" />
        ) : (
          <div className="flex h-10 w-10 items-center justify-center border border-black text-lg font-bold">
            {businessName.slice(0, 2).toUpperCase()}
          </div>
        )}
        <p className="text-[10px] font-bold tracking-tight uppercase">{businessName}</p>
        {branchName ? <p className="text-[9px]">{branchName}</p> : null}
        {address ? <p className="text-[9px]">{address}</p> : null}
        {phone ? <p className="text-[9px]">{phone}</p> : null}
      </div>

      <div className="grid grid-cols-2 gap-0.5 mb-1">
        <div className="border border-black/30 p-1">
          <p className="text-[8px] font-bold uppercase">KOT #</p>
          <p className="text-[9px] font-mono">{kotNumber}</p>
        </div>
        <div className="border border-black/30 p-1">
          <p className="text-[8px] font-bold uppercase">Order #</p>
          <p className="text-[9px] font-mono">{formatOrderId(order.id)}</p>
        </div>
        {order.tokenNumber && (
          <div className="border border-black/30 p-1">
            <p className="text-[8px] font-bold uppercase">Token</p>
            <p className="text-[9px] font-mono">{order.tokenNumber}</p>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-0.5 mb-1">
        <div className="border border-black/30 p-1">
          <p className="text-[8px] font-bold uppercase">Date / Time</p>
          <p className="text-[9px] font-mono">{orderTime}</p>
        </div>
        <div className="border border-black/30 p-1">
          <p className="text-[8px] font-bold uppercase">Counter</p>
          <p className="text-[9px] font-mono">{customerLabel}</p>
        </div>
      </div>

      <div className="border-b border-b-black/30 pb-0.5 mb-0.5">
        <div className="grid grid-cols-[3fr_1fr] gap-0.5 bg-black px-1 py-1 text-center text-[8px] font-bold text-white uppercase">
          <span>Item</span>
          <span>Qty</span>
        </div>
        <div className="space-y-0.5">
          {items.map((item, index) => {
            const qty = Number(item.qty) || 0
            const code = shortProductCode(item)
            const title = code ? `${item.name} (${code})` : item.name
            return (
              <div
                key={item.id || `${item.name}-${index}`}
                className="border-b border-b-black/30 py-0.5"
              >
                <div className="flex justify-between items-start text-[9px]">
                  <span className="font-bold">{title}</span>
                  <span className="tabular-nums">{qty.toFixed(0)}</span>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      <div className="space-y-0.5 pt-0.5 text-center text-[8px] leading-relaxed">
        <p className="font-bold uppercase">Kitchen Copy</p>
        <p>Please prepare the above items.</p>
        <p className="text-[8px] font-bold uppercase">Developed by Digious Solution</p>
      </div>
    </div>
  )
}

export default PosKOT
