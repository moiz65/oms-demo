import * as trackingService from '../services/tracking.service.js'
import { sendSuccess } from '../utils/response.js'

export async function getTrackingSettings(req, res, next) {
  try {
    const settings = await trackingService.getTrackingSettings()
    sendSuccess(res, { settings })
  } catch (err) {
    next(err)
  }
}

export async function updateTrackingSettings(req, res, next) {
  try {
    const settings = await trackingService.updateTrackingSettings(req.body)
    sendSuccess(res, { settings })
  } catch (err) {
    next(err)
  }
}
