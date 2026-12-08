import net from 'net'

const PRINTER_HOST = process.env.THERMAL_PRINTER_HOST || ''
const PRINTER_PORT = Number(process.env.THERMAL_PRINTER_PORT || 9100)
const PRINTER_ENABLED = process.env.THERMAL_PRINTER_ENABLED === 'true'

const ESC = '\x1B'
const GS = '\x1D'

const CMD = {
  INIT: `${ESC}@`,
  FEED: (n) => `${ESC}d${String.fromCharCode(n)}`,
  ALIGN_LEFT: `${ESC}a\x00`,
  ALIGN_CENTER: `${ESC}a\x01`,
  ALIGN_RIGHT: `${ESC}a\x02`,
  BOLD_ON: `${ESC}!\x08`,
  BOLD_OFF: `${ESC}!\x00`,
  DOUBLE_HEIGHT_ON: `${ESC}!\x01`,
  DOUBLE_WIDTH_ON: `${ESC}!\x20`,
  CUT_PARTIAL: `${GS}V\x41\x03`,   // ✅ FIXED: proper GS V partial cut
  CUT_FULL: `${GS}V\x00`,
  LINE_SPACE_24: `${ESC}3\x24`,
  CASH_DRAWER: `${ESC}p\x00\x64`,
}

function esc(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function pad(text, width, align = 'left') {
  const str = String(text || '')
  if (str.length >= width) return str.slice(0, width)
  if (align === 'right') return ' '.repeat(width - str.length) + str
  if (align === 'center') {
    const left = Math.floor((width - str.length) / 2)
    const right = width - str.length - left
    return ' '.repeat(left) + str + ' '.repeat(right)
  }
  return str + ' '.repeat(width - str.length)
}

function buildEscPos(lines, options = {}) {
  const { align = 'left', bold = false, doubleSize = false, feedBefore = 0, feedAfter = 3, cut = true } = options
  let output = CMD.INIT
  if (feedBefore > 0) output += CMD.FEED(feedBefore)
  output += align === 'center' ? CMD.ALIGN_CENTER : align === 'right' ? CMD.ALIGN_RIGHT : CMD.ALIGN_LEFT
  if (bold) output += CMD.BOLD_ON
  if (doubleSize) output += CMD.DOUBLE_HEIGHT_ON + CMD.DOUBLE_WIDTH_ON
  lines.forEach((line) => { output += line + '\n' })
  if (bold) output += CMD.BOLD_OFF
  if (doubleSize) output += CMD.BOLD_OFF
  if (feedAfter > 0) output += CMD.FEED(feedAfter)
  if (cut) output += CMD.CUT_PARTIAL
  return Buffer.from(output, 'utf-8')
}

async function sendToNetworkPrinter(buffer) {
  return new Promise((resolve, reject) => {
    if (!PRINTER_HOST) {
      reject(new Error('THERMAL_PRINTER_HOST not configured'))
      return
    }
    const client = new net.Socket()
    let connected = false
    const timeout = setTimeout(() => {
      if (!connected) {
        client.destroy()
        reject(new Error('Printer connection timeout'))
      }
    }, 5000)

    client.connect(PRINTER_PORT, PRINTER_HOST, () => {
      connected = true
      clearTimeout(timeout)
      client.write(buffer, (err) => {
        if (err) {
          client.destroy()
          reject(err)
        } else {
          // ✅ Thori dair wait karein taake printer buffer flush kare
          setTimeout(() => {
            client.end()
            resolve({ success: true, method: 'network-tcp' })
          }, 300)
        }
      })
    })

    client.on('error', (err) => {
      clearTimeout(timeout)
      if (!connected) reject(err)
    })
  })
}

async function saveToFile(buffer, filename) {
  const fs = await import('fs')
  const path = await import('path')
  const fileName = filename || `receipt_${Date.now()}.esc`
  const filePath = path.join(process.cwd(), 'print_queue', fileName)
  const dir = path.dirname(filePath)
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true })
  }
  fs.writeFileSync(filePath, buffer)
  console.log(`[ThermalPrint] Saved to file: ${filePath}`)
  return { success: true, method: 'file-saved', filePath }
}

export async function thermalPrint(escPosText, options = {}) {
  const buffer = buildEscPos(escPosText.split('\n'), options)
  if (PRINTER_ENABLED && PRINTER_HOST) {
    try {
      return await sendToNetworkPrinter(buffer)
    } catch (err) {
      console.warn('[ThermalPrint] Network print failed, saving to file:', err.message)
      return saveToFile(buffer, options.filename)
    }
  }
  return saveToFile(buffer, options.filename)
}

export function isThermalPrintAvailable() {
  return PRINTER_ENABLED && Boolean(PRINTER_HOST)
}

