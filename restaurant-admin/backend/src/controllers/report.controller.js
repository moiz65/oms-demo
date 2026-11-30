import * as reportService from '../services/report.service.js'
import { sendSuccess } from '../utils/response.js'

export async function shiftClosing(req, res, next) {
  try {
    const data = await reportService.getShiftClosing(req.query, req.user)
    sendSuccess(res, data)
  } catch (err) {
    next(err)
  }
}

export async function profitAndLoss(req, res, next) {
  try {
    const data = await reportService.getProfitAndLoss(req.query, req.user)
    sendSuccess(res, data)
  } catch (err) {
    next(err)
  }
}

export async function reportData(req, res, next) {
  try {
    const data = await reportService.getReportData(req.params.type, req.query, req.user)
    sendSuccess(res, data)
  } catch (err) {
    next(err)
  }
}
