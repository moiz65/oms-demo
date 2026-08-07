import * as trackingService from '../services/tracking.service.js'
import * as catalogService from '../services/catalog.service.js'
import * as pricingService from '../services/pricing.service.js'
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

export async function getPublicOffers(req, res, next) {
  try {
    const offers = await catalogService.getPublicOffers()
    sendSuccess(res, { offers })
  } catch (err) {
    next(err)
  }
}

export async function getPublicPaymentGateways(req, res, next) {
  try {
    const paymentGateways = await catalogService.getPublicPaymentGateways()
    sendSuccess(res, { paymentGateways })
  } catch (err) {
    next(err)
  }
}

export async function validateCoupon(req, res, next) {
  try {
    const result = await pricingService.validateCouponCode(
      req.body?.code,
      Number(req.body?.subtotal) || 0
    )
    sendSuccess(res, result)
  } catch (err) {
    next(err)
  }
}

export async function checkoutQuote(req, res, next) {
  try {
    const quote = await pricingService.quoteCart({
      items: req.body?.items,
      couponCode: req.body?.couponCode,
      trustClientPrices: false,
    })
    sendSuccess(res, { quote })
  } catch (err) {
    next(err)
  }
}

export async function upsertAbandonedCart(req, res, next) {
  try {
    const cart = await catalogService.upsertPublicAbandonedCart(req.body || {})
    sendSuccess(res, { cart })
  } catch (err) {
    next(err)
  }
}

export async function recoverAbandonedCart(req, res, next) {
  try {
    const cart = await catalogService.recoverPublicAbandonedCart({
      sessionKey: req.body?.sessionKey,
      email: req.body?.email,
    })
    sendSuccess(res, { cart })
  } catch (err) {
    next(err)
  }
}
