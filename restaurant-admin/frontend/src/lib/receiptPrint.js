import { formatCurrency, formatDateTime, formatOrderId } from './formatters.js'
import { formatAddonToken, getItemAddons, getItemExtras, parseOrderNotes } from './orderNotes.js'
import { getItemMeals } from './orderAddons.js'

export const SLIP_CSS = `
.slip{width:72mm;max-width:100%;margin:0 auto;font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;font-size:13px;font-weight:700;color:#000;line-height:1.3}
.slip *{box-sizing:border-box}
.slip .center{text-align:center}
.slip .brand{font-size:17px;font-weight:900;text-transform:uppercase}
.slip img{display:block;max-width:40%;max-height:60px;object-fit:contain;margin:0 auto 4px;filter:brightness(0)}
.slip .rule{border-top:1px dashed #000;margin:5px 0}
.slip .token{border:2px solid #000;text-align:center;font-size:18px;font-weight:600;letter-spacing:2px;padding:4px 0;margin:6px 0}
.slip .kv{font-size:12px}
.slip .kv div{margin:1px 0;word-break:break-word}
.slip .instr{border:1px solid #000;padding:3px 4px;margin:5px 0;font-size:12px;word-break:break-word}
.slip table{width:100%;border-collapse:collapse;font-size:12px}
.slip th,.slip td{padding:3px 0;vertical-align:top;text-align:left}
.slip th{border-bottom:1px solid #000;font-weight:900}
.slip .num{text-align:right;font-size:11px;white-space:nowrap}
.slip .sub{font-size:11px;font-weight:600;padding-left:8px}
.slip .grand td{font-size:15px;font-weight:900;border-top:1px solid #000;padding-top:3px}
.slip table.items{table-layout:fixed}
.slip table.items td,.slip table.items th{padding-left:2px;padding-right:2px}
.slip .kot-name{font-size:16px;font-weight:500}
.slip .kot-qty{font-size:16px;font-weight:500;width:14%}
`
  
const esc = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

