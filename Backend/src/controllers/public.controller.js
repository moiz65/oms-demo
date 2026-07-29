import * as trackingService from '../services/tracking.service.js'
import * as catalogService from '../services/catalog.service.js'
import { sendSuccess } from '../utils/response.js'

export async function getTrackingSettings(req, res, next) {
  try {
    const settings = await trackingService.getPublicTrackingSettings()
    sendSuccess(res, { settings })
  } catch (err) {
    next(err)
  }
}

export async function getPublicOrder(req, res, next) {
  try {
    const order = await trackingService.getPublicOrder(req.params.id, req.query.phone)
    sendSuccess(res, { order })
  } catch (err) {
    next(err)
  }
}

export async function getPublicMenu(req, res, next) {
  try {
    const menu = await catalogService.getPublicMenu()
    sendSuccess(res, menu)
  } catch (err) {
    next(err)
  }
}

export async function getPublicDeals(req, res, next) {
  try {
    const deals = await catalogService.getPublicDeals()
    sendSuccess(res, { deals })
  } catch (err) {
    next(err)
  }
}
