import * as reportService from '../services/report.service.js'
import { ApiError, sendSuccess } from '../utils/response.js'

export async function shiftClosing(req, res, next) {
  try {
    const data = await reportService.getShiftClosing(req.query, req.user)
    if (req.authType === 'api_key') {
      const hideProfit = ({ profit, ...closing }) => closing
      data.branches = data.branches.map(hideProfit)
      data.combined = hideProfit(data.combined)
    }
    sendSuccess(res, data)
  } catch (err) {
    next(err)
  }
}

export async function profitAndLoss(req, res, next) {
  try {
    if (req.authType === 'api_key') throw new ApiError(403, 'Sign in with a reports account to view profit and loss')
    const data = await reportService.getProfitAndLoss(req.query, req.user)
    sendSuccess(res, data)
  } catch (err) {
    next(err)
  }
}

export async function reportData(req, res, next) {
  try {
    const data = await reportService.getReportData(req.params.type, req.query, req.user)
    if (req.authType === 'api_key') delete data.profit
    sendSuccess(res, data)
  } catch (err) {
    next(err)
  }
}
