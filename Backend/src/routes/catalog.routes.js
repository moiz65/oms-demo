import { Router } from 'express'
import { authorizeRequest } from '../middleware/authorizeRequest.js'
import { requirePermission } from '../middleware/requirePermission.js'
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

router.get('/payment-gateways', requirePermission('settings.view'), catalog.listPaymentGateways)
router.post('/payment-gateways', requirePermission('settings.manage'), catalog.createPaymentGateway)
router.patch('/payment-gateways/:id', requirePermission('settings.manage'), catalog.updatePaymentGateway)
router.delete('/payment-gateways/:id', requirePermission('settings.manage'), catalog.removePaymentGateway)

router.get('/shipping-methods', requirePermission('settings.view'), catalog.listShippingMethods)
router.post('/shipping-methods', requirePermission('settings.manage'), catalog.createShippingMethod)
router.patch('/shipping-methods/:id', requirePermission('settings.manage'), catalog.updateShippingMethod)
router.delete('/shipping-methods/:id', requirePermission('settings.manage'), catalog.removeShippingMethod)

router.get('/branches', catalog.listBranches)
router.post('/branches', requirePermission('branches.manage'), catalog.createBranch)
router.patch('/branches/:id', requirePermission('branches.manage'), catalog.updateBranch)
router.delete('/branches/:id', requirePermission('branches.manage'), catalog.removeBranch)

router.get('/carts', catalog.listCarts)
router.post('/carts', catalog.createCart)
router.patch('/carts/:id', catalog.updateCart)
router.delete('/carts/:id', catalog.removeCart)

router.get('/tax-codes', catalog.listTaxCodes)
router.post('/tax-codes', requirePermission('settings.manage'), catalog.createTaxCode)
router.patch('/tax-codes/:id', requirePermission('settings.manage'), catalog.updateTaxCode)
router.delete('/tax-codes/:id', requirePermission('settings.manage'), catalog.removeTaxCode)

router.get('/users', requirePermission('users.view'), catalog.listUsers)
router.post('/users', requirePermission('users.manage'), catalog.createUser)
router.patch('/users/:id', requirePermission('users.manage'), catalog.updateUser)
router.delete('/users/:id', requirePermission('users.manage'), catalog.removeUser)

router.get('/permissions', requirePermission('roles.view'), catalog.listPermissions)
router.get('/roles', requirePermission('roles.view'), catalog.listRoles)
router.post('/roles', requirePermission('roles.manage'), catalog.createRole)
router.patch('/roles/:id', requirePermission('roles.manage'), catalog.updateRole)
router.delete('/roles/:id', requirePermission('roles.manage'), catalog.removeRole)

export default router
