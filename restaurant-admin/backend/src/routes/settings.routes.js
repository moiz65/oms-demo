import { Router } from 'express'
import { authenticate } from '../middleware/authenticate.js'
import { requirePermission } from '../middleware/requirePermission.js'
import * as settingsController from '../controllers/settings.controller.js'
import * as reviewController from '../controllers/review.controller.js'

const router = Router()

router.get('/appearance', authenticate, requirePermission('settings.view'), settingsController.getAppearanceSettings)
router.put('/appearance', authenticate, requirePermission('settings.manage'), settingsController.updateAppearanceSettings)
router.get('/integrations/enabled', authenticate, requirePermission('settings.view', 'marketing.view'), settingsController.listEnabledIntegrations)
router.get('/integrations/meta-pixel', authenticate, requirePermission('settings.view'), settingsController.getMetaPixelIntegration)
router.put('/integrations/meta-pixel', authenticate, requirePermission('settings.manage'), settingsController.connectMetaPixel)
router.patch('/integrations/meta-pixel', authenticate, requirePermission('settings.manage'), settingsController.updateMetaPixelEnabled)
router.delete('/integrations/meta-pixel', authenticate, requirePermission('settings.manage'), settingsController.disconnectMetaPixel)

router.get('/tracking', authenticate, requirePermission('settings.view'), settingsController.getTrackingSettings)
router.patch('/tracking', authenticate, requirePermission('settings.manage'), settingsController.updateTrackingSettings)

router.get('/theme', authenticate, requirePermission('settings.view'), settingsController.getThemeSettings)
router.patch('/theme', authenticate, requirePermission('settings.manage'), settingsController.updateThemeSettings)

router.get(
  '/delivery-charges',
  authenticate,
  requirePermission('settings.view'),
  settingsController.getDeliveryChargeSettings
)
router.patch(
  '/delivery-charges',
  authenticate,
  requirePermission('settings.manage'),
  settingsController.updateDeliveryChargeSettings
)

router.get(
  '/delivery-areas',
  authenticate,
  requirePermission('settings.view'),
  settingsController.listDeliveryAreas
)
router.post(
  '/delivery-areas',
  authenticate,
  requirePermission('settings.manage'),
  settingsController.createDeliveryArea
)
router.patch(
  '/delivery-areas/:id',
  authenticate,
  requirePermission('settings.manage'),
  settingsController.updateDeliveryArea
)
router.delete(
  '/delivery-areas/:id',
  authenticate,
  requirePermission('settings.manage'),
  settingsController.removeDeliveryArea
)

router.get('/reviews', authenticate, requirePermission('settings.view'), reviewController.getReviewSettings)
router.patch('/reviews', authenticate, requirePermission('settings.manage'), reviewController.updateReviewSettings)
router.get(
  '/abandoned-cart-email',
  authenticate,
  requirePermission('settings.view'),
  settingsController.getAbandonedCartEmailTemplate,
)
router.put(
  '/abandoned-cart-email',
  authenticate,
  requirePermission('settings.manage'),
  settingsController.updateAbandonedCartEmailTemplate,
)
router.get(
  '/order-update-email',
  authenticate,
  requirePermission('settings.view'),
  settingsController.getOrderUpdateEmailTemplate,
)
router.put(
  '/order-update-email',
  authenticate,
  requirePermission('settings.manage'),
  settingsController.updateOrderUpdateEmailTemplate,
)

export default router