// ==================== CUSTOMER RECEIPT ====================
export function generateReceiptEscPos(data) {
  const {
    businessName = 'Restaurant',
    branchName = '',
    address = '',
    phone = '',
    orderId,
    token,
    dateTime,
    customer,
    items = [],
    subtotal,
    discount,
    tax,
    shipping,
    grandTotal,
    payLabel,
    paidAmount,
    changeReturn,
    footer,
  } = data

  const lines = []
  const width = 42   // ✅ 80mm paper ke liye 42 chars

  lines.push(CMD.ALIGN_CENTER)
  lines.push(CMD.BOLD_ON)
  lines.push(CMD.DOUBLE_HEIGHT_ON)
  lines.push(pad(businessName, width).toUpperCase())
  lines.push(CMD.BOLD_OFF)
  lines.push(CMD.DOUBLE_HEIGHT_ON.replace('\x01', '\x00')) // reset
  if (branchName) lines.push(pad(branchName, width))
  if (address) lines.push(pad(address, width))
  if (phone) lines.push(pad(phone, width))
  lines.push('='.repeat(width))

  lines.push(CMD.ALIGN_LEFT)
  lines.push(pad('Order:', 12) + pad(orderId || '', width - 12))
  lines.push(pad('Token:', 12) + pad(token || '', width - 12))
  lines.push(pad('Date:', 12) + pad(dateTime || '', width - 12))
  lines.push(pad('Customer:', 12) + pad(customer || 'Walk-in', width - 12))
  lines.push('-'.repeat(width))

  lines.push(CMD.ALIGN_CENTER)
  lines.push('ITEM                QTY    TOTAL')
  lines.push('-'.repeat(width))
  lines.push(CMD.ALIGN_LEFT)

  items.forEach((item) => {
    const name = String(item.name || '').slice(0, 18)
    const qty = Number(item.qty || 0)
    const unit = Number(item.price || 0)
    const total = qty * unit
    lines.push(
      pad(name, 18) +
      pad(qty, 6, 'right') +
      pad(formatCurrency(total), width - 24, 'right')
    )
  })

  lines.push('-'.repeat(width))
  lines.push(CMD.ALIGN_RIGHT)
  if (subtotal != null) lines.push(pad('Subtotal:', width - 12) + pad(formatCurrency(subtotal), 12, 'right'))
  if (discount && discount > 0) lines.push(pad('Discount:', width - 12) + pad('-' + formatCurrency(discount), 12, 'right'))
  if (tax && tax > 0) lines.push(pad('Tax:', width - 12) + pad(formatCurrency(tax), 12, 'right'))
  if (shipping && shipping > 0) lines.push(pad('Shipping:', width - 12) + pad(formatCurrency(shipping), 12, 'right'))

  lines.push(CMD.BOLD_ON)
  lines.push(CMD.DOUBLE_HEIGHT_ON)
  lines.push(pad('TOTAL:', width - 12) + pad(formatCurrency(grandTotal), 12, 'right'))
  lines.push(CMD.DOUBLE_HEIGHT_ON.replace('\x01', '\x00'))
  lines.push(CMD.BOLD_OFF)

  lines.push(CMD.FEED(1))
  lines.push(pad('Mode:', width - 12) + pad(payLabel || 'Cash', 12, 'right'))
  lines.push(pad('Paid:', width - 12) + pad(formatCurrency(paidAmount), 12, 'right'))
  lines.push(pad('Change:', width - 12) + pad(formatCurrency(changeReturn), 12, 'right'))

  lines.push('-'.repeat(width))
  lines.push(CMD.ALIGN_CENTER)
  if (footer) lines.push(pad(footer, width))
  lines.push('Thank You!')
  lines.push('Please visit again')
  lines.push(CMD.FEED(4))

  return lines.join('\n')
}

// ==================== KITCHEN ORDER TICKET ====================
export function generateKOTEscPos(data) {
  const {
    businessName = 'Restaurant',
    branchName = '',
    orderId,
    kotNumber,
    token,
    dateTime,
    counter,
    items = [],
  } = data

  const lines = []
  const width = 42

  lines.push(CMD.ALIGN_CENTER)
  lines.push(CMD.BOLD_ON)
  lines.push(CMD.DOUBLE_HEIGHT_ON)
  lines.push('*** KITCHEN ORDER ***')
  lines.push(CMD.DOUBLE_HEIGHT_ON.replace('\x01', '\x00'))
  lines.push(CMD.BOLD_OFF)
  lines.push(pad(businessName, width).toUpperCase())
  if (branchName) lines.push(pad(branchName, width))
  lines.push('='.repeat(width))

  lines.push(CMD.ALIGN_LEFT)
  lines.push(pad('Token:', 12) + pad(token || '', width - 12))
  lines.push(pad('KOT #:', 12) + pad(kotNumber || '', width - 12))
  lines.push(pad('Order:', 12) + pad(orderId || '', width - 12))
  lines.push(pad('Date:', 12) + pad(dateTime || '', width - 12))
  lines.push(pad('Counter:', 12) + pad(counter || 'Walk-in', width - 12))
  lines.push('='.repeat(width))

  lines.push(CMD.ALIGN_CENTER)
  lines.push('ITEM                        QTY')
  lines.push('-'.repeat(width))
  lines.push(CMD.ALIGN_LEFT)

  items.forEach((item) => {
    const name = String(item.name || '').slice(0, 28)
    const qty = Number(item.qty || 0)
    lines.push(pad(name, width - 8) + pad(qty, 8, 'right'))
  })

  lines.push('='.repeat(width))
  lines.push(CMD.FEED(1))
  lines.push(CMD.ALIGN_LEFT)
  lines.push('>> Kitchen Copy <<')
  lines.push('Please prepare above items')
  lines.push(CMD.FEED(4))

  return lines.join('\n')
}

function formatCurrency(amount) {
  const value = Number(amount || 0)
  return value.toFixed(2)
}