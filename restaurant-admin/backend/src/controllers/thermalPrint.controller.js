import {
  thermalPrint,
  generateReceiptEscPos,
  generateKOTEscPos,
  isThermalPrintAvailable,
} from '../services/thermalPrint.service.js'

// Helper response
function ok(res, data) {
  return res.json({ success: true, data })
}
function fail(res, message, status = 400) {
  return res.status(status).json({ success: false, message })
}

/**
 * Print Customer Receipt AND KOT — do alag print jobs, har ek ke baad paper cut.
 */
export async function printBoth(req, res) {
  try {
    const data = req.body
    if (!data || !data.orderId) {
      return fail(res, 'Missing order data', 400)
    }

    if (!isThermalPrintAvailable()) {
      return fail(
        res,
        'Printer not configured. Set THERMAL_PRINTER_ENABLED=true and THERMAL_PRINTER_HOST in .env',
        503
      )
    }

    // 1) Customer Receipt — apna CUT
    const receiptText = generateReceiptEscPos(data)
    const receiptResult = await thermalPrint(receiptText, {
      filename: `receipt_${data.orderId}.esc`,
      feedAfter: 4,
      cut: true,
    })

    // Chhota gap taake printer pehli slip ko cut kar le
    await new Promise((r) => setTimeout(r, 800))

    // 2) KOT — apna CUT
    const kotText = generateKOTEscPos(data)
    const kotResult = await thermalPrint(kotText, {
      filename: `kot_${data.orderId}.esc`,
      feedAfter: 4,
      cut: true,
    })

    return ok(res, {
      message: 'Customer receipt and KOT printed',
      receipt: receiptResult,
      kot: kotResult,
    })
  } catch (err) {
    console.error('[printBoth] error:', err)
    return fail(res, err.message || 'Print failed', 500)
  }
}

/**
 * Sirf Customer Receipt
 */
export async function printReceipt(req, res) {
  try {
    const data = req.body
    if (!data || !data.orderId) return fail(res, 'Missing order data', 400)
    if (!isThermalPrintAvailable()) return fail(res, 'Printer not configured', 503)

    const escPosText = generateReceiptEscPos(data)
    const result = await thermalPrint(escPosText, {
      filename: `receipt_${data.orderId}.esc`,
      feedAfter: 4,
      cut: true,
    })
    return ok(res, { message: 'Receipt printed', ...result })
  } catch (err) {
    console.error('[printReceipt] error:', err)
    return fail(res, err.message || 'Print failed', 500)
  }
}

/**
 * Sirf KOT
 */
export async function printKOT(req, res) {
  try {
    const data = req.body
    if (!data || !data.orderId) return fail(res, 'Missing order data', 400)
    if (!isThermalPrintAvailable()) return fail(res, 'Printer not configured', 503)

    const escPosText = generateKOTEscPos(data)
    const result = await thermalPrint(escPosText, {
      filename: `kot_${data.orderId}.esc`,
      feedAfter: 4,
      cut: true,
    })
    return ok(res, { message: 'KOT printed', ...result })
  } catch (err) {
    console.error('[printKOT] error:', err)
    return fail(res, err.message || 'Print failed', 500)
  }
}

/**
 * Printer status check
 */
export async function printerStatus(req, res) {
  try {
    return ok(res, {
      available: isThermalPrintAvailable(),
      host: process.env.THERMAL_PRINTER_HOST || null,
      port: Number(process.env.THERMAL_PRINTER_PORT || 9100),
      enabled: process.env.THERMAL_PRINTER_ENABLED === 'true',
    })
  } catch (err) {
    return fail(res, err.message, 500)
  }
}