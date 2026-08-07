import { Router } from 'express'
import { authorizeRequest } from '../middleware/authorizeRequest.js'
import { uploadImage } from '../middleware/upload.js'
import * as catalog from '../controllers/catalog.controller.js'

const router = Router()

router.use(authorizeRequest)

router.post('/upload', (req, res, next) => {
  uploadImage(req, res, (err) => {
    if (err) return next(err)
    return catalog.uploadCatalogImage(req, res, next)
  })
})

router.post('/generate-image', catalog.generateCatalogImage)

router.get('/categories', catalog.listCategories)
router.post('/categories', catalog.createCategory)
router.patch('/categories/:id', catalog.updateCategory)
router.delete('/categories/:id', catalog.removeCategory)

router.get('/brands', catalog.listBrands)
router.post('/brands', catalog.createBrand)
router.patch('/brands/:id', catalog.updateBrand)
router.delete('/brands/:id', catalog.removeBrand)

router.get('/addons', catalog.listAddons)
router.post('/addons', catalog.createAddon)
router.patch('/addons/:id', catalog.updateAddon)
router.delete('/addons/:id', catalog.removeAddon)

router.get('/drinks', catalog.listDrinks)
router.post('/drinks', catalog.createDrink)
router.patch('/drinks/:id', catalog.updateDrink)
router.delete('/drinks/:id', catalog.removeDrink)

router.get('/products', catalog.listProducts)
router.post('/products', catalog.createProduct)
router.patch('/products/:id', catalog.updateProduct)
router.delete('/products/:id', catalog.removeProduct)

router.get('/reviews', catalog.listReviews)
router.post('/reviews', catalog.createReview)
router.patch('/reviews/:id', catalog.updateReview)
router.delete('/reviews/:id', catalog.removeReview)

router.get('/coupons', catalog.listCoupons)
router.post('/coupons', catalog.createCoupon)
router.patch('/coupons/:id', catalog.updateCoupon)
router.delete('/coupons/:id', catalog.removeCoupon)

router.get('/discounts', catalog.listDiscounts)
router.post('/discounts', catalog.createDiscount)
router.patch('/discounts/:id', catalog.updateDiscount)
router.delete('/discounts/:id', catalog.removeDiscount)

router.get('/offers', catalog.listOffers)
router.post('/offers', catalog.createOffer)
router.patch('/offers/:id', catalog.updateOffer)
router.delete('/offers/:id', catalog.removeOffer)

router.get('/deals', catalog.listDeals)
router.post('/deals', catalog.createDeal)
router.patch('/deals/:id', catalog.updateDeal)
router.delete('/deals/:id', catalog.removeDeal)

router.get('/payment-gateways', catalog.listPaymentGateways)
router.post('/payment-gateways', catalog.createPaymentGateway)
router.patch('/payment-gateways/:id', catalog.updatePaymentGateway)
router.delete('/payment-gateways/:id', catalog.removePaymentGateway)

router.get('/shipping-methods', catalog.listShippingMethods)
router.post('/shipping-methods', catalog.createShippingMethod)
router.patch('/shipping-methods/:id', catalog.updateShippingMethod)
router.delete('/shipping-methods/:id', catalog.removeShippingMethod)

router.get('/carts', catalog.listCarts)
router.post('/carts', catalog.createCart)
router.patch('/carts/:id', catalog.updateCart)
router.delete('/carts/:id', catalog.removeCart)

router.get('/tax-codes', catalog.listTaxCodes)
router.post('/tax-codes', catalog.createTaxCode)
router.patch('/tax-codes/:id', catalog.updateTaxCode)
router.delete('/tax-codes/:id', catalog.removeTaxCode)

router.get('/users', catalog.listUsers)
router.post('/users', catalog.createUser)
router.patch('/users/:id', catalog.updateUser)
router.delete('/users/:id', catalog.removeUser)

export default router