const num = (v) => {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

const round2 = (v) => Math.round(num(v) * 100) / 100

// Amounts in the item table omit the "Rs" prefix; the header carries the currency.
const formatAmount = (v) => num(v).toLocaleString('en-PK', { minimumFractionDigits: 0, maximumFractionDigits: 2 })

function displayContact(value) {
  const v = String(value || '').trim()
  if (!v) return ''
  if (/@(guest|saved|pos)\.local$/i.test(v)) return ''
  return v
}

function noteLine(lines, prefix) {
  const line = lines.find((l) => l.startsWith(prefix))
  return line ? line.slice(prefix.length).trim() : null
}

// Notes amounts are written as "label: 10% (−50)" or "label: 50"; the amount is always the last number.
function lastNumber(text) {
  if (!text) return 0
  const matches = [...String(text).matchAll(/\d+(?:\.\d+)?/g)]
  return matches.length ? Number(matches[matches.length - 1][0]) : 0
}

const isCardOfferItem = (item) =>
  /^card offer:/i.test(String(item?.name || '').trim()) && num(item?.price) < 0

const isShippingItem = (item) => String(item?.name || '').trim().toLowerCase() === 'shipping'

function receiptItemPriority(item, products = [], categories = []) {
  const product = Array.isArray(products)
    ? products.find((candidate) => candidate?.id === item?.productId)
    : null
  const category = Array.isArray(categories)
    ? categories.find((candidate) => candidate?.id === (item?.categoryId || product?.categoryId))
    : null
  const text = [
    item?.name,
    item?.categoryName,
    product?.name,
    product?.categoryName,
    category?.name,
  ].filter(Boolean).join(' ').toLowerCase()

  if (/\b(drink|drinks|beverage|beverages|coke|pepsi|water|juice|shake|smoothie|coffee|tea|soda)\b/.test(text)) return 2
  if (/\b(burger|burgers|fries|pizza|pizzas|chicken|wrap|sandwich|sandwiches|wings|meal|meals|deal|deals|biryani|rice|snack|sides)\b/.test(text)) return 0
  return 1
}

function sortReceiptItems(items, products = [], categories = []) {
  return items.map((item, index) => ({ item, index, priority: receiptItemPriority(item, products, categories) }))
    .sort((a, b) => a.priority - b.priority || a.index - b.index)
    .map(({ item }) => item)
}

export function buildSlipData(order, { branding = null, branch = null, payment, tendered, change, includeAllItems = false, products = [], categories = [] } = {}) {
  const parsed = parseOrderNotes(order?.notes)
  const lines = String(order?.notes || '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
  const rawItems = sortReceiptItems(
    Array.isArray(order?.items) ? order.items : [],
    products,
    categories,
  )
  const shippingItem = rawItems.find(isShippingItem)
  const cardItem = rawItems.find(isCardOfferItem)

  const items = rawItems
    .filter((it) => includeAllItems || (!isCardOfferItem(it) && !isShippingItem(it)))
    .map((it) => {
      const extras = getItemExtras(parsed, it.name)
      const qty = num(it.qty)
      const price = round2(it.price)
      return {
        name: String(it.name || ''),
        qty,
        price,
        lineTotal: round2(qty * price),
        addons: getItemAddons(it, parsed).map(formatAddonToken).join(', '),
        meals: getItemMeals(it).map((m) => m.name).join(', '),
        dealItems: (Array.isArray(it.dealItems) ? it.dealItems : []).map((d) => ({
          name: String(d.name || ''),
          qty: num(d.qty) || 1,
        })),
        note: extras.note,
      }
    })

  const subtotal = round2(items.reduce((sum, it) => sum + it.lineTotal, 0))

  const discountLine = noteLine(lines, 'Discount:')
  const pctMatch = discountLine ? discountLine.match(/(\d+(?:\.\d+)?)\s*%/) : null
  const discountPct = pctMatch ? Number(pctMatch[1]) : null
  const discountAmount = round2(lastNumber(discountLine))

  const cardDiscountAmount = round2(Math.abs(num(cardItem?.price)) || lastNumber(noteLine(lines, 'Card offer:')))
  const taxExclusive = round2(lastNumber(noteLine(lines, 'Tax exclusive:')))
  const taxInclusive = round2(lastNumber(noteLine(lines, 'Tax inclusive:')))
  const shippingAmount = round2(
    num(order?.shippingFee) || lastNumber(noteLine(lines, 'Shipping:')) || Math.abs(num(shippingItem?.price)),
  )

  const computedTotal = round2(subtotal - discountAmount - cardDiscountAmount + taxExclusive + shippingAmount)
  const grandTotal = num(order?.total) > 0 ? round2(order.total) : computedTotal

  const tenderedAmount = tendered != null ? num(tendered) : lastNumber(noteLine(lines, 'Tendered:'))
  const changeReturn = change != null ? num(change) : lastNumber(noteLine(lines, 'Change:'))

  const deliveryType = String(parsed.deliveryType || '').toLowerCase()
  const isWalkIn = deliveryType ? !/deliver/.test(deliveryType) : !order?.customerId

  const businessName = branding?.restaurantName || branch?.name || 'Restaurant'

  return {
    createdAt: order?.createdAt,
    trackId: formatOrderId(order?.id),
    tokenNumber: order?.tokenNumber ? String(order.tokenNumber).padStart(4, '0') : '—',
    customerType: noteLine(lines, 'Channel:') || (isWalkIn ? 'Walk-in' : 'Delivery'),
    customerLabel: order?.customerName || (isWalkIn ? 'Walk-in' : 'Customer'),
    customerEmail: isWalkIn ? '' : displayContact(order?.customerEmail),
    customerPhone: isWalkIn ? '' : String(order?.customerPhone || '').trim(),
    deliveryAddress: parsed.address || '',
    landmark: isWalkIn ? '' : parsed.landmark || '',
    alternatePhone: isWalkIn ? '' : parsed.alternatePhone || '',
    instructions: parsed.instructions || '',
    payLabel: payment || parsed.payment || 'Cash',
    businessName,
    branchName: branch?.name && branch.name !== businessName ? branch.name : '',
    brandAddress: branch?.address || branding?.address || '',
    brandPhone: branch?.phone || branding?.phone || '',
    brandEmail: branding?.supportEmail || '',
    logoUrl: branding?.logoUrl || '',
    items,
    subtotal,
    discountPct,
    discountAmount,
    cardDiscountAmount,
    taxExclusive,
    taxInclusive,
    shippingAmount,
    grandTotal,
    paidAmount: tenderedAmount > 0 ? tenderedAmount : grandTotal,
    changeReturn,
  }
}

function headerHtml(s) {
  return `<div class="center">
    ${s.logoUrl ? `<img src="${esc(s.logoUrl)}" alt="">` : ''}
    <div class="brand">${esc(s.businessName)}</div>
    ${s.branchName ? `<div>${esc(s.branchName)}</div>` : ''}
    ${s.brandAddress ? `<div>${esc(s.brandAddress)}</div>` : ''}
    ${s.brandPhone ? `<div>${esc(s.brandPhone)}</div>` : ''}
    ${s.brandEmail ? `<div>${esc(s.brandEmail)}</div>` : ''}
  </div>`
}

function footerHtml() {
  return `<div class="center" style="font-size:11px">
      <div>Developed and maintained by Digious Solutions</div>
      <div>https://digioussolutions.com</div>
      <div>03312738475</div>
    </div>`
}

function tokenHtml(s) {
  return `<div class="token">TOKEN # ${esc(s.tokenNumber)}</div>`
}

function detailsHtml(rows) {
  return `<div class="kv">${rows
    .filter(([, value]) => value)
    .map(([label, value]) => `<div><b>${esc(label)}:</b> ${esc(value)}</div>`)
    .join('')}</div>`
}

function instructionsHtml(s) {
  return s.instructions ? `<div class="instr"><b>Instructions:</b> ${esc(s.instructions)}</div>` : ''
}

function itemExtrasHtml(it) {
  const deal = it.dealItems?.length
    ? `<div class="sub">Deal includes:</div>${it.dealItems.map((d) => `<div class="sub">&nbsp;&nbsp;${esc(d.qty)} x ${esc(d.name)}</div>`).join('')}`
    : ''
  return `${deal}${it.addons ? `<div class="sub">+ ${esc(it.addons)}</div>` : ''}${it.meals ? `<div class="sub">Make it Meal: ${esc(it.meals)}</div>` : ''}${it.note ? `<div class="sub">Note: ${esc(it.note)}</div>` : ''}`
}

export function buildReceiptHtml(s) {
  const itemRows = s.items
    .map(
      (it) => `<tr>
        <td><div>${esc(it.name)}</div>${itemExtrasHtml(it)}</td>
        <td class="num">${it.qty}</td>
        <td class="num">${esc(formatAmount(it.price))}</td>
        <td class="num">${esc(formatAmount(it.lineTotal))}</td>
      </tr>`,
    )
    .join('')

  const totalRows = [
    ['Subtotal', formatCurrency(s.subtotal)],
    s.discountAmount > 0 &&
      [`Discount${s.discountPct != null ? ` (${s.discountPct}%)` : ''}`, `-${formatCurrency(s.discountAmount)}`],
    s.cardDiscountAmount > 0 && ['Card Offer', `-${formatCurrency(s.cardDiscountAmount)}`],
    s.taxExclusive > 0 && ['Tax (Excl.)', formatCurrency(s.taxExclusive)],
    s.taxInclusive > 0 && ['Tax (Incl.)', formatCurrency(s.taxInclusive)],
    s.shippingAmount > 0 && ['Delivery Charges', formatCurrency(s.shippingAmount)],
  ]
    .filter(Boolean)
    .map(([label, value]) => `<tr><td>${esc(label)}</td><td class="num">${esc(value)}</td></tr>`)
    .join('')

  return `<div class="slip">
    ${headerHtml(s)}
    <div class="rule"></div>
    ${tokenHtml(s)}
    ${detailsHtml([
      ['Order No', s.trackId !== '—' ? s.trackId : ''],
      ['Type', s.customerType],
      ['Date & Time', formatDateTime(s.createdAt)],
      ['Customer', s.customerLabel],
      ['Email', s.customerEmail],
      ['Phone', s.customerPhone],
      ['Address', s.deliveryAddress],
      ['Landmark', s.landmark],
      ['Alt. Phone', s.alternatePhone],
    ])}
    ${instructionsHtml(s)}
    <div class="rule"></div>
    <table class="items">
      <colgroup><col><col style="width:13%"><col style="width:25%"><col style="width:27%"></colgroup>
      <thead><tr><th>Item</th><th class="num">Qty</th><th class="num">Rate (Rs)</th><th class="num">Amt (Rs)</th></tr></thead>
      <tbody>${itemRows}</tbody>
    </table>
    <div class="rule"></div>
    <table>
      <tbody>
        ${totalRows}
        <tr class="grand"><td>Grand Total</td><td class="num">${esc(formatCurrency(s.grandTotal))}</td></tr>
      </tbody>
    </table>
    <div class="rule"></div>
    <table>
      <thead><tr><th>Mode</th><th class="num">Paid</th><th class="num">Change</th></tr></thead>
      <tbody><tr><td>${esc(s.payLabel)}</td><td class="num">${esc(formatCurrency(s.paidAmount))}</td><td class="num">${esc(formatCurrency(s.changeReturn))}</td></tr></tbody>
    </table>
    <div class="center" style="margin-top:6px">CUSTOMER COPY · Thank You!</div>
    <div class="rule"></div>
    ${footerHtml()}
  </div>`
}

export function buildKotHtml(s) {
  const itemRows = s.items
    .map(
      (it) => `<tr>
        <td class="kot-qty">${it.qty}</td>
        <td><div class="kot-name">${esc(it.name)}</div>${itemExtrasHtml(it)}</td>
      </tr>`,
    )
    .join('')

  return `<div class="slip">
    <div class="center brand">KOT</div>
    <div class="rule"></div>
    ${tokenHtml(s)}
    ${detailsHtml([
      ['Order No', s.trackId !== '—' ? s.trackId : ''],
      ['Type', s.customerType],
      ['Date & Time', formatDateTime(s.createdAt)],
      ['Customer', s.customerLabel],
    ])}
    ${instructionsHtml(s)}
    <div class="rule"></div>
    <table>
      <thead><tr><th>Qty</th><th>Item</th></tr></thead>
      <tbody>${itemRows}</tbody>
    </table>
    <div class="rule"></div>
    ${footerHtml()}
  </div>`
}

export function printHtmlInIframe(bodyHtml) {
  return new Promise((resolve, reject) => {
    const iframe = document.createElement('iframe')
    iframe.setAttribute('aria-hidden', 'true')
    iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden'
    document.body.appendChild(iframe)

    const win = iframe.contentWindow
    const doc = win.document
    doc.open()
    doc.write(`<!doctype html><html><head><meta charset="utf-8"><title>Receipt</title><style>@page{size:80mm auto;margin:2mm}body{margin:0;background:#fff;color:#000;-webkit-print-color-adjust:exact;print-color-adjust:exact}${SLIP_CSS}</style></head><body>${bodyHtml}</body></html>`)
    doc.close()

    const pendingImages = Array.from(doc.images)
      .filter((img) => !img.complete)
      .map((img) => new Promise((r) => {
        img.onload = r
        img.onerror = r
      }))
    const imagesOrTimeout = Promise.race([
      Promise.all(pendingImages),
      new Promise((r) => setTimeout(r, 1500)),
    ])

    imagesOrTimeout.then(() => {
      try {
        win.focus()
        win.print()
      } catch (error) {
        iframe.remove()
        reject(error)
        return
      }
      setTimeout(() => {
        iframe.remove()
        resolve()
      }, 1000)
    })
  })
}
