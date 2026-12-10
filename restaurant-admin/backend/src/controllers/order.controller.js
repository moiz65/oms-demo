import * as orderService from '../services/order.service.js'
import { userHasPermission } from '../services/rbac.service.js'
import { ApiError, sendSuccess } from '../utils/response.js'
import { reserveOrderToken } from '../services/orderToken.service.js'

export async function reserveToken(req, res, next) {
  try {
    const reservation = await reserveOrderToken(req.body.branchId)
    sendSuccess(res, { reservation }, 201)
  } catch (err) {
    next(err)
  }
}

export async function list(req, res, next) {
  try {
    const orders = await orderService.listOrders(req.query)
    sendSuccess(res, { orders })
  } catch (err) {
    next(err)
  }
}

export async function listSales(req, res, next) {
  try {
    const data = await orderService.listSales(req.query)
    sendSuccess(res, data)
  } catch (err) {
    next(err)
  }
}

export async function getById(req, res, next) {
  try {
    const order = await orderService.getOrder(req.params.id)
    sendSuccess(res, { order })
  } catch (err) {
    next(err)
  }
}

export async function create(req, res, next) {
  try {
    const order = await orderService.createOrder(req.body)
    sendSuccess(res, { order }, 201)
  } catch (err) {
    next(err)
  }
}

export async function updateStatus(req, res, next) {
  try {
    const { status, rejectionReason } = req.body
    // Cashiers (POS only) may accept or reject online orders, nothing else.
    if (req.user && !userHasPermission(req.user.permissions, 'orders.manage') && !['confirmed', 'rejected'].includes(status)) {
      throw new ApiError(403, 'You can only accept or reject orders from POS')
    }
    const order = await orderService.updateOrderStatus(req.params.id, status, rejectionReason)
    sendSuccess(res, { order })
  } catch (err) {
    next(err)
  }
}

export async function remove(req, res, next) {
  try {
    const result = await orderService.removeOrder(req.params.id, req.user)
    sendSuccess(res, result)
  } catch (err) {
    next(err)
  }
}

export async function transfer(req, res, next) {
  try {
    const data = await orderService.transferOrder(req.params.id, req.body, req.user)
    sendSuccess(res, data)
  } catch (err) {
    next(err)
  }
}

export async function downloadImportTemplate(req, res, next) {
  try {
    const { buildOrderTemplateWorkbook } = await import('../services/orderImport.service.js')
    const branchId =
      req.query?.branchId && req.query.branchId !== 'all' ? String(req.query.branchId) : null
    const buffer = await buildOrderTemplateWorkbook({ branchId })
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    )
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="order-import-template.xlsx"',
    )
    res.send(Buffer.from(buffer))
  } catch (err) {
    next(err)
  }
}

export async function exportExcel(req, res, next) {
  try {
    const { buildOrderExportWorkbook } = await import('../services/orderImport.service.js')
    const branchId =
      req.query?.branchId && req.query.branchId !== 'all' ? String(req.query.branchId) : null
    const buffer = await buildOrderExportWorkbook({ branchId })
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    )
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="orders-export-${new Date().toISOString().slice(0, 10)}.xlsx"`,
    )
    res.send(Buffer.from(buffer))
  } catch (err) {
    next(err)
  }
}

export async function importExcel(req, res, next) {
  try {
    if (!req.file?.buffer) {
      const err = new Error('Excel file is required')
      err.statusCode = 400
      throw err
    }
    const defaultBranchIdRaw = req.body?.branchId || req.query?.branchId || ''
    const defaultBranchId =
      defaultBranchIdRaw && defaultBranchIdRaw !== 'all' ? String(defaultBranchIdRaw) : null
    const { importOrdersFromExcel } = await import('../services/orderImport.service.js')
    const result = await importOrdersFromExcel(req.file.buffer, { defaultBranchId })
    sendSuccess(res, result)
  } catch (err) {
    next(err)
  }
}

export async function listRiders(_req, res, next) {
  try {
    sendSuccess(res, { riders: await orderService.listRiders() })
  } catch (err) {
    next(err)
  }
}

export async function listRides(req, res, next) {
  try {
    sendSuccess(res, { orders: await orderService.listRides(req.user) })
  } catch (err) {
    next(err)
  }
}

export async function assignRider(req, res, next) {
  try {
    sendSuccess(res, { order: await orderService.assignRider(req.params.id, req.body.riderId) })
  } catch (err) {
    next(err)
  }
}

export async function updateRideStatus(req, res, next) {
  try {
    sendSuccess(res, { order: await orderService.updateRideStatus(req.params.id, req.body.status, req.user) })
  } catch (err) {
    next(err)
  }
}
