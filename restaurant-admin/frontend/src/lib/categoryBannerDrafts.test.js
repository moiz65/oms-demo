import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { getBannerLayout, stageCategoryBanner } from './categoryBannerDrafts.js'

test('category image and icon changes stay independent and can be reverted', () => {
  const category = { id: 'cat1', image: '/old.png', bannerIcon: 'coffee', bannerIconImage: '' }
  let drafts = stageCategoryBanner({}, category, { image: '/new.png' })
  drafts = stageCategoryBanner(drafts, category, { bannerIcon: 'pizza', bannerIconImage: '/icon.png' })
  assert.deepEqual(drafts.cat1, { image: '/new.png', bannerIcon: 'pizza', bannerIconImage: '/icon.png' })
  drafts = stageCategoryBanner(drafts, category, { bannerIcon: 'coffee', bannerIconImage: '' })
  assert.deepEqual(drafts.cat1, { image: '/new.png' })
  drafts = stageCategoryBanner(drafts, category, { image: '/old.png' })
  assert.deepEqual(drafts, {})
})

test('visibility and responsive heights can be edited and reverted independently', () => {
  const category = { id: 'cat1', bannerLayout: null }
  const defaults = getBannerLayout(category.bannerLayout)
  const layout = { ...defaults, showName: false, mobileHeight: '180', desktopHeight: '300' }
  let drafts = stageCategoryBanner({}, category, { bannerLayout: layout, image: '/banner.png' })
  assert.equal(drafts.cat1.bannerLayout.showName, false)
  drafts = stageCategoryBanner(drafts, category, { bannerLayout: defaults })
  assert.deepEqual(drafts, { cat1: { image: '/banner.png' } })
  assert.equal(getBannerLayout({ desktopHeight: 300 }).desktopHeight, '300')
})
